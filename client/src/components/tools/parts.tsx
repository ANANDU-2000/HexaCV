/** What the CV tools share: the desk they sit on, their fields, and how a result reads. */
import { useAuth } from "@/_core/hooks/useAuth";
import { Chip, SignInPrompt, selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { PageHead } from "@/shared/layout/AppPage";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Textarea } from "@/shared/ui/textarea";
import { AlertCircle, ArrowLeft, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { Link } from "wouter";

export const MAX_JOB_TEXT = 100_000;

type DeskProps = {
  title: string;
  intro: string;
  fields: ReactNode;
  action: string;
  pending: boolean;
  /** What is happening while the person waits. */
  pendingText: string;
  onRun: () => void;
  note?: ReactNode;
  /** What will appear on the right, before anything has. */
  empty: string;
  result: ReactNode;
};

/** The form on the left, the result on the right; below it on a phone. */
export function ToolDesk({ title, intro, fields, action, pending, pendingText, onRun, note, empty, result }: DeskProps) {
  const { user, loading } = useAuth();
  const area = useRef<HTMLDivElement>(null);
  const has = !!result;
  useEffect(() => {
    document.title = `${title} | HexaCV`;
  }, [title]);
  // The balance in the menu follows what the tool used.
  const utils = trpc.useUtils();
  const ran = useRef(false);
  useEffect(() => {
    if (pending) ran.current = true;
    else if (ran.current) void utils.credits.getBalance.invalidate();
  }, [pending, utils]);

  // A result that arrives below the form on a phone would otherwise go unseen.
  useEffect(() => {
    if (has && !pending) area.current?.focus({ preventScroll: false });
  }, [has, pending]);

  return (
    <>
      <Link href="/cv" className="-mt-3 inline-flex h-11 items-center gap-1.5 text-sm text-muted-foreground no-underline hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> My CV
      </Link>
      <div className="mt-2">
        <PageHead title={title} intro={intro} />
      </div>
      {!user ? (
        !loading && (
          <div className="mt-8">
            <SignInPrompt title={title} body="Log in to use this with your CV." />
          </div>
        )
      ) : (
        <div className="mt-8 grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <form
            className="space-y-4"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              if (!pending) onRun();
            }}
          >
            {fields}
            <Button type="submit" className="h-11 w-full" loading={pending}>
              {action}
            </Button>
            {note && <p className="text-sm text-muted-foreground">{note}</p>}
          </form>
          <div ref={area} tabIndex={-1} aria-live="polite" className="min-w-0 scroll-mt-4 outline-none">
            {pending ? (
              <div role="status">
                <p className="font-medium">{pendingText}</p>
                <div className="mt-4 space-y-3" aria-hidden>
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
              </div>
            ) : (
              result || (
                <div className="flex min-h-40 items-center rounded-xl bg-muted p-6 lg:min-h-80 lg:p-10">
                  <p className="max-w-[44ch] text-muted-foreground">{empty}</p>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </>
  );
}

const label = "flex flex-col gap-1.5 text-sm font-medium";

export function CvField({ resumes, value, onChange }: { resumes: any[]; value: string; onChange: (id: string) => void }) {
  const { isLoading } = trpc.resume.list.useQuery();
  if (isLoading) return <Skeleton className="h-16" />;
  if (!resumes.length)
    return (
      <p className="rounded-lg bg-muted p-4 text-sm">
        You need a CV first.{" "}
        <Link href="/builder/upload" className="font-medium text-primary underline">
          Upload one
        </Link>
      </p>
    );
  return (
    <label className={label}>
      CV
      <select className={selectClass} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Choose a CV</option>
        {resumes.map(r => (
          <option key={r.id} value={r.id}>
            {r.title || "Untitled CV"}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The chosen CV, or the only one there is. */
export const pickCv = (chosen: string | null, resumes: any[]): string => chosen || (resumes.length === 1 ? resumes[0].id : "");

export function JobField({ value, onChange, rows = 9 }: { value: string; onChange: (text: string) => void; rows?: number }) {
  const over = value.length > MAX_JOB_TEXT;
  return (
    <div>
      <label className={label}>
        Job description
        <Textarea rows={rows} value={value} aria-describedby="job-count" aria-invalid={over || undefined} placeholder="Paste the whole listing" onChange={e => onChange(e.target.value)} />
      </label>
      <p id="job-count" className={`mt-1 text-xs tabular-nums ${over ? "font-medium text-destructive" : "text-muted-foreground"}`}>
        {value.length.toLocaleString("en-IN")} of {MAX_JOB_TEXT.toLocaleString("en-IN")} characters
      </p>
    </div>
  );
}

export function TextField({ name, value, onChange, placeholder, maxLength, hint }: { name: string; value: string; onChange: (text: string) => void; placeholder?: string; maxLength?: number; hint?: string }) {
  return (
    <label className={label}>
      {name}
      <Input className="h-11 font-normal" value={value} placeholder={placeholder} maxLength={maxLength} onChange={e => onChange(e.target.value)} />
      {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** One part of a result. */
export function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-6">
      <h2 className="type-title">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Chips({ items, tone }: { items: string[]; tone?: "plain" | "have" | "missing" }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <li key={i}>
          <Chip tone={tone}>{item}</Chip>
        </li>
      ))}
    </ul>
  );
}

export function Points({ items }: { items: ReactNode[] }) {
  return (
    <ul className="max-w-[70ch] list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

const FOUND = {
  MATCH: { label: "In your CV", variant: "success", Icon: CheckCircle2 },
  PARTIAL: { label: "Partly", variant: "warning", Icon: AlertCircle },
  MISSING: { label: "Not in your CV", variant: "danger", Icon: XCircle },
  UNCLEAR: { label: "Unclear", variant: "neutral", Icon: HelpCircle },
} as const;

/** Whether a CV shows something a job asks for: always a word and an icon. */
export function Found({ status }: { status: string }) {
  const { label, variant, Icon } = FOUND[status as keyof typeof FOUND] ?? FOUND.UNCLEAR;
  return (
    <Badge variant={variant}>
      <Icon aria-hidden /> {label}
    </Badge>
  );
}

/** The country note and what was left out when the AI couldn't be reached. */
export function ResultNotes({ result, degraded }: { result: any; degraded: string }) {
  const country = result.countryContext;
  if (!country && result.quality !== "degraded") return null;
  return (
    <div className="mb-6 space-y-1 rounded-lg bg-muted p-4 text-sm">
      {country && (
        <p>
          {country.atsNote ||
            `From ${country.sourceCountryName || country.sourceCountryCode || "an unstated country"} to ${country.targetCountryName || country.targetCountryCode || "an unstated country"}.`}
        </p>
      )}
      {result.quality === "degraded" && <p>{degraded}</p>}
    </div>
  );
}

/** One plain sentence for a tool that didn't run. */
export function toolError(err: any, fallback: string): string {
  const message: string = err?.message || "";
  if (err?.data?.code === "UNAUTHORIZED" || /sign in/i.test(message)) return "Log in to use this.";
  if (err?.data?.code === "PAYMENT_REQUIRED" || /credit/i.test(message)) return message || "You're out of credits.";
  return message || fallback;
}

/** The checks a tool makes before it asks the server. Says the first thing missing. */
export function missing({ cv, job }: { cv?: string; job?: string }): string | null {
  if (cv === "") return "Choose a CV first.";
  if (job !== undefined && !job.trim()) return "Paste the job description first.";
  if (job && job.trim().length > MAX_JOB_TEXT) return `The job description is over ${MAX_JOB_TEXT.toLocaleString("en-IN")} characters. Shorten it and try again.`;
  return null;
}

export type CvToolProps = { resumes: any[]; activeResumeId: string | null; onSelectResume: (id: string) => void };
