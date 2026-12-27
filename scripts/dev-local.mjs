/**
 * Dev server with no real accounts or data: Firebase Auth emulator plus the
 * in-memory store, saved to .data/ (delete that folder to start clean).
 *
 * Start the emulator first:
 *   firebase emulators:start --only auth --project demo-hexacv
 * Then:
 *   pnpm dev:local
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";

// Razorpay test keys from .env are safe to use here; live keys never are.
const file = existsSync(".env") ? parse(readFileSync(".env")) : {};
const testKeys = file.RAZORPAY_KEY_ID?.startsWith("rzp_test_");

const env = {
  ...process.env,
  PORT: "3100",
  // This computer only: the local run holds test data and the Gmail connection.
  HOST: "127.0.0.1",
  DATA_STORE: "memory",
  // Keeps local accounts, CVs and the Gmail connection across restarts. Ignored by git.
  // `--store=<file>` keeps a run apart from your usual local data.
  LOCAL_STORE_FILE:
    process.argv.find(a => a.startsWith("--store="))?.slice(8) ?? ".data/local-store.json",
  FIREBASE_PROJECT_ID: "demo-hexacv",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  VITE_FIREBASE_PROJECT_ID: "demo-hexacv",
  VITE_FIREBASE_API_KEY: "demo-key",
  VITE_FIREBASE_AUTH_DOMAIN: "demo-hexacv.firebaseapp.com",
  VITE_FIREBASE_APP_ID: "demo-app",
  VITE_FIREBASE_AUTH_EMULATOR_URL: "http://127.0.0.1:9099",
  // No real money from a local test run, and AI only when LOCAL_AI=true asks for it.
  RAZORPAY_KEY_ID: testKeys ? file.RAZORPAY_KEY_ID : "",
  RAZORPAY_KEY_SECRET: testKeys ? file.RAZORPAY_KEY_SECRET : "",
  RAZORPAY_LIVE: "",
  AI_PAUSED: file.LOCAL_AI === "true" && file.OPENROUTER_API_KEY ? "false" : "true",
  // Gmail connects for real when .env has a client. Sends stay in safe mode until switched off.
  GOOGLE_CLIENT_ID: file.GOOGLE_CLIENT_ID ?? "",
  GOOGLE_CLIENT_SECRET: file.GOOGLE_CLIENT_SECRET ?? "",
  GOOGLE_REDIRECT_URI: file.GOOGLE_REDIRECT_URI ?? "http://localhost:3100/api/gmail/callback",
  TOKEN_ENCRYPTION_KEY: file.TOKEN_ENCRYPTION_KEY ?? "",
  // Analytics stays off locally unless an id is set for this run.
  VITE_GA_MEASUREMENT_ID: process.env.VITE_GA_MEASUREMENT_ID ?? "",
  // Checks the send queue every minute, as Cloud Scheduler does when deployed.
  LOCAL_SCHEDULER: "true",
  // Real public job listings, loaded into the in-memory store.
  JOBS_INGEST_ON_START: "true",
};

// stdin is closed: tsx watch can stall when it inherits a pipe that never ends.
spawn("pnpm dev", { stdio: ["ignore", "inherit", "inherit"], shell: true, env }).on("exit", code =>
  process.exit(code ?? 0)
);
