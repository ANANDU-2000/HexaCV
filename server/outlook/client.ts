/**
 * Microsoft Graph OAuth & sending client (`Mail.Send` only — zero `Mail.Read` scope).
 * Ready for Outlook/Hotmail/Microsoft 365 accounts once Entra ID credentials are set:
 *   OUTLOOK_CLIENT_ID, OUTLOOK_CLIENT_SECRET, OUTLOOK_REDIRECT_URI
 * Optionally set OUTLOOK_TENANT (defaults to "common" for personal + work accounts).
 */
import { getConfigValue } from "../config/runtimeConfig";
import type { Mail } from "../gmail/mime";

export const OUTLOOK_SEND_SCOPE = "https://graph.microsoft.com/Mail.Send";
const TIMEOUT_MS = 30_000;

export type OutlookDeps = { fetch: typeof fetch };
const live: OutlookDeps = { fetch: (...args) => fetch(...args) };

export function outlookConfig() {
  const clientId = getConfigValue("OUTLOOK_CLIENT_ID");
  const clientSecret = getConfigValue("OUTLOOK_CLIENT_SECRET");
  const redirectUri = getConfigValue("OUTLOOK_REDIRECT_URI");
  const tenant = getConfigValue("OUTLOOK_TENANT") || "common";
  return clientId && clientSecret && redirectUri
    ? { clientId, clientSecret, redirectUri, tenant }
    : null;
}

function requireConfig() {
  const config = outlookConfig();
  if (!config) throw new Error("Outlook sending is not configured. Set OUTLOOK_CLIENT_ID, OUTLOOK_CLIENT_SECRET and OUTLOOK_REDIRECT_URI.");
  return config;
}

export class OutlookError extends Error {
  constructor(
    readonly kind: "auth" | "retry" | "refused" | "unknown",
    message: string
  ) {
    super(message);
  }
}

export function outlookConsentUrl(state: string): string {
  const { clientId, redirectUri, tenant } = requireConfig();
  return `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/authorize?${new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    response_mode: "query",
    scope: `openid email offline_access ${OUTLOOK_SEND_SCOPE}`,
    prompt: "consent",
    state,
  })}`;
}

async function tokenRequest(params: Record<string, string>, deps: OutlookDeps): Promise<Record<string, string>> {
  const { clientId, clientSecret, tenant } = requireConfig();
  const url = `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`;
  let response: Response;
  try {
    response = await deps.fetch(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new OutlookError("retry", "Microsoft could not be reached.");
  }
  const body = (await response.json().catch(() => ({}))) as Record<string, string>;
  if (response.ok) return body;
  if (body.error === "invalid_grant") throw new OutlookError("auth", "Outlook access has ended. Connect Outlook again.");
  if (response.status === 429 || response.status >= 500) throw new OutlookError("retry", "Microsoft Graph is busy.");
  throw new OutlookError("refused", `Microsoft refused sign-in (${body.error ?? response.status}).`);
}

export async function exchangeOutlookCode(code: string, deps: OutlookDeps = live) {
  const { redirectUri } = requireConfig();
  const body = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri }, deps);
  const scopes = (body.scope ?? "").toLowerCase();
  if (!scopes.includes("mail.send")) {
    throw new OutlookError("refused", "Mail.Send permission was not granted.");
  }
  const claims = JSON.parse(Buffer.from((body.id_token ?? "").split(".")[1] ?? "", "base64url").toString() || "{}");
  const email = String(claims.email || claims.preferred_username || "");
  if (!body.refresh_token || !email) throw new OutlookError("refused", "Microsoft did not return the account access needed.");
  return { refreshToken: body.refresh_token, email, scope: body.scope };
}

export async function outlookAccessToken(refreshToken: string, deps: OutlookDeps = live): Promise<string> {
  const body = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken }, deps);
  if (!body.access_token) throw new OutlookError("auth", "Could not refresh Outlook access token.");
  return body.access_token;
}

export async function sendOutlookMail(
  access: string,
  mail: Omit<Mail, "from">,
  deps: OutlookDeps = live
): Promise<{ accepted: true }> {
  const payload: Record<string, unknown> = {
    message: {
      subject: mail.subject.replace(/[\r\n]+/g, " ").trim(),
      body: { contentType: "Text", content: mail.body },
      toRecipients: [{ emailAddress: { address: mail.to } }],
      ...(mail.attachment && {
        attachments: [
          {
            "@odata.type": "#microsoft.graph.fileAttachment",
            name: mail.attachment.name.replace(/[^A-Za-z0-9._-]/g, "-"),
            contentType: mail.attachment.mimeType,
            contentBytes: mail.attachment.bytes.toString("base64"),
          },
        ],
      }),
    },
    saveToSentItems: true,
  };

  let response: Response;
  try {
    response = await deps.fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new OutlookError("unknown", "The connection broke while sending through Outlook.");
  }
  if (response.status === 202 || response.ok) return { accepted: true };
  if (response.status === 401) throw new OutlookError("auth", "Outlook access expired. Reconnect your account.");
  if (response.status === 429 || response.status >= 500) throw new OutlookError("retry", "Outlook is temporarily busy.");
  const errBody = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  throw new OutlookError("refused", errBody?.error?.message ?? `Outlook refused the email (${response.status}).`);
}
