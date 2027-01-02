/** "Apply for me": a cloud browser fills the employer's form, the person looks, then sends. */
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { selectClass } from "@/components/jobs/parts";
import Details from "@/components/automation/Details";
import { detailsComplete, type CloudQuestion } from "@shared/cloudApply";
import FormWatch from "@/components/automation/FormWatch";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Check, ExternalLink, Maximize2, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
        <Input type={question.type === "date" ? "date" : "text"} className="mt-1 h-11" maxLength={300} value={value} onChange={e => onChange(e.target.value)} />
      )}
    </label>
  );
}

/** The form as the site showed it. Small here, full size on a tap. */
function FormPicture({ image, sent, company }: { image: string; sent: boolean; company: string }) {
  const src = `data:image/jpeg;base64,${image}`;
  const title = sent ? `Proof: what ${company} showed` : "The filled form";
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="mt-3 block w-full overflow-hidden rounded-xl border border-border bg-card text-left">
          <span className="flex min-h-11 items-center justify-between gap-3 px-3 text-sm font-semibold">
            <span className="min-w-0 truncate">{title}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-primary"><Maximize2 className="size-4" aria-hidden /> See it large</span>
          </span>
          <span className="block max-h-72 overflow-hidden border-t border-border"><img src={src} alt="" className="w-full" /></span>
        </button>
      </DialogTrigger>
      <DialogContent className="flex h-[92dvh] max-w-[96vw] flex-col gap-3 sm:max-w-[min(72rem,96vw)]">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">A picture of the company's page.</DialogDescription>
        <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border"><img src={src} alt={title} className="w-full min-w-[40rem]" /></div>
      </DialogContent>
    </Dialog>
  );
}

export default function CloudApply({ applicationId, onSent, small }: { applicationId: string; onSent?: () => void; /** Inside another panel, which has its own title. */ small?: boolean }) {
  const utils = trpc.useUtils();
  const query = trpc.cloudApply.get.useQuery({ applicationId });
  const running = ["filling", "sending"].includes(query.data?.record?.status ?? "");
  // Our own browser works in the background and says what it is doing.
  const watch = trpc.cloudApply.live.useQuery({ applicationId }, { enabled: running, refetchInterval: 1500, staleTime: 0 }).data;
  const over = running && !!watch && !watch.live;
  useEffect(() => {
    if (over) void utils.cloudApply.invalidate();
  }, [over, utils]);
  /** Said beside the button that was pressed, until the next try. */
  const [wrong, setWrong] = useState("");
  const [typed, setTyped] = useState<Record<string, string>>({});
  const done = async () => {
    await utils.cloudApply.invalidate();
  };
  const failed = (error: { message: string }) => {
    setWrong(error.message);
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
    onSuccess: done,
    onError: failed,
  });
  const asked = fill.isPending || send.isPending;
  const [started, setStarted] = useState<string>();
  useEffect(() => {
    if (!asked) return;
    setStarted(new Date().toISOString());
    setWrong("");
  }, [asked]);
  const status = query.data?.record?.status;
  const last = useRef(status);
  useEffect(() => {
    if (last.current && last.current !== "sent" && status === "sent") {
      toast.success("Application sent.");
      void utils.applications.invalidate();
      onSent?.();
    }
    last.current = status;
  }, [status, onSent, utils]);

  const data = query.data;
  if (!data?.available || !data.supported) return null;
  const record = data.record;
  if (!data.open && !record) return null;
  const sending = send.isPending || record?.status === "sending";
  const busy = fill.isPending || answers.isPending || sending || record?.status === "filling";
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

  // A form that waits for the person comes before anything else on the page.
  const asks = data.open && !!record && record.status !== "sent";

  return (
    <section className={small ? "" : asks ? "order-first pb-8" : "border-t border-border py-8 has-[[data-live-form]]:order-first has-[[data-live-form]]:border-0 has-[[data-live-form]]:pt-0"}>
      {!small && <h2 className="type-title">Apply for me</h2>}
      {!busy && record?.status !== "sent" && !record?.stop && (
        <p className={small ? "text-sm text-muted-foreground" : "mt-2 text-sm text-muted-foreground"}>
          Hexa fills the company's form with your CV. You look at it, then send.{" "}
          {data.paid ? `${data.left} left today.` : `${data.left} free left.`}
        </p>
      )}
      {!busy && wrong && <p role="alert" className="mt-2 text-sm font-medium text-destructive">{wrong}</p>}
      {!busy && record?.note && <p className="mt-2 text-sm font-medium">{record.note}</p>}
      {!busy && record?.screenshot && <FormPicture image={record.screenshot} sent={record.status === "sent"} company={record.company} />}

      {record?.status === "sent" ? (
        <p className="mt-3 flex items-center gap-2 font-semibold"><Check className="size-5 text-success" strokeWidth={3} aria-hidden /> Sent to {record.company}.</p>
      ) : record?.stop === "closed" ? (
        <Button asChild variant="outline" className="mt-3 h-11"><Link href="/jobs?show=fits">See other jobs</Link></Button>
      ) : record?.status === "handover" || record?.status === "unconfirmed" ? (
        // Up close on Home, the same button is at the bottom.
        small ? null : <Button asChild variant="outline" className="mt-3 h-11">
          <a href={record.url} target="_blank" rel="noopener noreferrer">
            Open the company's page <ExternalLink className="size-4" aria-hidden />
          </a>
        </Button>
      ) : !data.consented ? (
        <div className="mt-3">
          <p className="text-sm">
            {data.own
              ? `To apply, your CV and answers go to our own browser on Google Cloud, and then to the company.${data.backup ? " If it is down, CloudBrowser, a company in Spain, fills the form." : ""}`
              : "Your CV and answers go to CloudBrowser, a company in Spain that runs the browser, and then to the employer."}{" "}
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
        <div className={small ? "" : "mt-3"}>
          <FormWatch
            applicationId={applicationId}
            company={record?.company ?? "the company"}
            live={watch?.live ?? { since: started ?? new Date().toISOString(), submit: sending, progress: null }}
            canLeave={!!record?.runId}
          />
        </div>
      ) : record?.status === "review" && questions.length ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm">This company asks these too. I don't guess, so please tell me. I remember them for next time.</p>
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
