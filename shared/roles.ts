/** Treats the common spellings of one role as the same words. */
export function normalizeRole(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(front|back)[\s-]?end\b/g, "$1end")
    .replace(/\bfull[\s-]?stack\b/g, "fullstack")
    .replace(/\b(sde|swe)\b/g, "software engineer")
    .replace(/\b(developer|development)\b/g, "engineer");
}
