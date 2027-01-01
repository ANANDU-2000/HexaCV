import { beforeEach, describe, expect, it, vi } from "vitest";
import { VOICE_PER_DAY } from "@shared/voice";
import { wavOf } from "../client/src/lib/voice";

const invokeLLM = vi.fn();
vi.mock("./_core/llm", async original => ({ ...(await original<object>()), invokeLLM: (...args: unknown[]) => invokeLLM(...args) }));

import { getStore, resetStoreForTests } from "./store";
import { transcribe } from "./voice/transcribe";

const sound = (seconds: number) => Buffer.from(wavOf(new Float32Array(seconds * 16_000).fill(0.1))).toString("base64");
const reply = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 2, cost: 0.0001 } });

beforeEach(() => {
  resetStoreForTests();
  invokeLLM.mockReset().mockResolvedValue(reply("React,\n Node"));
});

describe("speaking an answer", () => {
  it("writes down what was said and keeps no sound", async () => {
    expect(await transcribe("asha", "skills", sound(2))).toEqual({ text: "React, Node" });
    const sent = JSON.stringify(invokeLLM.mock.calls[0][0].messages);
    expect(sent).toContain("input_audio");
    expect(await getStore().get("voiceCounters", "asha")).toMatchObject({ count: 1 });
    // It doesn't use up the calls their CVs need.
    expect(await getStore().count("aiUsage", [["userId", "==", "asha"]])).toBe(0);
  });

  it("gives nothing back for silence or a tap", async () => {
    invokeLLM.mockResolvedValue(reply("-"));
    expect(await transcribe("asha", "phone", sound(2))).toEqual({ text: "" });
    invokeLLM.mockClear();
    expect(await transcribe("asha", "phone", sound(0.2))).toEqual({ text: "" });
    expect(invokeLLM).not.toHaveBeenCalled();
  });

  it("says to type when the provider has no credit left", async () => {
    invokeLLM.mockRejectedValue(new Error("LLM invoke failed: 402 Payment Required"));
    await expect(transcribe("asha", "phone", sound(1))).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    invokeLLM.mockRejectedValue(new Error("LLM invoke failed: 500"));
    await expect(transcribe("asha", "phone", sound(1))).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  });

  it("refuses other files, long sound and too many a day", async () => {
    await expect(transcribe("asha", "phone", Buffer.from("hello".repeat(100)).toString("base64"))).rejects.toThrow("recording");
    await expect(transcribe("asha", "phone", sound(30))).rejects.toThrow("recording");
    expect(invokeLLM).not.toHaveBeenCalled();
    const now = new Date("2027-01-04T04:30:00Z");
    await getStore().set("voiceCounters", "asha", { userId: "asha", day: "2027-01-04", count: VOICE_PER_DAY });
    await expect(transcribe("asha", "phone", sound(1), now)).rejects.toThrow("still type");
    await expect(transcribe("asha", "phone", sound(1), new Date("2027-01-05T04:30:00Z"))).resolves.toBeTruthy();
  });
});
