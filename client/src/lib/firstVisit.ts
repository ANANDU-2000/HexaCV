/**
 * The first visit, one question at a time. Answers stay in this tab until they
 * are saved, so someone can answer first and make an account last.
 */
import { mergeContent, type resumeSections } from "@shared/applications";
import type { CareerProfile, City } from "@shared/jobs";
import { extractSkills } from "@shared/skills";
import { fillBlanks, suggestProfile } from "@shared/suggestProfile";

const KEY = "hexacv_first_visit";

export type Question = "found" | "years" | "roles" | "cities";

export type Answers = {
  name: string;
  skills: string[];
  /** Skills on offer: those read from the CV and those they added. */
  skillChoices: string[];
  years: number | null;
  /** The CV didn't say how long they have worked, so that is its own question. */
  askYears: boolean;
  roles: string[];
  cities: City[];
  remote: boolean;
  /** Every question is answered; only saving is left. */
  ready: boolean;
  /** The CV in this tab they came from. */
  draftId?: string;
};

/** Answers kept in this tab count only for the CV they came from, or once they only need saving. */
export const stillCounts = (answers: Answers | null, draftId: string | undefined, signedIn: boolean): answers is Answers =>
  !!answers && ((signedIn && answers.ready) || (!!draftId && answers.draftId === draftId));

/** "ASHA NAIR" reads "Asha". */
export function firstName(full: string | null | undefined): string {
  const first = (full ?? "").trim().split(/\s+/)[0] ?? "";
  return first.length > 2 && first === first.toUpperCase() ? first[0] + first.slice(1).toLowerCase() : first;
}

const unique = (list: string[]) => {
  const seen = new Set<string>();
  return list.filter(item => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
};

/** Skills written in the CV that our own list doesn't know. Left out, the person would think they weren't read. */
const unlisted = (sections: ReturnType<typeof resumeSections>) =>
  (mergeContent(sections).skills ?? [])
    .flatMap(group => group.skills ?? [])
    .map(skill => skill.trim())
    .filter(skill => skill.length > 1 && skill.length <= 30 && !extractSkills(skill).length);

/** What the CV and the saved profile already say, for the person to check. */
export function answersFrom({ sections, profile, name, newCv }: {
  sections: ReturnType<typeof resumeSections>;
  profile: CareerProfile;
  name?: string | null;
  /** Just uploaded, so its skills join the ones saved before. */
  newCv: boolean;
}): Answers {
  const read = suggestProfile(sections);
  const filled = fillBlanks(profile, read) ?? profile;
  const skills = unique(newCv ? [...filled.skills, ...read.skills, ...unlisted(sections)] : filled.skills).slice(0, 40);
  return {
    name: firstName(name),
    skills,
    skillChoices: skills,
    years: filled.yearsExperience,
    askYears: filled.yearsExperience === null,
    roles: filled.targetRoles,
    cities: filled.cities as City[],
    remote: !filled.workModes.length || filled.workModes.includes("remote"),
    ready: false,
  };
}

export const questionsFor = (answers: Answers): Question[] => ["found", ...(answers.askYears ? (["years"] as const) : []), "roles", "cities"];

/** The profile to save: their answers over what was there, everything unasked left alone. */
export function profileWith(answers: Answers, saved: CareerProfile, keepSkills: boolean) {
  const { updatedAt: _, ...rest } = saved;
  const modes = saved.workModes;
  const chosen: CareerProfile["workModes"] = answers.remote
    ? modes.length ? Array.from(new Set([...modes, "remote" as const])) : []
    : modes.some(m => m !== "remote") ? modes.filter(m => m !== "remote") : ["hybrid", "onsite"];
  return {
    ...rest,
    // Answered before signing in, so the account may hold skills they were never shown.
    skills: unique(keepSkills ? [...answers.skills, ...saved.skills] : answers.skills).map(s => s.slice(0, 40)).slice(0, 40),
    yearsExperience: answers.years,
    targetRoles: unique(answers.roles.map(r => r.trim().slice(0, 60))).slice(0, 5),
    cities: answers.cities,
    // "Anywhere" means no state holds them back either.
    states: answers.cities.length ? saved.states : [],
    workModes: chosen,
  };
}

export function loadAnswers(): Answers | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return saved && Array.isArray(saved.skills) && Array.isArray(saved.roles) && Array.isArray(saved.cities) ? saved : null;
  } catch {
    return null;
  }
}

export function keepAnswers(answers: Answers | null): void {
  try {
    if (answers) sessionStorage.setItem(KEY, JSON.stringify(answers));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* A full or blocked store only means they answer again after signing in. */
  }
}
