import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { ChevronRight, FilePlus2, Loader2, Upload } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
import ParseLoader from "@/components/ParseLoader";
import { createDraftId, saveEntryDraft } from "@/lib/entryDraft";
import DashboardLayout from "@/components/DashboardLayout";
import ResumeHubCard from "@/components/ResumeHubCard";
import { Button } from "@/shared/ui/button";
import type { Resume } from "@shared/types";

/** Guest soft-cap is 3 drafts; banner at 2/3 (see ResumeBuilder / useResumeStorage). */
const GUEST_DRAFT_CAP = 3;
const GUEST_BANNER_AT = 2;

/** Every CV tool in one list, so none of them needs its own menu entry. */
const TOOLS = [
  { href: "/cv/versions", title: "Versions and comparison", detail: "Copy a CV for a job, compare and restore." },
  { href: "/dashboard/matcher", title: "Match a CV to a job", detail: "Paste a job description and see what lines up." },
  { href: "/dashboard/ats", title: "ATS check", detail: "See which of a job's keywords your CV has." },
  { href: "/dashboard/analyzer", title: "CV review", detail: "Strengths, gaps and what to fix first." },
  { href: "/dashboard/jd-analyzer", title: "Read a job description", detail: "Pull out the skills and requirements it asks for." },
  { href: "/dashboard/cover-letter", title: "Cover letter", detail: "Draft one from your CV for a role." },
  { href: "/interview", title: "Interview practice", detail: "Rehearse questions for a role." },
  { href: "/gaps", title: "Skill gaps", detail: "See what a job asks for that you don't list yet." },
  { href: "/assistant", title: "Ask for help", detail: "Questions about your CV or an application." },
];

/** The layout waits for sign-in to settle, so the list loads from the right place. */
export default function CvStudio() {
  return (
    <DashboardLayout>
      <CvList />
    </DashboardLayout>
  );
}

function CvList() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const storage = useResumeStorage();

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await storage.listResumes();
      setResumes(list);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [storage]);

  useEffect(() => {
    document.title = "My CV | HexaCV";
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount; refresh after mutations
  }, []);

  const guestDraftCount = !isAuthenticated ? resumes.length : 0;
  const showGuestBanner = !isAuthenticated && guestDraftCount >= GUEST_BANNER_AT;

  const handleOpen = (id: string) => {
    setLocation(`/cv/view?id=${encodeURIComponent(id)}`);
  };

  const fileInput = useRef<HTMLInputElement>(null);
  const { parseFile, parsing, phase, error: uploadError } = useResumeUpload();
  const upload = async (file: File) => {
    const parsed = await parseFile(file);
    if (!parsed) return;
    saveEntryDraft({ id: createDraftId(), source: "upload", filename: file.name, parsed, createdAt: new Date().toISOString() });
    setLocation("/cv/view?from=draft");
  };

  const handleNewResume = () => setLocation("/builder/target");

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    const title = resumes.find((r) => r.id === id)?.title || "Resume";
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

  return (
    <div className="flex w-full flex-col gap-5 pb-4 font-sans">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">My CV</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your CVs, and the tools to improve them.</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button variant="accent" className="h-12 flex-1" onClick={handleNewResume}>
            <FilePlus2 className="h-4 w-4" /> New CV
          </Button>
          <Button variant="outline" className="h-12 flex-1" onClick={() => fileInput.current?.click()} disabled={parsing}>
            <Upload className="h-4 w-4" /> Upload a CV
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

      {uploadError && (
        <p className="text-sm text-destructive" role="alert">
          {uploadError}
        </p>
      )}
      <ParseLoader open={parsing} phase={phase} />

      {/* [guest-banner] Persistent at 2/3 of the 3-draft guest cap */}
      {showGuestBanner && (
        <div
          className="rounded-xl border border-warning bg-warning/10 px-4 py-3 text-sm text-foreground"
          role="status"
        >
          <p className="font-semibold text-warning">
            Guest drafts stay on this device ({guestDraftCount}/{GUEST_DRAFT_CAP})
          </p>
          <p className="mt-1 text-muted-foreground">
            Sign in to sync them and free the local slot before you hit the cap.
          </p>
          <button
            type="button"
            onClick={() => setLocation("/login?convert=true")}
            className="mt-3 min-h-11 rounded-full bg-accent-warm px-4 text-sm font-semibold text-white hover:bg-accent-warm/90"
          >
            Sign in to keep drafts
          </button>
        </div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-[440px] animate-pulse rounded-2xl bg-muted"
            />
          ))}
        </div>
      )}

      {!loading && loadFailed && (
        <div role="alert" className="rounded-2xl border border-border bg-card px-6 py-10 text-center">
          <p className="font-display text-lg">Your CVs didn't load</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            They are safe in your account. Check your connection and try again.
          </p>
          <Button variant="outline" className="mt-4 h-11" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !loadFailed && resumes.length === 0 && (
        <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center">
          <p className="font-display text-lg">No CV yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Upload the one you have, or write one here. Applications are tailored from it.
          </p>
        </div>
      )}

      {/* [layout] Resume card grid — 1 col @375, 2–3 @1440, 3–4 @1920 */}
      {!loading && resumes.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {resumes.map((resume) => (
            <ResumeHubCard
              key={resume.id}
              resume={resume}
              onEdit={handleOpen}
              onDelete={setPendingDeleteId}
            />
          ))}
        </div>
      )}

      <section>
        <h2 className="font-display text-xl">Check against a job</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {TOOLS.map(tool => (
            <Link key={tool.href} href={tool.href} className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-foreground no-underline hover:border-primary/40">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{tool.title}</span>
                <span className="block text-sm text-muted-foreground">{tool.detail}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      {/* Delete confirmation modal */}
      {pendingDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--ink)]/60 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-resume-title"
          onClick={() => !deleting && setPendingDeleteId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-resume-title" className="font-display text-lg font-semibold text-foreground">
              Remove this resume?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              It will leave your list. You can undo from the toast for a short window. Permanent
              purge after 30 days is a follow-up.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-accent-warm text-sm font-semibold text-white hover:bg-accent-warm/90 disabled:opacity-60"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Remove
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDeleteId(null)}
                className="min-h-11 flex-1 rounded-md border border-border text-sm font-semibold text-foreground disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
