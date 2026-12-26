/** Where Google sends the browser after consent. */
import type { Express } from "express";
import { oauthConfig } from "./client";
import { receiveCallback, returnPath } from "./connection";

export function registerGmailCallback(app: Express): void {
  app.get("/api/gmail/callback", async (req, res) => {
    const config = oauthConfig();
    if (!config) return void res.status(404).send("Not set up");
    const { code, state, error } = req.query;
    // Read before the state is used up.
    const path = await returnPath(state).catch(() => "/auto-apply");
    // Only ever back to our own site, which the redirect address names.
    const back = (query: Record<string, string>) =>
      res.redirect(303, `${new URL(config.redirectUri).origin}${path}?${new URLSearchParams(query)}`);

    if (error || typeof code !== "string" || typeof state !== "string") return void back({ gmail: "cancelled" });
    try {
      back({ ticket: await receiveCallback(state, code) });
    } catch (failure) {
      console.warn("[gmail] callback failed:", (failure as Error).message);
      back({ gmail: "failed" });
    }
  });
}
