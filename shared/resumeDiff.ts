/** What differs between two saved resumes, section by section, line by line. */
import { resumeSections } from "./applications";
import type { ResumeSectionType } from "./types";

export type SectionDiff = { section: ResumeSectionType; added: string[]; removed: string[] };

const SKIP = new Set(["id", "descriptionEdited", "summaryUserEdited", "availableOnRequest", "current"]);

function lines(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    if (value.trim()) out.push(value.trim());
  } else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) if (!SKIP.has(key)) lines(v, out);
  }
  return out;
}

function bySection(content: string) {
  const map = new Map<ResumeSectionType, string[]>();
  for (const section of resumeSections(content)) {
    if (section.visible === false) continue;
    map.set(section.type, [...(map.get(section.type) ?? []), ...lines(section.content)]);
  }
  return map;
}

const without = (from: string[], other: string[]) => {
  const left = [...other];
  return from.filter(line => {
    const i = left.indexOf(line);
    if (i < 0) return true;
    left.splice(i, 1);
    return false;
  });
};

export function diffResumes(before: string, after: string): SectionDiff[] {
  const a = bySection(before);
  const b = bySection(after);
  const sections = Array.from(new Set([...Array.from(a.keys()), ...Array.from(b.keys())]));
  return sections
    .map(section => ({
      section,
      added: without(b.get(section) ?? [], a.get(section) ?? []),
      removed: without(a.get(section) ?? [], b.get(section) ?? []),
    }))
    .filter(d => d.added.length || d.removed.length);
}
