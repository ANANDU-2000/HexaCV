import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { toast } from "sonner";
import { CheckCircle2, CircleDashed, FilePlus2, Pencil, Printer, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
import AnalyzerPanel from "@/components/AnalyzerPanel";
import ATSScanner from "@/components/ATSScanner";
import CoverLetterPanel from "@/components/CoverLetterPanel";
import { CvPdf } from "@/components/CvPdf";
import CvPages from "@/components/CvPages";
import UseCv from "@/components/UseCv";
import DashboardLayout from "@/components/DashboardLayout";
import JDAnalyzerPanel from "@/components/JDAnalyzerPanel";
import { SignInPrompt } from "@/components/jobs/parts";
import ParseLoader from "@/components/ParseLoader";
import ResumeJobMatcherPanel from "@/components/ResumeJobMatcherPanel";
import ResumeOptimizerPanel from "@/components/ResumeOptimizerPanel";
import { createDraftId, saveEntryDraft } from "@/lib/entryDraft";
import { cvParts } from "@/lib/cvParts";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Confirm } from "@/shared/ui/confirm";
import { TailorArt } from "@/shared/ui/Illustrations";
import { checkLayout } from "@shared/cvCheck";
import { layoutCv } from "@shared/cvPdf";
import type { Resume } from "@shared/types";

const GUEST_DRAFT_CAP = 3;
const GUEST_BANNER_AT = 2;

const CV_TOOL_IDS = ["matcher", "ats", "analyzer", "jd-analyzer", "optimizer", "cover-letter"] as const;
type CvToolId = (typeof CV_TOOL_IDS)[number];

/** The order the work goes in: write it, fit it to a job, then check it before it is sent. */
const STAGES: { id: "edit" | "tailor" | "review"; label: string; note: string; tools: CvToolId[] }[] = [
  { id: "edit", label: "Edit", note: "Write and keep your CVs", tools: [] },
  { id: "tailor", label: "Tailor", note: "Fit one to a job", tools: ["matcher", "jd-analyzer", "optimizer", "cover-letter"] },
  { id: "review", label: "Review", note: "Check it before you send", tools: ["analyzer", "ats"] },
];

const CV_TOOLS: Record<CvToolId, { label: string; title: string; detail: string }> = {
  matcher: { label: "Match to a job", title: "Match a CV to a job", detail: "What the job asks for, and what your CV shows." },
  "jd-analyzer": { label: "Read a job", title: "Read a job description", detail: "The skills and duties a listing really asks for." },
  optimizer: { label: "Improve wording", title: "Improve a CV for a job", detail: "Suggested lines beside your own. You choose." },
  "cover-letter": { label: "Cover letter", title: "Cover letter", detail: "A draft from your CV for one job." },
  analyzer: { label: "CV review", title: "CV review", detail: "Named checks on each part, and what to fix first." },
  ats: { label: "Keyword check", title: "ATS keyword check", detail: "A job's keywords, found or missing in your CV." },
};

const tabClass = (active: boolean) =>
  cn(
    "relative inline-flex h-11 shrink-0 items-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"
  );

const formatDate = (value?: string | Date | null) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "Recently";

/** The CV as it prints, what is filled in, and whether it fits the page. */
function LivePreview({ resume, onOpen }: { resume: Resume; onOpen: (id: string) => void }) {
  const { layout, check } = useMemo(() => {
    try {
      const layout = layoutCv(resume.sections, resume.templateId);
      return { layout, check: checkLayout(resume.sections, layout) };
    } catch {
      return { layout: null, check: null };
    }
  }, [resume]);
  const parts = useMemo(() => cvParts(resume.sections ?? []), [resume]);
  const filled = parts.filter(part => part.filled).length;

  return (
    <aside aria-label="Selected CV" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="truncate font-semibold">{resume.title || "Untitled CV"}</h2>
          <p className="text-sm text-muted-foreground">Updated {formatDate(resume.updatedAt)}</p>
        </div>
        <div className="flex gap-2">
          <CvPdf resume={resume} />
          <Button onClick={() => onOpen(resume.id)} className="h-11 shrink-0">
            <Pencil aria-hidden /> Open CV
          </Button>
        </div>
      </div>
      <UseCv resumeId={resume.id} className="border-b border-border px-5 py-3" />
      <div className="grid gap-px bg-border sm:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="bg-muted p-5">
          <div className="overflow-hidden rounded-md bg-white shadow-[var(--shadow-float)]">
            {layout ? (
              <div className="mx-auto max-h-[480px] max-w-[380px] overflow-hidden p-3">
                <CvPages layout={layout} only={1} />
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-neutral-600">Open this CV to finish filling in its sections.</p>
            )}
          </div>
        </div>
        <div className="space-y-5 bg-card p-5 text-sm">
          <section>
            <h3 className="font-semibold">
              {filled} of {parts.length} parts filled in
            </h3>
            <ul className="mt-2 space-y-1.5">
              {parts.map(part => {
                const Icon = part.filled ? CheckCircle2 : CircleDashed;
                return (
                  <li key={part.name} className={cn("flex items-center gap-2", !part.filled && "text-muted-foreground")}>
                    <Icon className={cn("size-4 shrink-0", part.filled && "text-primary")} aria-hidden />
                    {part.name}
                    {!part.filled && <span className="ml-auto">Missing</span>}
                  </li>
                );
              })}
            </ul>
          </section>
          {check && (
            <section className="border-t border-border pt-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <Printer className="size-4" aria-hidden /> {check.pages} {check.pages === 1 ? "page" : "pages"}
              </h3>
              {check.problems.length ? (
                <ul className="mt-1.5 space-y-1 text-warning">
                  {check.problems.map(problem => (
                    <li key={problem} className="break-words">{problem}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-muted-foreground">Everything fits, and nothing you wrote is left out of the PDF.</p>
              )}
            </section>
          )}
        </div>
      </div>
    </aside>
  );
}

function StepList({ title, tools, onOpen }: { title: string; tools: CvToolId[]; onOpen: (tool: CvToolId) => void }) {
  return (
    <div>
      <h3 className="text-sm text-muted-foreground">{title}</h3>
      <ul className="mt-1">
        {tools.map(id => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen(id)}
              className="group -mx-3 block w-[calc(100%+1.5rem)] rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="block text-sm font-semibold group-hover:text-primary">{CV_TOOLS[id].label}</span>
              <span className="block text-sm text-muted-foreground">{CV_TOOLS[id].detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The layout waits for sign-in to settle, so the list loads from the right place. */
export default function CvStudio() {
  return (
    <DashboardLayout>
      <CvList />
    </DashboardLayout>
  );
}

function CvList() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const storage = useResumeStorage();

  const askedTool = new URLSearchParams(search).get("tool");
  const activeTool = CV_TOOL_IDS.includes(askedTool as CvToolId) ? (askedTool as CvToolId) : null;
  const setTool = (tool: CvToolId | null) => setLocation(tool ? `/cv?tool=${tool}` : "/cv");

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await storage.listResumes();
      setResumes(list);
      setSelectedResumeId(prev => (prev && list.some(r => r.id === prev) ? prev : list[0]?.id ?? null));
    } catch {
      toast.error("Could not load resumes. Try again.");
    } finally {
      setLoading(false);
    }
  }, [storage]);

  useEffect(() => {
    document.title = activeTool
      ? `${CV_TOOLS[activeTool].title} | HexaCV`
      : "My CV | HexaCV";
  }, [activeTool]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount; refresh after mutations
  }, []);

  const inUse = trpc.cv.state.useQuery(undefined, { enabled: isAuthenticated }).data?.current?.id;
  const activeResume = resumes.find(r => r.id === selectedResumeId) ?? resumes[0] ?? null;
  const guestDraftCount = !isAuthenticated ? resumes.length : 0;
  const showGuestBanner = !isAuthenticated && guestDraftCount >= GUEST_BANNER_AT;

  const handleOpen = (id: string) => setLocation(`/cv/view?id=${encodeURIComponent(id)}`);
  const handleNewResume = () => setLocation("/builder/target");

  const fileInput = useRef<HTMLInputElement>(null);
  const { parseFile, parsing, phase, error: uploadError } = useResumeUpload();
  const upload = async (file: File) => {
    const parsed = await parseFile(file);
    if (!parsed) return;
    saveEntryDraft({ id: createDraftId(), source: "upload", filename: file.name, parsed, createdAt: new Date().toISOString() });
    setLocation("/onboarding");
  };

  const removeCv = async (id: string) => {
    const title = resumes.find(r => r.id === id)?.title || "Your CV";
    try {
      await storage.deleteResume(id);
      await refresh();
      toast.success(`“${title}” removed`, {
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              await storage.restoreResume(id);
              await refresh();
              toast.success("Resume restored");
            } catch {
              toast.error("Could not restore. Try again.");
            }
          },
        },
        duration: 8000,
      });
    } catch {
      toast.error("Could not delete. Try again.");
    }
  };

  const activeMeta = activeTool ? CV_TOOLS[activeTool] : null;
  const stage = STAGES.find(s => activeTool && s.tools.includes(activeTool)) ?? STAGES[0];

  return (
    <div className="flex w-full flex-col gap-5 pb-6 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="type-page">My CV</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={parsing}>
            <Upload className="h-4 w-4" aria-hidden /> Upload
          </Button>
          <Button onClick={handleNewResume}>
            <FilePlus2 className="h-4 w-4" aria-hidden /> New CV
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={RESUME_FILE_ACCEPT}
            className="hidden"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </div>
      </div>

      <nav aria-label="CV steps">
        <ol className="grid grid-cols-3 overflow-hidden rounded-xl border border-border bg-card">
          {STAGES.map((item, i) => {
            const active = item.id === stage.id;
            return (
              <li key={item.id} className="border-l border-border first:border-l-0">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => setTool(item.tools[0] ?? null)}
                  className={cn(
                    "flex min-h-14 w-full items-center justify-center gap-3 px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:justify-start sm:px-5",
                    active ? "bg-primary-soft text-primary-dark" : "hover:bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "hidden size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums sm:grid",
                      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <span className="text-left">
                    <span className="block font-semibold">{item.label}</span>
                    <span className={cn("hidden text-sm md:block", !active && "text-muted-foreground")}>{item.note}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {stage.tools.length > 0 && (
          <ul aria-label={`${stage.label} tools`} className="mt-2 flex gap-6 overflow-x-auto border-b border-border">
            {stage.tools.map(id => (
              <li key={id} className="shrink-0">
                <button type="button" aria-current={id === activeTool ? "page" : undefined} onClick={() => setTool(id)} className={tabClass(id === activeTool)}>
                  {CV_TOOLS[id].label}
                </button>
              </li>
            ))}
            {stage.id === "review" && (
              <li className="shrink-0">
                <Link href="/cv/versions" className={cn(tabClass(false), "no-underline")}>
                  Compare versions
                </Link>
              </li>
            )}
          </ul>
        )}
      </nav>

      {uploadError && (
        <p className="text-sm text-destructive" role="alert">
          {uploadError}
        </p>
      )}
      <ParseLoader open={parsing} phase={phase} />

      {showGuestBanner && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-sm"
          role="status"
        >
          <p className="text-foreground">
            <span className="font-medium text-warning">Guest drafts stay on this device ({guestDraftCount}/{GUEST_DRAFT_CAP}).</span>{" "}
            <span className="text-muted-foreground">Sign in to sync them safely.</span>
          </p>
          <Button size="sm" onClick={() => setLocation("/login?convert=true")}>
            Sign in to keep drafts
          </Button>
        </div>
      )}

      {/* Tool tab view — active CV stays auto-bound */}
      {activeMeta ? (
        <div className="space-y-4">
          {!user ? (
            <SignInPrompt
              title={`Sign in to use ${activeMeta.title}`}
              body="Use your saved CV with HexaCV's grounded checking and writing tools."
            />
          ) : activeTool === "matcher" ? (
            <ResumeJobMatcherPanel resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : activeTool === "ats" ? (
            <ATSScanner resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : activeTool === "analyzer" ? (
            <AnalyzerPanel resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : activeTool === "jd-analyzer" ? (
            <JDAnalyzerPanel />
          ) : activeTool === "optimizer" ? (
            <ResumeOptimizerPanel resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : (
            <CoverLetterPanel resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          )}
        </div>
      ) : loading ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
          <div className="h-[460px] animate-pulse rounded-xl bg-muted" />
        </div>
      ) : resumes.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <TailorArt className="mx-auto" />
          <h2 className="type-title mt-4">No CV yet</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            Upload your PDF, Word or text resume, or write one here. Every tailored application starts from it.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={parsing}>
              <Upload className="h-4 w-4" aria-hidden /> Upload a CV
            </Button>
            <Button onClick={handleNewResume}>
              <FilePlus2 className="h-4 w-4" aria-hidden /> New CV
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="space-y-8">
            <section aria-labelledby="cv-library-heading">
              <div className="flex items-center justify-between gap-2">
                <h2 id="cv-library-heading" className="type-title">
                  Saved CVs
                </h2>
                <Link href="/cv/versions" className="inline-flex h-11 items-center text-sm font-medium text-primary hover:underline">
                  Compare versions
                </Link>
              </div>
              <ul className="mt-1 space-y-2">
                {resumes.map(resume => {
                  const selected = resume.id === activeResume?.id;
                  const name = resume.title || "Untitled CV";
                  return (
                    <li
                      key={resume.id}
                      className={cn(
                        "flex items-center gap-1 rounded-xl border pr-1.5 transition-colors",
                        selected ? "border-primary bg-highlight-wash" : "border-border bg-card hover:border-input"
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSelectedResumeId(resume.id)}
                        className="min-h-14 min-w-0 flex-1 rounded-xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="block truncate font-medium">{name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {resume.id === inUse && <b className="font-semibold text-primary">In use. </b>}Updated {formatDate(resume.updatedAt)}
                        </span>
                      </button>
                      <Button variant="ghost" size="icon-lg" onClick={() => handleOpen(resume.id)} aria-label={`Edit ${name}`}>
                        <Pencil aria-hidden />
                      </Button>
                      <Confirm
                        title="Remove this CV?"
                        text={<>“{name}” will leave your list. You can undo it from the message that follows.</>}
                        action="Remove"
                        onConfirm={() => void removeCv(resume.id)}
                      >
                        <Button variant="ghost" size="icon-lg" aria-label={`Delete ${name}`} className="text-muted-foreground hover:text-destructive">
                          <Trash2 aria-hidden />
                        </Button>
                      </Confirm>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section aria-labelledby="cv-next-heading">
              <h2 id="cv-next-heading" className="type-title">
                Next for this CV
              </h2>
              <div className="mt-3 space-y-5">
                <StepList title="Tailor it to a job" tools={STAGES[1].tools} onOpen={setTool} />
                <StepList title="Review before you send" tools={STAGES[2].tools} onOpen={setTool} />
              </div>
            </section>
          </div>

          {activeResume && <LivePreview resume={activeResume} onOpen={handleOpen} />}
        </div>
      )}
    </div>
  );
}
