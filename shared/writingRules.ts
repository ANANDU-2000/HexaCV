/**
 * How HexaCV writes: the rules given to the writing models and the same rules
 * checked afterwards without AI.
 *
 * The stock-phrase and weak-opener lists are our own, drawing on the lists in
 * srbhr/Resume-Matcher (Apache-2.0, apps/backend/app/prompts/refinement.py and
 * writing.py) and blader/humanizer (MIT). Rules that ask a model to add or
 * estimate figures, found in some public resume skills, are deliberately left out.
 */

import { extractSkills } from "./skills";

/** Wording that reads as machine-written or says nothing. */
export const STOCK_PHRASES: RegExp[] = [
  /results[- ](driven|oriented)/i,
  /\b(highly )?motivated (self[- ]starter|individual|professional)\b/i,
  /self[- ]starter/i,
  /passionate (and|about|individual|professional|developer|engineer)/i,
  /dynamic (and|individual|professional)/i,
  /proven (track record|ability)/i,
  /track record of/i,
  /cutting[- ]edge|bleeding[- ]edge|state[- ]of[- ]the[- ]art/i,
  /best[- ]in[- ]class|world[- ]class|game[- ]chang|paradigm|synerg/i,
  /\bspearhead|\borchestrat|\bchampion(ed|ing)\b|\bleverag|\brevolutioni[sz]|\bpioneer(ed|ing)\b|\bcataly[sz]ed\b/i,
  /\butili[sz](e|ed|es|ing)\b|\bfacilitat(e|ed|es|ing)\b|\bendeavou?r/i,
  /\bseamless(ly)?\b|\bholistic\b|\bimpactful\b|\bactionable\b|\bmeticulous(ly)?\b/i,
  /\bin order to\b|\bdue to the fact\b|\bon a daily basis\b|\bin a timely manner\b|\bmoving forward\b/i,
  /\bdelve\b|\btestament to\b|\bever[- ]evolving\b|\bfast[- ]paced\b|\btapestry\b/i,
  /i hope (this|that) (e-?mail|message) finds you well/i,
  /i am writing to (express|apply)|express my (keen |strong )?interest/i,
  /esteemed (organi[sz]ation|company)|i would be (thrilled|honou?red)|perfect (fit|candidate)/i,
  /look(ing)? forward to hearing from you at your earliest/i,
  /\bprepared to apply my\b|\bmeasurable (improvements?|impact|results)\b/i,
  /\bhands[- ]on experience\b|\bwell[- ]versed\b|\bstrong foundation\b|\bskill ?set\b|\bhoned\b/i,
  /\b(eager|excited|keen|thrilled) to\b|\bi am confident\b|\bi'm confident\b/i,
];

export const WEAK_OPENER = /^(responsible for|duties included|helped( with| to)?|assisted( in| with)?|participated in|involved in|worked on|tasked with)\b/i;

/** Stock phrases in the new text that the person didn't use themselves. */
export function addedStockPhrases(text: string, original = ""): string[] {
  return STOCK_PHRASES.flatMap(pattern => {
    const found = pattern.exec(text);
    return found && !pattern.test(original) ? [found[0]] : [];
  });
}

/** Words that say how good someone is. Only the person may say that of themselves. */
const LEVELS = /\b(proficien\w+|expert(ise)?|advanced|strong(ly)?|skilled|deep(ly)?|extensive(ly)?|solid|adept|mastery|seasoned)\b/gi;

export function addedLevels(text: string, source: string): string[] {
  const own = source.toLowerCase();
  return [...(text.match(LEVELS) ?? []).filter(word => !own.includes(word.toLowerCase())), ...claimsMore(text, source)];
}

export const addsLevel = (text: string, source: string) => addedLevels(text, source).length > 0;

/** Words that say someone knows only a little. "Machine learning" and "Visual Basic" are names, not levels. */
const HEDGE =
  /(?<!visual )\bbasics?\b(?!\s+auth)|\bbeginner\b|\blittle\b|\bfamiliar(?:ity)?\b|\bexposure\b|\bsome (?:knowledge|experience)\b|\b(?:currently|still) learning\b|\(\s*learning\s*\)|^\W*learning\b(?!\s+(?:and|&|management))/i;
/** A hedge that opens a line covers every item after it: "Basic knowledge of HTML, CSS". */
const LEADING_HEDGE = /^\W*(?:basics?|beginner|familiar(?:ity)?|exposure|some (?:knowledge|experience|exposure)|(?:currently |still )?learning)\b(?:[^,]*?\b(?:of|in|with|to)\b|\s*:)/i;

/** The items of a CV's lines, each marked when the person claims only a little of it. */
function statedItems(source: string): Array<{ item: string; hedged: boolean }> {
  return source.split(/[\n;|\u2022]+|(?<=[.!?])\s+/).flatMap(line => {
    const body = line.replace(/^[^:,]{0,30}:\s*/, "");
    const all = LEADING_HEDGE.test(line.trim()) || LEADING_HEDGE.test(body.trim());
    return body
      .split(",")
      .map(item => ({ item: item.trim(), hedged: all || HEDGE.test(item) }))
      .filter(entry => entry.item);
  });
}

const names = (text: string, name: string) =>
  new RegExp(`(?<![A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i").test(text);

/** A short hedged item without its hedge, or the skills a longer one names. */
function hedgedNames(item: string): string[] {
  const bare = item
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(a|basics?|beginner|little|familiar(ity)?|exposure|some|knowledge|experience|currently|still|learning|level|of|in|with|to)\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^\W+|[^A-Za-z0-9+#]+$/g, "");
  return bare.length > 1 && bare.split(" ").length <= 3 ? [bare] : extractSkills(item);
}

/** A skill the person only claims a little of, stated in the text as if in full. */
export function claimsMore(text: string, source: string): string[] {
  const items = statedItems(source);
  const little = items.filter(i => i.hedged).flatMap(i => hedgedNames(i.item));
  return Array.from(new Set(little)).filter(
    name =>
      !items.some(i => !i.hedged && names(i.item, name)) &&
      sentences(text).some(sentence => names(sentence, name) && !HEDGE.test(sentence))
  );
}

/** The skill as the person rated it: "React" read from "little react" is "React (basic)". */
export function levelledSkill(skill: string, source: string): string {
  if (HEDGE.test(skill)) return skill;
  const mentions = statedItems(source).filter(i => names(i.item, skill));
  if (!mentions.length || mentions.some(i => !i.hedged)) return skill;
  const said = mentions[0].item;
  const level = /beginner/i.test(said) ? "beginner" : /learning/i.test(said) ? "learning" : /familiar|exposure/i.test(said) ? "familiar" : "basic";
  return `${skill} (${level})`;
}

/** Words that claim charge, completion or a setting, each with what the source must have said to earn it. */
const CHARGE: Array<[RegExp, RegExp]> = [
  [/\b(manage[ds]?|managing)\b/i, /\bmanag/i],
  [/\b(led|leads?|leading)\b/i, /\b(led|lead)/i],
  [/\b(owned|owns|owning)\b/i, /\bown/i],
  [/\b(headed|directed|oversaw|oversees|overseeing)\b/i, /\b(head|direct|overs)/i],
  // "Studied BSc" doesn't say it was finished, and a listed tool doesn't say where it was used.
  [/\bcompleted\b/i, /\bcomplet/i],
  // Using an API is not integrating it.
  [/\bintegrat(ed|es|ing)\b/i, /\bintegrat/i],
  [/\benvironments?\b/i, /\benvironment/i],
];

/** Charge of something, a purpose or a method bolted on: only the person may claim them. */
export function addedClaims(text: string, source: string): string[] {
  const own = source.toLowerCase();
  const charge = CHARGE.flatMap(([said, earned]) => {
    const word = said.exec(text)?.[0];
    return word && !earned.test(own) ? [word] : [];
  });
  const purposes = Array.from(text.matchAll(/\bto (manage|support|enable|ensure|streamline|enhance|improve|optimi[sz]e)\b/gi))
    .filter(m => !new RegExp(`\\b${m[1].toLowerCase().slice(0, 5)}`).test(own))
    .map(m => m[0]);
  const filler = (text.match(/\busing [\w-]+ (?:technologies|techniques|tools|best practices)\b/gi) ?? []).filter(
    phrase => !own.includes(phrase.toLowerCase())
  );
  const shown = Array.from(text.matchAll(/\b(to showcase|showcasing|to demonstrate|demonstrating|to highlight|highlighting)\b/gi))
    .filter(m => !/\b(showcas|demonstrat|highlight)/.test(own))
    .map(m => m[0]);
  return [...charge, ...purposes, ...filler, ...shown];
}

const BACK_REFERENCE = /^(during (that|this)[\w ]*?|in (that|this) (role|internship|position|project|time)|while there|there|in addition( to[^,]*)?|additionally|also|furthermore|moreover)\s*,\s*/i;

/** An opening that points back at a sentence no longer there is taken off. */
export function withoutBackReference(text: string): string {
  const rest = text.replace(BACK_REFERENCE, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/**
 * An email sentence that adds nothing a hiring team can use: it sums up, talks
 * about the job's wishes, or says what the person lacks.
 */
export const EMAIL_PADDING =
  /^(that|this|these|those) (work|experience|role|background|project)\b|^my (current |present )?(work|experience|background) (covers|includes|involves|spans)\b|^my [^,]*\b(supports?|complements?|underpins?)\b|\b(your team|you are looking|you're looking|the role (asks|needs|requires|mentions))\b|\b(not yet|have not|haven't) (yet )?(worked|used|done|had)\b|\bno (prior )?experience\b|\bwould (be learning|need to learn)\b|\bgave me (practice|experience|exposure)\b|\bi also bring\b|\b(listed|mentioned|shown) (on|in) my (cv|resume)\b|\bmy (cv|resume) (shows|lists|includes|mentions)\b/i;

const COMMON = new Set("the and for with that this from into over also our your have has was were are work role job currently where which while them they their its been being".split(" "));
const keyWords = (sentence: string) =>
  (sentence.toLowerCase().match(/[a-z0-9+#]{3,}/g) ?? []).filter(w => !COMMON.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, ""));

/** Sentences that only say again what earlier ones said, taken out. */
export function withoutRepeats(list: string[]): string[] {
  const seen = new Set<string>();
  return list.filter(sentence => {
    const words = keyWords(sentence);
    if (words.length > 2 && words.filter(w => seen.has(w)).length / words.length >= 0.7) return false;
    words.forEach(w => seen.add(w));
    return true;
  });
}

/** "At Acme, I built..." after Acme has been named says it twice: the opening is taken off. */
export function withoutSecondNaming(list: string[]): string[] {
  return list.map((sentence, i) => {
    const at = /^(?:while )?at ([^,]+?),? (?=I\b)/i.exec(sentence);
    const named = at && list.slice(0, i).join(" ").toLowerCase().includes(at[1].toLowerCase());
    return named ? sentence.slice(at[0].length) : sentence;
  });
}

/** Sentences, without breaking at "St. Joseph's", "M.Sc. Data" or "Pvt. Ltd". */
export const sentences = (text: string) =>
  text
    .split(/(?<=[.!?])(?<!\b(?:St|Mr|Mrs|Ms|Dr|Sr|Jr|Co|Ltd|Inc|Pvt|No|vs|Prof|Mt|Sc|Tech|[A-Z])\.)\s+/)
    .map(s => s.trim())
    .filter(Boolean);

/** A sentence that only says the experience suits the job reads as a template. */
export const CLAIMS_FIT =
  /\b(align(s|ed|ing)?|match(es|ing)?|fit(s|ting)?|suit(s|ed)?)\b[^.!?]*\b(your|the (team|role|position|company)'?s?)\b|\bprovided me with\b/i;

export const WRITING_RULES =
  "HOW TO WRITE\n" +
  "Write like a careful person describing their own work: short, specific, plain words.\n" +
  "- A bullet is one sentence or two short ones, opening with an action verb. Keep the tense of the original line, and one tense within a job. No 'I' or 'my'.\n" +
  "- Never open with 'Responsible for', 'Helped with', 'Assisted in', 'Involved in', 'Participated in', 'Worked on' or 'Tasked with'. Where the person only took part, write 'Take part in'.\n" +
  "- Order each bullet as what was done, with what, and the result, using only what the source says. No result in the source means no result in the bullet.\n" +
  "- Do not repeat the same opening verb in neighbouring bullets.\n" +
  "- Never write: results-driven, passionate, dynamic, motivated self-starter, proven track record, cutting-edge, leveraged, spearheaded, orchestrated, utilised, seamless, synergy, best-in-class, holistic, impactful.\n" +
  "- No em dashes. No words like 'significantly' or 'successfully' that add size without fact.\n" +
  "- Keep every detail of the original. Tighten the wording, never drop a fact to make a line shorter.\n" +
  "- Do not swap a plain verb for another: 'Built' stays 'Built', 'Used' stays 'Used'.\n" +
  "- If a line is already clear and correct, return it unchanged.\n";

export const FACT_RULES =
  "FACTS\n" +
  "- Use only what the source states. Never add or estimate a number, percentage, amount, count, date, employer, job title, qualification, project, tool, skill, responsibility or achievement.\n" +
  "- Keep every number, name and technology exactly as written.\n" +
  "- A skill in a list doesn't show where it was used. Name a tool for a project or job only where that project or job itself names it, and never say the person has worked with or in a listed skill.\n" +
  "- A number of years belongs only to what the source attaches it to. Never stretch it to other technologies.\n" +
  "- Never say a course or degree was completed unless the source says so or gives the year it finished.\n" +
  "- Never repeat what the job asks for as the person's own experience.\n" +
  "- Keep the meaning. Do not turn helping into leading, or a study project into production work.\n" +
  "- Never say how good the person is (proficient, expert, strong, skilled, extensive) unless the source says it. 'Knows a little' is not 'proficient'.\n" +
  "- The person must be able to defend every line in an interview.\n";

export const LETTER_RULES =
  "HOW TO WRITE THE LETTER\n" +
  "- Plain, direct sentences a real candidate would say out loud.\n" +
  "- Open with the role, the company and one concrete reason from the resume. Never 'I am writing to express my interest'.\n" +
  "- Never write: leveraging, spearheaded, eager to contribute, I would welcome the opportunity, passionate, proven track record, seamless, cutting-edge.\n" +
  "- Never say that experience aligns with, matches or fits the company's needs: state what was done and let the reader judge.\n" +
  "- Never add what a task required or involved beyond what the resume says.\n" +
  "- No praise of the company, no exclamation marks, no em dashes. Close in one short, polite sentence.\n";

export const EMAIL_RULES =
  "HOW TO WRITE THE EMAIL\n" +
  "- Write the way this person would write to a hiring team: plain, direct, first person, using the CV's own verbs.\n" +
  "- At most two short paragraphs, as long as the facts need and no longer, usually 50 to 130 words. A short email of true things beats a longer one.\n" +
  "- First: the role being applied for, who the person is now (current or latest title and employer, or their studies if they have not worked), and the one piece of their work that matters most for this job, with its numbers if the CV gives them.\n" +
  "- Then: other work from the CV that answers what the job asks, most important first. If the CV shows only one such thing, write only that. A skill or language the CV only lists, and the job asks for, goes in one short sentence such as 'I know X' or 'I speak X'.\n" +
  "- Every sentence gives a new fact. Never sum up or explain an earlier sentence, never say what work shows, covers, supports or taught, and never mention what the person lacks or would have to learn.\n" +
  "- The greeting already names the company, so don't name it again. Mention each product or project once.\n" +
  "- Never list the job's requirements back, and never say how the experience aligns with, matches or fits the role: show the work and stop.\n" +
  "- Never open a sentence with 'For your', 'With my', 'As a', 'Additionally' or 'Furthermore'.\n" +
  "- No 'I hope this email finds you well', no 'I am writing to express my interest', no 'because', no praise of the company, no buzzwords, no exclamation marks, no em dashes, no placeholders in brackets.\n";
