/**
 * The CV as a one-column PDF with real text, so applicant systems can read it.
 * The browser and the server draw it from this same code.
 */
import { jsPDF } from "jspdf";
import { mergeContent } from "./applications";
import { cvDesign } from "./cvDesigns";
import type { ResumeSection, ResumeSectionType } from "./types";

export class PdfError extends Error {}
/** The built-in fonts can't draw some character in the CV. */
export class UnprintableError extends PdfError {}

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
  if (unprintable) {
    throw new UnprintableError(`The CV has a character the PDF can't show: "${unprintable[0]}". Edit it and try again.`);
  }
  return plain;
}

const WIDTH = 595;
const HEIGHT = 842;
const INK = "#1f2328";
const MUTED = "#5b626b";
const ORDER: ResumeSectionType[] = [
  "summary",
  "skills",
  "experience",
  "projects",
  "education",
  "certifications",
  "achievements",
  "languages",
  "custom",
  "references",
];

const shown = (url: string) => url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
/** Only web and mail links become clickable. */
const href = (url: string) =>
  /^(https?:\/\/|mailto:)/i.test(url) ? url : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url) ? `https://${url}` : undefined;

type Look = { size?: number; weight?: "normal" | "bold" | "italic"; color?: string };
type Part = { text: string; url?: string };

export function buildCvPdf(sections: ResumeSection[], designId?: string | null): jsPDF {
  const content = mergeContent(sections);
  const header = content.header;
  const name = header?.name?.trim();
  if (!header || !name) throw new PdfError("Add your name to the CV first.");

  const style = cvDesign(designId);
  const { margin, bodySize, lineHeight, accent } = style;
  const right = WIDTH - margin;
  const width = WIDTH - 2 * margin;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setProperties({ title: `${printable(name)} - CV`, author: printable(name) });
  let y = margin;

  const use = ({ size = bodySize, weight = "normal", color = INK }: Look = {}) => {
    doc.setFont(style.font, weight);
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  /** jsPDF measures with kerning it doesn't draw, so letters are measured one at a time. */
  const widthOf = (text: string) => Array.from(text).reduce((sum, c) => sum + doc.getTextWidth(c), 0);
  const ensure = (height: number) => {
    if (y + height > HEIGHT - margin) {
      doc.addPage();
      y = margin;
    }
  };
  /** Wrapped text from x, moving down the page. */
  const write = (value: string | undefined, look: Look & { x?: number; max?: number; center?: boolean } = {}) => {
    if (!value?.trim()) return;
    const { size = bodySize, x = margin, max = right - x, center = false } = look;
    use(look);
    for (const text of doc.splitTextToSize(printable(value.trim()), max) as string[]) {
      ensure(size * lineHeight);
      use(look);
      doc.text(text, center ? WIDTH / 2 : x, y + size, center ? { align: "center" } : undefined);
      y += size * lineHeight;
    }
  };
  const bullet = (value: string) => {
    if (!value.trim()) return;
    ensure(bodySize * lineHeight);
    use({ color: accent });
    doc.text("•", margin + 2, y + bodySize);
    write(value, { x: margin + 12 });
    y += 1.5;
  };
  /** A title with a date or link against the right edge, on the same line. */
  const row = (title: string, aside: string, url?: string) => {
    const small: Look = { size: bodySize - 0.8, color: MUTED };
    const strong: Look = { weight: "bold", size: bodySize + 0.4 };
    use(small);
    const text = printable(aside);
    const asideWidth = text ? widthOf(text) : 0;
    const beside = !!text && asideWidth < width * 0.45;
    const max = beside ? width - asideWidth - 12 : width;
    use(strong);
    const titleLines = (doc.splitTextToSize(printable(title.trim()), max) as string[]).length;
    ensure(Math.max(3, titleLines + 1) * bodySize * lineHeight);
    const top = y;
    write(title, { ...strong, max });
    if (!text) return;
    use(small);
    if (beside) {
      if (url) doc.textWithLink(text, right - asideWidth, top + bodySize, { url });
      else doc.text(text, right, top + bodySize, { align: "right" });
      if (y === top) y += bodySize * lineHeight;
      return;
    }
    for (const line of doc.splitTextToSize(text, width - 4) as string[]) {
      ensure(bodySize * lineHeight);
      use(small);
      if (url) doc.textWithLink(line, margin, y + bodySize, { url });
      else doc.text(line, margin, y + bodySize);
      y += bodySize * lineHeight;
    }
  };
  const heading = (title: string) => {
    y += style.sectionGap;
    // Room for the heading and a few lines, so it is never left alone at the foot of a page.
    ensure(style.headingSize * 2 + 4 * bodySize * lineHeight);
    use({ size: style.headingSize, weight: "bold", color: accent });
    const bar = style.marker === "bar";
    if (bar) {
      doc.setFillColor(accent);
      doc.rect(margin, y + 1.5, 3, style.headingSize - 1, "F");
    }
    doc.text(printable(title.toUpperCase()), margin + (bar ? 10 : 0), y + style.headingSize);
    y += style.headingSize + 4;
    if (!bar) {
      doc.setDrawColor(accent);
      doc.setLineWidth(0.6);
      doc.line(margin, y, right, y);
    }
    y += 5;
  };
  /** Contact details and links, packed onto as few lines as fit. */
  const contacts = (parts: Part[]) => {
    const size = bodySize - 0.4;
    const look: Look = { size, color: MUTED };
    use(look);
    const gap = "  ·  ";
    const lines: Part[][] = [];
    let used = 0;
    const pieces = parts.flatMap(part =>
      (doc.splitTextToSize(printable(part.text), width - 4) as string[]).map(text => ({ ...part, text }))
    );
    for (const part of pieces) {
      const text = part.text;
      const length = widthOf(text);
      const extra = widthOf(gap) + length;
      if (!lines.length || used + extra > width) {
        lines.push([{ ...part, text }]);
        used = length;
      } else {
        lines[lines.length - 1].push({ ...part, text });
        used += extra;
      }
    }
    for (const line of lines) {
      let x = style.center ? (WIDTH - widthOf(line.map(p => p.text).join(gap))) / 2 : margin;
      line.forEach((part, i) => {
        if (i) {
          doc.text(gap, x, y + size);
          x += widthOf(gap);
        }
        if (part.url) doc.textWithLink(part.text, x, y + size, { url: part.url });
        else doc.text(part.text, x, y + size);
        x += widthOf(part.text);
      });
      y += size * lineHeight;
    }
  };

  write(name, { size: style.nameSize, weight: "bold", center: style.center });
  write(header.jobTitle || header.targetRole, { size: bodySize + 1.6, color: accent, center: style.center });
  y += 2;
  contacts([
    ...(header.email ? [{ text: header.email, url: `mailto:${header.email}` }] : []),
    ...[header.phone, header.location].filter(Boolean).map(text => ({ text })),
  ]);
  contacts(
    (header.links ?? [])
      .map(l => ({ text: shown(l.url || l.label || ""), url: href(l.url || "") }))
      .filter(p => p.text)
  );

  const blocks: Partial<Record<ResumeSectionType, () => void>> = {
    summary: () => {
      if (!content.summary?.trim()) return;
      heading("Summary");
      write(content.summary);
    },
    skills: () => {
      const groups = (content.skills ?? []).filter(c => c.skills?.length);
      if (!groups.length) return;
      heading("Skills");
      for (const group of groups) {
        const list = printable(group.skills.join(", ")).replace(/\s+/g, " ");
        const label = group.category ? `${printable(group.category)}:` : "";
        ensure(bodySize * lineHeight);
        use({ weight: "bold" });
        let labelWidth = label ? widthOf(label) + 3.5 : 0;
        if (labelWidth > width / 2) {
          // A very long group name gets its own line.
          write(label, { weight: "bold" });
          labelWidth = 0;
        } else if (label) doc.text(label, margin, y + bodySize);
        use();
        const first = (doc.splitTextToSize(list, width - labelWidth) as string[])[0] ?? "";
        doc.text(first, margin + labelWidth, y + bodySize);
        y += bodySize * lineHeight;
        write(list.slice(first.length));
        y += 1;
      }
    },
    experience: () => {
      if (!content.experiences?.length) return;
      heading("Experience");
      content.experiences.forEach((e, i) => {
        if (i) y += 5;
        const dates = [e.startDate, e.current ? "Present" : e.endDate].filter(Boolean).join(" - ");
        row(e.role || e.company, dates);
        if (e.role) write(e.company, { color: accent });
        y += 2;
        for (const line of e.description ?? []) bullet(line);
      });
    },
    projects: () => {
      if (!content.projects?.length) return;
      heading("Projects");
      content.projects.forEach((p, i) => {
        if (i) y += 5;
        row(p.name, shown(p.link ?? ""), href(p.link ?? ""));
        const lines = (p.description ?? "").split("\n").filter(l => l.trim());
        if (lines.length > 1) lines.forEach(bullet);
        else write(lines[0]);
        write((p.technologies ?? []).join(", "), { size: bodySize - 0.8, color: MUTED });
      });
    },
    education: () => {
      if (!content.educations?.length) return;
      heading("Education");
      content.educations.forEach((e, i) => {
        if (i) y += 4;
        const degree = [e.degree, e.field].filter(Boolean).join(", ");
        row(degree || e.institution, e.graduationDate ?? "");
        // A number is a grade point average; words such as "First Class" speak for themselves.
        const grade = e.gpa && (/^[\d./ %]+$/.test(e.gpa) ? `GPA ${e.gpa}` : e.gpa);
        write([degree ? e.institution : "", grade].filter(Boolean).join("  ·  "));
      });
    },
    certifications: () => {
      if (!content.certifications?.length) return;
      heading("Certifications");
      for (const c of content.certifications) {
        const dated = c.date ?? "";
        ensure(bodySize * lineHeight);
        const top = y;
        write([c.name, c.issuer].filter(Boolean).join("  ·  "), { max: dated ? width - 90 : width });
        if (dated) {
          use({ size: bodySize - 0.8, color: MUTED });
          doc.text(printable(dated), right, top + bodySize, { align: "right" });
        }
      }
    },
    achievements: () => {
      if (!content.achievements?.some(a => a.trim())) return;
      heading("Achievements");
      content.achievements.forEach(bullet);
    },
    languages: () => {
      if (!content.languages?.length) return;
      heading("Languages");
      write(content.languages.map(l => [l.language, l.proficiency].filter(Boolean).join(" - ")).join(", "));
    },
    references: () => {
      const people = (content.references ?? []).filter(r => r.availableOnRequest || r.name?.trim());
      if (!people.length) return;
      heading("References");
      if (people.every(r => r.availableOnRequest)) return write("Available on request.");
      for (const r of people.filter(p => !p.availableOnRequest)) {
        write([r.name, r.title, r.company].filter(Boolean).join("  ·  "), { weight: "bold" });
        write([r.email, r.phone].filter(Boolean).join("  ·  "));
      }
    },
    custom: () => {
      for (const custom of content.customSections ?? []) {
        if (!custom.items?.length) continue;
        heading(custom.title);
        for (const item of custom.items) {
          row([item.title, item.subtitle].filter(Boolean).join("  ·  "), "");
          write(item.description);
        }
      }
    },
  };
  // The person's own section order first, then anything it leaves out.
  const own = sections
    .filter(s => s.visible !== false)
    .sort((a, b) => a.order - b.order)
    .map(s => s.type);
  for (const type of Array.from(new Set([...own, ...ORDER]))) blocks[type]?.();
  return doc;
}
