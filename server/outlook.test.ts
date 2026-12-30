import { afterEach, describe, expect, it } from "vitest";
import {
  exchangeOutlookCode,
  outlookConfig,
  outlookConsentUrl,
  sendOutlookMail,
} from "./outlook/client";

const ENV_KEYS = ["OUTLOOK_CLIENT_ID", "OUTLOOK_CLIENT_SECRET", "OUTLOOK_REDIRECT_URI", "OUTLOOK_TENANT"] as const;

afterEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
});

describe("Outlook Mail.Send client (M4)", () => {
  it("fails closed cleanly when Entra ID credentials are missing", () => {
    expect(outlookConfig()).toBeNull();
    expect(() => outlookConsentUrl("state123")).toThrow(/not configured/i);
  });

  it("builds a minimal consent URL with Mail.Send and zero Mail.Read scope", () => {
    process.env.OUTLOOK_CLIENT_ID = "cid-123";
    process.env.OUTLOOK_CLIENT_SECRET = "sec-123";
    process.env.OUTLOOK_REDIRECT_URI = "https://hexacv.online/api/outlook/callback";
    const url = new URL(outlookConsentUrl("st-abc"));
    expect(url.hostname).toBe("login.microsoftonline.com");
    const scope = url.searchParams.get("scope") ?? "";
    expect(scope).toContain("Mail.Send");
    expect(scope.toLowerCase()).not.toContain("mail.read");
  });

  it("exchanges code and sends Graph sendMail payload with optional attachment", async () => {
    process.env.OUTLOOK_CLIENT_ID = "cid-123";
    process.env.OUTLOOK_CLIENT_SECRET = "sec-123";
    process.env.OUTLOOK_REDIRECT_URI = "https://hexacv.online/api/outlook/callback";

    const idPayload = Buffer.from(JSON.stringify({ email: "aarav@outlook.com" })).toString("base64url");
    let sentPayload: any = null;
    const fakeFetch: typeof fetch = async (url, init) => {
      if (String(url).includes("/oauth2/v2.0/token")) {
        return new Response(
          JSON.stringify({
            refresh_token: "rt-1",
            scope: "openid email offline_access https://graph.microsoft.com/Mail.Send",
            id_token: `hdr.${idPayload}.sig`,
          })
        );
      }
      sentPayload = JSON.parse(String(init?.body));
      return new Response(null, { status: 202 });
    };

    const tokens = await exchangeOutlookCode("auth-code", { fetch: fakeFetch });
    expect(tokens.email).toBe("aarav@outlook.com");

    const res = await sendOutlookMail(
      "acc-1",
      {
        to: "hr@example.in",
        subject: "Application: Analyst",
        body: "Hello team",
        attachment: { name: "cv.pdf", mimeType: "application/pdf", bytes: Buffer.from("pdf") },
      },
      { fetch: fakeFetch }
    );
    expect(res.accepted).toBe(true);
    expect(sentPayload.message.toRecipients[0].emailAddress.address).toBe("hr@example.in");
    expect(sentPayload.message.attachments[0].name).toBe("cv.pdf");
    expect(sentPayload.saveToSentItems).toBe(true);
  });
});
