/** A plain one-column CV that applicant systems can read, made from resume sections. */
import { jsPDF } from "jspdf";
import { mergeContent } from "@shared/applications";
import type { ResumeSection } from "@shared/types";

export class PdfError extends Error {}

/** The built-in PDF fonts cover Latin text only. Common symbols get a plain spelling. */
export function printable(value: string): string {
  const plain = value
    .replace(/₹\s?/g, "Rs. ")
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/…/g, "...")
    .replace(/→/g, "->")
    .replace(/[\u00a0\u2000-\u200b\u202f]/g, " ")
    .replace(/[●▪◦‣]/g, "•");
  const unprintable = plain.match(/[^\n\t\x20-\x7e\u00a1-\u00ff•]/);
  // Better to stop than to send a CV with scrambled letters.
  if (unprintable) throw new PdfError(`The CV has a character the PDF can't show: "${unprintable[0]}". Edit it and try again.`);
  return plain;
}

const WIDTH = 595;
const HEIGHT = 842;
const MARGIN = 48;

export function renderCvPdf(sections: ResumeSection[]): Buffer {
  const content = mergeContent(sections);
  const name = content.header?.name?.trim();
  if (!name) throw new PdfError("Add your name to the CV first.");

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = MARGIN;
  const write = (value: string, { size = 10, bold = false, gap = 2, indent = 0 } = {}) => {
    if (!value.trim()) return;
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const line of doc.splitTextToSize(printable(value), WIDTH - 2 * MARGIN - indent) as string[]) {
      if (y + size > HEIGHT - MARGIN) {
        doc.addPage();
        y = MARGIN;
      }
      y += size;
      doc.text(line, MARGIN + indent, y);
      y += 3;
    }
    y += gap;
  };
  const heading = (value: string) => {
    y += 8;
    write(value.toUpperCase(), { size: 11, bold: true, gap: 1 });
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y, WIDTH - MARGIN, y);
    y += 4;
  };
  const line = (...parts: Array<string | undefined | null>) => parts.filter(Boolean).join("  |  ");

  const header = content.header!;
  write(name, { size: 18, bold: true, gap: 4 });
  write(line(header.email, header.phone, header.location));
  write(line(...(header.links ?? []).map(l => l.url || l.label)));

  if (content.summary?.trim()) {
    heading("Summary");
    write(content.summary);
  }
  if (content.skills?.some(c => c.skills?.length)) {
    heading("Skills");
    for (const c of content.skills) if (c.skills?.length) write(`${c.category ? `${c.category}: ` : ""}${c.skills.join(", ")}`);
  }
  if (content.experiences?.length) {
    heading("Experience");
    for (const e of content.experiences) {
      write(line(e.role, e.company), { bold: true });
      write([e.startDate, e.current ? "Present" : e.endDate].filter(Boolean).join(" - "), { size: 9 });
      for (const bullet of e.description ?? []) if (bullet.trim()) write(`• ${bullet}`, { indent: 8 });
    }
  }
  if (content.projects?.length) {
    heading("Projects");
    for (const p of content.projects) {
      write(line(p.name, p.link), { bold: true });
      write(p.description);
      write((p.technologies ?? []).join(", "), { size: 9 });
    }
  }
  if (content.educations?.length) {
    heading("Education");
    for (const e of content.educations) {
      write(line([e.degree, e.field].filter(Boolean).join(", "), e.institution), { bold: true });
      write(line(e.graduationDate, e.gpa && `GPA ${e.gpa}`), { size: 9 });
    }
  }
  if (content.certifications?.length) {
    heading("Certifications");
    for (const c of content.certifications) write(line(c.name, c.issuer, c.date));
  }
  if (content.achievements?.some(Boolean)) {
    heading("Achievements");
    for (const a of content.achievements) if (a.trim()) write(`• ${a}`, { indent: 8 });
  }
  if (content.languages?.length) {
    heading("Languages");
    write(content.languages.map(l => [l.language, l.proficiency].filter(Boolean).join(" - ")).join(", "));
  }
  for (const custom of content.customSections ?? []) {
    if (!custom.items?.length) continue;
    heading(custom.title);
    for (const item of custom.items) {
      write(line(item.title, item.subtitle), { bold: true });
      write(item.description ?? "");
    }
  }
  return Buffer.from(doc.output("arraybuffer"));
}

/** A file name a recruiter can recognise. */
export function cvFileName(sections: ResumeSection[], company: string): string {
  const clean = (value: string) => value.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${[clean(mergeContent(sections).header?.name ?? ""), clean(company), "CV"].filter(Boolean).join("-").slice(0, 100)}.pdf`;
}
