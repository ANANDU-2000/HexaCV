/** The few Google endpoints used: consent, tokens, send and revoke. */
import { getConfigValue } from "../config/runtimeConfig";
import { buildMime, type Mail } from "./mime";

export const SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const TIMEOUT_MS = 30_000;

export type GmailDeps = { fetch: typeof fetch };
const live: GmailDeps = { fetch: (...args) => fetch(...args) };

export function oauthConfig() {
  const clientId = getConfigValue("GOOGLE_CLIENT_ID");
  const clientSecret = getConfigValue("GOOGLE_CLIENT_SECRET");
  const redirectUri = getConfigValue("GOOGLE_REDIRECT_URI");
  return clientId && clientSecret && redirectUri ? { clientId, clientSecret, redirectUri } : null;
}

function requireConfig() {
  const config = oauthConfig();
  if (!config) throw new Error("Gmail sending is not set up on this server.");
  return config;
}

/**
 * auth: the person must connect again. retry: nothing was sent, try later.
 * refused: Gmail will not send this message. unknown: it may have gone, so
 * never send it again without someone looking.
 */
export class GmailError extends Error {
  constructor(
    readonly kind: "auth" | "retry" | "refused" | "unknown",
    message: string
  ) {
    super(message);
  }
}

export function consentUrl(state: string): string {
  const { clientId, redirectUri } = requireConfig();
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: `openid email ${SEND_SCOPE}`,
    access_type: "offline",
    // Without this Google leaves out the refresh token on a second connect.
    prompt: "consent",
    state,
  })}`;
}

async function token(params: Record<string, string>, deps: GmailDeps): Promise<Record<string, string>> {
  const { clientId, clientSecret } = requireConfig();
  let response: Response;
  try {
    response = await deps.fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GmailError("retry", "Google could not be reached.");
  }
  const body = (await response.json().catch(() => ({}))) as Record<string, string>;
  if (response.ok) return body;
  if (body.error === "invalid_grant") throw new GmailError("auth", "Gmail access has ended. Connect Gmail again.");
  if (response.status === 429 || response.status >= 500) throw new GmailError("retry", "Google is busy.");
  throw new GmailError("refused", `Google refused the sign-in (${body.error ?? response.status}).`);
}

export async function exchangeCode(code: string, deps: GmailDeps = live) {
  const body = await token({ grant_type: "authorization_code", code, redirect_uri: requireConfig().redirectUri }, deps);
  if (!(body.scope ?? "").split(" ").includes(SEND_SCOPE)) {
    throw new GmailError("refused", "Sending permission was not given. Connect again and leave it ticked.");
  }
  // The ID token comes straight from Google over TLS, so its claims are read without a second check.
  const claims = JSON.parse(Buffer.from((body.id_token ?? "").split(".")[1] ?? "", "base64url").toString() || "{}");
  if (!body.refresh_token || !claims.email) throw new GmailError("refused", "Google did not return the access needed.");
  return { refreshToken: body.refresh_token, email: String(claims.email), scope: body.scope };
}

export async function accessToken(refreshToken: string, deps: GmailDeps = live): Promise<string> {
  const body = await token({ grant_type: "refresh_token", refresh_token: refreshToken }, deps);
  return body.access_token;
}

export async function sendMail(access: string, mail: Mail, deps: GmailDeps = live): Promise<{ messageId: string }> {
  const raw = Buffer.from(buildMime(mail), "utf8").toString("base64url");
  let response: Response;
  try {
    response = await deps.fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GmailError("unknown", "The connection broke while sending.");
  }
  const body = (await response.json().catch(() => null)) as { id?: string; error?: { message?: string } } | null;
  if (response.ok && body?.id) return { messageId: body.id };
  const reason = body?.error?.message?.slice(0, 200) ?? `HTTP ${response.status}`;
  if (response.status === 401) throw new GmailError("auth", "Gmail access has ended. Connect Gmail again.");
  if (response.status === 429 || (response.status === 403 && /rate|quota|limit/i.test(reason))) {
    throw new GmailError("retry", `Gmail's sending limit: ${reason}`);
  }
  if (response.status >= 400 && response.status < 500) throw new GmailError("refused", `Gmail refused it: ${reason}`);
  throw new GmailError("unknown", `Gmail answered unclearly: ${reason}`);
}

export async function revoke(refreshToken: string, deps: GmailDeps = live): Promise<void> {
  await deps
    .fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    .catch(() => undefined);
}
