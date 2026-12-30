/** Which parts of a CV hold something. A plain reading of the fields, not a score. */
import { mergeContent } from "@shared/applications";
import type { ResumeSection } from "@shared/types";

const has = (value?: string | null) => !!value?.trim();

export function cvParts(sections: ResumeSection[]): { name: string; filled: boolean }[] {
  const cv = mergeContent(sections);
  return [
    { name: "Name, email, phone", filled: has(cv.header?.name) && has(cv.header?.email) && has(cv.header?.phone) },
    { name: "Summary", filled: has(cv.summary) },
    { name: "Experience", filled: !!cv.experiences?.some(e => has(e.role) || has(e.company)) },
    { name: "Projects", filled: !!cv.projects?.some(p => has(p.name)) },
    { name: "Skills", filled: !!cv.skills?.some(group => group.skills?.some(has)) },
    { name: "Education", filled: !!cv.educations?.some(e => has(e.degree) || has(e.institution)) },
  ];
}
