/** One application: tailor, check what changed, send it yourself, then track it. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import ResumePreview from "@/components/ResumePreview";
import { Chip, SignInPrompt, selectClass } from "@/components/jobs/parts";
import { buildExportFilename } from "@/lib/exportFilename";
import { exportResumeToPDF } from "@/lib/pdfExport";
import { track } from "@/lib/analytics";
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
import type { Resume } from "@shared/types";
import { ArrowLeft, Copy, Download, ExternalLink, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link, useLocation, useParams } from "wouter";

type Form = {
  accepted: Record<string, boolean>;
  coverLetter: string;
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

export default function ApplicationPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  // Refetching on focus would overwrite what's being typed.
  const query = trpc.applications.get.useQuery({ id }, { enabled: !!user, retry: false, refetchOnWindowFocus: false });
  const data = query.data;
  const app = data?.application;

  const [form, setForm] = useState<Form | null>(null);
  const [dirty, setDirty] = useState(false);
  const [questions, setQuestions] = useState(DEFAULT_QUESTIONS.join("\n"));
  const [preview, setPreview] = useState(0);
  const exportRef = useRef<HTMLDivElement>(null);
  const previewBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!app) return;
    document.title = `${app.job.title} at ${app.job.company} | HexaCV`;
    setForm({
      accepted: Object.fromEntries(app.changes.map(c => [c.id, c.accepted])),
      coverLetter: app.coverLetter,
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
  const save = trpc.applications.save.useMutation({
    onSuccess: saved => {
      if (saved.application.status === "applied" && app && app.status !== "applied") track("application_applied");
      utils.applications.get.setData({ id }, saved);
      return utils.applications.list.invalidate();
    },
    onError,
  });
  const draft = trpc.applications.draft.useMutation({
    onSuccess: saved => {
      utils.applications.get.setData({ id }, saved);
      utils.applications.list.invalidate();
      utils.credits.getBalance.invalidate();
      toast.success("Draft ready. Check every line before you send it.");
    },
    onError: error => {
      if (error.data?.code !== "PAYMENT_REQUIRED") return onError(error);
      toast.error(error.message, {
        action: { label: "See Pro", onClick: () => setLocation("/dashboard/billing") },
      });
    },
  });
  const remove = trpc.applications.remove.useMutation({
    onSuccess: async () => {
      await utils.applications.list.invalidate();
      setLocation("/applications");
    },
    onError,
  });

  const keepResume = trpc.applications.saveAsResume.useMutation({
    onSuccess: () => {
      toast.success("Saved to your resume versions.", { action: { label: "Open", onClick: () => setLocation("/cv/versions") } });
      return utils.resume.list.invalidate();
    },
    onError,
  });

  const pdf = trpc.applications.pdf.useMutation({
    onSuccess: ({ name, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      URL.revokeObjectURL(url);
    },
    onError,
  });

  const edit = (patch: Partial<Form>) => {
    setForm(current => (current ? { ...current, ...patch } : current));
    setDirty(true);
  };
  // Failures are shown by the mutation itself.
  const persist = (extra: Partial<Form> = {}) => form && save.mutate({ id, ...form, ...extra });

  const runDraft = async () => {
    try {
      if (dirty && form) await save.mutateAsync({ id, ...form });
    } catch {
      return; // the save error is already on screen
    }
    draft.mutate({
      id,
      questions: questions
        .split("\n")
        .map(q => q.trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, MAX_QUESTIONS),
    });
  };

  const resume: Resume | null =
    app && form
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
      : null;

  const download = async () => {
    if (!exportRef.current || !resume || !app) return;
    const filename = buildExportFilename({
      name: mergeContent(resume.sections).header?.name,
      targetRole: `${app.job.title} ${app.job.company}`,
      titleFallback: app.resumeTitle,
      ext: "pdf",
    });
    try {
      await exportResumeToPDF(exportRef.current, filename);
      toast.success(`Downloaded ${filename}`);
    } catch (error) {
      console.error(error);
      toast.error("Couldn't make the PDF. Try again.");
    }
  };

  // A4 is 794px wide; shrink it to the card so it doesn't scroll sideways.
  const togglePreview = () =>
    setPreview(preview ? 0 : Math.min(100, Math.floor(((previewBox.current?.clientWidth ?? 640) / 794) * 100)));

  const busy = save.isPending || draft.isPending;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl">
        <Link href="/applications" className="inline-flex h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All applications
        </Link>

        {!user && <SignInPrompt title="Your applications" body="Log in to see this application." />}
        {query.isLoading && user && <Skeleton className="h-64 rounded-xl" />}
        {query.isError && <p className="rounded-xl border border-border p-6 text-center text-sm">{query.error.message}</p>}

        {data && app && form && resume && (
          <>
            <h1 className="font-display text-3xl leading-tight">{app.job.title}</h1>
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

            <label className="mt-4 flex items-center gap-3 text-sm font-medium">
              Status
              <select className={selectClass} value={form.status} onChange={e => edit({ status: e.target.value as ApplicationStatus })}>
                {APPLICATION_STATUSES.map(status => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>

            <Card title="Your resume and this job">
              <p className="mt-1 text-sm text-muted-foreground">Starting from “{app.resumeTitle}”.</p>
              {data.skills.matched.length + data.skills.missing.length > 0 ? (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {data.skills.matched.map(skill => (
                      <Chip key={skill} tone="have">{skill}</Chip>
                    ))}
                    {data.skills.missing.map(skill => (
                      <Chip key={skill} tone="missing">{skill}</Chip>
                    ))}
                  </div>
                  {data.skills.missing.length > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Dashed skills are in the listing but not in this resume. Add one only if you really have it.
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm">We couldn't pick out named skills in this job.</p>
              )}
            </Card>

            <Card title="Tailor with AI">
              {!data.canDraft ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  This job has too little description to tailor to. You can still track it.
                </p>
              ) : data.draftsLeft === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">You've used all the drafts for this application.</p>
              ) : (
                <>
                  <label className="mt-2 flex flex-col gap-1 text-sm">
                    Questions on the application form, one per line (up to {MAX_QUESTIONS})
                    <Textarea rows={3} value={questions} onChange={e => setQuestions(e.target.value)} />
                  </label>
                  {app.draftedAt ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" className="mt-3 h-11" disabled={busy}>
                          <Sparkles className="mr-2 h-4 w-4" />
                          {draft.isPending ? "Writing…" : `Draft again (${data.draftsLeft} left)`}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Draft again?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This replaces the resume changes, cover letter and answers, including your edits.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep what I have</AlertDialogCancel>
                          <AlertDialogAction onClick={runDraft}>Draft again</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <>
                      <Button className="mt-3 h-12 w-full sm:w-auto" disabled={busy} onClick={runDraft}>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {draft.isPending ? "Writing your draft…" : "Draft with AI"}
                      </Button>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Uses 1 credit, which covers {data.draftsLeft} drafts of this application.
                      </p>
                    </>
                  )}
                </>
              )}
            </Card>

            {app.draftedAt && (
              <Card title="Check the resume changes">
                {app.changes.length === 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No change passed our checks, so your resume stays as it is.
                  </p>
                )}
                {app.changes.map(change => {
                  const on = form.accepted[change.id] ?? change.accepted;
                  return (
                    <div key={change.id} className="mt-3 border-t border-border pt-3 first-of-type:border-t-0">
                      <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
                        <span>{change.label}</span>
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
              </Card>
            )}

            {app.draftedAt && (
              <>
                <Card title="Cover letter">
                  <Textarea
                    aria-label="Cover letter"
                    className="mt-3"
                    rows={10}
                    maxLength={6000}
                    value={form.coverLetter}
                    placeholder="We couldn't write one this time. Write your own here."
                    onChange={e => edit({ coverLetter: e.target.value })}
                  />
                  <Button variant="outline" className="mt-3 h-11" disabled={!form.coverLetter} onClick={() => copy(form.coverLetter)}>
                    <Copy className="mr-2 h-4 w-4" /> Copy letter
                  </Button>
                </Card>

                {form.answers.length > 0 && (
                  <Card title="Form answers">
                    {form.answers.map((item, i) => (
                      <div key={i} className="mt-3">
                        <label className="flex flex-col gap-1 text-sm font-medium">
                          {item.question}
                          <Textarea
                            rows={4}
                            maxLength={2000}
                            className="font-normal"
                            value={item.answer}
                            placeholder="Your resume doesn't answer this. Write it yourself."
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
                  </Card>
                )}
              </>
            )}

            {app.email && (
              <Card title="The email">
                {app.delivery && (
                  <p className="mt-1 text-sm font-medium">
                    {app.delivery.test ? "Test, to your own inbox. " : `To ${app.delivery.to}. `}
                    {app.delivery.status === "sent"
                      ? `Sent ${new Date(app.delivery.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. Gmail message ID ${app.delivery.messageId}.`
                      : app.delivery.status === "scheduled"
                        ? "Waiting to be sent."
                        : app.delivery.status === "cancelled"
                          ? "Cancelled."
                          : "Not confirmed as sent."}
                  </p>
                )}
                <p className="mt-2 text-sm font-medium">{app.email.subject}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{app.email.body}</p>
                <Link href="/auto-apply" className="mt-2 inline-flex min-h-11 items-center text-sm underline">
                  Manage it in Auto Apply
                </Link>
              </Card>
            )}

            <Card title="Send it">
              <p className="mt-1 text-sm text-muted-foreground">
                Apply on the employer's page here. Emails go out only through Auto Apply, after you switch it on.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button variant="outline" className="h-11" onClick={download}>
                  <Download className="mr-2 h-4 w-4" /> Download resume PDF
                </Button>
                <Button variant="outline" className="h-11" aria-expanded={!!preview} onClick={togglePreview}>
                  {preview ? "Hide preview" : "Preview resume"}
                </Button>
                {form.status === "draft" && (
                  <Button variant="outline" className="h-11" disabled={busy} onClick={() => persist({ status: "ready" })}>
                    Save as ready
                  </Button>
                )}
                {app.job.applyUrl && (
                  <Button asChild className="h-11">
                    <a
                      href={app.job.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => dirty && persist()}
                    >
                      Open application page <ExternalLink className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                )}
                {!app.appliedAt && (
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={busy}
                    onClick={() => persist({ status: "applied" })}
                  >
                    I've applied
                  </Button>
                )}
              </div>
              <div ref={previewBox} className="mt-3">
                {!!preview && (
                  <div className="flex justify-center border border-border">
                    <ResumePreview resume={resume} zoom={preview} contentId="application-preview" pageOnly placeholders={false} />
                  </div>
                )}
              </div>
              {/* Full-size copy the PDF is made from. */}
              <div className="hidden" aria-hidden>
                <ResumePreview resume={resume} contentRef={exportRef} contentId="application-export" pageOnly placeholders={false} />
              </div>
            </Card>

            <Card title="Keep track">
              {app.appliedAt && (
                <p className="mt-1 text-sm">
                  Applied on {new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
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
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
                How it ended
                <Textarea rows={2} maxLength={1000} className="font-normal" placeholder="Offer details, or why it didn't go ahead" value={form.outcomeNote} onChange={e => edit({ outcomeNote: e.target.value })} />
              </label>
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-11"
                disabled={keepResume.isPending}
                onClick={async () => {
                  try {
                    if (dirty) await save.mutateAsync({ id, ...form });
                  } catch {
                    return; // the save error is already on screen
                  }
                  keepResume.mutate({ id });
                }}
              >
                Save this CV as a resume version
              </Button>
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-11 sm:ml-2"
                disabled={pdf.isPending}
                onClick={async () => {
                  try {
                    if (dirty) await save.mutateAsync({ id, ...form });
                  } catch {
                    return; // the save error is already on screen
                  }
                  pdf.mutate({ id });
                }}
              >
                Download this CV (PDF)
              </Button>
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
                Notes
                <Textarea rows={4} maxLength={4000} className="font-normal" value={form.notes} onChange={e => edit({ notes: e.target.value })} />
              </label>
            </Card>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="mt-4 h-11 text-destructive">
                  Delete application
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this application?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Its cover letter, answers and notes are removed for good. Your resume stays.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate({ id })}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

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
