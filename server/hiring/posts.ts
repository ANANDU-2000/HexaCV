/** A person's own hiring posts. Only they can see them. */
import { randomUUID } from "crypto";
import { rolesIn, type HiringPost, type PostDetails } from "@shared/hiring";
import { findCities, levelOf, minYearsOf, safeApplyUrl } from "../jobs/normalize";
import { isRefusedMailbox, routeOf } from "../recipients";
import { getStore } from "../store";
import { readPost } from "./analyze";

const POSTS = "hiringPosts";
export const MAX_POSTS = 200;

export type HiringPostRecord = HiringPost & { userId: string };

export class PostError extends Error {}

export type NewPost = Omit<PostDetails, "location"> & {
  location: string;
  text: string;
  sourceUrl: string;
  postedOn: string | null;
  email: string | null;
  /** The person says this address takes applications for this job. */
  confirmEmail: boolean;
};

/** Decides where the address came from, and refuses ones a CV must never go to. */
function checkEmail(input: NewPost): Pick<HiringPost, "email" | "emailSource"> {
  const email = input.email?.trim().toLowerCase() || null;
  if (!email) return { email: null, emailSource: null };
  const { emails, rejected } = readPost(input.text);
  if (emails.some(e => e.email === email)) return { email, emailSource: "post" };

  const refused = rejected.find(r => r.email === email);
  // Addresses the post keeps for something else stay refused; an unexplained one can be confirmed.
  if (isRefusedMailbox(email) || (refused && !refused.reason.startsWith("The text doesn't ask"))) {
    throw new PostError(refused?.reason ?? "That mailbox is not for applications.");
  }
  if (!input.confirmEmail) {
    throw new PostError("The post doesn't ask for applications at that address. Confirm that it takes them.");
  }
  return { email, emailSource: "added" };
}

export async function savePost(userId: string, input: NewPost): Promise<HiringPost> {
  const store = getStore();
  if ((await store.count(POSTS, [["userId", "==", userId]])) >= MAX_POSTS) {
    throw new PostError(`You can keep up to ${MAX_POSTS} posts. Delete some first.`);
  }
  const roles = rolesIn(input.title);
  if (roles.length) {
    throw new PostError(`The title lists several roles (${roles.join(", ")}). Keep the one you're applying for.`);
  }
  const address = checkEmail(input);
  const applyUrl = input.applyUrl ? safeApplyUrl(input.applyUrl) ?? "" : "";
  const analysis = readPost(input.text, input.sourceUrl);
  const found = address.email ? [{ email: address.email, context: "" }] : [];
  const post: HiringPost = {
    id: randomUUID().replace(/-/g, ""),
    title: input.title.trim(),
    company: input.company.trim(),
    location: input.location.trim(),
    deadline: input.deadline.trim(),
    salary: input.salary.trim(),
    applyUrl,
    text: input.text,
    sourceUrl: input.sourceUrl ? safeApplyUrl(input.sourceUrl) ?? "" : "",
    postedOn: input.postedOn,
    route: routeOf(input.text, found, applyUrl),
    ...address,
    cities: findCities(input.location),
    workMode: /\bhybrid\b/i.test(input.text) ? "hybrid" : /\bremote\b|work from home/i.test(input.text) ? "remote" : "unknown",
    level: levelOf(input.title),
    minYears: minYearsOf(input.text),
    skills: analysis.skills,
    createdAt: new Date().toISOString(),
  };
  await store.set(POSTS, post.id, { ...post, userId });
  return post;
}

const own = ({ userId: _, ...post }: HiringPostRecord): HiringPost => post;

export async function listPosts(userId: string): Promise<HiringPost[]> {
  const rows = await getStore().list<HiringPostRecord>(POSTS, { where: [["userId", "==", userId]] });
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(own);
}

export async function getPost(userId: string, id: string): Promise<HiringPost | null> {
  const row = await getStore().get<HiringPostRecord>(POSTS, id);
  return row && row.userId === userId ? own(row) : null;
}

export async function removePost(userId: string, id: string): Promise<void> {
  if (await getPost(userId, id)) await getStore().delete(POSTS, id);
}
