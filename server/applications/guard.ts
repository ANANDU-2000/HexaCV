/**
 * Checks a rewritten line against what the person actually wrote. A line that
 * brings in a number, a named skill or a name they never stated is thrown away.
 */
import { extractSkills, mentionsSkill } from "@shared/skills";
import { addedClaims, addedStockPhrases, addsLevel } from "@shared/writingRules";
import { isAiGeneratedPhrase, wordOverlapRatio } from "../contentValidation";

const numbers = (text: string) => text.match(/\d+(?:[.,]\d+)*/g) ?? [];

/** Capitalised words that don't start a sentence: employers, products, places. */
const properNouns = (text: string) =>
  Array.from(text.matchAll(/(?<=[a-z0-9,;)] )[A-Z][A-Za-z0-9+#.]*[A-Za-z0-9+#]/g), m => m[0]);

export function isSafeRewrite(
  original: string,
  rewritten: string,
  /** Text whose skills the new line may name. */
  skillSource: string,
  /** Text whose names the new line may mention. */
  nameSource: string
): boolean {
  if (!rewritten.trim() || rewritten.length > original.length * 2 + 80) return false;
  if (isAiGeneratedPhrase(rewritten) && !isAiGeneratedPhrase(original)) return false;
  if (addedStockPhrases(rewritten, original).length || addsLevel(rewritten, `${original}\n${nameSource}`)) return false;
  if (addedClaims(rewritten, `${original}\n${skillSource}`).length) return false;
  // Very short lines share few words with any good rewording, such as "Did bug fixing" and "Fixed bugs".
  if (original.trim().split(/\s+/).length >= 5 && wordOverlapRatio(original, rewritten) < 0.25) return false;

  return onlyStates(rewritten, original, skillSource, nameSource);
}

/** The numbers, named skills and names in the text that the person never wrote. */
export function unstated(text: string, numberSource: string, skillSource: string, nameSource: string): string[] {
  const known = new Set(numbers(numberSource));
  const names = nameSource.toLowerCase();
  return [
    ...numbers(text).filter(n => !known.has(n)),
    ...extractSkills(text).filter(s => !mentionsSkill(skillSource, s)),
    ...properNouns(text).filter(word => !names.includes(word.toLowerCase())),
  ];
}

const onlyStates = (text: string, numberSource: string, skillSource: string, nameSource: string) =>
  !unstated(text, numberSource, skillSource, nameSource).length;

/** Whether every number, named skill and name the person wrote is still there. */
export function keepsFacts(original: string, rewritten: string): boolean {
  const after = rewritten.toLowerCase();
  const skills = new Set(extractSkills(rewritten));
  return (
    numbers(original).every(n => after.includes(n)) &&
    extractSkills(original).every(s => skills.has(s)) &&
    properNouns(original).every(word => after.includes(word.toLowerCase()))
  );
}

/** A newly written passage, such as a summary, checked against the whole CV. */
export const isGroundedText = (text: string, cv: string) =>
  !!text.trim() && !addedStockPhrases(text, cv).length && !addsLevel(text, cv) && !addedClaims(text, cv).length && onlyStates(text, cv, cv, cv);
