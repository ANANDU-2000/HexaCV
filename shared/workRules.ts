/**
 * A listing that only takes people allowed to work in another country. Read by
 * rule and shown in its own words. Jobs here are in India, so anything naming
 * India is left for the person to read.
 */

/** Matched with case, so that "work with us" is not the United States. */
const PLACE =
  "(?:the )?(?:US|U\\.S\\.(?:A\\.)?|USA|United States|American?|UK|U\\.K\\.|United Kingdom|British|EU|European(?: Union)?|Europe|Canada|Canadian|Australian?|New Zealand|Singapore(?:an)?|UAE|Emirati|Saudi(?: Arabia)?|Qatari?|Germany|German|Japan)(?![A-Za-z])";

const RULES = [
  `${PLACE} (?:[Cc]itizens?|[Nn]ationals?|[Pp]ermanent [Rr]esidents?|[Rr]esidents?|[Pp]assport [Hh]olders?|[Aa]pplicants|[Cc]andidates)(?: [Oo]nly| [Rr]equired)`,
  `(?:[Oo]nly|[Mm]ust be(?: an?)?) ${PLACE} (?:[Cc]itizen|[Nn]ational|[Pp]ermanent [Rr]esident|[Rr]esident)`,
  `(?:[Aa]uthori[sz]ed|[Ee]ligible|[Ee]ntitled|[Pp]ermitted|[Rr]ight|[Aa]uthori[sz]ation) to work (?:in|for) ${PLACE}`,
  `${PLACE} (?:[Cc]itizenship|[Ww]ork [Aa]uthori[sz]ation|[Ww]ork [Pp]ermit|[Ww]ork [Vv]isa|[Ee]mployment [Aa]uthori[sz]ation)[^.]{0,30}(?:[Rr]equired|[Mm]andatory|[Nn]eeded|[Mm]ust)`,
  `(?:[Rr]equires?|[Mm]ust (?:have|hold|possess)|[Nn]eeds?)(?: an?)?(?: valid| current| existing)? ${PLACE} (?:[Cc]itizenship|[Ww]ork|[Ee]mployment [Aa]uthori[sz]ation|[Vv]isa)`,
  `${PLACE}[ -](?:[Oo]nly|ONLY)\\b`,
  `(?:US|U\\.S\\.) (?:[Cc]itizen|[Gg]reen [Cc]ard)[^.]{0,30}(?:[Oo]nly|[Rr]equired)`,
  `(?:[Nn]o|[Nn]ot (?:able to )?(?:offer|provide)|[Uu]nable to (?:offer|provide|sponsor)|[Cc]annot (?:offer|provide|sponsor))[^.]{0,30}${PLACE} (?:[Vv]isa )?[Ss]ponsor`,
  `(?:[Cc]annot|[Uu]nable to|[Nn]ot able to|[Dd]o not|[Ww]ill not) sponsor ${PLACE} (?:[Ww]ork )?[Vv]isas?\\b`,
  `\\b(?:[Ss]ecret|TS/SCI) (?:[Ss]ecurity )?[Cc]learance\\b`,
].map(rule => new RegExp(rule));

export function workRestriction(text: string): string | null {
  const found = text
    .split(/(?<=[.!?])(?<!U\.S\.|U\.K\.)\s+|\n+|\u2022/)
    .map(part => part.trim())
    .find(part => !/\bindian?\b/i.test(part) && RULES.some(rule => rule.test(part)));
  return found ? found.slice(0, 200) : null;
}
