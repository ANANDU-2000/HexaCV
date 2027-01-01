/** "Apply for me": a cloud browser fills the employer's form, the person looks, then sends. */
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { selectClass } from "@/components/jobs/parts";
import { DETAIL_FIELDS, detailsComplete, FRESHER_DETAILS, type CloudQuestion } from "@shared/cloudApply";
import { ExternalLink, Loader2, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

function Question({ question, value, onChange }: { question: CloudQuestion; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{question.label}</span>
      {question.options.length ? (
        <select className={`${selectClass} mt-1 h-11 w-full`} value={value} onChange={e => onChange(e.target.value)}>
          <option value="">Choose</option>
          {question.options.map(option => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : question.type === "text" && question.label.length > 60 ? (
        <Textarea className="mt-1" rows={3} maxLength={2000} value={value} onChange={e => onChange(e.target.value)} />
      ) : (
        <Input className="mt-1 h-11" maxLength={300} value={value} onChange={e => onChange(e.target.value)} />
      )}
    </label>
  );
}

const GROUPS = ["About you", "Work", "Education", "Links"] as const;

/** Set up once; every company form is filled from it. */
function Details({ saved, saving, onSave }: { saved: Record<string, string>; saving: boolean; onSave: (details: Record<string, string>) => void }) {
  const [values, setValues] = useState<Record<string, string>>({ country: "India", ...saved });
  const set = (id: string, value: string) => setValues(current => ({ ...current, [id]: value }));
  return (
    <form
      className="mt-3 space-y-4"
      onSubmit={e => {
        e.preventDefault();
        onSave(values);
      }}
    >
      <p className="text-sm">Fill this once. We use it on every form and ask only for what is new. * is needed.</p>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-primary" onChange={e => e.target.checked && setValues(current => ({ ...current, ...FRESHER_DETAILS }))} />
        I'm a fresher (no job yet)
      </label>
      {GROUPS.map(group => (
        <fieldset key={group} className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">{group}</legend>
          {DETAIL_FIELDS.filter(f => f.group === group).map(field => (
            <label key={field.id} className="block text-sm">
              {field.label}
              {field.required && " *"}
              {field.options ? (
                <select className={`${selectClass} mt-1 h-11 w-full`} required={field.required} value={values[field.id] ?? ""} onChange={e => set(field.id, e.target.value)}>
                  <option value="">Choose</option>
                  {field.options.map(option => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <Input className="mt-1 h-11" maxLength={300} required={field.required} placeholder={field.hint} value={values[field.id] ?? ""} onChange={e => set(field.id, e.target.value)} />
              )}
            </label>
          ))}
        </fieldset>
      ))}
      <Button type="submit" className="h-11" disabled={saving}>
        Save my details
      </Button>
    </form>
  );
}

export default function CloudApply({ applicationId, onSent }: { applicationId: string; onSent: () => void }) {
  const utils = trpc.useUtils();
  const query = trpc.cloudApply.get.useQuery({ applicationId });
  const [typed, setTyped] = useState<Record<string, string>>({});
  const done = async () => {
    await utils.cloudApply.get.invalidate({ applicationId });
  };
  const failed = (error: { message: string }) => {
    toast.error(error.message);
    void done();
  };
  const consent = trpc.cloudApply.consent.useMutation({ onSuccess: done, onError: failed });
  const answers = trpc.cloudApply.answers.useMutation({ onError: failed });
  const [editing, setEditing] = useState(false);
  const details = trpc.cloudApply.details.useMutation({
    onSuccess: async () => {
      setEditing(false);
      await done();
    },
    onError: failed,
  });
  const fill = trpc.cloudApply.fill.useMutation({ onSuccess: done, onError: failed });
  const send = trpc.cloudApply.send.useMutation({
    onSuccess: async record => {
      await done();
      if (record?.status === "sent") {
        toast.success("Application sent.");
        onSent();
      }
    },
    onError: failed,
  });

  const data = query.data;
  if (!data?.available || !data.supported) return null;
  const record = data.record;
  if (!data.open && !record) return null;
  const busy = fill.isPending || send.isPending || answers.isPending;
  const questions = record?.status === "review" ? record.questions : [];
  const allAnswered = questions.every(q => typed[q.label]?.trim());

  const saveAndFill = async () => {
    try {
      await answers.mutateAsync({ answers: questions.map(q => ({ label: q.label, value: typed[q.label] ?? "" })) });
    } catch {
      return;
    }
    fill.mutate({ applicationId });
  };

  return (
    <section className="border-t border-border py-8">
      <h2 className="type-title">Apply for me</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        HexaCV fills the employer's form with your CV. You look at it, then send.{" "}
        {data.paid ? `${data.left} left today.` : `${data.left} free left.`}
      </p>
      {record?.note && <p className="mt-2 text-sm font-medium">{record.note}</p>}

      {record?.screenshot && (
        <details className="mt-3" open={record.status !== "sent"}>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm underline">
            {record.status === "sent" ? "Proof: what the site showed" : "The filled form"}
          </summary>
          <div className="max-h-96 overflow-y-auto rounded-lg border border-border">
            <img src={`data:image/jpeg;base64,${record.screenshot}`} alt="Screenshot of the employer's form" className="w-full" />
          </div>
        </details>
      )}

      {record?.status === "sent" ? (
        <p className="mt-2 text-sm">Sent to {record.company}.</p>
      ) : record?.status === "handover" || record?.status === "unconfirmed" ? (
        <Button asChild variant="outline" className="mt-3 h-11">
          <a href={record.url} target="_blank" rel="noopener noreferrer">
            Open employer's site <ExternalLink className="size-4" aria-hidden />
          </a>
        </Button>
      ) : !data.consented ? (
        <div className="mt-3">
          <p className="text-sm">
            Your CV and answers go to CloudBrowser, a company in Spain that runs the browser, and then to the employer.{" "}
            <Link href="/privacy" className="underline">
              Privacy
            </Link>
          </p>
          <Button className="mt-3 h-11" disabled={consent.isPending} onClick={() => consent.mutate()}>
            I agree
          </Button>
        </div>
      ) : editing || !detailsComplete(data.details) ? (
        <Details saved={data.details} saving={details.isPending} onSave={values => details.mutate({ details: values })} />
      ) : data.reason ? (
        <p className="mt-2 text-sm">
          {data.reason}{" "}
          <Link href="/pricing" className="underline">
            See passes
          </Link>
        </p>
      ) : busy ? (
        <p className="mt-3 flex items-center gap-2 text-sm" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {send.isPending ? "Sending. Keep this page open." : "Filling the form. This takes about a minute."}
        </p>
      ) : record?.status === "review" && questions.length ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm">The form asks for these. Your answers are saved for next time.</p>
          {questions.map(question => (
            <Question key={question.label} question={question} value={typed[question.label] ?? ""} onChange={value => setTyped(current => ({ ...current, [question.label]: value }))} />
          ))}
          <Button className="h-11" disabled={!allAnswered} onClick={() => void saveAndFill()}>
            Fill again
          </Button>
        </div>
      ) : record?.status === "review" ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button className="h-11" onClick={() => send.mutate({ applicationId })}>
            <Send className="size-4" aria-hidden /> Send to {record.company}
          </Button>
          <Button variant="outline" className="h-11" onClick={() => fill.mutate({ applicationId })}>
            Fill again
          </Button>
        </div>
      ) : data.open ? (
        <Button className="mt-3 h-11" onClick={() => fill.mutate({ applicationId })}>
          <Sparkles className="size-4" aria-hidden /> Apply for me
        </Button>
      ) : null}

      {data.consented && data.open && !busy && !editing && detailsComplete(data.details) && (
        <button type="button" className="mt-3 flex min-h-11 items-center text-sm underline" onClick={() => setEditing(true)}>
          Edit my details
        </button>
      )}
    </section>
  );
}
