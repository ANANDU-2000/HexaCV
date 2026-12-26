/**
 * How HexaCV writes: the rules given to the writing models and the same rules
 * checked afterwards without AI.
 *
 * The stock-phrase and weak-opener lists are our own, drawing on the lists in
 * srbhr/Resume-Matcher (Apache-2.0, apps/backend/app/prompts/refinement.py and
 * writing.py) and blader/humanizer (MIT). Rules that ask a model to add or
 * estimate figures, found in some public resume skills, are deliberately left out.
 */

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
  return (text.match(LEVELS) ?? []).filter(word => !own.includes(word.toLowerCase()));
}

export const addsLevel = (text: string, source: string) => addedLevels(text, source).length > 0;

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
  "- A skill in a list doesn't show where it was used. Name a tool for a project or job only where that project or job itself names it.\n" +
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
  "- A short note from a real candidate to a real employer, not a cover letter. 50 to 120 words in the body.\n" +
  "- First sentence: which role, at which company, plus one concrete reason drawn from the CV. No 'I hope this email finds you well', no 'I am writing to express my interest'.\n" +
  "- Then one or two sentences of the most relevant experience or project from the CV, with its real detail.\n" +
  "- Stop there. Never add a sentence saying how this aligns with, matches or fits the role or its requirements: the reader can see that.\n" +
  "- Say the CV is attached, once. Close politely and briefly.\n" +
  "- No praise of the company, no buzzwords, no exclamation marks, no em dashes, no placeholders in brackets.\n";
