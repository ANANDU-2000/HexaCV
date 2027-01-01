/**
 * Reads what company forms require, where the form is public, and notes the
 * questions nothing saved at setup can answer. Only questions are kept.
 */
import type { CompanyForm } from "@shared/companies";
import { DETAIL_FIELDS } from "@shared/cloudApply";
import { formAnswers } from "@shared/formAnswers";
import { getStore } from "../store";
import { fetchJson, type FetchDeps } from "./http";
import type { IndexEntry } from "./jobIndex";
import type { JobSource } from "./sources";

const FORMS = "companyForms";
const PER_RUN = 12;
const AGAIN_MS = 7 * 86_400_000;

/** Someone who answered everything at setup. */
const EVERYTHING = {
  ...Object.fromEntries(DETAIL_FIELDS.map(f => [f.id, "1"])),
  country: "India", relocate: "Yes", workIndia: "Yes", needsVisa: "No", office: "Yes", shifts: "Yes",
  english: "Good", pastCompanies: "None", privacyOk: "Yes", surveyOk: "Yes", currentCompany: "Zedwork",
};
const BASIC = /^((first|last|full|legal|preferred|middle)\b.*name|name\b|e-?mail|resume|cv\b|cover letter)/;

type Question = { label?: unknown; required?: unknown };

export function readForm(questions: Question[], company: string): { required: number; missing: string[] } {
  const answers = formAnswers(EVERYTHING, { company, employers: ["Zedwork"], inIndia: true, placeOk: true }).map(a => new RegExp(a.match));
  const labels = questions.flatMap(q => (q.required && typeof q.label === "string" ? [q.label.replace(/\s+/g, " ").trim()] : [])).filter(l => l && !BASIC.test(l.toLowerCase()));
  return {
    required: labels.length,
    missing: labels.filter(label => !answers.some(a => a.test(label.toLowerCase().slice(0, 140)))).map(l => l.slice(0, 160)).slice(0, 30),
  };
}

const jobNumber = (url: string) => /\/jobs\/(\d+)/.exec(url)?.[1] ?? /[?&]gh_jid=(\d+)/.exec(url)?.[1];

/** A few companies each run, longest unchecked first. One that can't be read never stops a refresh. */
export async function checkForms(sources: JobSource[], entries: IndexEntry[], deps: FetchDeps = {}, now = new Date()): Promise<number> {
  const store = getStore();
  const held = new Map((await store.list<CompanyForm>(FORMS)).map(f => [f.id, f]));
  const due = sources
    .filter(s => s.type === "greenhouse" && s.enabled && now.getTime() - Date.parse(held.get(s.id)?.checkedAt ?? "1970-01-01") > AGAIN_MS)
    .sort((a, b) => (held.get(a.id)?.checkedAt ?? "").localeCompare(held.get(b.id)?.checkedAt ?? ""));
  let read = 0;
  for (const source of due) {
    if (read >= PER_RUN) break;
    const id = entries.filter(e => e.sourceId === source.id && !e.hidden && !e.country).map(e => jobNumber(e.applyUrl)).find(Boolean);
    if (!id) continue;
    read++;
    try {
      const body = (await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(source.token)}/jobs/${id}?questions=true`, {}, deps)) as { questions?: Question[] };
      if (!Array.isArray(body?.questions)) continue;
      await store.set(FORMS, source.id, { id: source.id, company: source.company, ...readForm(body.questions, source.company), checkedAt: now.toISOString() } satisfies CompanyForm);
    } catch (error) {
      console.warn(`[jobs] form of ${source.id} not read:`, (error as Error).message);
    }
  }
  return read;
}

export const listForms = async () => (await getStore().list<CompanyForm>(FORMS)).sort((a, b) => b.missing.length - a.missing.length || a.company.localeCompare(b.company));
