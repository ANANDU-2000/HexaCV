/** What a CV leaves out or contradicts, to ask the person about. Never filled in for them. */
import { mergeContent } from "./applications";
import { isInternship, monthIndex } from "./cvOrder";
import type { ResumeSection } from "./types";

export function cvQuestions(sections: ResumeSection[], now = new Date()): string[] {
  const content = mergeContent(sections);
  const header = content.header;
  const questions: string[] = [];
  if (!header?.name?.trim()) questions.push("Your name is missing.");
  if (!header?.email?.trim()) questions.push("Your email address is missing.");
  if (!header?.phone?.trim()) questions.push("No phone number. Most employers expect one.");

  const jobs = content.experiences ?? [];
  for (const job of jobs) {
    const label = job.role || job.company || "One job";
    if (!job.startDate?.trim()) questions.push(`${label}: when did it start?`);
    else if (!job.current && !job.endDate?.trim()) questions.push(`${label}: when did it end, or is it your current job?`);
    if (!job.description?.some(line => line.trim())) questions.push(`${label}: what did you do there?`);
  }

  // Two full-time jobs for months at the same time is often a typing slip.
  const today = now.getFullYear() * 12 + now.getMonth();
  const spans = jobs
    .filter(job => !isInternship(job.role))
    .map(job => ({
      job,
      start: monthIndex(job.startDate),
      end: job.current ? today : monthIndex(job.endDate, 11),
    }));
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const [a, b] = [spans[i], spans[j]];
      if (a.start === null || a.end === null || b.start === null || b.end === null) continue;
      if (Math.min(a.end, b.end) - Math.max(a.start, b.start) >= 2) {
        questions.push(`${a.job.role} and ${b.job.role} overlap in time. Are both dates right?`);
      }
    }
  }
  if (!(content.educations ?? []).length) questions.push("No education listed.");
  if (!(content.skills ?? []).some(group => group.skills?.length)) questions.push("No skills listed.");
  return questions.slice(0, 8);
}
