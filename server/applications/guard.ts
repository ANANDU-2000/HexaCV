/**
 * Checks a rewritten line against what the person actually wrote. A line that
 * brings in a number, a named skill or a name they never stated is thrown away.
 */
import { extractSkills } from "@shared/skills";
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
  if (wordOverlapRatio(original, rewritten) < 0.25) return false;

  const known = new Set(numbers(original));
  if (numbers(rewritten).some(n => !known.has(n))) return false;

  const skills = new Set(extractSkills(skillSource));
  if (extractSkills(rewritten).some(s => !skills.has(s))) return false;

  const names = nameSource.toLowerCase();
  return properNouns(rewritten).every(word => names.includes(word.toLowerCase()));
}
