/** Fills one employer's form in a browser that is already open. Knows nothing of our database or keys. */
import { existsSync, readFileSync } from "node:fs";
import type { Browser, Page } from "puppeteer-core";
import { isFormHost, type CloudAnswer, type CloudQuestion } from "@shared/cloudApply";
import type { FormAnswer } from "@shared/formAnswers";

export type RunInput = {
  url: string;
  cv: Buffer;
  fileName: string;
  profile: Record<string, string>;
  answers: CloudAnswer[];
  /** Saved details, each with the pattern of the question it answers. */
  details?: FormAnswer[];
  submit: boolean;
};

export type RunResult = {
  /** "filled": nothing was pressed. "unconfirmed": Submit was pressed and the site didn't say. */
  outcome: "filled" | "sent" | "unconfirmed";
  questions: CloudQuestion[];
  challenge: boolean;
  cvAttached: boolean;
  note: string | null;
  /** A JPEG of the page, base64. */
  screenshot: string | null;
};

/** The two scripts sent into the page. The build copies them beside the server. */
function script(name: string, source: string): string {
  const beside = new URL(`./${name}`, import.meta.url);
  return readFileSync(existsSync(beside) ? beside : source, "utf8");
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Attaches the CV, fills the form, and presses Submit only when asked and nothing is left for the person. */
export async function fillForm(
  browser: Browser,
  input: RunInput,
  {
    allowed = isFormHost,
    /** Called just before Submit: from then on the application may have gone. */
    pressing = () => {},
    prepare = async () => {},
  }: { allowed?: (host: string) => boolean; pressing?: () => void; prepare?: (page: Page) => Promise<void> } = {}
): Promise<RunResult> {
  const filler = script("content.js", "extension/content.js");
  const helpers = script("inPage.js", "extension/inPage.js");
  const page = await browser.newPage();
  await prepare(page);
  await page.setViewport({ width: 1100, height: 900 });
  await page.goto(input.url, { waitUntil: "networkidle2", timeout: 30_000 }).catch(() => {});
  if (!/^https?:/.test(page.url())) throw new Error("the form's page did not load");
  // A redirect elsewhere must never receive the CV.
  const away = (note: string): RunResult => ({ outcome: "filled", questions: [], challenge: false, cvAttached: false, note, screenshot: null });
  if (!allowed(new URL(page.url()).hostname)) return away("This company takes applications on its own website. Apply there.");
  await wait(1500);
  const inPage = (expression: string) => page.evaluate(expression) as Promise<any>;
  await inPage(helpers);
  if (await inPage("window.__hexacvCloud.closed()")) return away("This job looks closed on the employer's site.");
  const cvAttached: boolean = await inPage(`window.__hexacvCloud.attach(${JSON.stringify(input.cv.toString("base64"))}, ${JSON.stringify(input.fileName)})`);
  // Some sites read the CV and fill fields themselves; ours go in after that.
  await wait(5000);
  await inPage(filler);
  await inPage(`window.__hexacvRunFill(${JSON.stringify(input.profile)})`);
  const combos: { ref: number; values: string[]; choice: boolean; down: boolean }[] = await inPage(`window.__hexacvCloud.answer(${JSON.stringify(input.answers)}, ${JSON.stringify(input.details ?? [])})`);
  for (const { ref, values, choice, down } of combos.slice(0, 20)) {
    const field = await page.$(`[data-hexacv="${ref}"]`);
    if (!field) continue;
    await field.click({ count: 3 });
    await wait(400);
    const choose = async () => {
      if (!(await inPage(`window.__hexacvCloud.option(${JSON.stringify(values)}, ${choice})`))) return false;
      await page.click('[data-hexacv-option="1"]').catch(() => {});
      return true;
    };
    if (await choose()) continue;
    if (choice || /^(yes|no)$/i.test(values[0])) {
      // None of the form's choices says what they said, so it stays their question.
      await page.keyboard.press("Escape");
      continue;
    }
    await field.type(values[0], { delay: 20 });
    await wait(1200);
    if (await choose()) continue;
    if (down) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
  }
  await wait(500);

  const questions: CloudQuestion[] = await inPage("window.__hexacvCloud.missing()");
  const challenge: boolean = await inPage("window.__hexacvCloud.challenge()");
  const shoot = async () => {
    const full = await page.screenshot({ type: "jpeg", quality: 35, fullPage: true, encoding: "base64" }).catch(() => null);
    // A database record holds about 1 MB.
    if (full && full.length < 900_000) return full;
    return page.screenshot({ type: "jpeg", quality: 35, encoding: "base64" }).catch(() => null);
  };
  const filled = async (note: string | null): Promise<RunResult> => ({
    outcome: "filled", questions, challenge, cvAttached, note, screenshot: await shoot(),
  });

  if (challenge) return await filled("The site shows a check only a person can do. Finish it on the employer's page.");
  if (!cvAttached) return await filled("This form has no place we could put your CV. Finish it on the employer's page.");
  if (!(await inPage("window.__hexacvCloud.markSubmit()"))) return await filled("We couldn't find the Submit button. Finish it on the employer's page.");
  if (!input.submit || questions.length) return await filled(null);

  // From here the application may have gone, so nothing below is allowed to fail the run.
  try {
    pressing();
    await page.click('[data-hexacv-submit="1"]');
    let seen = { confirmed: false, refused: false, challenge: false };
    for (let i = 0; i < 8 && !seen.confirmed; i++) {
      await wait(2000);
      await inPage(helpers).catch(() => {});
      seen = await inPage("window.__hexacvCloud.result()").catch(() => seen);
    }
    const screenshot = await shoot();
    const base = { questions, cvAttached, screenshot };
    if (seen.confirmed) return { ...base, outcome: "sent", challenge: false, note: null };
    if (seen.challenge) return { ...base, outcome: "filled", challenge: true, note: "The site asked for a check only a person can do. Nothing was sent." };
    if (seen.refused) return { ...base, outcome: "filled", challenge: false, note: "The site did not accept the form and asked for more. Finish it on the employer's page." };
    return { ...base, outcome: "unconfirmed", challenge: false, note: "Submit was pressed but the site didn't confirm. Look for the employer's email before applying again." };
  } catch {
    return { outcome: "unconfirmed", questions, challenge: false, cvAttached, screenshot: null, note: "Submit was pressed but we lost the page. Look for the employer's email before applying again." };
  }
}
