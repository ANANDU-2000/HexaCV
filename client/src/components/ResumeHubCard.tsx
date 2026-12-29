import { Eye, Trash2 } from "lucide-react";
import { useMemo } from "react";
import CvPages from "@/components/CvPages";
import { layoutCv } from "@shared/cvPdf";
import type { Resume } from "@shared/types";

const FRAME_HEIGHT = 360;

/** The first page as it will download. */
function FirstPage({ resume }: { resume: Resume }) {
  const layout = useMemo(() => {
    try {
      return layoutCv(resume.sections);
    } catch {
      return null;
    }
  }, [resume]);
  return layout ? (
    <div className="mx-auto w-full max-w-[280px] pt-3">
      <CvPages layout={layout} only={1} />
    </div>
  ) : (
    <p className="p-4 text-sm text-muted-foreground">Open this CV to see what it still needs.</p>
  );
}

interface ResumeHubCardProps {
  resume: Resume;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function ResumeHubCard({ resume, onEdit, onDelete }: ResumeHubCardProps) {
  const updatedLabel = resume.updatedAt
    ? new Date(resume.updatedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Recently";

  return (
    <article
      className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card"
    >
      <button
        type="button"
        onClick={() => onEdit(resume.id)}
        className="relative w-full overflow-hidden border-b border-border bg-muted text-left"
        style={{ height: FRAME_HEIGHT }}
        aria-label={`Open ${resume.title || "Untitled resume"}`}
      >
        <div className="pointer-events-none" aria-hidden>
          <FirstPage resume={resume} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-muted to-transparent" />
      </button>

      <div className="flex flex-col gap-3 p-4">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-foreground">
            {resume.title || "Untitled resume"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Updated {updatedLabel}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onEdit(resume.id)}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            <Eye className="h-4 w-4" />
            Open
          </button>
          <button
            type="button"
            onClick={() => onDelete(resume.id)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:bg-muted"
            aria-label={`Delete ${resume.title || "resume"}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
