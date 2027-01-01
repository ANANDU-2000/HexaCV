/** One tap to a CV as a PDF, wherever it is listed: the one in use, a saved one, or the one made for a job. */
import { buildExportFilename } from "@/lib/exportFilename";
import { downloadCvPdf } from "@/lib/pdfExport";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { applyChanges, mergeContent, resumeSections, type Application } from "@shared/applications";
import type { Resume, ResumeSection } from "@shared/types";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const applicationPdfName = (app: Pick<Application, "job" | "resumeTitle">, sections: ResumeSection[]) =>
  buildExportFilename({
    name: mergeContent(sections).header?.name,
    targetRole: `${app.job.title} ${app.job.company}`,
    titleFallback: app.resumeTitle,
    ext: "pdf",
  });

const mainPdfName = (sections: ResumeSection[]) =>
  `${(mergeContent(sections).header?.name ?? "").replace(/[^A-Za-z0-9\u00C0-\u00FF]+/g, "-").replace(/^-+|-+$/g, "") || "My"}-CV.pdf`;

/** Runs one download at a time and says so when it can't. */
function useDownload(make: () => Promise<{ sections: ResumeSection[]; templateId?: string; name: string } | null>) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const cv = await make();
      if (!cv) return void toast.error("Add your CV first, in My CV.");
      await downloadCvPdf(cv.sections, cv.templateId, cv.name);
      toast.success(`Downloaded ${cv.name}`);
    } catch (error) {
      const { UnprintableError } = await import("@shared/cvPdf");
      const message = error instanceof Error && !(error instanceof UnprintableError) ? error.message : "";
      toast.error(message || "This CV has letters our PDF fonts can't draw. Open it to download it as a picture.");
    } finally {
      setBusy(false);
    }
  };
  return [busy, run] as const;
}

/** The CV in use. */
export function MainCvPdf({ className, label = "CV PDF" }: { className?: string; label?: string }) {
  const utils = trpc.useUtils();
  const [busy, run] = useDownload(async () => {
    const [{ current }, saved] = await Promise.all([utils.cv.state.fetch(), utils.resume.list.fetch()]);
    const cv = saved.find(r => r.id === current?.id);
    if (!cv) return null;
    const sections = resumeSections(cv.content);
    return { sections, templateId: cv.templateId, name: mainPdfName(sections) };
  });
  return (
    <button type="button" disabled={busy} onClick={run} className={className}>
      <Download className="size-4" aria-hidden /> {label}
    </button>
  );
}

/** A saved CV. */
export function CvPdf({ resume, className }: { resume: Resume; className?: string }) {
  const [busy, run] = useDownload(async () => ({ sections: resume.sections, templateId: resume.templateId, name: mainPdfName(resume.sections) }));
  return (
    <Button variant="outline" className={cn("h-11 shrink-0", className)} loading={busy} onClick={run}>
      <Download className="size-4" aria-hidden /> PDF
    </Button>
  );
}

/** The CV as it goes with one application. */
export function ApplicationPdf({ id, small }: { id: string; small?: boolean }) {
  const utils = trpc.useUtils();
  const [busy, run] = useDownload(async () => {
    const { application: app, skills } = await utils.applications.get.fetch({ id });
    const sections = applyChanges(app.sections, app.changes, skills.matched);
    return { sections, templateId: app.templateId, name: applicationPdfName(app, sections) };
  });
  return small ? (
    <button type="button" disabled={busy} onClick={run} className="inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-primary disabled:opacity-50">
      <Download className="size-4" aria-hidden /> PDF
    </button>
  ) : (
    <Button type="button" variant="outline" className="h-11" loading={busy} onClick={run}>
      <Download className="size-4" aria-hidden /> CV PDF
    </Button>
  );
}
