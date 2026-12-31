/** The CV as a PDF file, for a download or an email attachment. */
import { mergeContent } from "@shared/applications";
import { buildCvPdf } from "@shared/cvPdf";
import type { ResumeSection } from "@shared/types";

export { PdfError, printable } from "@shared/cvPdf";

export function renderCvPdf(sections: ResumeSection[], templateId?: string | null): Buffer {
  return Buffer.from(buildCvPdf(sections, templateId).output("arraybuffer"));
}

/** A file name a recruiter can recognise. */
export function cvFileName(sections: ResumeSection[], company: string): string {
  const clean = (value: string) => value.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${[clean(mergeContent(sections).header?.name ?? ""), clean(company), "CV"].filter(Boolean).join("-").slice(0, 100)}.pdf`;
}
