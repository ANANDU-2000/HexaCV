/** Which parts of a CV to improve. "all" stands alone. */
export type OptimizerSection = "summary" | "experience" | "projects" | "skills" | "education" | "all";

export function toggleSection(chosen: OptimizerSection[], value: OptimizerSection): OptimizerSection[] {
  if (value === "all") return ["all"];
  const parts = chosen.filter(part => part !== "all");
  const next = parts.includes(value) ? parts.filter(part => part !== value) : [...parts, value];
  return next.length ? next : ["all"];
}
