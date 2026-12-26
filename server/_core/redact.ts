/** Keeps tokens, keys and contact details out of logs, and keeps entries short. */
export function redact(text: string, max = 500): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [token]")
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, "[token]")
    .replace(/\b(sk|rzp|whsec)[-_][A-Za-z0-9_-]{8,}/g, "[key]")
    .replace(/AIza[0-9A-Za-z_-]{30,}/g, "[key]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/(\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, "[phone]")
    .slice(0, max);
}

/** Query strings can carry search words and form input. */
export function stripQuery(url: string): string {
  return url.split(/[?#]/)[0];
}
