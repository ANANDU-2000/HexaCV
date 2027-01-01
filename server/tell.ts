/** Makes one change the person said yes to. What was sent never changes. */
import { randomUUID } from "crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { isSampleCv, mergeContent, resumeSections } from "@shared/applications";
import { detailLine } from "@shared/details";
import { CITIES, STATE_CITIES, STATES, type CareerProfile } from "@shared/jobs";
import { placeOf } from "@shared/suggestProfile";
import { TELL_DETAILS, type Before, type TellChange } from "@shared/tell";
import { protectedProcedure, router, singleFlight } from "./_core/trpc";
import { pickMain } from "./applications/mainCv";
import { ApplicationError, patchApplication } from "./applications/store";
import { addNews, putSections, remakeUnsent, unsentOf, withSection } from "./applications/useCv";
import { getRule, patchRule } from "./automation/access";
import { listItems, logActivity, moveItem } from "./automation/queue";
import { replan } from "./automation/schedule";
import { cancelItem } from "./automation/send";
import { getSettings } from "./automation/settings";
import { localParts, nextSendTime } from "./automation/time";
import { forgetFilledForm, getPerson, saveDetails } from "./cloudApply/service";
import * as db from "./db";
import { getProfile, saveProfile } from "./jobs/profile";
import { getJob } from "./jobs/search";

const words = (max: number) => z.string().trim().min(1).max(max);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("quiet") }),
  z.object({ kind: z.literal("hours"), startTime: time, endTime: time }),
  z.object({ kind: z.literal("days"), weekdaysOnly: z.boolean() }),
  z.object({ kind: z.literal("skills"), skills: z.array(words(40)).min(1).max(10) }),
  z.object({ kind: z.literal("places"), cities: z.array(z.enum(CITIES)).max(20), states: z.array(z.enum(STATES as [(typeof STATES)[number], ...typeof STATES])).max(20), add: z.boolean() }),
  z.object({ kind: z.literal("roles"), roles: z.array(words(60)).min(1).max(10), add: z.boolean() }),
  z.object({ kind: z.literal("avoid"), company: words(80) }),
  z.object({ kind: z.literal("detail"), id: z.enum(TELL_DETAILS), value: words(60) }),
  z.object({ kind: z.literal("job"), company: words(100), role: words(80), start: z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/, "Choose the month you started."), left: z.boolean() }),
]);
type Change = z.infer<typeof change>;
type Of<K extends TellChange["kind"]> = Extract<Change, { kind: K }>;

const refuse = (message: string): never => {
  throw new TRPCError({ code: "PRECONDITION_FAILED", message });
};
const join = <T,>(a: readonly T[], b: readonly T[]) => Array.from(new Set([...a, ...b]));
/** As many as Me keeps. */
const MAX_ROLES = 5;
const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function before(userId: string): Promise<Before & { jobNow: string | null }> {
  const [profile, rule, person, resumes] = await Promise.all([getProfile(userId), getRule(userId), getPerson(userId), db.listResumes(userId)]);
  const cv = pickMain(rule.resumeId, resumes);
  const current = cv && mergeContent(resumeSections(cv.content)).experiences?.filter(e => e.current);
  return {
    cities: profile.cities, states: profile.states, roles: profile.targetRoles, details: person.details ?? {},
    startTime: rule.startTime, endTime: rule.endTime, weekdaysOnly: rule.weekdaysOnly,
    jobNow: current?.length === 1 ? current[0].company : null,
  };
}

/** Stops automatic emails the change rules out. Ones the person timed themselves are theirs. */
async function stopWaiting(userId: string, why: string, unwanted: (item: { jobId: string | null; company: string }) => Promise<boolean> | boolean) {
  let stopped = 0;
  for (const item of await listItems(userId)) {
    if (item.manual || !["confirm", "scheduled"].includes(item.status) || !(await unwanted(item))) continue;
    if (await cancelItem(item, why)) stopped++;
  }
  return stopped;
}

/** Jobs are looked through again at the next check instead of waiting for its turn. */
async function lookAgain(userId: string) {
  if ((await getRule(userId)).status === "active") await patchRule(userId, { lastPreparedAt: null });
}

async function patchProfile(userId: string, patch: (profile: CareerProfile) => Partial<CareerProfile>) {
  const { updatedAt: _, ...profile } = await getProfile(userId);
  return saveProfile(userId, { ...profile, ...patch({ ...profile, updatedAt: null }) });
}

async function places(userId: string, c: Of<"places">): Promise<string> {
  if (!c.cities.length && !c.states.length) refuse("Say which city.");
  const profile = await patchProfile(userId, now => (c.add ? { cities: join(now.cities, c.cities), states: join(now.states, c.states) } : { cities: c.cities, states: c.states, relocate: false }));
  await lookAgain(userId);
  if (c.add) return "Done. I look there too.";
  const fine = new Set<string>([...profile.cities, ...profile.states.flatMap(s => STATE_CITIES[s] as readonly string[])]);
  const stopped = await stopWaiting(userId, "You changed the places you want.", async item => {
    const job = item.jobId ? await getJob(item.jobId) : null;
    return !!job && job.workMode !== "remote" && job.cities.length > 0 && !job.cities.some(city => fine.has(city));
  });
  return stopped ? `Done. ${stopped} waiting ${stopped === 1 ? "email" : "emails"} for other places stopped.` : "Done. I look only there now.";
}

/** Saves the fact, and puts it right wherever it is already written but hasn't gone. */
async function detail(userId: string, c: Of<"detail">): Promise<string> {
  const old = (await getPerson(userId)).details ?? {};
  // A new city can mean a new state and country.
  await saveDetails(userId, c.id === "city" ? { city: c.value, ...placeOf(c.value) } : { [c.id]: c.value });
  const next = { ...old, [c.id]: c.value };
  let updated = 0;
  for (const app of await unsentOf(userId)) {
    await forgetFilledForm(app.id);
    const [was, now] = [detailLine(app.job.description, old), detailLine(app.job.description, next)];
    if (!was || was === now || !app.email?.body.includes(was)) continue;
    await patchApplication(userId, app.id, a => (a.email ? { email: { ...a.email, body: a.email.body.replace(was, now) } } : {}));
    updated++;
  }
  return updated ? `Saved, and changed in ${updated} waiting ${updated === 1 ? "email" : "emails"}.` : "Saved. Forms and emails use it from now on.";
}

const remadeWords = (remade: number) => (remade ? ` ${remade} waiting ${remade === 1 ? "application" : "applications"} updated.` : "");

async function newJob(userId: string, c: Of<"job">, now: Date): Promise<string> {
  if (c.start > now.toISOString().slice(0, 7)) refuse("That month hasn't come yet. Add the job once you have started.");
  const cv = pickMain((await getRule(userId)).resumeId, await db.listResumes(userId)) ?? refuse("Add your CV first.");
  const sections = resumeSections(cv.content);
  if (isSampleCv(sections)) refuse("This is a sample CV, not yours. Add your own in My CV first.");
  const jobs = mergeContent(sections).experiences ?? [];
  if (jobs.some(e => plain(e.company) === plain(c.company) && plain(e.role) === plain(c.role) && e.current)) return "That job is already on your CV.";
  const current = jobs.filter(e => e.current);
  // Only the one job they were shown on the card is closed.
  const ends = c.left && current.length === 1 ? current[0].id : null;
  await putSections(
    userId,
    cv,
    withSection(sections, "experience", content => ({
      ...content,
      experiences: [
        { id: randomUUID().slice(0, 8), company: c.company, role: c.role, startDate: c.start, endDate: "", current: true, description: [] },
        ...(content.experiences ?? []).map(e => (e.id === ends ? { ...e, current: false, endDate: c.start } : e)),
      ],
    }))
  );
  await saveDetails(userId, { currentCompany: c.company, currentTitle: c.role });
  const { remade } = await remakeUnsent(userId, cv.id);
  return `Added to your CV.${remadeWords(remade)}`;
}

export async function makeChange(userId: string, c: Change, now = new Date()): Promise<string> {
  const rule = await getRule(userId);
  switch (c.kind) {
    case "quiet": {
      if (rule.status === "off") refuse("Auto Apply is off, so nothing is being sent.");
      if (rule.status === "paused") return "Sending is already paused.";
      const today = localParts(now, rule.timezone).day;
      const quiet = await patchRule(userId, { quietDay: today });
      await logActivity(userId, "quiet", "Nothing more sends today.");
      await replan(quiet, await getSettings(), now);
      for (const item of await listItems(userId)) {
        if (item.manual && item.status === "scheduled" && localParts(new Date(item.scheduledAt), rule.timezone).day === today) {
          await moveItem(item.id, ["scheduled"], { scheduledAt: nextSendTime(now, quiet).toISOString() });
        }
      }
      return "Done. Nothing more goes out today.";
    }
    case "hours":
    case "days": {
      if (c.kind === "hours" && c.startTime >= c.endTime) refuse("The sending hours must end after they start.");
      const next = await patchRule(userId, c.kind === "hours" ? { startTime: c.startTime, endTime: c.endTime } : { weekdaysOnly: c.weekdaysOnly });
      await replan(next, await getSettings(), now);
      return "Done. Waiting emails moved to fit.";
    }
    case "skills": {
      const { added } = await addNews(userId, { skills: c.skills }, now);
      if (!added) return "That's already on your CV.";
      const cv = pickMain(rule.resumeId, await db.listResumes(userId))!;
      const { remade } = await remakeUnsent(userId, cv.id);
      return `Added to your CV and profile.${remadeWords(remade)}`;
    }
    case "places":
      return places(userId, c);
    case "roles":
      await patchProfile(userId, p => {
        const targetRoles = c.add ? join(p.targetRoles, c.roles) : c.roles;
        if (targetRoles.length > MAX_ROLES) refuse(`I can look for ${MAX_ROLES} job names at most. Say "only" to replace the ones you have.`);
        return { targetRoles };
      });
      await lookAgain(userId);
      return "Done. New jobs follow this.";
    case "avoid": {
      await patchProfile(userId, p => {
        if (p.excludedCompanies.length >= 50) refuse("That list is full. Remove a company in Me first.");
        return { excludedCompanies: [...p.excludedCompanies, c.company] };
      });
      const stopped = await stopWaiting(userId, "You said never to apply there.", item => plain(item.company) === plain(c.company));
      return stopped ? `Done. ${stopped} waiting ${stopped === 1 ? "email" : "emails"} stopped.` : `Done. I won't apply to ${c.company}.`;
    }
    case "detail":
      return detail(userId, c);
    case "job":
      return newJob(userId, c, now);
  }
}

export const tellRouter = router({
  /** What things are now, for the "was" side of the card. */
  now: protectedProcedure.query(({ ctx }) => before(ctx.user.id)),
  /** Only after the person pressed Yes on the card. */
  change: protectedProcedure.use(singleFlight).input(change).mutation(async ({ input, ctx }) => {
    try {
      return { done: await makeChange(ctx.user.id, input) };
    } catch (error) {
      if (error instanceof ApplicationError) throw new TRPCError({ code: error.code, message: error.message });
      throw error;
    }
  }),
});
