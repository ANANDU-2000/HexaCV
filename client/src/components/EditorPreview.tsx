/**
 * The editor's preview: the same page that downloads. Clicking a part of it
 * opens that part for editing. CVs the PDF fonts can't print use the picture
 * preview.
 */
import { useDeferredValue, useMemo } from "react";
import CvPages from "@/components/CvPages";
import ResumePreview from "@/components/ResumePreview";
import { layoutCv, PdfError, UnprintableError } from "@shared/cvPdf";
import type { Resume } from "@shared/types";

/** Section headings on the page, and the editor section each belongs to. */
const SECTIONS: [RegExp, string][] = [
  [/summary/i, "summary"],
  [/skill/i, "skills"],
  [/experience|internship/i, "experience"],
  [/project/i, "projects"],
  [/education/i, "education"],
  [/certification/i, "certifications"],
  [/achievement/i, "achievements"],
  [/language/i, "languages"],
  [/reference/i, "references"],
];

type Props = {
  resume: Resume;
  templateId: string;
  zoom: number;
  contentId: string;
  onSectionSelect: (type: string) => void;
};

export default function EditorPreview({ resume, templateId, zoom, contentId, onSectionSelect }: Props) {
  // Typing stays quick while the page catches up.
  const shown = useDeferredValue(resume);
  const page = useMemo(() => {
    try {
      return { layout: layoutCv(shown.sections), blocked: null };
    } catch (error) {
      if (!(error instanceof PdfError)) throw error;
      return { layout: null, blocked: error instanceof UnprintableError ? null : error.message };
    }
  }, [shown]);

  if (page.blocked) return <p className="p-4 text-sm">{page.blocked}</p>;
  if (!page.layout) {
    return (
      <ResumePreview resume={shown} templateId={templateId} zoom={zoom} contentId={contentId} onSectionSelect={onSectionSelect} />
    );
  }
  return (
    <div className="h-full w-full overflow-auto p-3 lg:p-6">
      <div className="mx-auto" style={{ width: `${zoom}%` }}>
        <CvPages
          layout={page.layout}
          onSelect={heading => onSectionSelect(heading ? SECTIONS.find(([name]) => name.test(heading))?.[1] ?? "custom" : "header")}
        />
      </div>
    </div>
  );
}
