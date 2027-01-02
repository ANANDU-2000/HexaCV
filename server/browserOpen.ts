import type { Browser } from "puppeteer-core";
import { LAUNCH } from "./cloudApply/own";

/** Starts the Chrome that comes with the "puppeteer" package. Only the browser deploy has it. */
export async function openChrome(extra: string[] = []): Promise<Browser> {
  const { default: puppeteer } = await import("puppeteer" as string);
  return puppeteer.launch({ ...LAUNCH, args: [...(LAUNCH.args ?? []), ...extra] });
}
