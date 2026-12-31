import { Trash2 } from "lucide-react";
import { useMemo } from "react";
import CvPages from "@/components/CvPages";
import { Button } from "@/shared/ui/button";
import { layoutCv } from "@shared/cvPdf";
import type { Resume } from "@shared/types";

/** The first page as it will download. */
function FirstPage({ resume }: { resume: Resume }) {
  const layout = useMemo(() => {
    try {
      return layoutCv(resume.sections, resume.templateId);
    } catch {
      return null;
    }
  }, [resume]);
  return layout ? <CvPages layout={layout} only={1} flat /> : <p className="p-4 text-sm text-muted-foreground">Open this CV to see what it still needs.</p>;
}

interface ResumeHubCardProps {
  resume: Resume;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** A CV on the shelf: a small sheet beside its name on a phone, a full one above it from 640px. */
export default function ResumeHubCard({ resume, onEdit, onDelete }: ResumeHubCardProps) {
  const title = resume.title || "Untitled CV";
  const updated = resume.updatedAt
    ? new Date(resume.updatedAt).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })
    : null;

  return (
    <article className="flex gap-4 sm:block">
      <button
        type="button"
        onClick={() => onEdit(resume.id)}
        className="relative block aspect-[1/1.414] w-28 shrink-0 overflow-hidden bg-white text-left shadow-paper transition-shadow hover:shadow-float sm:w-full"
        aria-label={`Open ${title}`}
      >
        <span className="pointer-events-none block" aria-hidden>
          <FirstPage resume={resume} />
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col sm:mt-4">
        <h2 className="line-clamp-2 break-words font-semibold">{title}</h2>
        {updated && <p className="mt-0.5 text-sm text-muted-foreground">Changed {updated}</p>}
        <div className="mt-auto flex gap-2 pt-3">
          <Button variant="outline" className="flex-1" onClick={() => onEdit(resume.id)}>Open</Button>
          <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={() => onDelete(resume.id)} aria-label={`Delete ${title}`}>
            <Trash2 />
          </Button>
        </div>
      </div>
    </article>
  );
}
