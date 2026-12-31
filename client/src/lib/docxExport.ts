/** A real .docx of the resume: plain headings and bullets, which applicant systems read well. */
import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { templateOf } from "@shared/cvTemplates";
import type { ResumeSection } from "@shared/types";

const SECTION_TITLE: Record<string, string> = {
  summary: "Summary",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  achievements: "Achievements",
  languages: "Languages",
  references: "References",
};

const text = (value: string) => new Paragraph({ children: [new TextRun(value)] });
const bullet = (value: string) => new Paragraph({ text: value, bullet: { level: 0 } });
const strong = (value: string) => new Paragraph({ children: [new TextRun({ text: value, bold: true })] });
const join = (parts: Array<string | undefined>, sep = " | ") => parts.filter(Boolean).join(sep);

function body({ content }: ResumeSection): Paragraph[] {
  return [
    ...(content.summary ? [text(content.summary)] : []),
    ...(content.skills ?? []).filter(c => c.skills?.length).map(c => text(`${c.category}: ${c.skills.join(", ")}`)),
    ...(content.experiences ?? []).flatMap(e => [
      strong(join([e.role, e.company], ", ")),
      text(join([e.startDate, e.current ? "Present" : e.endDate], " - ")),
      ...(e.description ?? []).filter(Boolean).map(bullet),
    ]),
    ...(content.projects ?? []).flatMap(p => [
      strong(join([p.name, p.date])),
      ...(p.description ? p.description.split("\n").filter(Boolean).map(bullet) : []),
      ...(p.technologies?.length ? [text(p.technologies.join(", "))] : []),
      ...(p.link ? [text(p.link)] : []),
    ]),
    ...(content.educations ?? []).flatMap(e => [
      strong(join([e.degree, e.field], ", ")),
      text(join([e.institution, e.graduationDate, e.gpa])),
    ]),
    ...(content.certifications ?? []).map(c => bullet(join([c.name, c.issuer, c.date], ", "))),
    ...(content.achievements ?? []).filter(Boolean).map(bullet),
    ...(content.languages ?? []).map(l => bullet(join([l.language, l.proficiency], " - "))),
    ...(content.references ?? [])
      .filter(r => !r.availableOnRequest && r.name?.trim())
      .map(r => text(join([r.name, r.title, r.company, r.email, r.phone]))),
    ...(content.customSections ?? []).flatMap(c => [
      new Paragraph({ text: c.title, heading: HeadingLevel.HEADING_2 }),
      ...c.items.flatMap(i => [strong(join([i.title, i.subtitle])), ...(i.description ? [text(i.description)] : [])]),
    ]),
  ];
}

/** Word's own heading styles, set to the chosen design, so they can still be changed in Word. */
function stylesOf(templateId?: string | null) {
  const { font, title, accent, heading, spacing, centred } = templateOf(templateId);
  const face = (name: typeof font) => (name === "times" ? "Times New Roman" : "Arial");
  const half = (points: number) => Math.round(points * 2);
  const color = accent.slice(1);
  return {
    default: {
      document: { run: { font: face(font), size: half(spacing.body) } },
      title: {
        run: { font: face(title.font), size: half(title.size), bold: true, color: "1C1F24" },
        paragraph: { alignment: centred ? AlignmentType.CENTER : AlignmentType.LEFT },
      },
      heading1: {
        run: { font: face(font), size: half(heading.size + 1), bold: true, color, allCaps: heading.caps },
        paragraph: {
          spacing: { before: spacing.gap * 20, after: 80 },
          border: heading.rule ? { bottom: { style: BorderStyle.SINGLE, size: 6, space: 2, color: heading.rule.slice(1) } } : undefined,
        },
      },
      heading2: { run: { font: face(font), size: half(heading.size + 1), bold: true, color } },
    },
  };
}

export function resumeDocument(sections: ResumeSection[], templateId?: string | null): Document {
  const alignment = templateOf(templateId).centred ? AlignmentType.CENTER : undefined;
  const contact = (value: string) => new Paragraph({ children: [new TextRun(value)], alignment });
  const visible = sections.filter(s => s.visible !== false).sort((a, b) => a.order - b.order);
  const header = visible.find(s => s.content.header)?.content.header;
  const top = header
    ? [
        new Paragraph({ text: header.name, heading: HeadingLevel.TITLE }),
        ...(header.jobTitle ? [contact(header.jobTitle)] : []),
        contact(join([header.email, header.phone, header.location, ...(header.links ?? []).map(l => l.url)])),
      ]
    : [];
  const rest = visible
    .filter(s => s.type !== "header")
    .flatMap(section => {
      const paragraphs = body(section);
      if (!paragraphs.length) return [];
      const title = SECTION_TITLE[section.type];
      return title ? [new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }), ...paragraphs] : paragraphs;
    });
  return new Document({ styles: stylesOf(templateId), sections: [{ children: [...top, ...rest] }] });
}

export async function downloadDocx(sections: ResumeSection[], templateId: string | undefined, fileName: string): Promise<void> {
  const blob = await Packer.toBlob(resumeDocument(sections, templateId));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
