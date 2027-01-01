/**
 * One CV, finished: the page as it will download, what was reworded, and what to
 * check. An upload lands here and is written without any questions first.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import type { ParsedResume, Resume } from "@shared/types";
import { checkLayout } from "@shared/cvCheck";
import { layoutCv, PdfError, UnprintableError, type CvLayout } from "@shared/cvPdf";
import { cvQuestions } from "@shared/cvQuestions";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { useResumeUpload } from "@/_core/hooks/useResumeUpload";
import CvPages from "@/components/CvPages";
import DashboardLayout from "@/components/DashboardLayout";
import DesignPicker from "@/components/DesignPicker";
import ResumePreview from "@/components/ResumePreview";
import { clearEntryDraft, loadEntryDraft, saveEntryDraft } from "@/lib/entryDraft";
import { downloadCvPdf } from "@/lib/pdfExport";
import { buildResumeFromParsed } from "@/lib/resumeSections";
import UseCv from "@/components/UseCv";
import { ownWords } from "@shared/applications";
import { trpc } from "@/lib/trpc";
import { PageHead } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";

export default function CvView() {
  return (
    <DashboardLayout>
      <CvScreen />
    </DashboardLayout>
  );
}

const notice = "mt-6 flex flex-wrap items-center gap-3 rounded-lg bg-muted px-4 py-3";
const message = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

type Page = { layout: CvLayout | null; problems: string[]; blocked: string | null };

/** The PDF layout, or why the PDF can't be made. */
function usePage(resume: Resume | null): Page {
  return useMemo(() => {
    if (!resume) return { layout: null, problems: [], blocked: null };
    try {
      const layout = layoutCv(resume.sections, resume.templateId);
      return { layout, problems: checkLayout(resume.sections, layout).problems, blocked: null };
    } catch (error) {
      if (!(error instanceof PdfError)) throw error;
      return { layout: null, problems: [], blocked: error instanceof UnprintableError ? null : error.message };
    }
  }, [resume]);
}

function CvScreen() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(useSearch());
  const id = params.get("id");
  const fromDraft = params.get("from") === "draft";
  const wantsWrite = params.get("write") === "1";

  const storage = useResumeStorage();
  const utils = trpc.useUtils();
  const { parseText } = useResumeUpload();
  const createResume = trpc.resume.create.useMutation();
  const updateResume = trpc.resume.update.useMutation();
  const write = trpc.cv.write.useMutation();
  const choose = trpc.cv.choose.useMutation();
  const writing = trpc.cv.writing.useQuery({ resumeId: id ?? "none" }, { enabled: !!id && isAuthenticated });

  const [resume, setResume] = useState<Resume | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const draftStarted = useRef(false);
  const writeStarted = useRef<string | null>(null);

  // An upload from before sign-in, or one just made: save it and move to its own address.
  useEffect(() => {
    if (!fromDraft || draftStarted.current) return;
    draftStarted.current = true;
    void (async () => {
      const draft = loadEntryDraft();
      if (!draft) return setLocation("/cv", { replace: true });
      let parsed = draft.parsed as ParsedResume | undefined;
      if (!parsed && draft.rawText) {
        const read = await parseText(draft.rawText);
        if (!read) return setError("We couldn't read that text. Go back and try again.");
        parsed = read;
        saveEntryDraft({ ...draft, parsed });
      }
      if (!parsed) return setLocation("/cv", { replace: true });
      const built = buildResumeFromParsed(parsed, { isAuthenticated });
      if (!isAuthenticated) return setResume(built);
      try {
        const row = await createResume.mutateAsync({
          title: built.title,
          templateId: "classic-ats-blue",
          content: JSON.stringify({ sections: built.sections }),
        });
        clearEntryDraft();
        await utils.resume.list.invalidate();
        setLocation(`/cv/view?id=${row.id}&write=1`, { replace: true });
      } catch (e) {
        setResume(built);
        setError(message(e, "Your CV couldn't be saved. Try again."));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the upload
  }, [fromDraft]);

  useEffect(() => {
    if (!id) {
      if (!fromDraft) setLocation("/cv", { replace: true });
      return;
    }
    let current = true;
    setError(null);
    void storage.listResumes().then(list => {
      if (!current) return;
      const found = list.find(r => r.id === id) ?? null;
      setSavedIds(list.map(r => r.id));
      setResume(found);
      if (!found) setError("That CV wasn't found.");
    }).catch(() => {
      if (current) setError("Your CV didn't load. Check your connection and refresh the page.");
    });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- storage is rebuilt on every render
  }, [id, isAuthenticated, version]);

  const improve = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const result = await write.mutateAsync({ resumeId: id });
      await Promise.all([utils.resume.list.invalidate(), utils.cv.invalidate()]);
      setVersion(v => v + 1);
      setLocation(`/cv/view?id=${result.resumeId}`, { replace: true });
    } catch (e) {
      setError(message(e, "The writing didn't finish. Try again."));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- trpc helpers are stable
  }, [id]);

  useEffect(() => {
    if (!wantsWrite || !isAuthenticated || !id || !writing.isSuccess || writeStarted.current === id) return;
    writeStarted.current = id;
    void improve();
  }, [wantsWrite, isAuthenticated, id, writing.isSuccess, improve]);

  const page = usePage(resume);
  const questions = writing.data?.questions ?? (resume ? cvQuestions(resume.sections) : []);
  const written = writing.data && writing.data.resumeId === id ? writing.data : null;
  const copyId = writing.data && writing.data.resumeId !== id && savedIds.includes(writing.data.resumeId) ? writing.data.resumeId : null;

  const download = async () => {
    if (!resume) return;
    const name = resume.sections.find(s => s.type === "header")?.content.header?.name ?? "";
    const file = `${name.replace(/[^A-Za-z0-9\u00C0-\u00FF]+/g, "-").replace(/^-+|-+$/g, "") || "My"}-CV.pdf`;
    try {
      const kind = await downloadCvPdf(resume.sections, resume.templateId, file, fallbackRef.current);
      if (kind === "picture") {
        toast.warning("Your CV has letters our PDF fonts can't draw, so it was saved as a picture. Some employer systems can't read that.");
      }
    } catch (e) {
      toast.error(message(e, "The PDF couldn't be made."));
    }
  };

  /** Only the look changes, so the words and their history are left alone. */
  const redesign = async (templateId: string) => {
    if (!resume) return;
    const before = resume;
    const next = { ...resume, templateId };
    setResume(next);
    // A CV that isn't saved yet keeps the choice until it is.
    if (!id) return;
    try {
      if (isAuthenticated) {
        await updateResume.mutateAsync({ id, templateId });
        await utils.resume.list.invalidate();
      } else {
        await storage.saveResume(next);
      }
    } catch (e) {
      setResume(before);
      toast.error(message(e, "The design didn't save. Try again."));
    }
  };

  const edit = async () => {
    if (!resume) return;
    if (fromDraft && !isAuthenticated) {
      try {
        await storage.saveResume(resume);
      } catch {
        return toast.error("You already have 3 CVs saved on this device. Sign in to keep more.");
      }
      clearEntryDraft();
    }
    setLocation(`/dashboard/builder/edit?id=${encodeURIComponent(resume.id)}`);
  };

  const keep = async (changeId: string, accepted: boolean, line: number) => {
    if (!written) return;
    try {
      await choose.mutateAsync({ writingId: written.id, changeId, accepted, line });
      await Promise.all([utils.cv.invalidate(), utils.resume.list.invalidate()]);
      setVersion(v => v + 1);
    } catch (e) {
      toast.error(message(e, "That didn't save."));
    }
  };

  if (!resume) {
    return (
      <div className="mx-auto w-full max-w-lg py-16 text-center">
        <h1 className="sr-only">Your CV</h1>
        {error ? (
          <>
            <p className="text-sm" role="alert">{error}</p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/cv">Back to my CVs</Link>
            </Button>
          </>
        ) : (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Opening your CV
          </p>
        )}
      </div>
    );
  }

  const hasNotes = questions.length > 0 || page.problems.length > 0 || !!written;

  return (
    <>
      <Link href="/cv" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground no-underline hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> My CV
      </Link>
      <PageHead
        title={<span className="break-words">{resume.title}</span>}
        intro="This is exactly what downloads."
        actions={
          <>
            <Button className="flex-1" onClick={download} disabled={!!page.blocked}>Download PDF</Button>
            <Button variant="outline" className="flex-1" onClick={edit}>Edit</Button>
            <DesignPicker
              className="flex-1"
              sections={resume.sections}
              templateId={resume.templateId}
              onChange={redesign}
              disabled={updateResume.isPending || write.isPending}
            />
            {isAuthenticated && !written && !copyId && !write.isPending && (
              <Button variant="outline" className="flex-1" onClick={improve}>Improve the wording</Button>
            )}
          </>
        }
      />

      {write.isPending && (
        <div className={notice} role="status">
          <Loader2 className="size-5 shrink-0 animate-spin text-primary" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            Improving the wording and checking it against what you wrote. This usually takes under a minute. Your own CV stays as it is.
          </p>
        </div>
      )}
      {error && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-lg bg-destructive-soft px-4 py-3" role="alert">
          <p className="min-w-0 flex-1 text-sm">{error}</p>
          {isAuthenticated && id && (
            <Button variant="outline" onClick={improve} disabled={write.isPending}>Try again</Button>
          )}
        </div>
      )}
      {isAuthenticated && id && !write.isPending && <UseCv resumeId={id} className={`${notice} justify-between`} />}
      {copyId && (
        <div className={notice}>
          <p className="min-w-0 flex-1 text-sm">A version with improved wording is ready.</p>
          <Button asChild variant="outline"><Link href={`/cv/view?id=${copyId}`}>Open it</Link></Button>
        </div>
      )}
      {!isAuthenticated && (
        <div className={notice}>
          <p className="min-w-0 flex-1 basis-56 text-sm">Sign in and we improve the wording, keeping your facts as they are.</p>
          <Button asChild variant="outline">
            <Link href={`/login?redirect=${encodeURIComponent(fromDraft ? "/cv/view?from=draft" : `/cv/view?id=${id}`)}&convert=true`}>
              Sign in to improve it
            </Link>
          </Button>
        </div>
      )}
      {hasNotes && (
        <button
          type="button"
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-primary underline lg:hidden"
          onClick={() => document.getElementById("cv-notes")?.scrollIntoView({ behavior: "smooth" })}
        >
          See what to check
        </button>
      )}

      {/* The checks come first on a wide screen and after the page on a phone. */}
      <div className={`mt-4 grid items-start gap-8 lg:mt-8 ${hasNotes ? "lg:grid-cols-[320px_minmax(0,1fr)]" : ""}`}>
        <section aria-label="Preview of your CV" className="min-w-0 rounded-xl bg-muted p-3 sm:p-8 lg:order-2">
          <div key={resume.templateId} className="hx-swap mx-auto max-w-[720px]">
            {page.layout ? (
              <CvPages layout={page.layout} />
            ) : page.blocked ? (
              <p className="text-sm">{page.blocked}</p>
            ) : (
              <div className="overflow-x-auto">
                <ResumePreview resume={resume} contentRef={fallbackRef} placeholders={false} />
              </div>
            )}
          </div>
        </section>

        <aside id="cv-notes" className={`scroll-mt-4 space-y-8 lg:order-1 ${hasNotes ? "" : "hidden"}`}>
          {(questions.length > 0 || page.problems.length > 0) && (
            <section>
              <h2 className="type-title">Please check</h2>
              <ul className="mt-3 list-none divide-y divide-border border-y border-border text-sm">
                {[...page.problems, ...questions].map(text => (
                  <li key={text} className="py-3">{text}</li>
                ))}
              </ul>
            </section>
          )}

          {written && (
            <section>
              <h2 className="type-title">What was reworded</h2>
              {!written.reviewed && (
                <p className="mt-2 rounded-lg bg-warning-soft px-3 py-2 text-sm">The second check didn't run. Read these before you send the CV.</p>
              )}
              {!written.changes.length && <p className="mt-2 text-sm text-muted-foreground">Your wording was already clear.</p>}
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {written.changes.map(change => (
                  <li key={change.id} className="py-3">
                    <p className="text-sm font-medium">{change.label}</p>
                    {change.after.map((line, i) => {
                      if (line === change.before[i]) return null;
                      const mine = ownWords(change, i);
                      return (
                        <div key={i} className="mt-2">
                        <dl className="overflow-hidden rounded-lg border border-border text-sm">
                          {change.before[i] && (
                            <div className="px-3 py-2.5">
                              <dt className="text-muted-foreground">You wrote{mine ? ", used in this CV" : ""}</dt>
                              <dd className="mt-1 break-words">{change.before[i]}</dd>
                            </div>
                          )}
                          <div className={mine ? "bg-muted px-3 py-2.5" : "bg-primary-soft px-3 py-2.5"}>
                            <dt className={mine ? "text-muted-foreground" : "font-medium text-primary-dark"}>
                              New wording{mine ? ", not used" : ", used in this CV"}
                            </dt>
                            <dd className="mt-1 break-words">{line}</dd>
                          </div>
                        </dl>
                        <Button variant="ghost" className="h-11 px-0 text-primary underline" disabled={choose.isPending} onClick={() => keep(change.id, mine, i)}>
                          {mine ? "Use the new wording" : "Undo, use my words"}
                        </Button>
                        </div>
                      );
                    })}
                  </li>
                ))}
              </ul>
              <Link href={`/cv/view?id=${written.sourceResumeId}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">
                Open your original
              </Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
