/**
 * Lays a CV out as a PDF: a single column of real text, so applicant systems can
 * read it. The browser and the server draw it from this same code, in any of the
 * designs in cvTemplates.ts.
 */
import { jsPDF } from "jspdf";
import { mergeContent } from "./applications";
import { blockOrder, customKind, experienceTitle, type CvBlock } from "./cvOrder";
import { templateOf, type CvFont, type CvSpacing, type CvTemplate } from "./cvTemplates";
import type { ResumeSection } from "./types";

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

/** A4 in points. */
export const PAGE = { width: 595, height: 842 };
const INK = "#1c1f24";
const SOFT = "#3d444d";
const MUTED = "#636b75";

type Weight = "normal" | "bold" | "italic";
/** How a piece of text is drawn, so the screen preview can copy the PDF. */
type Style = { size: number; font: CvFont; weight: Weight; color: string; charSpace?: number };

/** One piece of the person's text on the page. */
export type CvTextItem = Style & { page: number; x: number; y: number; width: number; text: string; url?: string; heading?: boolean };
/** Bullets, separators and rules: drawn, but not part of the CV's words. */
export type CvMark =
  | (Style & { kind: "text"; page: number; x: number; y: number; text: string; width: number })
  | { kind: "rule"; page: number; x: number; y: number; width: number; color: string };
export type CvLayout = {
  doc: jsPDF;
  items: CvTextItem[];
  marks: CvMark[];
  spacing: CvSpacing;
  /** How far down the last page the text reaches, 0 to 1. */
  lastPageFill: number;
};

const shown = (url: string) => url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
/** Only web and mail links become clickable. */
const href = (url: string) =>
  /^(https?:\/\/|mailto:)/i.test(url) ? url : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url) ? `https://${url}` : undefined;

type Look = { size?: number; weight?: Weight; color?: string; font?: CvFont };
type Part = { text: string; url?: string };

function draw(sections: ResumeSection[], template: CvTemplate, spacing: CvSpacing): CvLayout {
  const content = mergeContent(sections);
  const header = content.header;
  const name = header?.name?.trim();
  if (!header || !name) throw new PdfError("Add your name to the CV first.");

  const { margin, body, leading, gap } = spacing;
  const { accent, centred } = template;
  const right = PAGE.width - margin;
  const width = right - margin;
  const bottom = PAGE.height - margin;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setProperties({ title: `${printable(name)} - CV`, author: printable(name) });
  const items: CvTextItem[] = [];
  const marks: CvMark[] = [];
  let y = margin;
  let style: Style = { size: body, font: template.font, weight: "normal", color: INK };

  const use = ({ size = body, weight = "normal", color = INK, font = template.font }: Look = {}) => {
    style = { size, weight, color, font };
    doc.setFont(font, weight);
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  /** jsPDF measures with kerning it doesn't draw, so letters are measured one at a time. */
  const widthOf = (text: string) => Array.from(text).reduce((sum, c) => sum + doc.getTextWidth(c), 0);
  /** Every piece of text goes through here, so the checker sees the whole page. */
  const put = (text: string, x: number, baseline: number, extra: { url?: string; charSpace?: number; heading?: boolean } = {}) => {
    const { url, charSpace = 0, heading } = extra;
    if (url) doc.textWithLink(text, x, baseline, { url });
    else doc.text(text, x, baseline, charSpace ? { charSpace } : undefined);
    const width = widthOf(text) + charSpace * text.length;
    items.push({ ...style, charSpace: charSpace || undefined, page: doc.getNumberOfPages(), x, y: baseline, width, text, url, heading });
  };
  const mark = (text: string, x: number, baseline: number) => {
    doc.text(text, x, baseline);
    marks.push({ ...style, kind: "text", page: doc.getNumberOfPages(), x, y: baseline, text, width: widthOf(text) });
  };
  const ensure = (height: number) => {
    if (y + height > bottom) {
      doc.addPage();
      y = margin;
    }
  };
  const lineOf = (size: number) => size * leading;
  // A few points spare: readers substitute fonts that run slightly wider than these measurements.
  const wrap = (value: string, max: number) => doc.splitTextToSize(value, max - 4) as string[];

  /** The height some text will take once wrapped. */
  const tall = (value: string | undefined, max = width, look: Look = {}) => {
    if (!value?.trim()) return 0;
    use(look);
    return wrap(printable(value.trim()), max).length * lineOf(look.size ?? body);
  };

  /** Wrapped text from x, moving down the page. */
  const write = (value: string | undefined, look: Look & { x?: number; max?: number; centre?: boolean } = {}) => {
    if (!value?.trim()) return;
    const { size = body, x = margin, max = right - x, centre } = look;
    use(look);
    for (const text of wrap(printable(value.trim()), max)) {
      ensure(lineOf(size));
      use(look);
      put(text, centre ? x + (max - widthOf(text)) / 2 : x, y + size);
      y += lineOf(size);
    }
  };
  const bullet = (value: string) => {
    if (!value.trim()) return;
    ensure(tall(value, width - 12));
    use({ color: MUTED });
    mark("•", margin + 2, y + body);
    write(value, { x: margin + 12, color: SOFT });
    y += 1.5;
  };

  const small: Look = { size: body - 0.8, color: MUTED };
  /** A title with a date or link against the right edge, on the same line. */
  const row = (title: string, aside: string, url?: string, after = 2 * lineOf(body)) => {
    const strong: Look = { weight: "bold", size: body + 0.4 };
    use(small);
    const text = printable(aside);
    const asideWidth = text ? widthOf(text) : 0;
    const beside = !!text && asideWidth < width * 0.45;
    const max = beside ? width - asideWidth - 14 : width;
    use(strong);
    const titleLines = wrap(printable(title.trim()), max).length;
    // The title never sits alone at the foot of a page: what opens the entry goes with it.
    ensure(titleLines * lineOf(body + 0.4) + after);
    const top = y;
    const page = doc.getNumberOfPages();
    write(title, { ...strong, max });
    if (!text) return;
    use(small);
    if (beside && doc.getNumberOfPages() === page) {
      put(text, right - asideWidth, top + body + 0.4, { url });
      if (y === top) y += lineOf(body);
      return;
    }
    for (const line of wrap(text, width - 4)) {
      ensure(lineOf(body));
      use(small);
      put(line, margin, y + body, { url });
      y += lineOf(body);
    }
  };

  const { size: headingSize, caps, rule } = template.heading;
  const heading = (title: string, first = 3 * lineOf(body)) => {
    y += gap;
    // Room for the heading and its first entry, so it is never left alone at the foot of a page.
    ensure(headingSize + 9 + Math.max(first, 2 * lineOf(body)));
    use({ size: headingSize, weight: "bold", color: accent });
    put(printable(caps ? title.toUpperCase() : title), margin, y + headingSize, { charSpace: caps ? 0.9 : 0, heading: true });
    y += headingSize + 4.5;
    if (!rule) {
      y += 1.5;
      return;
    }
    doc.setDrawColor(rule);
    doc.setLineWidth(0.8);
    doc.line(margin, y, right, y);
    marks.push({ kind: "rule", page: doc.getNumberOfPages(), x: margin, y, width, color: rule });
    y += 6;
  };

  /** Contact details and links, packed onto as few lines as fit. */
  const contacts = (parts: Part[]) => {
    const size = body - 0.5;
    const look: Look = { size, color: MUTED };
    use(look);
    const between = "   |   ";
    const lines: Part[][] = [];
    let used = 0;
    const pieces = parts.flatMap(part => wrap(printable(part.text), width - 4).map(text => ({ ...part, text })));
    for (const part of pieces) {
      const length = widthOf(part.text);
      const extra = widthOf(between) + length;
      if (!lines.length || used + extra > width) {
        lines.push([part]);
        used = length;
      } else {
        lines[lines.length - 1].push(part);
        used += extra;
      }
    }
    for (const line of lines) {
      use(look);
      const length = line.reduce((sum, part, i) => sum + (i ? widthOf(between) : 0) + widthOf(part.text), 0);
      let x = centred ? margin + (width - length) / 2 : margin;
      line.forEach((part, i) => {
        if (i) {
          use({ size, color: "#b4bcc4" });
          mark(between, x, y + size);
          x += widthOf(between);
          use(look);
        }
        put(part.text, x, y + size, { url: part.url });
        x += widthOf(part.text);
      });
      y += lineOf(size);
    }
  };

  const { lift, ...title } = template.title;
  write(name, { ...title, weight: "bold", centre: centred });
  y -= lift;
  write(header.jobTitle || header.targetRole, { size: 11.2, color: accent, centre: centred });
  y += 3;
  contacts([
    ...(header.phone?.trim() ? [{ text: header.phone.trim() }] : []),
    ...(header.email?.trim() ? [{ text: header.email.trim(), url: `mailto:${header.email.trim()}` }] : []),
    ...(header.location?.trim() ? [{ text: header.location.trim() }] : []),
  ]);
  contacts(
    (header.links ?? [])
      .map(l => ({ text: shown(l.url || l.label || ""), url: href(l.url || "") }))
      .filter(p => p.text)
  );

  const dates = (start?: string, end?: string, current?: boolean) => [start, current ? "Present" : end].filter(Boolean).join(" - ");
  const customs = (kind: CvBlock) => {
    for (const custom of content.customSections ?? []) {
      if (customKind(custom.title) !== kind || !custom.items?.length) continue;
      heading(custom.title);
      custom.items.forEach((item, i) => {
        const title = [item.title, item.subtitle].filter(Boolean).join(", ");
        if (!item.description?.trim()) return bullet(title);
        if (i) y += 4;
        row(title, "", undefined, lineOf(body));
        write(item.description, { color: SOFT });
      });
    }
  };

  const blocks: Record<CvBlock, () => void> = {
    summary: () => {
      if (!content.summary?.trim()) return;
      heading("Summary", Math.min(tall(content.summary), 4 * lineOf(body)));
      write(content.summary, { color: SOFT });
    },
    skills: () => {
      const groups = (content.skills ?? []).filter(c => c.skills?.length);
      if (!groups.length) return;
      heading("Skills");
      for (const group of groups) {
        const list = printable(group.skills.join(", ")).replace(/\s+/g, " ");
        // A group called "Skills" under the heading "Skills" says it twice.
        const label = group.category && !/^(technical |key |core )?skills$/i.test(group.category.trim()) ? `${printable(group.category)}:` : "";
        ensure(lineOf(body));
        use({ weight: "bold" });
        let labelWidth = label ? widthOf(label) + 4 : 0;
        if (labelWidth > width / 2) {
          // A very long group name gets its own line.
          write(label, { weight: "bold" });
          labelWidth = 0;
        } else if (label) put(label, margin, y + body);
        use({ color: SOFT });
        const first = wrap(list, width - labelWidth)[0] ?? "";
        put(first, margin + labelWidth, y + body);
        y += lineOf(body);
        write(list.slice(first.length), { color: SOFT });
        y += 1.5;
      }
    },
    experience: () => {
      const entries = content.experiences ?? [];
      if (!entries.length) return;
      // The company and the first bullet stay with the job title.
      const opening = (e: (typeof entries)[number]) =>
        (e.role ? tall(e.company, width, { weight: "italic" }) : 0) + 2.5 + tall(e.description?.[0], width - 12);
      heading(experienceTitle(entries), lineOf(body + 0.4) + opening(entries[0]));
      entries.forEach((e, i) => {
        if (i) y += 7;
        row(e.role || e.company, dates(e.startDate, e.endDate, e.current), undefined, opening(e));
        if (e.role) write(e.company, { color: SOFT, weight: "italic" });
        y += 2.5;
        for (const line of e.description ?? []) bullet(line);
      });
    },
    projects: () => {
      if (!content.projects?.length) return;
      const opening = (p: NonNullable<typeof content.projects>[number]) => {
        const written = (p.description ?? "").split("\n").filter(l => l.trim());
        return written.length > 1 ? tall(written[0], width - 12) : tall(written[0]) || lineOf(body);
      };
      heading("Projects", lineOf(body + 0.4) + opening(content.projects[0]));
      content.projects.forEach((p, i) => {
        if (i) y += 7;
        row(p.name, shown(p.link ?? ""), href(p.link ?? ""), opening(p));
        const lines = (p.description ?? "").split("\n").filter(l => l.trim());
        if (lines.length > 1) lines.forEach(bullet);
        else write(lines[0], { color: SOFT });
        write((p.technologies ?? []).join(", "), small);
      });
    },
    education: () => {
      if (!content.educations?.length) return;
      heading("Education");
      content.educations.forEach((e, i) => {
        if (i) y += 5;
        const degree = [e.degree, e.field].filter(Boolean).join(", ");
        row(degree || e.institution, e.graduationDate ?? "", undefined, lineOf(body));
        // A number is a grade point average; words such as "First Class" speak for themselves.
        const grade = e.gpa && (/^[\d./ %]+$/.test(e.gpa) ? `GPA ${e.gpa}` : e.gpa);
        write([degree ? e.institution : "", grade].filter(Boolean).join("  -  "), { color: SOFT });
      });
    },
    certifications: () => {
      if (!content.certifications?.length) return;
      heading("Certifications");
      for (const c of content.certifications) {
        const dated = printable(c.date ?? "");
        ensure(lineOf(body));
        const top = y;
        const page = doc.getNumberOfPages();
        write([c.name, c.issuer].filter(Boolean).join(", "), { color: SOFT, max: dated ? width - 90 : width });
        if (dated && doc.getNumberOfPages() === page) {
          use(small);
          put(dated, right - widthOf(dated), top + body);
        }
        const link = href(c.link?.trim() ?? "");
        if (link) {
          for (const text of wrap(printable(shown(c.link!.trim())), width - 4)) {
            ensure(lineOf(body));
            use(small);
            put(text, margin, y + body, { url: link });
            y += lineOf(body);
          }
        }
        y += 1.5;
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
      write(content.languages.map(l => [l.language, l.proficiency].filter(Boolean).join(" - ")).join(", "), { color: SOFT });
    },
    references: () => {
      // "Available on request" tells an employer nothing, so only named people are printed.
      const people = (content.references ?? []).filter(r => !r.availableOnRequest && r.name?.trim());
      if (!people.length) return;
      heading("References");
      for (const r of people) {
        write([r.name, r.title, r.company].filter(Boolean).join(", "), { weight: "bold" });
        write([r.email, r.phone].filter(Boolean).join("   |   "), { color: SOFT });
        y += 2;
      }
    },
    "custom:interests": () => customs("custom:interests"),
    "custom:publications": () => customs("custom:publications"),
    custom: () => customs("custom"),
  };

  const visible = sections.filter(s => s.visible !== false);
  for (const block of blockOrder(visible, content)) blocks[block]();

  const last = doc.getNumberOfPages();
  const lowest = Math.max(margin, ...items.filter(item => item.page === last).map(item => item.y));
  return { doc, items, marks, spacing, lastPageFill: (lowest - margin) / (bottom - margin) };
}

/** The CV laid out, tightened a little when that saves a nearly empty last page. */
export function layoutCv(sections: ResumeSection[], templateId?: string | null): CvLayout {
  const template = templateOf(templateId);
  const first = draw(sections, template, template.spacing);
  const pages = first.doc.getNumberOfPages();
  if (pages < 2 || first.lastPageFill > 0.22) return first;
  const tighter = draw(sections, template, template.tight);
  return tighter.doc.getNumberOfPages() < pages ? tighter : first;
}

export const buildCvPdf = (sections: ResumeSection[], templateId?: string | null): jsPDF => layoutCv(sections, templateId).doc;
