/**
 * Runtime error reporting. Entries are redacted first. In production they go to
 * stderr, which the host collects; in development they are appended to the
 * `runtime-errors/` folder. Writing must never throw or break the app.
 *
 * Local layout:
 *   runtime-errors/server/<YYYY-MM-DD>.jsonl   — server-side errors (Express, tRPC, process)
 *   runtime-errors/client/<YYYY-MM-DD>.jsonl   — client errors reported via /api/runtime-error
 */
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { redact, stripQuery } from "./redact";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ERRORS_DIR = path.join(ROOT, "runtime-errors");

function todayStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type ErrorEntry = {
  kind: "server" | "client";
  at: string;
  message: string;
  stack?: string;
  url?: string;
  method?: string;
  path?: string;
  userAgent?: string;
  userId?: number | string | null;
  extra?: unknown;
};

export function cleanEntry(entry: ErrorEntry): ErrorEntry {
  return {
    ...entry,
    message: redact(entry.message, 500),
    stack: entry.stack && redact(entry.stack, 4000),
    path: entry.path && stripQuery(entry.path),
    url: entry.url && stripQuery(entry.url),
    userAgent: entry.userAgent && redact(entry.userAgent, 200),
  };
}

async function writeEntry(raw: ErrorEntry): Promise<void> {
  const entry = cleanEntry(raw);
  if (process.env.NODE_ENV === "production") {
    console.error(JSON.stringify({ severity: "ERROR", ...entry }));
    return;
  }
  try {
    const dir = path.join(ERRORS_DIR, entry.kind);
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `${todayStamp()}.jsonl`);
    await appendFile(file, JSON.stringify(entry) + "\n", "utf8");
  } catch (err) {
    console.warn("[errorReporter] failed to write error log:", err);
  }
}

export function reportServerError(input: {
  message: string;
  stack?: string;
  method?: string;
  path?: string;
  userId?: number | string | null;
  extra?: unknown;
}): void {
  void writeEntry({
    kind: "server",
    at: new Date().toISOString(),
    message: input.message || "Unknown server error",
    stack: input.stack,
    method: input.method,
    path: input.path,
    userId: input.userId ?? null,
    extra: input.extra,
  });
}

export function reportClientError(input: {
  message: string;
  stack?: string;
  url?: string;
  userAgent?: string;
}): void {
  void writeEntry({
    kind: "client",
    at: new Date().toISOString(),
    message: input.message || "Unknown client error",
    stack: input.stack,
    url: input.url,
    userAgent: input.userAgent,
  });
}
