/**
 * "Tell Hexa": turns one plain sentence into one exact change, without AI, so
 * it is instant and free. It only ever proposes: the person sees the change and
 * says yes. Anything it isn't sure of becomes a question back, never a guess.
 */
import { clock } from "./automation";
import { CITIES, STATES, type City, type IndianState } from "./jobs";
import { ROLE_NAMES } from "./roleSuggest";
import { canonicalSkill, SKILL_NAMES } from "./skills";
import { cityOf } from "./suggestProfile";

export const TELL_MAX = 200;
/** What a sentence may set directly. Everything else is changed in Me. */
export const TELL_DETAILS = ["noticePeriod", "expectedCtc", "currentCtc", "phone", "city"] as const;
export type TellDetail = (typeof TELL_DETAILS)[number];

export type TellChange =
  | { kind: "pause" }
  | { kind: "quiet" }
  | { kind: "start" }
  | { kind: "hours"; startTime: string; endTime: string }
  | { kind: "days"; weekdaysOnly: boolean }
  | { kind: "skills"; skills: string[] }
  | { kind: "places"; cities: City[]; states: IndianState[]; add: boolean }
  | { kind: "roles"; roles: string[]; add: boolean }
  | { kind: "avoid"; company: string }
  | { kind: "detail"; id: TellDetail; value: string }
  /** What the sentence didn't say is asked on the card. */
  | { kind: "job"; company: string; role: string; start: string; left: boolean };

export type Understood = { change: TellChange } | { ask: string } | { question: true };

const UNCLEAR = "I'm not sure what to change. Try one of these, or ask it as a question.";
const QUESTION = /\?\s*$|^(what|why|how|when|where|who|which|can|could|should|is|are|am|do|does|did|will|would|tell me|explain|help me|give me|write|suggest)\b/;
const NOT = /\b(not|no|never|don'?t|didn'?t|doesn'?t|can'?t|cannot|won'?t|isn'?t|without|no longer|stopp?ed|forgot|hate|dislike)\b/;

const split = (text: string) => text.split(/\s*(?:,|;|&|\+(?=\s)|\/(?=\s)|\band\b|\bor\b)\s*/i).map(part => part.trim().replace(/^(also|the|in|at)\s+/i, "").replace(/[.!]+$/, "").trim()).filter(Boolean);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** "9", "9am", "9:30 pm" or "21:00" as HH:mm; null when morning or evening isn't clear. */
function timeOf(text: string, guess?: "am" | "pm"): string | null {
  const m = text.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const half = (m[3]?.toLowerCase() ?? (hour > 12 || m[1].startsWith("0") ? undefined : guess)) as "am" | "pm" | undefined;
  if (half && (hour < 1 || hour > 12)) return null;
  if (half === "pm" && hour < 12) hour += 12;
  if (half === "am" && hour === 12) hour = 0;
  const minutes = Number(m[2] ?? 0);
  return hour > 23 || minutes > 59 ? null : `${String(hour).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Every name has to be a place we know: a list read by half is a wrong list. */
function placesOf(text: string): { cities: City[]; states: IndianState[] } | null {
  const cities: City[] = [];
  const states: IndianState[] = [];
  const names = split(text.replace(/\b(jobs?|city|cities|state|only|please|now|too|also)\b/gi, " ").replace(/\s+/g, " "));
  for (const name of names) {
    const city = cityOf(name);
    const state = STATES.find(s => same(s, name));
    if (city) cities.push(city);
    else if (state) states.push(state);
    else return null;
  }
  return names.length ? { cities, states } : null;
}

function rolesOf(text: string): string[] | null {
  const names = split(text.replace(/\b(jobs?|roles?|work|positions?|only|please|now|too|also)\b/gi, " ").replace(/\s+/g, " "));
  const found = names.map(name => ROLE_NAMES.find(role => same(role, name) || same(role, name.replace(/s$/i, ""))));
  return names.length && found.every(Boolean) ? (found as string[]) : null;
}

const known = (skill: string) => SKILL_NAMES.some(name => same(name, canonicalSkill(skill)));
const pay = (text: string) => {
  const m = text.match(/^(?:rs\.?|₹|inr)?\s*(\d{1,3}(?:\.\d{1,2})?)\s*(lpa|lakhs?(?: per (?:annum|year)| a year)?|l)$/i);
  return m ? `${m[1]} LPA` : null;
};

export function understand(said: string): Understood {
  const whole = said.trim().replace(/\s+/g, " ").replace(/’/g, "'").slice(0, TELL_MAX);
  const text = whole.replace(/^(hi|hey|hello|ok|okay|please|hexa)[ ,]+/gi, "").replace(/^(hexa|please)[ ,]+/gi, "").replace(/[ ,]+please[.!]*$/i, "").replace(/[.!]+$/, "");
  const low = text.toLowerCase();
  if (!low) return { ask: "Say or type what should change." };
  if (QUESTION.test(whole.toLowerCase())) return { question: true };
  let m: RegExpMatchArray | null;

  // Sending. "Don't stop" must never stop, so these match the whole sentence.
  const thing = "(?: (?:sending|applying|auto apply|all|everything|it|emails?|hexa|all sending|all emails?))?";
  if (new RegExp(`^(?:stop|pause|hold|quiet|no (?:emails?|applications?|sending))${thing} (?:for )?today$|^(?:don't|do not) (?:send|apply)(?: anything| any emails?)? today$`).test(low)) return { change: { kind: "quiet" } };
  if (new RegExp(`^(?:stop|pause|hold)${thing}(?: now| for now)?$`).test(low)) return { change: { kind: "pause" } };
  if (new RegExp(`^(?:start|resume|continue|unpause|go on)${thing}(?: (?:again|now|today))*$`).test(low)) return { change: { kind: "start" } };
  if (/^(?:(?:send|apply) )?(?:only )?(?:on )?(?:weekdays(?: only)?|monday to friday)$|^(?:no|not on|don't send on) (?:the )?weekends?$/.test(low)) return { change: { kind: "days", weekdaysOnly: true } };
  if (/^(?:(?:send|apply) )?(?:on )?(?:weekends too|every ?day|all days|all week)$/.test(low)) return { change: { kind: "days", weekdaysOnly: false } };
  if (/^(?:(?:send|apply|hours)(?: only)? )?(?:in the )?mornings?(?: only)?$/.test(low)) return { change: { kind: "hours", startTime: "08:00", endTime: "11:00" } };
  if ((m = low.match(/^(?:(?:please )?(?:send|apply|email|hours|working hours|send emails?)(?: are| is)?(?: only)? )?(?:from |between )?(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\s*(?:to|and|-|until|till)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)(?: only)?$/))) {
    const [startTime, endTime] = [timeOf(m[1], "am"), timeOf(m[2], "pm")];
    return startTime && endTime && startTime < endTime ? { change: { kind: "hours", startTime, endTime } } : { ask: "Which hours? Write them like 9 am to 6 pm." };
  }

  // Facts for forms and emails.
  if (/^(?:i can |i could |i will )?(?:join|start) (?:immediately|right away|today|tomorrow|now)$|^(?:my )?notice(?: period)?(?: is|:)? (?:immediate(?:ly)?|zero|0 days|none|nothing)$|^(?:i have )?no notice(?: period)?$/.test(low)) return { change: { kind: "detail", id: "noticePeriod", value: "Immediately" } };
  if (/\bnotice\b/.test(low)) {
    m = low.match(/^(?:my |i have (?:an? )?)?(?:notice(?: period)?(?: is| now|:)*(?: now)? )?(\d{1,3}|one|two|three)[ -]?(days?|weeks?|months?)(?:'s?)?(?: of)?(?: notice(?: period)?)?$/);
    const n = m && (Number(m[1]) || { one: 1, two: 2, three: 3 }[m[1]]);
    if (!m || !n || (m[1].match(/^\d/) && n > 180)) return { ask: "How many days is your notice period? Say it like: my notice is 30 days." };
    const unit = m[2].startsWith("day") ? "day" : m[2].startsWith("week") ? "week" : "month";
    const days = unit === "month" ? n * 30 : unit === "week" ? n * 7 : n;
    return { change: { kind: "detail", id: "noticePeriod", value: `${days} days` } };
  }
  if ((m = text.match(/^(?:my )?(expected|current|present)(?: annual| yearly)? (?:salary|pay|ctc|package)(?: is| now|:)* (.+)$/i)) || (m = text.match(/^(i (?:want|expect|need)|i (?:get|earn|make)) (.+?)(?: now)?$/i))) {
    const value = pay(m[2].trim());
    if (value) return { change: { kind: "detail", id: /^(expected|i (want|expect|need))/i.test(m[1]) ? "expectedCtc" : "currentCtc", value } };
    if (/^(expected|current|present)/i.test(m[1])) return { ask: "How much a year? Say it in lakhs, like: my expected pay is 6 LPA." };
  }
  if ((m = text.match(/^my (?:new )?(?:phone|mobile)(?: number)?(?: is| has changed to| changed to|:)? ([+\d][\d -]{7,16})$/i))) {
    const digits = m[1].replace(/[^\d+]/g, "");
    return /^(\+?91|0)?[6-9]\d{9}$/.test(digits) ? { change: { kind: "detail", id: "phone", value: digits } } : { ask: "That phone number doesn't look complete. Say all 10 digits." };
  }
  if ((m = text.match(/^(?:i(?: have|'ve)? moved to|i(?: now)? live in|i live now in) (.+?)(?: now)?$/i))) {
    const city = cityOf(m[1]);
    return city ? { change: { kind: "detail", id: "city", value: city } } : { ask: "I don't know that city. Change it in Me, under your details." };
  }

  // A new job, before skills: "I started work at Infosys".
  if ((m = text.match(/^(?:i(?:'ve| have)? (?:got|have|found) (?:a )?|i(?:'ve| have)? (?:started|joined)(?: (?:a|my))? ?|started (?:a )?)?(?:new )?(?:job|work|role|working)(?: as (?:an? )?(.+?))? (?:at|in|with) (.+)$/i)) || (m = text.match(/^i(?:'ve| have)? (?:just )?joined ()(.+?)$/i)) || (m = text.match(/^i (?:now )?work(?: now)? as (?:an? )?(.+?) (?:at|in|with) (.+)$/i))) {
    if (NOT.test(low)) return { ask: UNCLEAR };
    const as = m[2].match(/^(.+?) as (?:an? )?(.+)$/i);
    const company = (as?.[1] ?? m[2]).trim();
    if (cityOf(company)) return { ask: "Which company is the new job at?" };
    return { change: { kind: "job", company: company.slice(0, 100), role: (m[1] || as?.[2] || "").trim().slice(0, 80), start: "", left: false } };
  }

  if ((m = text.match(/^(?:don't|do not|never) (?:apply|send)(?: anything| my cv| emails?)? (?:to|at) (.+)$/i)) || (m = text.match(/^(?:avoid|block|skip) (.+)$/i))) {
    const company = m[1].trim();
    return cityOf(company) || split(company).length !== 1 || /^(this|that|it|them|any|all)\b/i.test(company) ? { ask: "Which one company should I never apply to?" } : { change: { kind: "avoid", company: company.slice(0, 80) } };
  }

  // From here on, one "not" could turn the meaning round.
  if (NOT.test(low)) return { ask: UNCLEAR };

  if ((m = text.match(/^(?:i(?:'ve| have)? (?:just |now |also |recently )*(?:learn(?:ed|t)|know|completed|finished learning|studied)|i can (?:now )?use|(?:please )?add(?: (?:a |the )?(?:new )?skills?(?: of)?:?)?|(?:a )?new skills?(?: is| are|:)?) (.+?)(?: (?:now|too|as well|to my (?:cv|skills|profile)|as (?:a )?skills?))*$/i))) {
    const names = split(m[1]).map(canonicalSkill);
    if (names.length && names.length <= 10 && names.every(known)) return { change: { kind: "skills", skills: names } };
    const places = /^(please )?add\b/i.test(text) ? placesOf(m[1]) : null;
    if (places) return { change: { kind: "places", ...places, add: true } };
    const roles = /^(please )?add\b/i.test(text) ? rolesOf(m[1]) : null;
    if (roles) return { change: { kind: "roles", roles, add: true } };
    // A short new name may be a real skill we don't list. A long one is a story.
    if (names.length && /skill|learn|know/i.test(text) && names.every(n => n.split(" ").length <= 3 && /^[a-z0-9\u00c0-\uffff.+#\/ -]{2,40}$/i.test(n) && !/\b(a lot|things?|stuff|new|many|more|how|something|everything|about|it|this|that)\b/i.test(n))) return { change: { kind: "skills", skills: names } };
    return { ask: "Which skill should I add? Say its name, like: I learned React." };
  }

  // Places and roles. "Only" replaces what was there; "also" adds to it.
  const add = /\b(also|too|as well|add)\b/.test(low);
  const wanted = text.replace(/^(?:(?:i(?:'m| am)?|jobs?|now|only|also|just|want|need|looking for|to work|work|search|find|look|apply|for|change|switch|set|my|place|places|city|cities|roles?|to|in|at|open|:)\s+)+/i, "").replace(/\s+(?:only|too|also|as well|now)$/i, "");
  const signal = /\b(only|also|too|as well|jobs?|want|looking for|work in|change|switch|set|cities|city|places?|roles?|search|find)\b/.test(low);
  if (signal || split(wanted).length === 1) {
    const places = placesOf(wanted);
    if (places) return signal ? { change: { kind: "places", ...places, add } } : { ask: `Should I look only in ${wanted}, or there too? Say "only ${wanted}" or "also ${wanted}".` };
    const roles = rolesOf(wanted);
    if (roles) return signal ? { change: { kind: "roles", roles, add } } : { ask: `Should I look only for ${wanted} jobs, or for those too? Say "only ${wanted} jobs" or "also ${wanted} jobs".` };
    // One clear job in one clear place would be two changes: one at a time.
    if (/^(only|also)\b/.test(low)) return { ask: "I know these cities best: " + CITIES.slice(0, 6).join(", ") + ". Say one change at a time, like: only Kochi." };
  }
  return { ask: UNCLEAR };
}

const list = (names: readonly string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const DETAIL_NAME: Record<TellDetail, string> = { noticePeriod: "Notice period", expectedCtc: "Expected pay per year", currentCtc: "Current pay per year", phone: "Phone number", city: "Current city" };

export type Before = { cities: string[]; states: string[]; roles: string[]; details: Record<string, string>; startTime: string; endTime: string; weekdaysOnly?: boolean };

/** The exact change, in the words of the card: what it is, was and becomes, and what else moves with it. */
export function describe(change: TellChange, now: Before): { title: string; was?: string; becomes?: string; also?: string } {
  const unsent = "Waiting applications are updated too. Sent ones stay as they are.";
  switch (change.kind) {
    case "pause":
      return { title: "Pause all sending", also: "Nothing goes out until you start again." };
    case "quiet":
      return { title: "Send nothing more today", also: "Waiting emails move to the next sending day. Sending starts again by itself." };
    case "start":
      return { title: "Start sending again" };
    case "hours":
      return { title: "Change the sending hours", was: `${clock(now.startTime)} to ${clock(now.endTime)}`, becomes: `${clock(change.startTime)} to ${clock(change.endTime)}`, also: "Waiting emails move to the new hours. Ones you timed yourself stay." };
    case "days":
      return { title: change.weekdaysOnly ? "Send on weekdays only" : "Send every day", was: now.weekdaysOnly ? "Monday to Friday" : "Every day", becomes: change.weekdaysOnly ? "Monday to Friday" : "Every day" };
    case "skills":
      return { title: `Add ${list(change.skills)} to your CV and profile`, also: unsent };
    case "places": {
      const before = [...now.cities, ...now.states];
      const named = [...change.cities, ...change.states];
      return {
        title: change.add ? `Also look in ${list(named)}` : `Look only in ${list(named)}`,
        was: before.length ? list(before) : "Any place",
        becomes: list(change.add ? Array.from(new Set([...before, ...named])) : named),
        also: change.add ? undefined : "Automatic emails waiting for other places are stopped. Remote jobs stay.",
      };
    }
    case "roles":
      return {
        title: change.add ? `Also look for ${list(change.roles)} jobs` : `Look only for ${list(change.roles)} jobs`,
        was: now.roles.length ? list(now.roles) : "Not set",
        becomes: list(change.add ? Array.from(new Set([...now.roles, ...change.roles])) : change.roles),
        also: "This is for new jobs. What is waiting stays.",
      };
    case "avoid":
      return { title: `Never apply to ${change.company}`, also: "Automatic emails waiting for them are stopped." };
    case "detail":
      return { title: `Change your ${DETAIL_NAME[change.id].toLowerCase()}`, was: now.details[change.id] || "Not set", becomes: change.value, also: "Forms and emails that haven't gone use it from now on." };
    case "job":
      return { title: `Add your new job at ${change.company}`, also: unsent };
  }
}
