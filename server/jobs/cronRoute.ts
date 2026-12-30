/**
 * Lets a scheduler trigger a refresh. Only sources that are due will run, so
 * calling it often is harmless.
 */
import { timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { getConfigValue, loadRuntimeConfig } from "../config/runtimeConfig";
import { runIngestion } from "./ingest";

function authorised(header: string | undefined, secret: string): boolean {
  const given = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function handleJobRefresh(req: Request, res: Response): Promise<void> {
  await loadRuntimeConfig();
  const secret = getConfigValue("CRON_SECRET");
  if (!secret) {
    res.status(503).json({ error: "Scheduled refresh is not configured" });
    return;
  }
  if (!authorised(req.headers.authorization, secret)) {
    res.status(401).json({ error: "Unauthorised" });
    return;
  }
  try {
    res.json((await runIngestion()) ?? { busy: true });
  } catch (error) {
    console.error("[jobs] refresh failed:", error);
    res.status(500).json({ error: "Refresh failed" });
  }
}
