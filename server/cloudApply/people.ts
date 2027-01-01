/** One person's saved form answers, and what they have used today and for free. */
import type { CloudAnswer } from "@shared/cloudApply";
import { getStore } from "../store";

export const PEOPLE = "cloudPeople";

export type Person = {
  userId: string;
  consentAt: string | null;
  answers: CloudAnswer[];
  details?: Record<string, string>;
  /** Applications Hexa sent without a pass, by email or cloud form, ever. */
  freeUsed: number;
  day: string;
  runsToday: number;
  /** Cloud forms sent today. */
  sentToday: number;
  /** Forms the person submitted with Fast Apply today. */
  fastToday?: number;
};

export const dayOf = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** What was saved, with yesterday's counts cleared. */
export function personFrom(saved: Person | null, userId: string, now: Date): Person {
  const day = dayOf(now);
  const base: Person = { userId, consentAt: null, answers: [], freeUsed: 0, day, runsToday: 0, sentToday: 0, fastToday: 0, ...saved };
  return base.day === day ? base : { ...base, day, runsToday: 0, sentToday: 0, fastToday: 0 };
}

export const getPerson = async (userId: string, now = new Date()) => personFrom(await getStore().get<Person>(PEOPLE, userId), userId, now);

/** Changes one thing without losing what another request writes at the same time. */
export async function changePerson(userId: string, now: Date, change: (person: Person) => Partial<Person>): Promise<void> {
  await getStore().transaction(async tx => {
    const person = personFrom(await tx.get<Person>(PEOPLE, userId), userId, now);
    tx.set(PEOPLE, userId, { ...person, ...change(person) });
  });
}
