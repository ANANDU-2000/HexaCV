/**
 * HX-08, 09, 13, 15: what providers may keep, how much work an uploaded file
 * can cause, what is logged, and that no account data is left out of export
 * and deletion.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { deflateRawSync } from "node:zlib";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanEntry } from "./_core/errorReporter";
import { invokeLLM } from "./_core/llm";
import { KEYED, OWNED } from "./account/data";
import { registerCountryRoutes } from "./countryRoutes";
import { assertDocxSize, MAX_UNZIPPED_BYTES } from "./fileLimits";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("model providers", () => {
  it("are told not to collect what is sent", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "unit-key");
    const sent = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] })));
    vi.stubGlobal("fetch", sent);
    await invokeLLM({ messages: [{ role: "user", content: "hi" }] });
    expect(JSON.parse(String(sent.mock.calls[0][1].body)).provider).toEqual({ data_collection: "deny" });
  });
});

/** A zip holding one file of `bytes` zeros, which deflate shrinks about 1000 to 1. */
function zipOf(bytes: number, claimed = bytes): Buffer {
  const data = deflateRawSync(Buffer.alloc(bytes));
  const name = Buffer.from("word/document.xml");
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(claimed, 22);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(claimed, 24);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + data.length, 16);
  return Buffer.concat([local, name, data, central, name, end]);
}

describe("uploaded files", () => {
  it("refuses a DOCX that unpacks to far more than it looks", () => {
    expect(() => assertDocxSize(zipOf(1000))).not.toThrow();
    expect(() => assertDocxSize(zipOf(MAX_UNZIPPED_BYTES + 1))).toThrow(/too large/);
    // The size written in the file can't be trusted either.
    expect(() => assertDocxSize(zipOf(MAX_UNZIPPED_BYTES + 1, 10))).toThrow(/too large/);
    expect(() => assertDocxSize(Buffer.from("not a zip at all"))).toThrow(/couldn't be read/);
  });
});

describe("error log", () => {
  it("redacts the browser's own description too", () => {
    const entry = cleanEntry({ kind: "client", at: "", message: "x", userAgent: `me@example.com ${"a".repeat(900)}` });
    expect(entry.userAgent).toContain("[email]");
    expect(entry.userAgent!.length).toBeLessThanOrEqual(200);
  });
});

describe("public routes", () => {
  it("has no admin country list", () => {
    const app = express();
    const paths: string[] = [];
    vi.spyOn(app, "get").mockImplementation(((route: string) => paths.push(route)) as never);
    registerCountryRoutes(app);
    expect(paths).toContain("/countries");
    expect(paths).not.toContain("/countries/admin");
  });
});

/** Stored, but not one person's to export or delete, and why. */
const NOT_ONE_PERSONS: Record<string, string> = {
  aiDaily: "daily totals",
  aiGuests: "guest counts",
  aiUsage: "kept for cost totals with the user id cleared",
  auditLogs: "record of admin actions",
  cloudUsage: "monthly totals",
  companyForms: "employers' form layouts",
  config: "settings",
  creditCharges: "deleted alongside the builds that used them",
  deletedAccounts: "stops an old token recreating the account",
  deletedEmails: "hashed email holding a suspension and used allowance",
  gmailConnections: "removed by disconnecting Gmail",
  gmailPending: "deleted by name",
  gmailStates: "deleted by name",
  guestSessions: "deleted by convertedUserId",
  jobElsewhere: "public listings",
  jobIndex: "public listings",
  jobs: "public listings",
  jobSources: "public sources",
  locks: "short-lived, hashed",
  modelRouting: "settings",
  paymentOrders: "kept for tax and refunds",
  promptVersions: "settings",
  providerUsage: "totals",
  recipientChecks: "employer websites",
  usage: "deleted by month",
};

describe("export and deletion", () => {
  it("covers every collection the server stores things in", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
        entry.isDirectory()
          ? entry.name === "testing" || entry.name === "integration" ? [] : files(path.join(dir, entry.name))
          : entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path.join(dir, entry.name)] : []
      );
    const found = new Set<string>();
    for (const file of files(import.meta.dirname)) {
      const source = readFileSync(file, "utf8");
      const constants = new Map(Array.from(source.matchAll(/const ([A-Z_]+) = "([A-Za-z_]+)"/g), m => [m[1], m[2]]));
      const calls = /\b(?:store|tx|getStore\(\))\s*\.\s*(?:get|set|create|list|count|delete)\s*(?:<(?:[^<>()]|<[^<>]*>)*>)?\(\s*(?:"([A-Za-z_]+)"|([A-Z_]+)\b)/g;
      for (const [, literal, constant] of Array.from(source.matchAll(calls))) {
        const name = literal ?? constants.get(constant);
        if (name) found.add(name);
      }
    }
    const covered = new Set([...OWNED.map(([name]) => name), ...KEYED, ...Object.keys(NOT_ONE_PERSONS)]);
    expect(found.size).toBeGreaterThan(30);
    expect(Array.from(found).filter(name => !covered.has(name))).toEqual([]);
  });
});
