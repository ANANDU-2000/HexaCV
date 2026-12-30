/**
 * Deterministic scam / caution signal detection for job listings.
 * Never claims a job is definitely fraudulent — flags plain reasons so
 * candidates can verify the employer before sharing money, ID or bank details.
 */
const FREE_MAIL = /@(?:gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|rediffmail|rediff|icloud|proton|protonmail|aol)\./i;

const FEE_SIGNAL =
  /\b(registration|security|training|placement|onboarding|laptop|kit|joining|interview)\s+(fee|fees|deposit|charges?)\b|\bpay\s+to\s+apply\b|\brefundable\s+deposit\b|\bupfront\s+(fee|payment|amount|charge)\b/i;

const MESSAGING_ONLY =
  /\b(whatsapp\s+only|telegram\s+only|contact\s+(?:only\s+)?on\s+(?:whatsapp|telegram)|dm\s+on\s+telegram|join\s+(?:our\s+)?telegram)\b/i;

const GUARANTEED_INCOME =
  /\b(earn\s+₹?\s*\d{1,3}[,0-9]*\s*(?:per\s+day|daily|weekly)\s*(?:guaranteed|without\s+experience)|no\s+interview\s+direct\s+joining|direct\s+offer\s+without\s+interview)\b/i;

export function cautionFlagsFor(title: string, description: string, applyEmail?: string | null): string[] {
  const text = `${title}\n${description}`;
  const flags: string[] = [];
  if (FEE_SIGNAL.test(text)) {
    flags.push("Mentions an upfront, training, deposit or registration fee");
  }
  if (MESSAGING_ONLY.test(text)) {
    flags.push("Asks candidates to respond only on WhatsApp or Telegram");
  }
  if (GUARANTEED_INCOME.test(text)) {
    flags.push("Makes unusual guaranteed-pay or no-interview claims");
  }
  if (applyEmail && FREE_MAIL.test(applyEmail)) {
    flags.push("Uses a personal email address — verify the company domain first");
  }
  return flags;
}
