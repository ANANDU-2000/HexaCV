/** HX-16, 18, 19: headers on the CDN, replacing the encryption key, and CI guards. */
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { open, seal } from "./gmail/crypto";
import { contentSecurityPolicy } from "./middleware/security";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

afterEach(() => vi.unstubAllEnvs());

describe("pages served by the CDN", () => {
  it("carry the same content security policy as the server, as a header", () => {
    const config = JSON.parse(read("vercel.json")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const everywhere = config.headers.find(rule => rule.source === "/(.*)")!.headers;
    expect(everywhere.find(header => header.key === "Content-Security-Policy")?.value).toBe(contentSecurityPolicy(true));
  });
});

describe("replacing the encryption key", () => {
  const key = () => randomBytes(32).toString("base64");

  it("still reads what the old key sealed, and seals with the new one", () => {
    const [before, after] = [key(), key()];
    vi.stubEnv("TOKEN_ENCRYPTION_KEY", before);
    const old = seal("refresh-token", "u1");

    vi.stubEnv("TOKEN_ENCRYPTION_KEY", `${after},${before}`);
    expect(open(old, "u1")).toBe("refresh-token");
    const resealed = seal("refresh-token", "u1");

    vi.stubEnv("TOKEN_ENCRYPTION_KEY", after);
    expect(open(resealed, "u1")).toBe("refresh-token");
    expect(() => open(old, "u1")).toThrow();
  });
});

describe("GitHub workflows", () => {
  const dir = ".github/workflows";
  const workflows = readdirSync(path.join(root, dir)).map(file => [file, read(`${dir}/${file}`)] as const);

  it("pin every action to a commit and say what they may do", () => {
    for (const [file, source] of workflows) {
      expect(source, file).toMatch(/^permissions:/m);
      for (const [, used] of Array.from(source.matchAll(/uses:\s*(\S+)/g))) {
        expect(used, file).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });
});
