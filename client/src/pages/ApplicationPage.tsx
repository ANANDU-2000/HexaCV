/** One application: the CV for it, the email, sending or submitting, then tracking. */
import { useAuth } from "@/_core/hooks/useAuth";
import CvPages from "@/components/CvPages";
import FollowUpEmailCard from "@/components/automation/FollowUpEmailCard";
import DashboardLayout from "@/components/DashboardLayout";
import ResumePreview from "@/components/ResumePreview";
import { Chip, SignInPrompt, selectClass } from "@/components/jobs/parts";
import { buildExportFilename } from "@/lib/exportFilename";
import { downloadCvPdf } from "@/lib/pdfExport";
import { track } from "@/lib/analytics";
import { applyAsks } from "@shared/applyAsks";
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
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import {
  APPLICATION_STATUSES,
  DEFAULT_QUESTIONS,
  MAX_QUESTIONS,
  STATUS_LABEL,
  applyChanges,
  mergeContent,
  type AnswerDraft,
  type ApplicationStatus,
} from "@shared/applications";
import { layoutCv, PdfError, UnprintableError } from "@shared/cvPdf";
import type { Resume } from "@shared/types";
import { ArrowLeft, Check, Copy, Download, ExternalLink, Loader2, Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link, useLocation, useParams, useSearch } from "wouter";

type Form = {
  accepted: Record<string, boolean>;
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

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-xl">{title}</h2>
      {children}
    </section>
  );
}

/** The post's own instructions, so nothing it asks for is missed before sending. */
function PostAsks({ text }: { text: string }) {
  const { instructions, requirements } = useMemo(() => applyAsks(text), [text]);
  if (!instructions.length && !requirements.length) return null;
  return (
    <Card title="What the post asks for">
      {instructions.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm">
          {instructions.map(item => (
            <li key={item.text} className="break-words">
              “{item.text}”
              {item.yours && <span className="mt-0.5 block text-xs font-medium text-primary">Add this to the email in your own words.</span>}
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
    </Card>
  );
}

/** A part most people don't need every time. */
function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="mt-4 rounded-xl border border-border bg-card px-4">
      <summary className="flex min-h-12 cursor-pointer items-center font-display text-lg">{title}</summary>
      <div className="pb-4">{children}</div>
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
  const connect = trpc.gmail.connect.useMutation({ onSuccess: ({ url }) => window.location.assign(url), onError });
  const finish = trpc.gmail.finish.useMutation({
    onSuccess: ({ email }) => toast.success(`Gmail connected: ${email}`),
    onError,
    onSettled: refresh,
  });
  const remove = trpc.applications.remove.useMutation({
    onSuccess: async () => {
      await utils.applications.list.invalidate();
      setLocation("/applications");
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
            templateId: "classic-ats-blue",
            sections: applyChanges(
              app.sections,
              app.changes.map(c => ({ ...c, accepted: form.accepted[c.id] ?? c.accepted })),
              data.skills.matched
            ),
            createdAt: new Date(app.createdAt),
            updatedAt: new Date(app.updatedAt),
          }
        : null,
    [data, form?.accepted]
  );
  const page = useMemo(() => {
    if (!resume) return { layout: null, blocked: null };
    try {
      return { layout: layoutCv(resume.sections), blocked: null };
    } catch (error) {
      if (!(error instanceof PdfError)) throw error;
      return { layout: null, blocked: error instanceof UnprintableError ? null : error.message };
    }
  }, [resume]);

  const download = async () => {
    if (!resume || !app) return;
    const filename = buildExportFilename({
      name: mergeContent(resume.sections).header?.name,
      targetRole: `${app.job.title} ${app.job.company}`,
      titleFallback: app.resumeTitle,
      ext: "pdf",
    });
    try {
      const kind = await downloadCvPdf(resume.sections, filename, exportRef.current);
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
      <Check className="mr-2 h-4 w-4" /> {label}
    </Button>
  );

  return (
    <DashboardLayout>
      <div className="max-w-3xl">
        <Link href="/applications" className="inline-flex h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All applications
        </Link>

        {!user && <SignInPrompt title="Your applications" body="Log in to see this application." />}
        {query.isLoading && user && <Skeleton className="h-64 rounded-xl" />}
        {query.isError && <p className="rounded-xl border border-border p-6 text-center text-sm">{query.error.message}</p>}

        {data && app && form && resume && (
          <>
            <h1 className="break-words font-display text-3xl leading-tight">{app.job.title}</h1>
            <p className="mt-1 text-muted-foreground">
              {[app.job.company, app.job.location].filter(Boolean).join(" · ")}
              {app.jobId && (
                <>
                  {" · "}
                  <Link href={`/jobs/${app.jobId}`} className="underline">
                    View listing
                  </Link>
                </>
              )}
            </p>

            <label className="mt-3 flex items-center gap-3 text-sm font-medium">
              Status
              <select
                className={selectClass}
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

            {step && (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-card p-4" role="status">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
                <p className="text-sm">
                  {step === "cv"
                    ? "Fitting your CV to this job and checking every change. This can take a minute."
                    : "Writing the email."}
                </p>
              </div>
            )}
            {problem && (
              <div className="mt-4 rounded-xl border border-border bg-card p-4 text-sm" role="alert">
                {problem}
                {/credit/i.test(problem) && (
                  <Link href="/dashboard/billing" className="ml-2 underline">
                    See Pro
                  </Link>
                )}
              </div>
            )}
            {!step && open && (!app.email || canFit) && (
              <div className="mt-4 rounded-xl border border-border bg-card p-4">
                <Button variant="accent" className="h-12 w-full sm:w-auto" onClick={prepare}>
                  <Sparkles className="mr-2 h-4 w-4" /> {app.email ? "Fit my CV to this job" : "Prepare my CV and email"}
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">
                  {!data.canDraft
                    ? "This job has too little description to tailor to, so your CV stays as it is."
                    : canFit
                      ? "Uses 1 credit."
                      : ""}
                </p>
              </div>
            )}

            <Card title="Your CV for this job">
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
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" className="h-11" onClick={download} disabled={!!page.blocked}>
                  <Download className="mr-2 h-4 w-4" /> Download PDF
                </Button>
                {page.layout && page.layout.doc.getNumberOfPages() > 1 && (
                  <Button variant="outline" className="h-11" aria-expanded={allPages} onClick={() => setAllPages(!allPages)}>
                    {allPages ? "Show first page only" : `Show all ${page.layout.doc.getNumberOfPages()} pages`}
                  </Button>
                )}
              </div>
              <div className="mt-3">
                {page.layout ? (
                  <CvPages layout={page.layout} only={allPages ? undefined : 1} />
                ) : page.blocked ? (
                  <p className="text-sm">{page.blocked}</p>
                ) : (
                  <div className="overflow-x-auto border border-border">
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
                  {app.changes.map(change => {
                    const on = form.accepted[change.id] ?? change.accepted;
                    return (
                      <div key={change.id} className="border-t border-border py-3">
                        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
                          <span className="min-w-0 break-words">{change.label}</span>
                          <span className="flex shrink-0 items-center gap-2 text-xs font-normal text-muted-foreground">
                            {on ? "Using new" : "Using yours"}
                            <Switch checked={on} onCheckedChange={v => edit({ accepted: { ...form.accepted, [change.id]: v } })} />
                          </span>
                        </label>
                        {(
                          [
                            ["Yours", change.before, !on],
                            ["New", change.after, on],
                          ] as const
                        ).map(([name, lines, used]) => (
                          <div key={name} className={`mt-2 rounded-lg border p-3 text-sm ${used ? "border-primary/40" : "border-border text-muted-foreground"}`}>
                            <p className="text-xs font-semibold">{name}</p>
                            {lines.map((line, i) => (
                              <p key={i} className="mt-1 break-words">{line}</p>
                            ))}
                          </div>
                        ))}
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
            </Card>

            <PostAsks text={app.job.description} />

            <Card title={mail?.to ? "Email your application" : "Apply"}>
              {sending.isLoading && <Skeleton className="mt-3 h-24 rounded-lg" />}
              {app.appliedAt && <p className="mt-2 text-sm font-medium">Applied on {when(app.appliedAt)}.</p>}
              {app.repliedAt && <p className="mt-1 text-sm font-medium">Reply marked on {when(app.repliedAt)}.</p>}

              {waiting.map(item => (
                <div key={item.id} className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-primary/40 p-3">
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
                <div className="mt-3 rounded-lg border border-border p-3 text-sm">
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
                    <label className="mt-3 flex items-start gap-3 rounded-lg border border-border p-3 text-sm">
                      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={mayWork} onChange={e => setMayWork(e.target.checked)} />
                      <span>The listing says: "{mail.workRule}" I am allowed to work there.</span>
                    </label>
                  )}
                  {open && app.email && real?.status !== "check" && (
                    <div className="mt-3 flex flex-col gap-2">
                      {canSend ? (
                        <>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="accent" className="h-12 w-full sm:w-auto sm:self-start" disabled={busy || mail.testOnly || unconfirmed}>
                                <Send className="mr-2 h-4 w-4" /> {send.isPending ? "Sending…" : "Send now"}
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
                          <Button
                            variant="accent"
                            className="h-12 w-full sm:w-auto sm:self-start"
                            disabled={connect.isPending}
                            onClick={async () => (await saved()) && connect.mutate({ returnTo: `/applications/${id}` })}
                          >
                            {mail.gmail.status === "expired" ? "Connect Gmail again" : "Connect Gmail to send"}
                          </Button>
                        ) : (
                          <p className="text-sm">Sending through Gmail isn't set up yet. Copy the email and send it yourself.</p>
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
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            className="h-11"
                            onClick={() => copy(`To: ${mail.to}\nSubject: ${form.subject}\n\n${form.body}`)}
                          >
                            <Copy className="mr-2 h-4 w-4" /> Copy email
                          </Button>
                          {markApplied("I sent it")}
                        </div>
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
                        <Button asChild variant="accent" className="h-11">
                          <a href={app.job.applyUrl} target="_blank" rel="noopener noreferrer" onClick={() => dirty && persist()}>
                            Open employer's site <ExternalLink className="ml-2 h-4 w-4" />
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
                          <Copy className="mr-2 h-4 w-4" /> Copy email
                        </Button>
                      </details>
                    )}
                  </>
                )
              )}
            </Card>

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
                  <Copy className="mr-2 h-4 w-4" /> Copy letter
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
                      <Copy className="mr-2 h-4 w-4" /> Copy answer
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
                          <Sparkles className="mr-2 h-4 w-4" /> Write again ({data.draftsLeft} left)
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

            <More title="Follow up and notes">
              <label className="flex flex-col gap-1 text-sm font-medium">
                Follow up on
                <span className="flex flex-wrap gap-2">
                  <Input
                    type="date"
                    className="h-11 w-auto"
                    value={form.followUpDate ?? ""}
                    onChange={e => edit({ followUpDate: e.target.value || null })}
                  />
                  <Button type="button" variant="outline" className="h-11" onClick={() => edit({ followUpDate: inDays(7) })}>
                    In 7 days
                  </Button>
                </span>
              </label>
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
                Interview date and time
                <Input type="datetime-local" className="h-11 w-auto" value={form.interviewAt ?? ""} onChange={e => edit({ interviewAt: e.target.value || null })} />
              </label>
              <p className="flex flex-wrap gap-x-5">
                <Link href="/interview" className="inline-flex h-11 items-center text-sm underline">
                  Practise the interview
                </Link>
                {app.jobId && (
                  <Link href={`/gaps?job=${app.jobId}`} className="inline-flex h-11 items-center text-sm underline">
                    Skills to build for this job
                  </Link>
                )}
              </p>
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
                How it ended
                <Textarea rows={2} maxLength={1000} className="font-normal" placeholder="Offer details, or why it didn't go ahead" value={form.outcomeNote} onChange={e => edit({ outcomeNote: e.target.value })} />
              </label>
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
                Notes
                <Textarea rows={4} maxLength={4000} className="font-normal" value={form.notes} onChange={e => edit({ notes: e.target.value })} />
              </label>
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-11"
                disabled={keepResume.isPending}
                onClick={async () => (await saved()) && keepResume.mutate({ id })}
              >
                Keep this version in My CV
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="mt-3 block h-11 text-destructive">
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
            </More>

            {dirty && (
              <div className="sticky bottom-20 z-10 mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-lg md:bottom-4">
                <span className="text-sm">Unsaved changes</span>
                <Button className="h-11" disabled={busy} onClick={() => persist()}>
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
