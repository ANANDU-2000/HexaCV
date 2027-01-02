/** Where our own browser asks for a job and reports it. Nothing here answers without that job's pass. */
import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { FORM_STEPS, FORM_STOPS } from "@shared/cloudApply";
import { noteStep } from "./jobs";
import { giveJob, takeReport } from "./service";

const pass = { job: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/), token: z.string().min(20).max(100) };
const claim = z.object(pass);
const question = z.object({
  label: z.string().max(200),
  type: z.enum(["text", "date", "select", "combo", "radio", "checkbox"]),
  options: z.array(z.string().max(300)).max(60),
});
const result = z.object({
  outcome: z.enum(["filled", "sent", "unconfirmed"]),
  questions: z.array(question).max(30),
  challenge: z.boolean(),
  cvAttached: z.boolean(),
  note: z.string().max(300).nullable(),
  stop: z.enum(FORM_STOPS).optional(),
  screenshot: z.string().regex(/^[A-Za-z0-9+/=]*$/).max(900_000).nullable(),
});
const report = z.union([z.object({ ...pass, result }), z.object({ ...pass, failed: z.enum(["open", "run"]), why: z.enum(["page", "slow"]).optional() })]);
const count = z.number().int().min(0).max(300).optional();
const step = z.object({ ...pass, step: z.enum(FORM_STEPS), done: count, total: count });

/** Express 4 does not catch what an async handler throws. */
const safely = (work: (...args: Parameters<RequestHandler>) => Promise<void>): RequestHandler => (req, res, next) => void work(req, res, next).catch(next);

export function registerBrowserRuns(app: Express): void {
  app.post("/api/browser/claim", safely(async (req, res) => {
    const body = claim.safeParse(req.body);
    const input = body.success ? await giveJob(body.data.job, body.data.token) : null;
    if (!input) return void res.status(404).json({ error: "No such job" });
    res.json(input);
  }));
  app.post("/api/browser/step", safely(async (req, res) => {
    const body = step.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Bad request" });
    const { job, token, ...progress } = body.data;
    await noteStep(job, token, progress);
    res.json({ ok: true });
  }));
  app.post("/api/browser/result", safely(async (req, res) => {
    const body = report.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Bad request" });
    const { job, token, ...rest } = body.data;
    await takeReport(job, token, rest);
    res.json({ ok: true });
  }));
}
