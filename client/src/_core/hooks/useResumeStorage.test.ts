/** A signed-in person's CVs live in the account: a failed call must never look like it worked. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Resume } from "@shared/types";

const down = () => Promise.reject(new Error("offline"));
const calls = { list: vi.fn(down), create: vi.fn(down), update: vi.fn(down), remove: vi.fn(down), restore: vi.fn(down) };
let signedIn = true;
let resolving = false;

vi.mock("react", () => ({ useCallback: <T>(fn: T) => fn }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: signedIn && !resolving, loading: resolving }) }));
vi.mock("@/lib/templates", () => ({ getDefaultTemplate: () => ({ id: "classic-ats-blue" }) }));
vi.mock("@/lib/trpc", () => {
  const mutation = (fn: () => Promise<unknown>) => ({ useMutation: () => ({ mutateAsync: () => fn() }) });
  return {
    trpc: {
      useUtils: () => ({
        auth: { me: { fetch: async () => (signedIn ? { id: "u1" } : null) } },
        resume: { list: { fetch: () => calls.list(), invalidate: async () => {} } },
        backup: { list: { fetch: () => calls.list(), invalidate: async () => {} } },
      }),
      resume: {
        create: mutation(() => calls.create()),
        update: mutation(() => calls.update()),
        delete: mutation(() => calls.remove()),
        restore: mutation(() => calls.restore()),
      },
      backup: { save: mutation(down), delete: mutation(down) },
    },
  };
});

const { useResumeStorage } = await import("./useResumeStorage");

const device = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => device.get(k) ?? null,
  setItem: (k: string, v: string) => void device.set(k, v),
});

const resume = { id: "r1", title: "CV", templateId: "classic-ats-blue", sections: [] } as unknown as Resume;

beforeEach(() => {
  device.clear();
  signedIn = true;
  resolving = false;
});

describe("signed in", () => {
  it.each([
    ["listing", () => useResumeStorage().listResumes()],
    ["saving", () => useResumeStorage().saveResume(resume)],
    ["deleting", () => useResumeStorage().deleteResume("r1")],
    ["restoring", () => useResumeStorage().restoreResume("r1")],
    ["listing reports", () => useResumeStorage().listBackups("cover_letter")],
  ])("reports a failure when %s fails, and keeps nothing on the device", async (_name, act) => {
    await expect(act()).rejects.toThrow("offline");
    expect(device.size).toBe(0);
  });
});

describe("guest", () => {
  it("still keeps drafts on the device", async () => {
    signedIn = false;
    await useResumeStorage().saveResume(resume);
    expect(await useResumeStorage().listResumes()).toHaveLength(1);
  });
});

describe("moving a guest's work into a new account", () => {
  const guestSaves = async () => {
    signedIn = false;
    await useResumeStorage().saveResume(resume);
    await useResumeStorage().saveResume({ ...resume, id: "r2", title: "Second CV" });
    signedIn = true;
  };

  it("removes from the device only what reached the account", async () => {
    await guestSaves();
    calls.create.mockImplementationOnce(async () => ({ id: "cloud-1" })).mockImplementationOnce(down);

    expect(await useResumeStorage().syncGuestDataToCloud()).toEqual({ moved: 1, failed: 1 });
    expect(useResumeStorage().getLocalResumes().map(r => r.id)).toEqual(["r2"]);
  });

  it("does not upload the same CV again on the next sign-in", async () => {
    await guestSaves();
    calls.create.mockClear();
    calls.create.mockImplementation(async () => ({ id: "cloud" }));

    await useResumeStorage().syncGuestDataToCloud();
    expect(await useResumeStorage().syncGuestDataToCloud()).toEqual({ moved: 0, failed: 0 });
    expect(calls.create).toHaveBeenCalledTimes(2);
    calls.create.mockImplementation(down);
  });
});

// A page opened by address asks for CVs before the sign-in has come back.
describe("while the sign-in is still being restored", () => {
  beforeEach(() => {
    resolving = true;
  });

  it.each([
    ["listing", () => useResumeStorage().listResumes()],
    ["saving", () => useResumeStorage().saveResume(resume)],
  ])("%s goes to the account, not to the device", async (_name, act) => {
    await expect(act()).rejects.toThrow("offline");
    expect(device.size).toBe(0);
  });

  it("still reads the device for someone who turns out to be a guest", async () => {
    signedIn = false;
    expect(await useResumeStorage().listResumes()).toEqual([]);
  });
});
