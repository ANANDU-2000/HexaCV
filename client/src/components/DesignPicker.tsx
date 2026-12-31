/**
 * Chooses how a CV looks. Every design is drawn from the person's own CV by the
 * code that makes the PDF, so what is picked is what downloads.
 */
import { useMemo, useState } from "react";
import { Check, LayoutTemplate } from "lucide-react";
import CvPages from "@/components/CvPages";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { layoutCv, PdfError } from "@shared/cvPdf";
import { CV_TEMPLATES, templateOf, type CvTemplateId } from "@shared/cvTemplates";
import type { ResumeSection } from "@shared/types";

function drawAll(sections: ResumeSection[]) {
  try {
    return CV_TEMPLATES.map(template => ({ template, layout: layoutCv(sections, template.id) }));
  } catch (error) {
    if (error instanceof PdfError) return null;
    throw error;
  }
}

function Designs({ sections, current, onPick }: { sections: ResumeSection[]; current: CvTemplateId; onPick: (id: CvTemplateId) => void }) {
  const drawn = useMemo(() => drawAll(sections), [sections]);
  if (!drawn) {
    return (
      <p className="text-sm">
        Designs need a name on the CV and letters the PDF fonts can draw. This CV is missing one of those, so it keeps the plain layout for now.
      </p>
    );
  }
  return (
    <ul className="grid list-none grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
      {drawn.map(({ template, layout }) => {
        const chosen = template.id === current;
        const pages = layout.doc.getNumberOfPages();
        return (
          <li key={template.id}>
            <button
              type="button"
              aria-pressed={chosen}
              onClick={() => onPick(template.id)}
              className="group block w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
            >
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none block aspect-[595/842] overflow-hidden rounded-md border-2 transition-[border-color,box-shadow] group-hover:shadow-float",
                  chosen ? "border-primary" : "border-border group-hover:border-input"
                )}
              >
                <CvPages layout={layout} only={1} flat />
              </span>
              <span className="mt-3 flex items-center gap-1.5 font-semibold">
                {template.name}
                {chosen && <Check className="hx-pop size-4 text-primary" aria-hidden />}
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{template.note}</span>
              <span className="mt-1 block text-sm tabular-nums">
                {pages} {pages === 1 ? "page" : "pages"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

type Props = {
  sections: ResumeSection[];
  templateId: string;
  onChange: (id: CvTemplateId) => void;
  disabled?: boolean;
  className?: string;
};

export default function DesignPicker({ sections, templateId, onChange, disabled, className }: Props) {
  const [open, setOpen] = useState(false);
  const current = templateOf(templateId);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className={className} disabled={disabled}>
          <LayoutTemplate aria-hidden /> Design: {current.name}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-6 sm:max-w-4xl">
        <div className="pr-10">
          <DialogTitle className="text-xl">Choose a design</DialogTitle>
          <DialogDescription className="mt-2">
            Your own CV in each design. The words stay the same, and all of them are a single column of real text.
          </DialogDescription>
        </div>
        <Designs
          sections={sections}
          current={current.id}
          onPick={id => {
            if (id !== current.id) onChange(id);
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
