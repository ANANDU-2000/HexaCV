/**
 * Checks a finished CV PDF without any AI: nothing off the page, no blank pages,
 * nothing the person wrote left out, no heading stranded, and links that work.
 */
import { mergeContent } from "./applications";
import { PAGE, layoutCv, printable, type CvLayout } from "./cvPdf";
import type { ResumeSection } from "./types";

export type CvCheck = { pages: number; problems: string[] };

const squash = (text: string) => text.replace(/\s+/g, "").toLowerCase();

/** Every piece of writing that must appear on the page. */
function written(sections: ResumeSection[]): string[] {
  const content = mergeContent(sections);
  const header = content.header;
  return [
    header?.name,
    header?.email,
    header?.phone,
    header?.location,
    content.summary,
    ...(content.skills ?? []).flatMap(group => (group.skills?.length ? group.skills : [])),
    ...(content.experiences ?? []).flatMap(e => [e.role, e.company, ...(e.description ?? [])]),
    ...(content.projects ?? []).flatMap(p => [p.name, ...(p.description ?? "").split("\n"), ...(p.technologies ?? [])]),
    ...(content.educations ?? []).flatMap(e => [e.degree, e.field, e.institution, e.graduationDate]),
    ...(content.certifications ?? []).flatMap(c => [c.name, c.issuer]),
    ...(content.achievements ?? []),
    ...(content.languages ?? []).map(l => l.language),
    ...(content.customSections ?? []).flatMap(c => (c.items ?? []).flatMap(i => [i.title, i.description])),
  ]
    .map(value => (value ?? "").trim())
    .filter(Boolean);
}

export function checkLayout(sections: ResumeSection[], layout: CvLayout): CvCheck {
  const { doc, items, spacing } = layout;
  const pages = doc.getNumberOfPages();
  const problems: string[] = [];
  const left = spacing.margin - 0.5;
  const right = PAGE.width - spacing.margin + 1;

  if (items.some(item => item.x < left || item.x + item.width > right)) problems.push("Some text runs past the side margin.");
  if (items.some(item => item.y - item.size < spacing.margin - 1 || item.y > PAGE.height - spacing.margin + 3)) {
    problems.push("Some text runs past the top or bottom margin.");
  }
  for (let page = 1; page <= pages; page++) {
    if (!items.some(item => item.page === page)) problems.push(`Page ${page} is blank.`);
  }
  items.forEach((item, i) => {
    if (item.heading && items[i + 1]?.page !== item.page) problems.push(`The heading "${item.text}" is left alone at the foot of a page.`);
  });
  if (items.some(item => item.url && !/^(https?:\/\/|mailto:)/i.test(item.url))) problems.push("A link won't open.");

  const onPage = squash(items.map(item => item.text).join(""));
  const missing = written(sections).filter(value => !onPage.includes(squash(printable(value))));
  if (missing.length) problems.push(`Left out of the PDF: ${missing.slice(0, 3).join("; ").slice(0, 200)}`);
  if (pages > 3) problems.push(`The CV is ${pages} pages long. Most employers read two.`);

  return { pages, problems };
}

export const checkCv = (sections: ResumeSection[]): CvCheck => checkLayout(sections, layoutCv(sections));
