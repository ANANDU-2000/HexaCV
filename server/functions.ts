/**
 * Cloud Functions entry. "api" is the same Express app that runs locally;
 * "ingestJobs" refreshes job listings and "autoApply" prepares and sends the
 * queued emails, both on a schedule. Each gets only the secrets it uses, from Secret Manager.
 */
import "./_core/productionEnv";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { createApp } from "./_core/app";
import { runIngestion } from "./jobs/ingest";
import { runAutomation } from "./automation/worker";

const REGION = "asia-south1";

const openRouterKey = defineSecret("OPENROUTER_API_KEY");
const razorpayKeyId = defineSecret("RAZORPAY_KEY_ID");
const razorpayKeySecret = defineSecret("RAZORPAY_KEY_SECRET");
const razorpayWebhookSecret = defineSecret("RAZORPAY_WEBHOOK_SECRET");
const rapidApiKey = defineSecret("RAPIDAPI_KEY");
const googleClientSecret = defineSecret("GOOGLE_CLIENT_SECRET");
const tokenEncryptionKey = defineSecret("TOKEN_ENCRYPTION_KEY");

export const api = onRequest(
  {
    region: REGION,
    memory: "512MiB",
    timeoutSeconds: 120,
    // Caps the bill. Rate limits are counted per instance.
    maxInstances: 5,
    invoker: "public",
    secrets: [openRouterKey, razorpayKeyId, razorpayKeySecret, razorpayWebhookSecret, rapidApiKey, googleClientSecret, tokenEncryptionKey],
  },
  createApp()
);

export const ingestJobs = onSchedule(
  {
    schedule: "every 60 minutes",
    region: REGION,
    memory: "512MiB",
    timeoutSeconds: 540,
    maxInstances: 1,
    secrets: [rapidApiKey, tokenEncryptionKey],
  },
  async () => {
    // Only sources that are due are fetched, so most runs do little.
    const result = await runIngestion();
    console.log("[jobs] refresh", result ?? { busy: true });
  }
);

export const autoApply = onSchedule(
  {
    schedule: "every 5 minutes",
    region: REGION,
    memory: "512MiB",
    timeoutSeconds: 540,
    maxInstances: 1,
    secrets: [openRouterKey, googleClientSecret, tokenEncryptionKey],
  },
  async () => {
    const result = await runAutomation();
    console.log("[automation] run", result ?? { busy: true });
  }
);
