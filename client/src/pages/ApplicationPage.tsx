/** One application: the CV for it, the email, sending or submitting, then tracking. */
import { useAuth } from "@/_core/hooks/useAuth";
import CvPages from "@/components/CvPages";
import CloudApply from "@/components/automation/CloudApply";
import { GmailConnect } from "@/components/automation/GmailAsk";
import FollowUpEmailCard from "@/components/automation/FollowUpEmailCard";
import DashboardLayout from "@/components/DashboardLayout";
import ResumePreview from "@/components/ResumePreview";
import { Chip, SignInPrompt, selectClass } from "@/components/jobs/parts";
import CvChoice from "@/components/CvChoice";
import { applicationPdfName } from "@/components/CvPdf";
import { downloadCvPdf } from "@/lib/pdfExport";
import { track } from "@/lib/analytics";
import { applyAsks } from "@shared/applyAsks";
import { mailtoOf } from "@/lib/mailto";
import { trpc } from "@/lib/trpc";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { PageHead, WithAside } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Textarea } from "@/shared/ui/textarea";
import {
  APPLICATION_STATUSES,
  DEFAULT_QUESTIONS,
  MAX_QUESTIONS,
  STATUS_LABEL,
  applyChanges,
  ownWords,
  toggleLine,
  type AnswerDraft,
  type ApplicationStatus,
} from "@shared/applications";
import { templateOf } from "@shared/cvTemplates";
import { layoutCv, PdfError, UnprintableError } from "@shared/cvPdf";
import type { Resume } from "@shared/types";
import { ArrowLeft, Check, ChevronDown, Copy, Download, ExternalLink, Loader2, Mail, Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link, useLocation, useParams, useSearch } from "wouter";

type Form = {
  accepted: Record<string, boolean>;
  /** Lines put back to the person's own words, by change. */
  own: Record<string, number[]>;
  coverLetter: string;
  subject: string;
  body: string;
  answers: AnswerDraft[];
  notes: string;
  followUpDate: string | null;
  interviewAt: string | null;
  outcomeNote: string;
  status: ApplicationStatus;
};

/** One stretch of the work, with a hairline above. */
function Part({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 border-t border-border py-8">
      <h2 className="type-title">{title}</h2>
      {children}
    </section>
  );
}

/** The post's own instructions, so nothing it asks for is missed before sending. */
function PostAsks({ text }: { text: string }) {
  const { instructions, requirements } = useMemo(() => applyAsks(text), [text]);
  if (!instructions.length && !requirements.length) return null;
  return (
    <Part title="What the post asks for">
      {instructions.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm">
          {instructions.map(item => (
            <li key={item.text} className="break-words">
              “{item.text}”
              {item.yours && <span className="mt-0.5 block text-sm font-medium text-warning">Add this to the email in your own words.</span>}
            </li>
          ))}
        </ul>
      )}
      {requirements.length > 0 && (
        <>
          <p className="mt-3 text-sm font-medium">Check you're eligible before applying</p>
          <ul className="mt-1 space-y-1 text-sm">
            {requirements.map(line => (
              <li key={line} className="break-words">“{line}”</li>
            ))}
          </ul>
        </>
      )}
    </Part>
  );
}

/** A part most people don't need every time. */
function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-border">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <h2 className="type-title">{title}</h2>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="pb-8">{children}</div>
    </details>
  );
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("Couldn't copy. Select the text and copy it.");
  }
}

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
};

/** What to do at each stage, when there is nothing left to prepare. */
const NEXT: Record<ApplicationStatus, (byEmail: boolean) => string> = {
  draft: byEmail => (byEmail ? "Read the CV and the email below, then send it." : "Check the CV below, then apply on the employer's site."),
  ready: byEmail => (byEmail ? "Read the CV and the email below, then send it." : "Check the CV below, then apply on the employer's site."),
  applied: () => "Wait for a reply. Set a day to follow up if you haven't.",
  replied: () => "Answer them, and add the interview date if there is one.",
  interview: () => "Add the interview date and practise the questions.",
  offer: () => "Note the offer details so you can compare them later.",
  rejected: () => "This one is closed. Note why, if they told you.",
  withdrawn: () => "You withdrew this one. Nothing left to do.",
};

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function ApplicationPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(useSearch());
  const utils = trpc.useUtils();
  // Refetching on focus would overwrite what's being typed.
  const query = trpc.applications.get.useQuery({ id }, { enabled: !!user, retry: false, refetchOnWindowFocus: false });
  const data = query.data;
  const app = data?.application;
  const sending = trpc.automation.forApplication.useQuery({ applicationId: id }, { enabled: !!user && !!app });

  const [form, setForm] = useState<Form | null>(null);
  const [dirty, setDirty] = useState(false);
  const [questions, setQuestions] = useState(DEFAULT_QUESTIONS.join("\n"));
  const [step, setStep] = useState<"cv" | "email" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [allPages, setAllPages] = useState(false);
  const [at, setAt] = useState("");
  const [mayWork, setMayWork] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const prepared = useRef(false);
  const connected = useRef(false);

  useEffect(() => {
    if (!app) return;
    document.title = `${app.job.title} at ${app.job.company} | HexaCV`;
    setForm({
      accepted: Object.fromEntries(app.changes.map(c => [c.id, c.accepted])),
      own: Object.fromEntries(app.changes.map(c => [c.id, c.own ?? []])),
      coverLetter: app.coverLetter,
      subject: app.email?.subject ?? "",
      body: app.email?.body ?? "",
      answers: app.answers,
      notes: app.notes,
      followUpDate: app.followUpDate,
      interviewAt: app.interviewAt,
      outcomeNote: app.outcomeNote,
      status: app.status,
    });
    if (app.answers.length) setQuestions(app.answers.map(a => a.question).join("\n"));
    setDirty(false);
  }, [app?.id, app?.updatedAt]);

  const onError = (error: { message: string }) => toast.error(error.message);
  const refresh = () =>
    Promise.all([
      utils.applications.get.invalidate({ id }),
      utils.applications.list.invalidate(),
      utils.automation.forApplication.invalidate({ applicationId: id }),
    ]);
  const save = trpc.applications.save.useMutation({
    onSuccess: saved => {
      if (saved.application.status === "applied" && app && app.status !== "applied") track("application_applied");
      utils.applications.get.setData({ id }, saved);
      return utils.applications.list.invalidate();
    },
    onError,
  });
  const draft = trpc.applications.draft.useMutation();
  const writeEmail = trpc.applications.writeEmail.useMutation();
  const send = trpc.automation.send.useMutation({ onSettled: refresh, onError });
  const schedule = trpc.automation.schedule.useMutation({ onSettled: refresh, onError });
  const cancel = trpc.automation.cancel.useMutation({ onSettled: refresh, onError });
  const resolve = trpc.automation.resolve.useMutation({ onSettled: refresh, onError });
  const finish = trpc.gmail.finish.useMutation({
    onSuccess: ({ email }) => toast.success(`Gmail connected: ${email}`),
    onError,
    onSettled: refresh,
  });
  const remove = trpc.applications.remove.useMutation({
    onSuccess: async () => {
      await utils.applications.list.invalidate();
      setLocation("/dashboard");
    },
    onError,
  });
  const keepResume = trpc.applications.saveAsResume.useMutation({
    onSuccess: ({ resumeId }) => {
      toast.success("Saved to your CVs.", { action: { label: "Open", onClick: () => setLocation(`/cv/view?id=${resumeId}`) } });
      return utils.resume.list.invalidate();
    },
    onError,
  });

  // Google sends the person back here after they allow Gmail.
  useEffect(() => {
    const ticket = params.get("ticket");
    const result = params.get("gmail");
    if (!user || connected.current || (!ticket && !result)) return;
    connected.current = true;
    if (ticket) finish.mutate({ ticket });
    else toast.error(result === "cancelled" ? "Gmail wasn't connected." : "Couldn't connect Gmail. Try again.");
    setLocation(`/applications/${id}`, { replace: true });
  }, [user]);

  const asked = () =>
    questions
      .split("\n")
      .map(q => q.trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, MAX_QUESTIONS);

  /** Tailors the CV, then writes the email. Each part is skipped if it is already done. */
  const prepare = async () => {
    if (!data || !(await saved())) return;
    setProblem(null);
    try {
      let current = data.application;
      if (!current.draftedAt && data.canDraft && data.draftsLeft > 0) {
        setStep("cv");
        try {
          const next = await draft.mutateAsync({ id, questions: asked() });
          utils.applications.get.setData({ id }, next);
          current = next.application;
          utils.credits.getBalance.invalidate();
        } catch (error) {
          // The CV they already have still goes with a plain email.
          setProblem((error as Error).message);
        }
      }
      // A plain email from a failed first try is written again, unless the person changed it.
      if (!current.email || (current.draftedAt && current.email.source === "template")) {
        setStep("email");
        utils.applications.get.setData({ id }, await writeEmail.mutateAsync({ id }));
      }
      await utils.applications.list.invalidate();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setStep(null);
    }
  };

  useEffect(() => {
    if (!data || params.get("prepare") !== "1" || prepared.current) return;
    prepared.current = true;
    setLocation(`/applications/${id}`, { replace: true });
    if (["draft", "ready"].includes(data.application.status)) void prepare();
  }, [data]);

  const redraft = async () => {
    setProblem(null);
    setStep("cv");
    try {
      if (dirty && form) await save.mutateAsync({ id, ...editable(form) });
      utils.applications.get.setData({ id }, await draft.mutateAsync({ id, questions: asked() }));
      utils.credits.getBalance.invalidate();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setStep(null);
    }
  };

  /** The form as the server takes it. */
  const editable = ({ subject, body, ...rest }: Form) => ({
    ...rest,
    ...(app?.email && { email: { subject, body } }),
  });
  const edit = (patch: Partial<Form>) => {
    setForm(current => (current ? { ...current, ...patch } : current));
    setDirty(true);
  };
  // Failures are shown by the mutation itself.
  const persist = (extra: Partial<Form> = {}) => form && save.mutate({ id, ...editable({ ...form, ...extra }) });
  /** Saves what is on screen before anything uses it. */
  const saved = async () => {
    if (!dirty || !form) return true;
    try {
      await save.mutateAsync({ id, ...editable(form) });
      return true;
    } catch {
      return false; // the save error is already on screen
    }
  };

  const resume = useMemo<Resume | null>(
    () =>
      data && app && form
        ? {
            id: app.id,
            userId: "",
            title: app.resumeTitle,
            templateId: templateOf(app.templateId).id,
            sections: applyChanges(
              app.sections,
              app.changes.map(c => ({ ...c, accepted: form.accepted[c.id] ?? c.accepted, own: form.own[c.id] })),
              data.skills.matched
            ),
            createdAt: new Date(app.createdAt),
            updatedAt: new Date(app.updatedAt),
          }
        : null,
    [data, form?.accepted, form?.own]
  );
  const page = useMemo(() => {
    if (!resume) return { layout: null, blocked: null };
    try {
      return { layout: layoutCv(resume.sections, resume.templateId), blocked: null };
    } catch (error) {
      if (!(error instanceof PdfError)) throw error;
      return { layout: null, blocked: error instanceof UnprintableError ? null : error.message };
    }
  }, [resume]);

  const download = async () => {
    if (!resume || !app) return;
    const filename = applicationPdfName(app, resume.sections);
    try {
      const kind = await downloadCvPdf(resume.sections, resume.templateId, filename, exportRef.current);
      toast.success(`Downloaded ${filename}${kind === "picture" ? " as a picture: some letters can't go in a text PDF." : ""}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't make the PDF. Try again.");
    }
  };

  const mail = sending.data;
  const items = mail?.items ?? [];
  const waiting = items.filter(i => i.status === "scheduled" || i.status === "sending");
  const real = items.find(i => !i.test && ["sent", "check", "failed"].includes(i.status));
  const failed = items.find(i => i.status === "failed");
  const tested = items.find(i => i.test && i.status === "sent");
  const open = !!app && (app.status === "draft" || app.status === "ready");
  const canFit = !!data && !data.application.draftedAt && data.canDraft && data.draftsLeft > 0;
  const busy = step !== null || save.isPending || send.isPending || schedule.isPending;
  const toPrepare = open && (!app?.email || canFit);
  const unconfirmed = !!mail?.workRule && !mayWork;
  const canSend = !!mail?.to && mail.allowed && mail.gmail.status === "connected" && !!app?.email;

  const sendIt = async (test: boolean) => {
    if (!(await saved())) return;
    send.mutate(
      { applicationId: id, test, mayWork },
      { onSuccess: () => toast.success(test ? `Test sent to ${mail?.gmail.email}` : `Sent to ${mail?.to}`) }
    );
  };
  const scheduleIt = async () => {
    if (!at || !(await saved())) return;
    schedule.mutate(
      { applicationId: id, at: new Date(at).toISOString(), mayWork },
      { onSuccess: () => toast.success(`Scheduled for ${when(new Date(at).toISOString())}`) }
    );
  };

  const emailFields = form && app?.email && (
    <>
      <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
        Subject
        <Input className="h-11 font-normal" maxLength={200} disabled={step !== null} value={form.subject} onChange={e => edit({ subject: e.target.value })} />
      </label>
      <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
        Message
        <Textarea rows={12} maxLength={4000} className="font-normal" disabled={step !== null} value={form.body} onChange={e => edit({ body: e.target.value })} />
      </label>
    </>
  );
  const markApplied = (label: string) => (
    <Button variant="outline" className="h-11" disabled={busy} onClick={() => persist({ status: "applied" })}>
      <Check className="size-4" aria-hidden /> {label}
    </Button>
  );

  const history = app
    ? [
        { at: app.createdAt, text: "Started" },
        ...(app.draftedAt ? [{ at: app.draftedAt, text: "CV fitted to this job" }] : []),
        ...items.flatMap(i => (i.sentAt ? [{ at: i.sentAt, text: i.test ? "Test email sent to you" : `Email sent to ${i.to}` }] : [])),
        ...(app.appliedAt ? [{ at: app.appliedAt, text: "Marked as applied" }] : []),
        ...(app.repliedAt ? [{ at: app.repliedAt, text: "They replied" }] : []),
      ].sort((a, b) => a.at.localeCompare(b.at))
    : [];
  const facts: Array<[string, ReactNode]> = app
    ? [
        ["Place", app.job.location || "Not stated"],
        ["Contact", mail?.to ? <span className="break-all">{mail.to}</span> : "No email given"],
        ["Listing", app.jobId ? <Link href={`/jobs/${app.jobId}`} className="text-primary underline">View listing</Link> : app.job.applyUrl ? <a href={app.job.applyUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open the link</a> : "Not from the job list"],
      ]
    : [];
  const aside = form && app && (
    <>
      <section>
        <h2 className="type-title">Facts</h2>
        <dl className="mt-3 border-t border-border text-sm">
          {facts.map(([term, value]) => (
            <div key={term} className="flex gap-4 border-b border-border py-2.5">
              <dt className="w-20 shrink-0 text-muted-foreground">{term}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2 className="type-title">Dates</h2>
        <label className="mt-3 flex flex-col gap-1.5 text-sm font-medium">
          Follow up on
          <Input type="date" className="h-11" value={form.followUpDate ?? ""} onChange={e => edit({ followUpDate: e.target.value || null })} />
        </label>
        <Button type="button" variant="ghost" className="-ml-3 mt-1 h-11 text-primary" onClick={() => edit({ followUpDate: inDays(7) })}>
          In 7 days
        </Button>
        <label className="mt-2 flex flex-col gap-1.5 text-sm font-medium">
          Interview date and time
          <Input type="datetime-local" className="h-11" value={form.interviewAt ?? ""} onChange={e => edit({ interviewAt: e.target.value || null })} />
        </label>
      </section>
      <nav aria-label="Get ready">
        <h2 className="type-title">Get ready</h2>
        <ul className="mt-2 text-sm">
          <li>
            <Link href="/interview" className="inline-flex h-11 items-center font-medium text-primary hover:underline">
              Practise the interview
            </Link>
          </li>
          {app.jobId && (
            <li>
              <Link href={`/gaps?job=${app.jobId}`} className="inline-flex h-11 items-center font-medium text-primary hover:underline">
                Skills to build for this job
              </Link>
            </li>
          )}
        </ul>
      </nav>
    </>
  );

  return (
    <DashboardLayout>
      <div>
        <Link href="/dashboard" className="-mt-3 inline-flex h-11 items-center gap-1.5 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Home
        </Link>

        {!user && <SignInPrompt title="Your applications" body="Log in to see this application." />}
        {query.isLoading && user && <Skeleton className="mt-4 h-64" />}
        {query.isError && <p role="alert" className="mt-4">{query.error.message}</p>}

        {data && app && form && resume && (
          <>
            <div className="mt-2">
              <PageHead
                title={app.job.title}
                intro={app.job.company}
                actions={
                  <label className="flex w-full items-center gap-3 text-sm font-medium sm:w-auto">
                    Stage
                    <select
                      className={`${selectClass} min-w-0 flex-1 sm:w-44`}
                      disabled={save.isPending}
                      value={form.status}
                      onChange={e => persist({ status: e.target.value as ApplicationStatus })}
                    >
                      {APPLICATION_STATUSES.map(status => (
                        <option key={status} value={status}>
                          {STATUS_LABEL[status]}
                        </option>
                      ))}
                    </select>
                  </label>
                }
              />
            </div>

            <div className="mt-8">
            <WithAside aside={aside}>
            {/* A form being filled right now comes before anything else there is to do. */}
            <div className="flex flex-col">
            <section aria-label="Next step" className="mb-8 rounded-xl bg-muted p-5 sm:p-6">
              <h2 className="type-title">Next step</h2>
            {step && (
              <div className="mt-3 flex items-center gap-3" role="status">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
                <p>
                  {step === "cv"
                    ? "Fitting your CV to this job and checking every change. This can take a minute."
                    : "Writing the email."}
                </p>
              </div>
            )}
            {problem && (
              <div className="mt-3 rounded-lg bg-destructive-soft p-3 text-sm text-destructive" role="alert">
                {problem}
                {/credit/i.test(problem) && (
                  <Link href="/dashboard/billing" className="ml-2 underline">
                    See Pro
                  </Link>
                )}
              </div>
            )}
            {!step &&
              (toPrepare ? (
                <>
                  <p className="mt-2">
                    {!data.canDraft
                      ? "This job has too little description to tailor to, so your CV stays as it is."
                      : app.email
                        ? "Fit your CV to what this job asks for. Your original stays as it is."
                        : "HexaCV fits your CV to this job and writes the email. You check both."}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Button className="h-11 w-full sm:w-auto" onClick={prepare}>
                      {app.email ? "Fit my CV to this job" : "Prepare my CV and email"}
                    </Button>
                    {canFit && <span className="text-sm text-muted-foreground">{data.freeRetry ? "Free: our last try failed" : "Uses 1 credit"}</span>}
                  </div>
                </>
              ) : (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                  <p>{waiting.length ? "The email is waiting to go. Read it once more before it does." : NEXT[app.status](!!mail?.to)}</p>
                  {open && (
                    <Button asChild variant="outline" className="h-11 w-full bg-card sm:w-auto">
                      <a href="#apply">{mail?.to ? "Go to the email" : "Go to Apply"}</a>
                    </Button>
                  )}
                </div>
              ))}
            </section>

            <CloudApply applicationId={app.id} onSent={() => void utils.applications.invalidate()} />
            </div>

            <Part title="Your CV for this job">
              {app.unchecked && (
                <p role="status" className="mt-2 rounded-lg bg-muted p-3 text-sm">
                  The second check didn't run this time, so the rewording is switched off. Read it, and the cover letter, before using
                  them.
                </p>
              )}
              <p className="mt-1 text-sm text-muted-foreground">
                {app.draftedAt
                  ? app.changes.length
                    ? `Fitted from “${app.resumeTitle}”. Your original is unchanged.`
                    : `“${app.resumeTitle}” already suits this job, so nothing was reworded.`
                  : `This is “${app.resumeTitle}” as it stands.`}
              </p>
              {open && <CvChoice app={app} disabled={busy} before={saved} onChanged={refresh} />}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" className="h-11" onClick={download} disabled={!!page.blocked}>
                  <Download className="size-4" aria-hidden /> Download PDF
                </Button>
                {page.layout && page.layout.doc.getNumberOfPages() > 1 && (
                  <Button variant="outline" className="h-11" aria-expanded={allPages} onClick={() => setAllPages(!allPages)}>
                    {allPages ? "Show first page only" : `Show all ${page.layout.doc.getNumberOfPages()} pages`}
                  </Button>
                )}
              </div>
              <div className="mt-5 rounded-xl bg-muted p-3 sm:p-8">
                {page.layout ? (
                  <CvPages layout={page.layout} only={allPages ? undefined : 1} />
                ) : page.blocked ? (
                  <p className="text-sm">{page.blocked}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <ResumePreview resume={resume} contentId="application-preview" placeholders={false} />
                  </div>
                )}
              </div>
              {/* Full-size copy for the rare CV the PDF fonts can't print. */}
              <div className="hidden" aria-hidden>
                <ResumePreview resume={resume} contentRef={exportRef} contentId="application-export" pageOnly placeholders={false} />
              </div>

              {app.changes.length > 0 && (
                <details className="mt-3">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium underline">
                    {app.changes.every(change => change.accepted) ? "What changed for this job" : "Changes and suggested rewording"} ({app.changes.length})
                  </summary>
                  {app.changes.map(saved => {
                    const change = { ...saved, accepted: form.accepted[saved.id] ?? saved.accepted, own: form.own[saved.id] ?? [] };
                    const put = (next: typeof change | ReturnType<typeof toggleLine>) =>
                      edit({ accepted: { ...form.accepted, [change.id]: next.accepted }, own: { ...form.own, [change.id]: next.own ?? [] } });
                    // Skills are only put in another order, so they go as one; the rest line by line.
                    const rows = change.kind === "skills" ? [null] : change.after.flatMap((line, i) => (line === change.before[i] ? [] : [i]));
                    return (
                      <div key={change.id} className="border-t border-border py-3">
                        <p className="break-words text-sm font-medium">{change.label}</p>
                        {rows.map(i => {
                          const mine = i === null ? !change.accepted : ownWords(change, i);
                          return (
                            <div key={i ?? "all"}>
                              {(
                                [
                                  ["Yours", i === null ? change.before : [change.before[i] ?? ""], mine],
                                  ["New", i === null ? change.after : [change.after[i]], !mine],
                                ] as const
                              ).map(([name, lines, used]) => (
                                <div key={name} className={`mt-2 border-l-2 py-1 pl-3 text-sm ${used ? "border-success" : "border-border text-muted-foreground"}`}>
                                  <p className="text-xs font-semibold">{used ? `${name}, in the CV` : name}</p>
                                  {lines.map((line, n) => (
                                    <p key={n} className="mt-1 break-words">{line}</p>
                                  ))}
                                </div>
                              ))}
                              <Button
                                type="button"
                                variant="ghost"
                                className="h-11 px-0 text-primary underline"
                                onClick={() => put(i === null ? { ...change, accepted: mine, own: [] } : toggleLine(change, i))}
                              >
                                {mine ? "Use the new one" : "Undo, use mine"}
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </details>
              )}
              {data.skills.missing.length > 0 && (
                <div className="mt-3">
                  <p className="text-sm">The listing also names these. Add one only if you really have it.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {data.skills.missing.map(skill => (
                      <Chip key={skill} tone="missing">{skill}</Chip>
                    ))}
                  </div>
                </div>
              )}
            </Part>

            <PostAsks text={app.job.description} />

            <Part id="apply" title={mail?.to ? "Email your application" : "Apply"}>
              {sending.isLoading && <Skeleton className="mt-3 h-24 rounded-lg" />}

              {waiting.map(item => (
                <div key={item.id} className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-info-soft p-3 text-info">
                  <p className="min-w-0 flex-1 text-sm">
                    {item.status === "sending" ? "Sending now" : `Scheduled for ${when(item.scheduledAt)}`}
                    {item.test ? ", as a test to you." : `, to ${item.to}.`}
                    {mail?.paused && " Held while Auto Apply is paused."}
                  </p>
                  {item.status === "scheduled" && (
                    <Button variant="outline" className="h-11" disabled={cancel.isPending} onClick={() => cancel.mutate({ id: item.id })}>
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
              {real?.status === "sent" && real.sentAt && (
                <p className="mt-2 text-sm">Sent from your Gmail to {real.to}. It is in your Sent folder.</p>
              )}
              {tested?.sentAt && open && <p className="mt-2 text-sm">Test sent to you on {when(tested.sentAt)}.</p>}
              {failed?.error && open && (
                <p className="mt-2 text-sm text-destructive" role="alert">Not sent: {failed.error}</p>
              )}
              {real?.status === "check" && (
                <div className="mt-3 rounded-lg bg-warning-soft p-3 text-sm">
                  <p>Gmail didn't confirm this one. Is it in your Sent folder?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="outline" className="h-11" onClick={() => resolve.mutate({ id: real.id, sent: true })}>
                      Yes, it's there
                    </Button>
                    <Button variant="outline" className="h-11" onClick={() => resolve.mutate({ id: real.id, sent: false })}>
                      No, send it again
                    </Button>
                  </div>
                </div>
              )}

              {mail?.to ? (
                <>
                  <p className="mt-2 break-all text-sm">
                    To: <span className="font-medium">{mail.to}</span>
                    <span className="block text-muted-foreground">
                      {mail.contactOnly
                        ? "The listing only names this as its contact email. Sending confirms it takes applications."
                        : "The address the listing gives for applications."}{" "}
                      Your CV goes as a PDF.
                    </span>
                  </p>
                  {emailFields}
                  {open && mail.workRule && (
                    <label className="mt-3 flex min-h-11 items-start gap-3 rounded-lg bg-muted p-3 text-sm">
                      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={mayWork} onChange={e => setMayWork(e.target.checked)} />
                      <span>The listing says: "{mail.workRule}" I am allowed to work there.</span>
                    </label>
                  )}
                  {open && app.email && real?.status !== "check" && (
                    <div className="mt-3 flex flex-col gap-2">
                      {canSend ? (
                        <>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant={toPrepare ? "outline" : "default"} className="h-11 w-full sm:w-auto sm:self-start" disabled={busy || mail.testOnly || unconfirmed}>
                                <Send className="size-4" aria-hidden /> {send.isPending ? "Sending…" : "Send now"}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Send this application?</AlertDialogTitle>
                                <AlertDialogDescription className="break-all">
                                  It goes from {mail.gmail.email} to {mail.to} with your CV attached. An email can't be taken back.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Not yet</AlertDialogCancel>
                                <AlertDialogAction onClick={() => sendIt(false)}>Send</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          {mail.testOnly && <p className="text-sm">Emails to employers are paused for now. Tests still work.</p>}
                          <div className="flex flex-wrap items-end gap-2">
                            <label className="flex flex-col gap-1 text-sm">
                              Or send later
                              <Input type="datetime-local" className="h-11 w-auto" value={at} onChange={e => setAt(e.target.value)} />
                            </label>
                            <Button variant="outline" className="h-11" disabled={busy || !at || mail.testOnly || unconfirmed} onClick={scheduleIt}>
                              Schedule
                            </Button>
                          </div>
                          <Button variant="ghost" className="h-11 self-start px-0 underline" disabled={busy} onClick={() => sendIt(true)}>
                            Send a test to myself first
                          </Button>
                        </>
                      ) : mail.allowed ? (
                        mail.gmail.available ? (
                          <GmailConnect returnTo={`/applications/${id}`} before={saved}>
                            <Button variant={toPrepare ? "outline" : "default"} className="h-11 w-full sm:w-auto sm:self-start" disabled={busy}>
                              {mail.gmail.status === "expired" ? "Connect Gmail again" : "Connect Gmail, Hexa sends it"}
                            </Button>
                          </GmailConnect>
                        ) : (
                          <p className="text-sm">Sending through Gmail isn't set up yet. Send it yourself, below.</p>
                        )
                      ) : (
                        <p className="text-sm">
                          Send it from your own email, or{" "}
                          <Link href="/dashboard/billing" className="underline">
                            get Pro
                          </Link>{" "}
                          to send and schedule from HexaCV.
                        </p>
                      )}
                      {!canSend && (
                        <section aria-label="Send it yourself" className="mt-2 rounded-xl bg-muted p-4">
                          <h3 className="font-semibold">Send it yourself</h3>
                          <ol className="mt-3 grid gap-3 text-sm [&>li]:flex [&>li]:flex-wrap [&>li]:items-center [&>li]:gap-x-3 [&>li]:gap-y-2">
                            <li>
                              <b>1.</b> Save your CV.
                              <Button variant="outline" className="h-11 bg-card" onClick={download} disabled={!!page.blocked}>
                                <Download className="size-4" aria-hidden /> Download PDF
                              </Button>
                            </li>
                            <li>
                              <b>2.</b> Open the email, add the PDF and press Send.
                              <span className="flex flex-wrap gap-2">
                                <Button asChild variant="outline" className="h-11 bg-card">
                                  <a href={mailtoOf(mail.to, form.subject, form.body)} onClick={() => dirty && persist()}>
                                    <Mail className="size-4" aria-hidden /> Open in my email app
                                  </a>
                                </Button>
                                <Button variant="outline" className="h-11 bg-card" onClick={() => copy(`To: ${mail.to}\nSubject: ${form.subject}\n\n${form.body}`)}>
                                  <Copy className="size-4" aria-hidden /> Copy email
                                </Button>
                              </span>
                            </li>
                            <li><b>3.</b> Tell me when it's gone. {markApplied("I sent it")}</li>
                          </ol>
                        </section>
                      )}
                    </div>
                  )}
                </>
              ) : (
                mail && (
                  <>
                    {/* A job typed in by hand is never emailed: only listings and saved hiring posts are. */}
                    {/_m[0-9a-f]{32}$/.test(app.id) && /\S+@\S+\.[a-z]{2,}/i.test(app.job.description) ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        HexaCV emails only job listings and your saved hiring posts.{" "}
                        <Link href="/jobs/add" className="underline" onClick={() => sessionStorage.setItem("hexacv:post", app.job.description)}>
                          Add this as a hiring post
                        </Link>{" "}
                        to get the email written and addressed.
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">
                        This job gives no application email, so you apply on the employer's site with the CV above.
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {app.job.applyUrl && (
                        <Button asChild variant={open && !toPrepare ? "default" : "outline"} className="h-11">
                          <a href={app.job.applyUrl} target="_blank" rel="noopener noreferrer" onClick={() => dirty && persist()}>
                            Open employer's site <ExternalLink className="size-4" aria-hidden />
                          </a>
                        </Button>
                      )}
                      {open && markApplied("I submitted it")}
                    </div>
                    {app.email && (
                      <details className="mt-2">
                        <summary className="flex min-h-11 cursor-pointer items-center text-sm underline">
                          Email text, if they ask you to write
                        </summary>
                        {emailFields}
                        <Button variant="outline" className="mt-2 h-11" onClick={() => copy(`${form.subject}\n\n${form.body}`)}>
                          <Copy className="size-4" aria-hidden /> Copy email
                        </Button>
                      </details>
                    )}
                  </>
                )
              )}
            </Part>

            {app.draftedAt && (
              <More title="Cover letter and form answers">
                <Textarea
                  aria-label="Cover letter"
                  rows={10}
                  maxLength={6000}
                  value={form.coverLetter}
                  placeholder="We couldn't write one this time. Write your own here."
                  onChange={e => edit({ coverLetter: e.target.value })}
                />
                <Button variant="outline" className="mt-2 h-11" disabled={!form.coverLetter} onClick={() => copy(form.coverLetter)}>
                  <Copy className="size-4" aria-hidden /> Copy letter
                </Button>
                {form.answers.map((item, i) => (
                  <div key={i} className="mt-3">
                    <label className="flex flex-col gap-1 text-sm font-medium">
                      {item.question}
                      <Textarea
                        rows={4}
                        maxLength={2000}
                        className="font-normal"
                        value={item.answer}
                        placeholder="Your CV doesn't answer this. Write it yourself."
                        onChange={e =>
                          edit({ answers: form.answers.map((a, j) => (j === i ? { ...a, answer: e.target.value } : a)) })
                        }
                      />
                    </label>
                    <Button variant="ghost" className="mt-1 h-11" disabled={!item.answer} onClick={() => copy(item.answer)}>
                      <Copy className="size-4" aria-hidden /> Copy answer
                    </Button>
                  </div>
                ))}
                {data.canDraft && data.draftsLeft > 0 && (
                  <div className="mt-4 border-t border-border pt-3">
                    <label className="flex flex-col gap-1 text-sm">
                      Questions on the application form, one per line (up to {MAX_QUESTIONS})
                      <Textarea rows={3} value={questions} onChange={e => setQuestions(e.target.value)} />
                    </label>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" className="mt-2 h-11" disabled={busy}>
                          <Sparkles className="size-4" aria-hidden /> Write again ({data.draftsLeft} left)
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Write again?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This replaces the CV changes, cover letter and answers, including your edits to them. The email stays.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep what I have</AlertDialogCancel>
                          <AlertDialogAction onClick={redraft}>Write again</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
              </More>
            )}

            {app.delivery?.status === "sent" && !app.delivery.test && (
              <FollowUpEmailCard applicationId={app.id} />
            )}

            <Part title="Notes">
              <label className="mt-3 flex flex-col gap-1.5 text-sm font-medium">
                Notes to yourself
                <Textarea rows={4} maxLength={4000} className="font-normal" value={form.notes} onChange={e => edit({ notes: e.target.value })} />
              </label>
              <label className="mt-4 flex flex-col gap-1.5 text-sm font-medium">
                How it ended
                <Textarea rows={2} maxLength={1000} className="font-normal" placeholder="Offer details, or why it didn't go ahead" value={form.outcomeNote} onChange={e => edit({ outcomeNote: e.target.value })} />
              </label>
            </Part>

            <Part title="History">
              <ol className="mt-3 text-sm">
                {history.map(({ at, text }) => (
                  <li key={at + text} className="flex flex-wrap gap-x-4 border-b border-border py-2.5 last:border-b-0">
                    <time dateTime={at} className="w-44 shrink-0 text-muted-foreground">
                      {when(at)}
                    </time>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
            </Part>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                disabled={keepResume.isPending}
                onClick={async () => (await saved()) && keepResume.mutate({ id })}
              >
                Keep this version in My CV
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="h-11 text-destructive">
                    Delete application
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this application?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Its email, cover letter, answers and notes are removed for good. Your CV stays.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => remove.mutate({ id })}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {dirty && (
              <div className="sticky bottom-20 z-10 mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-float md:bottom-4">
                <span className="text-sm">Unsaved changes</span>
                <Button className="h-11" disabled={busy} onClick={() => persist()}>
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
              </div>
            )}
            </WithAside>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
