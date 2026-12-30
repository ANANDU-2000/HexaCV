import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
import ParseLoader from "@/components/ParseLoader";
import { createDraftId, saveEntryDraft } from "@/lib/entryDraft";
import DashboardLayout from "@/components/DashboardLayout";
import ResumeHubCard from "@/components/ResumeHubCard";
import { PageHead } from "@/shared/layout/AppPage";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import type { Resume } from "@shared/types";

/** Guest soft-cap is 3 drafts; banner at 2/3 (see ResumeBuilder / useResumeStorage). */
const GUEST_DRAFT_CAP = 3;
const GUEST_BANNER_AT = 2;

/** Every CV tool in one list, so none of them needs its own menu entry. */
const TOOLS = [
  { href: "/cv/versions", title: "Versions and comparison", detail: "Copy a CV for a job, compare and restore." },
  { href: "/dashboard/matcher", title: "Match a CV to a job", detail: "Paste a job description and see what lines up." },
  { href: "/dashboard/optimizer", title: "Improve a CV for a job", detail: "Better wording from facts already in your CV." },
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
    const title = resumes.find((r) => r.id === id)?.title || "CV";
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
              toast.success("CV restored");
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

  const removing = resumes.find(r => r.id === pendingDeleteId);

  return (
    <>
      <PageHead
        title="My CV"
        intro="Applications are tailored from these."
        actions={
          <>
            <Button className="flex-1" onClick={handleNewResume}>New CV</Button>
            <Button variant="outline" className="flex-1" onClick={() => fileInput.current?.click()} disabled={parsing}>
              Upload a CV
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
          </>
        }
      />
      <ParseLoader open={parsing} phase={phase} />

      {uploadError && (
        <p className="mt-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive" role="alert">{uploadError}</p>
      )}

      {showGuestBanner && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft px-4 py-3" role="status">
          <p className="min-w-0 flex-1 basis-64 text-sm">
            <span className="font-semibold">{guestDraftCount} of {GUEST_DRAFT_CAP} guest CVs used.</span> They stay on this device only. Sign in to keep them.
          </p>
          <Button variant="outline" onClick={() => setLocation("/login?convert=true")}>Sign in</Button>
        </div>
      )}

      <section aria-label="Your CVs" aria-busy={loading} className="mt-6 rounded-xl bg-muted p-5 md:mt-8 md:p-8">
        {loading ? (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map(i => (
              <div key={i} className="flex gap-4 sm:block">
                <Skeleton className="aspect-[1/1.414] w-28 shrink-0 bg-card sm:w-full" />
                <Skeleton className="mt-0 h-5 w-2/3 bg-card sm:mt-4" />
              </div>
            ))}
          </div>
        ) : loadFailed ? (
          <div role="alert" className="py-8 text-center">
            <p className="type-title">Your CVs didn't load</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">They are safe in your account. Check your connection and try again.</p>
            <Button variant="outline" className="mt-5" onClick={() => void refresh()}>Try again</Button>
          </div>
        ) : resumes.length === 0 ? (
          <div className="flex flex-col items-center gap-6 py-6 text-center sm:flex-row sm:justify-center sm:text-left">
            <div aria-hidden className="aspect-[1/1.414] w-28 shrink-0 border-2 border-dashed border-input" />
            <div className="max-w-sm">
              <h2 className="type-title">No CV yet</h2>
              <p className="mt-1 text-muted-foreground">Upload the one you have, or write one here.</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {resumes.map(resume => (
              <ResumeHubCard key={resume.id} resume={resume} onEdit={handleOpen} onDelete={setPendingDeleteId} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="type-title">Tools for a CV</h2>
        <ul className="mt-3 grid list-none gap-x-12 border-b border-border md:grid-cols-2">
          {TOOLS.map(tool => (
            <li key={tool.href} className="border-t border-border">
              <Link href={tool.href} className="flex min-h-16 items-center gap-3 py-3 text-foreground no-underline hover:text-primary">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{tool.title}</span>
                  <span className="block text-sm text-muted-foreground">{tool.detail}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <AlertDialog open={!!pendingDeleteId} onOpenChange={open => !open && !deleting && setPendingDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this CV?</AlertDialogTitle>
            <AlertDialogDescription>
              “{removing?.title || "This CV"}” leaves your list. You can undo it for a few seconds afterwards.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <Button variant="destructive" loading={deleting} onClick={confirmDelete}>Remove</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
