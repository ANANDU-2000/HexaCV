/** How old a listing is, from the date its source published. Never from when we found it. */
export type Freshness = {
  label: "Very recent" | "Recent" | "Fresh" | "Older" | "Check it's still open" | "Date not stated";
  ageDays: number | null;
};

export function freshnessOf(postedAt: string | null, now = new Date()): Freshness {
  const posted = postedAt ? Date.parse(postedAt) : NaN;
  if (Number.isNaN(posted)) return { label: "Date not stated", ageDays: null };
  const ageDays = Math.max(0, (now.getTime() - posted) / 86_400_000);
  const label =
    ageDays < 1 ? "Very recent" : ageDays <= 3 ? "Recent" : ageDays <= 7 ? "Fresh" : ageDays <= 14 ? "Older" : "Check it's still open";
  return { label, ageDays };
}
