/**
 * Section-by-section suggestions from what the resume says. Rules only, and they
 * ask for facts: nothing here writes an achievement for anyone.
 */
import { mergeContent, resumeSections } from "./applications";

export type Advice = { section: string; message: string };

const WEAK = /^(responsible for|worked on|helped|involved in|assisted|duties included)\b/i;
const HAS_NUMBER = /\d/;

export function adviseResume(content: string): Advice[] {
  const merged = mergeContent(resumeSections(content));
  const advice: Advice[] = [];
  const add = (section: string, message: string) => advice.push({ section, message });

  const summary = merged.summary?.trim() ?? "";
  if (!summary) add("Summary", "Add two or three lines on what you do and the role you want.");
  else if (summary.length > 450) add("Summary", "It is long. Keep the two or three points that matter most for the role.");

  if (!merged.skills?.some(c => c.skills?.length)) add("Skills", "List the tools and languages you have actually used.");

  for (const job of merged.experiences ?? []) {
    const name = [job.role, job.company].filter(Boolean).join(" at ") || "One role";
    const bullets = (job.description ?? []).filter(b => b.trim());
    if (!bullets.length) add("Experience", `${name}: add what you did there, one point per line.`);
    const weak = bullets.find(b => WEAK.test(b.trim()));
    if (weak) add("Experience", `${name}: "${weak.slice(0, 80)}" could start with what you did (built, fixed, wrote).`);
    if (bullets.length && !bullets.some(b => HAS_NUMBER.test(b))) {
      add("Experience", `${name}: if you know a real figure (users, time saved, size), add it. Leave it out if you don't.`);
    }
  }
  if (!merged.experiences?.length && !merged.projects?.length) {
    add("Projects", "With no work experience listed, add a project you built and what it does.");
  }
  for (const project of merged.projects ?? []) {
    if (!project.description?.trim()) add("Projects", `${project.name || "One project"}: say what it does and what you built.`);
  }
  if (!merged.educations?.length) add("Education", "Add your highest qualification.");
  return advice;
}
