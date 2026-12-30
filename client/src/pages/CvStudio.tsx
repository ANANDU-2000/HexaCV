import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { toast } from "sonner";
import { ExternalLink, FilePlus2, Loader2, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
import AnalyzerPanel from "@/components/AnalyzerPanel";
import ATSScanner from "@/components/ATSScanner";
import CoverLetterPanel from "@/components/CoverLetterPanel";
import CvPages from "@/components/CvPages";
import DashboardLayout from "@/components/DashboardLayout";
import JDAnalyzerPanel from "@/components/JDAnalyzerPanel";
import { SignInPrompt } from "@/components/jobs/parts";
import ParseLoader from "@/components/ParseLoader";
import ResumeJobMatcherPanel from "@/components/ResumeJobMatcherPanel";
import ResumeOptimizerPanel from "@/components/ResumeOptimizerPanel";
import { createDraftId, saveEntryDraft } from "@/lib/entryDraft";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { layoutCv } from "@shared/cvPdf";
import type { Resume } from "@shared/types";

const GUEST_DRAFT_CAP = 3;
const GUEST_BANNER_AT = 2;

const CV_TOOL_IDS = ["matcher", "ats", "analyzer", "jd-analyzer", "optimizer", "cover-letter"] as const;
type CvToolId = (typeof CV_TOOL_IDS)[number];

const CV_TOOLS: { id: CvToolId; label: string; title: string; detail: string }[] = [
  { id: "matcher", label: "Match CV", title: "Match a CV to a job", detail: "Compare your active CV against a job description." },
  { id: "ats", label: "ATS check", title: "ATS keyword check", detail: "See which keywords from a listing your CV covers." },
  { id: "analyzer", label: "CV review", title: "CV review", detail: "Strengths, gaps and what to fix first." },
  { id: "jd-analyzer", label: "Read JD", title: "Read a job description", detail: "Extract the skills and requirements a role asks for." },
  { id: "optimizer", label: "Optimize", title: "Optimize wording", detail: "Grounded bullet and summary improvements for a role." },
  { id: "cover-letter", label: "Cover letter", title: "Cover letter", detail: "Draft a role-specific cover letter from your CV." },
];

const WORKSPACE_LINKS = [
  { href: "/cv/versions", label: "Versions & comparison" },
  { href: "/gaps", label: "Skill gaps" },
  { href: "/interview", label: "Interview practice" },
  { href: "/assistant", label: "Assistant" },
];

const formatDate = (value?: string | Date | null) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "Recently";

function LivePreview({ resume, onOpen }: { resume: Resume; onOpen: (id: string) => void }) {
  const layout = useMemo(() => {
    try {
      return layoutCv(resume.sections);
    } catch {
      return null;
    }
  }, [resume]);

  return (
    <aside aria-label="Selected CV preview" className="rounded-xl border border-border bg-muted p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{resume.title || "Untitled resume"}</p>
          <p className="text-xs text-muted-foreground">Updated {formatDate(resume.updatedAt)}</p>
        </div>
        <Button size="sm" onClick={() => onOpen(resume.id)} className="shrink-0">
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Edit CV
        </Button>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-float)]">
        {layout ? (
          <div className="mx-auto max-h-[540px] max-w-[380px] overflow-hidden p-3">
            <CvPages layout={layout} only={1} />
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Open this CV to finish filling in its sections.
          </div>
        )}
      </div>
    </aside>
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
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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
      ? `${CV_TOOLS.find(t => t.id === activeTool)?.title ?? "My CV"} | HexaCV`
      : "My CV | HexaCV";
  }, [activeTool]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount; refresh after mutations
  }, []);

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

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    const title = resumes.find(r => r.id === id)?.title || "Resume";
    setDeleting(true);
    try {
      await storage.deleteResume(id);
      setPendingDeleteId(null);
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
    } finally {
      setDeleting(false);
    }
  };

  const activeMeta = activeTool ? CV_TOOLS.find(t => t.id === activeTool)! : null;

  return (
    <div className="flex w-full flex-col gap-5 pb-6 font-sans">
      {/* Unified header with active CV switcher + crisp 8px actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">My CV</h1>
          {resumes.length > 0 && (
            <select
              aria-label="Active resume"
              value={activeResume?.id ?? ""}
              onChange={e => setSelectedResumeId(e.target.value)}
              className="h-9 max-w-[260px] rounded-lg border border-input bg-card px-2.5 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {resumes.map(r => (
                <option key={r.id} value={r.id}>
                  {r.title || "Untitled resume"}
                </option>
              ))}
            </select>
          )}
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

      {/* Single clean underline tab bar — zero pill soup, zero duplicate bottom cards */}
      <nav aria-label="CV workspace tabs" className="flex gap-5 overflow-x-auto border-b border-border">
        <button
          type="button"
          aria-pressed={!activeTool}
          onClick={() => setTool(null)}
          className={cn(
            "relative shrink-0 pb-2.5 text-sm font-medium transition-colors",
            !activeTool ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          Overview
          {!activeTool && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" aria-hidden />}
        </button>
        {CV_TOOLS.map(tool => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTool(tool.id)}
              className={cn(
                "relative shrink-0 pb-2.5 text-sm font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tool.label}
              {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" aria-hidden />}
            </button>
          );
        })}
      </nav>

      {uploadError && (
        <p className="text-sm text-destructive" role="alert">
          {uploadError}
        </p>
      )}
      <ParseLoader open={parsing} phase={phase} />

      {showGuestBanner && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/35 bg-[#FEF6EE] px-4 py-3 text-sm"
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
          <p className="text-sm text-muted-foreground">{activeMeta.detail}</p>
          {!user ? (
            <SignInPrompt
              title={`Sign in to use ${activeMeta.title}`}
              body="Use your saved CV with HexaCV's grounded checking and writing tools."
            />
          ) : activeTool === "matcher" ? (
            <ResumeJobMatcherPanel key={activeResume?.id ?? "none"} resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : activeTool === "ats" ? (
            <ATSScanner key={activeResume?.id ?? "none"} resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : activeTool === "analyzer" ? (
            <AnalyzerPanel key={activeResume?.id ?? "none"} resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : activeTool === "jd-analyzer" ? (
            <JDAnalyzerPanel />
          ) : activeTool === "optimizer" ? (
            <ResumeOptimizerPanel key={activeResume?.id ?? "none"} resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          ) : (
            <CoverLetterPanel key={activeResume?.id ?? "none"} resumes={resumes} activeResumeId={activeResume?.id ?? null} onSelectResume={setSelectedResumeId} />
          )}
        </div>
      ) : loading ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
          <div className="h-[460px] animate-pulse rounded-xl bg-muted" />
        </div>
      ) : resumes.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-foreground">No CV yet</h2>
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
        /* Resume-first two-pane workspace (Teal + Linear discipline) */
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="space-y-6">
            <section aria-labelledby="cv-library-heading">
              <div className="flex items-baseline justify-between gap-2 pb-2">
                <h2 id="cv-library-heading" className="text-sm font-semibold text-foreground">
                  Saved CVs <span className="font-normal text-muted-foreground tabular-nums">({resumes.length})</span>
                </h2>
                <Link href="/cv/versions" className="text-xs font-medium text-primary hover:underline">
                  Versions &amp; compare →
                </Link>
              </div>
              <ul className="divide-y divide-[color:var(--border-subtle)] overflow-hidden rounded-xl border border-border bg-card">
                {resumes.map(resume => {
                  const selected = resume.id === activeResume?.id;
                  return (
                    <li
                      key={resume.id}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 transition-colors",
                        selected ? "bg-[color:var(--highlight-wash)]" : "hover:bg-muted/60"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedResumeId(resume.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-sm font-medium text-foreground">
                          {resume.title || "Untitled resume"}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Updated {formatDate(resume.updatedAt)}
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button variant="outline" size="sm" onClick={() => handleOpen(resume.id)}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setPendingDeleteId(resume.id)}
                          aria-label={`Delete ${resume.title || "resume"}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Quiet ruled tool index — replaces redundant 6-card bottom grid */}
            <section aria-labelledby="cv-quick-heading">
              <h2 id="cv-quick-heading" className="pb-2 text-sm font-semibold text-foreground">
                Next steps with this CV
              </h2>
              <ul className="divide-y divide-[color:var(--border-subtle)] border-y border-border">
                {CV_TOOLS.map(tool => (
                  <li key={tool.id}>
                    <button
                      type="button"
                      onClick={() => setTool(tool.id)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm transition-colors hover:text-primary"
                    >
                      <span className="min-w-0">
                        <span className="font-medium text-foreground">{tool.label}</span>
                        <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">{tool.detail}</span>
                      </span>
                      <span className="shrink-0 text-xs font-medium text-primary">Open →</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                {WORKSPACE_LINKS.map(item => (
                  <Link key={item.href} href={item.href} className="font-medium text-muted-foreground hover:text-foreground hover:underline">
                    {item.label}
                  </Link>
                ))}
              </div>
            </section>
          </div>

          {activeResume && <LivePreview resume={activeResume} onOpen={handleOpen} />}
        </div>
      )}

      {/* Delete confirmation modal */}
      {pendingDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--ink)]/45 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-resume-title"
          onClick={() => !deleting && setPendingDeleteId(null)}
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-float)]" onClick={e => e.stopPropagation()}>
            <h2 id="delete-resume-title" className="text-base font-semibold text-foreground">
              Remove this resume?
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              It will leave your list. You can undo from the confirmation message right after removing it.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" disabled={deleting} onClick={() => setPendingDeleteId(null)}>
                Cancel
              </Button>
              <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
                {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Remove
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
