import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AddressInfo } from "node:net";
import express from "express";
import { describe, expect, it } from "vitest";
import { cleanEntry } from "./_core/errorReporter";
import { redact } from "./_core/redact";
import { JSON_BODY_LIMIT, jsonBody } from "./middleware/bodyLimit";
import { configureSecurity, isLiveRead, rateLimiter, trpcProcedures } from "./middleware/security";
import { validateResumeUpload } from "./uploadValidation";

/** Runs a request through a limiter and says whether it got through. */
function passes(limiter: ReturnType<typeof rateLimiter>, path = "/", ip = "203.0.113.5"): boolean {
  let through = false;
  const res = { status: () => ({ json: () => {} }) };
  limiter({ ip, path, socket: {} } as never, res as never, () => {
    through = true;
  });
  return through;
}

describe("rate limits", () => {
  it("counts each limiter on its own", () => {
    const general = rateLimiter(100, 60_000);
    const strict = rateLimiter(1, 60_000);
    for (let i = 0; i < 5; i++) passes(general);
    expect(passes(strict)).toBe(true);
    expect(passes(strict)).toBe(false);
  });

  it("counts every procedure in a batched request", () => {
    expect(trpcProcedures("/resume.parse,resume.parse%2Cai.x")).toEqual(["resume.parse", "resume.parse", "ai.x"]);
    const limiter = rateLimiter(2, 60_000, req => trpcProcedures(req.path).filter(p => p === "resume.parse").length);
    expect(passes(limiter, "/jobs.search")).toBe(true);
    expect(passes(limiter, "/jobs.search,resume.parse,resume.parse,resume.parse")).toBe(false);
  });
});

describe("watching a form", () => {
  const get = (path: string, method = "GET") => isLiveRead({ path, method });

  it("is told apart from every other call", () => {
    expect(get("/trpc/cloudApply.live")).toBe(true);
    expect(get("/trpc/cloudApply.live,cloudApply.forms")).toBe(true);
    for (const path of ["/trpc/cloudApply.get", "/trpc/cloudApply.live,jobs.search", "/trpc/cloudApply.forms,cloudApply.forms,cloudApply.forms", "/cloudApply.live", "/trpc/"]) expect(get(path), path).toBe(false);
    expect(get("/trpc/cloudApply.live", "POST")).toBe(false);
  });

  it("does not use up the calls the rest of the app needs, and has an end of its own", async () => {
    const app = express();
    configureSecurity(app);
    app.use((_req, res) => void res.sendStatus(200));
    const server = app.listen(0);
    const ask = async (path: string) => (await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/trpc/${path}`)).status;
    try {
      for (let i = 0; i < 200; i++) expect(await ask("cloudApply.live")).toBe(200);
      for (let i = 0; i < 150; i++) expect(await ask("applications.list")).toBe(200);
      expect(await ask("applications.list")).toBe(429);
      expect(await ask("cloudApply.live")).toBe(200);
      const more: number[] = [];
      for (let i = 0; i < 20; i++) more.push(...(await Promise.all(Array.from({ length: 50 }, () => ask("cloudApply.live")))));
      expect(more.filter(s => s === 200)).toHaveLength(999);
    } finally {
      server.close();
    }
  });
});

describe("request size", () => {
  async function post(path: string, bytes: number): Promise<number> {
    const app = express();
    app.use("/api", jsonBody());
    app.use((_req, res) => res.sendStatus(200));
    app.use((error: { status?: number }, _req: unknown, res: express.Response, _next: unknown) => {
      res.sendStatus(error.status ?? 500);
    });
    const server = app.listen(0);
    try {
      const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: "a".repeat(bytes) }),
      });
      return response.status;
    } finally {
      server.close();
    }
  }

  it("allows a large body only for the resume upload", async () => {
    expect(await post("/api/trpc/support.create", 1000)).toBe(200);
    expect(await post("/api/trpc/support.create", JSON_BODY_LIMIT + 1)).toBe(413);
    expect(await post("/api/trpc/resume.parse", JSON_BODY_LIMIT + 1)).toBe(200);
  });
});

describe("uploads", () => {
  const check = (filename: string, bytes: Buffer) =>
    validateResumeUpload({ filename, base64: bytes.toString("base64") }).ok;

  it("rejects a file whose bytes don't match its name", () => {
    expect(check("cv.pdf", Buffer.from("MZ\x90\x00 program"))).toBe(false);
    expect(check("cv.docx", Buffer.from("%PDF-1.4"))).toBe(false);
    expect(check("cv.txt", Buffer.from([0x41, 0x00, 0x42]))).toBe(false);
  });

  it("accepts real headers", () => {
    expect(check("cv.pdf", Buffer.from("%PDF-1.7"))).toBe(true);
    expect(check("cv.docx", Buffer.from([0x50, 0x4b, 0x03, 0x04, 1]))).toBe(true);
    expect(check("cv.doc", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1]))).toBe(true);
    expect(check("cv.txt", Buffer.from("Priya — developer"))).toBe(true);
  });
});

describe("logs", () => {
  it("removes tokens, keys and contact details", () => {
    const line = redact(
      "Bearer abc.def-123 for priya@example.com, 98765 43210, key sk-or-v1-0123456789abcdef and rzp_test_ABCDEFGH1234"
    );
    for (const secret of ["abc.def", "priya@", "43210", "0123456789abcdef", "ABCDEFGH1234"]) {
      expect(line).not.toContain(secret);
    }
  });

  it("drops query strings and shortens messages", () => {
    const entry = cleanEntry({
      kind: "client",
      at: "2026-12-26T00:00:00Z",
      message: "x".repeat(2000),
      url: "https://www.hexacv.online/jobs?q=my+name#top",
    });
    expect(entry.url).toBe("https://www.hexacv.online/jobs");
    expect(entry.message).toHaveLength(500);
  });
});

describe("rate limit response", () => {
  it("is an error the tRPC client can read, alone or in a batch", async () => {
    const app = express();
    app.use("/api/trpc", rateLimiter(0, 60_000));
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const client = createTRPCClient<any>({
        links: [httpBatchLink({ url: `http://127.0.0.1:${port}/api/trpc`, transformer: superjson })],
      }) as any;
      const failures = await Promise.allSettled([client.auth.me.query(), client.jobs.search.query()]);
      for (const f of failures) {
        expect(f.status).toBe("rejected");
        expect((f as PromiseRejectedResult).reason.message).toBe("Too many requests. Please try again later.");
        expect((f as PromiseRejectedResult).reason.data?.code).toBe("TOO_MANY_REQUESTS");
      }
    } finally {
      server.close();
    }
  });
});
