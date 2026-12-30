import type { NamedCheck, NamedCheckState } from "@shared/namedChecks";
import type { ResumeAnalysis } from "../../../server/aiResumeAnalyzer";
import type { ResumeJobMatchResult } from "../../../server/resumeJobMatcher";
import type { SectionFinding } from "../../../server/resumeOptimizer";

const CV_PARTS: Record<string, { name: string; looked: string; skipped?: string }> = {
  contact: { name: "Contact details", looked: "Name, email, phone, location and links in the header" },
  summary: { name: "Summary", looked: "Whether there is one, its length and stock phrases" },
  experience: { name: "Experience", looked: "Role, company, dates, bullet points and numbers in each job" },
  skills: { name: "Skills", looked: "How many skills are listed and whether they are grouped" },
  education: { name: "Education", looked: "Institution, degree and graduation date in each entry" },
  structure: { name: "Links", looked: "Whether every web link is a valid address" },
  projects: { name: "Projects", looked: "Description, technologies and link of each project", skipped: "No projects are listed." },
  alignment: { name: "Target role", looked: "Whether the words of your target role appear in the CV", skipped: "No target role was given." },
};

export function cvChecks(analysis: Pick<ResumeAnalysis, "categoryScores" | "checks">): NamedCheck[] {
  return analysis.categoryScores.map((c) => {
    const part = CV_PARTS[c.id] ?? { name: c.label, looked: c.label };
    const problems = analysis.checks
      .filter((x) => x.category === c.id && x.id !== "aligned_terms")
      .map((x) => x.message);
    const state: NamedCheckState = !c.applied ? "not_checked" : problems.length ? "attention" : "found";
    const details = !c.applied ? [part.skipped ?? "Not checked."] : problems.length ? problems : c.notes;
    return { id: c.id, name: part.name, looked: part.looked, state, details };
  });
}

const MATCH_PARTS: Record<string, { name: string; looked: string }> = {
  technical: { name: "Skills the job asks for", looked: "Each required and preferred skill, looked for in your CV" },
  experience: { name: "Years of experience", looked: "The years the job asks for against your dated jobs" },
  responsibilities: { name: "Responsibilities", looked: "Each duty in the job description, looked for in your bullet points" },
  ats: { name: "Job keywords", looked: "Keywords taken from the job description, looked for in your CV" },
  role: { name: "Job title", looked: "The job's title against the titles in your CV" },
  education: { name: "Education", looked: "The degree the job asks for against your education" },
  certification: { name: "Certifications", looked: "Certificates the job names, looked for in your CV" },
  softSkills: { name: "Soft skills", looked: "Each soft skill the job names, looked for in your CV" },
};

export function matchChecks(
  result: Pick<
    ResumeJobMatchResult,
    | "categories"
    | "requirementMatches"
    | "experienceMatch"
    | "educationMatch"
    | "certificationMatch"
    | "responsibilityMatch"
    | "softSkillMatches"
    | "atsKeywords"
    | "roleAlignment"
  >,
): NamedCheck[] {
  const allMatch = (items: Array<{ status: string }>) => items.every((i) => i.status === "MATCH");

  return result.categories.map((c) => {
    const part = MATCH_PARTS[c.id] ?? { name: c.label, looked: c.label };
    let ok = false;
    let details = [c.summary];

    if (c.id === "technical") {
      const named = (...statuses: string[]) =>
        result.requirementMatches.filter((r) => statuses.includes(r.status)).map((r) => r.requirement).join(", ");
      const missing = named("MISSING", "UNCLEAR");
      const partial = named("PARTIAL");
      ok = !missing && !partial;
      if (!ok) {
        details = [
          ...(missing ? [`Not found in your CV: ${missing}.`] : []),
          ...(partial ? [`Partly shown: ${partial}.`] : []),
        ];
      }
    } else if (c.id === "ats") {
      const { matched, missing } = result.atsKeywords;
      ok = missing.length === 0;
      const total = matched.length + missing.length;
      details = [
        `${matched.length} of ${total} keywords appear.${missing.length ? ` Missing: ${missing.join(", ")}.` : ""}`,
      ];
    } else if (c.id === "experience") ok = result.experienceMatch.status === "MATCH";
    else if (c.id === "education") ok = result.educationMatch.status === "MATCH";
    else if (c.id === "certification") ok = result.certificationMatch.status === "MATCH";
    else if (c.id === "responsibilities") ok = allMatch(result.responsibilityMatch.matched);
    else if (c.id === "softSkills") ok = allMatch(result.softSkillMatches);
    else if (c.id === "role") ok = result.roleAlignment === "aligned";

    if (!c.applied) return { id: c.id, ...part, state: "not_checked" as const, details: [c.summary] };
    return { id: c.id, ...part, state: ok ? ("found" as const) : ("attention" as const), details };
  });
}

const SECTION_LOOKED: Record<string, string> = {
  summary: "Your summary, against this job",
  experience: "Your jobs, against the experience and duties the job states",
  skills: "Your skills, against the skills the job requires",
  projects: "Whether your projects show the technologies the job asks for",
  education: "Your education, against what the job states",
  ats: "Keywords taken from the job description, looked for in your CV",
};

export function sectionChecks(findings: SectionFinding[]): NamedCheck[] {
  return findings.map((f) => ({
    id: f.section,
    name: f.section === "ats" ? "Job keywords" : f.label,
    looked: SECTION_LOOKED[f.section] ?? f.label,
    state: f.priority === "low" ? "found" : "attention",
    details: [f.summary.trim()],
  }));
}
