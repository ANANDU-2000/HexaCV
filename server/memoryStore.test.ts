import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createMemoryStore } from "./store/memory";

const file = () => join(mkdtempSync(join(tmpdir(), "store-")), "local.json");

describe("local store saved to a file", () => {
  it("keeps documents and their dates across a restart", async () => {
    const path = file();
    const first = createMemoryStore(path);
    await first.set("users", "a", { name: "Asha", seen: new Date("2026-01-02T03:04:05Z") });
    await vi.waitFor(() => expect(readFileSync(path, "utf8")).toContain("Asha"));

    const again = await createMemoryStore(path).get<{ name: string; seen: Date }>("users", "a");
    expect(again?.name).toBe("Asha");
    expect(again?.seen).toBeInstanceOf(Date);
    expect(again?.seen.toISOString()).toBe("2026-01-02T03:04:05.000Z");
  });

  it("starts empty instead of stopping when the file is broken", async () => {
    const path = file();
    writeFileSync(path, "[[\"users\",");
    expect(await createMemoryStore(path).get("users", "a")).toBeNull();
  });
});
