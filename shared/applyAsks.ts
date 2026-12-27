/**
 * What a hiring post asks applicants to do, read by rule and shown in its own
 * words. Nothing here is interpreted by a model, so a post can't give orders.
 */

/** "name [at] company [dot] com" is an address written out so robots miss it. */
export const plainAddresses = (text: string) =>
  text
    .replace(/([\w.+-])[ \t]*[[({][ \t]*at[ \t]*[\])}][ \t]*(?=[\w-]+[ \t]*(?:\.|[[({][ \t]*dot))/gi, "$1@")
    .replace(/(@[\w-]+(?:\.[\w-]+)*)[ \t]*[[({][ \t]*dot[ \t]*[\])}][ \t]*(?=[\w-])/gi, "$1.");

export type ApplyAsks = {
  /** Sentences saying how to apply. `yours` marks ones only the person can answer. */
  instructions: Array<{ text: string; yours: boolean }>;
  /** Sentences saying who may apply. */
  requirements: string[];
  /** Words the post wants in the subject line, or "". */
  subject: string;
  /** A reference or job code to quote, or "". */
  reference: string;
  wantsLocation: boolean;
  wantsLinks: boolean;
};

const APPLY =
  /\bto apply\b|\bapply\s*[:\-–]|\bapply (by|via|here|at|to|with)\b|\bsend (us |me )?(your|a|an)\b|\be-?mail (us|me|your)\b|\be-?mail [\w.+-]+@|\binclude[ds]?\s*:|\b(please )?include (a|an|your|the|links?|some|\d|subject)\b|\bplease mention\b|\bmention (which|your|that|the role)\b|\bsubject line\b|\bin (the |your )?(e-?mail )?subject\b|\bquot(e|ing) (the )?(ref|job|[A-Z0-9])/i;

const ELIGIBLE =
  /\b(US|U\.S\.|USA|UK|EU|Europe|Canada|India|Angeles|York|remote|onsite|on-site)\W{0,3}only\b|\bonly\b[^.!?]{0,40}\b(applicants|candidates|residents)\b|\bmust (be |have )?(based|located|reside|live|eligible|authori[sz]ed|the right)\b|\bmust be (in|based)\b|\b(is|are) required\b|\bauthori[sz](ed|ation) to work\b|\bwork (permit|authori[sz]ation)\b|\bvisa\b|\b\d{1,2}\+? (years|yrs)\b(?!\s+(of\s+)?(combined|collective))[^.!?]{0,40}\bexperience\b/i;

const OWN_WORDS =
  /\ba few (sentences|lines|words|paragraphs)\b|\btell (us|me)\b(?! where)|\bsomething\b[^.!?]{0,40}\b(built|delivered|made|shipped)\b|\bwhat you (owned|built)\b|\bdescribe\b|\ban example of\b|\bproject link\b|\ba link to\b|\bcover (letter|note) (explaining|about|that)\b/i;

const QUOTED = `["“]([^"“”\\n]{2,70})["”]`;
const SUBJECT = [
  new RegExp(`${QUOTED}[^.!?"“”\\n]{0,60}\\bin (?:the |your |an? )?(?:e-?mail )?subject`, "i"),
  new RegExp(`\\bsubject(?: line)?\\b[^.!?"“”\\n]{0,30}${QUOTED}`, "i"),
];
/** "please mention HN": a short tag, which the subject line shows best. */
const TAG = /\b[Mm]ention ["“]?([A-Z][A-Z0-9]{1,11})["”]?(?=\s*(?:[).,;!\n]|$))/;
const REFERENCE =
  /\b(?:quot(?:e|ing)|reference|ref\.?|job (?:code|ref|id))\s*(?:number|no\.?|code)?\s*[:#]?\s*["“]?([A-Z]{1,6}[-/_]?\d[A-Z0-9/_-]{0,15})/i;

const split = (text: string) =>
  text
    .split(/(?<=[.!?])\s+|\n+|\s\|\s|•/)
    .map(part => part.trim().replace(/^[-*]\s*/, ""))
    // A list's own numbering is not a sentence.
    .filter(part => part && !/^\W*\d{1,2}[.)]?\W*$/.test(part));

/** Details only the person can give, so an email without them is not ready to go. */
export const asksOwnDetails = (post: string) =>
  /\b(notice period|(current|expected) (ctc|salary|remuneration|compensation))\b/i.test(post);

export function applyAsks(post: string): ApplyAsks {
  const text = plainAddresses(post);
  const parts = split(text);
  const instructions = new Map<string, boolean>();
  const requirements = new Set<string>();
  const add = (sentence: string) => instructions.set(sentence.slice(0, 300), OWN_WORDS.test(sentence));

  parts.forEach((sentence, i) => {
    if (ELIGIBLE.test(sentence)) requirements.add(sentence.slice(0, 300));
    if (!APPLY.test(sentence) && !OWN_WORDS.test(sentence)) return;
    add(sentence);
    // "…and include:" is followed by the list itself.
    if (sentence.endsWith(":") || /\bfollowing\b/i.test(sentence)) parts.slice(i + 1, i + 5).filter(next => next.length < 200).forEach(add);
  });

  const subject = SUBJECT.map(pattern => pattern.exec(text)?.[1]).find(Boolean) ?? TAG.exec(text)?.[1] ?? "";
  const asked = Array.from(instructions.keys()).join(" ");
  return {
    instructions: Array.from(instructions, ([line, yours]) => ({ text: line, yours })).slice(0, 8),
    requirements: Array.from(requirements).slice(0, 6),
    subject: subject.trim(),
    reference: REFERENCE.exec(text)?.[1] ?? "",
    wantsLocation: /\bwhere you(['’]re| are) (based|located)\b|\byour (current )?location\b|\bcurrent location\b/i.test(asked),
    wantsLinks: /\b(github|portfolio|linkedin)\b/i.test(asked),
  };
}
