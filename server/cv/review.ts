/**
 * The independent reviewer: a second model reads each rewritten line against the
 * original and reports what is wrong with it. It never writes CV text itself.
 */
import { trackedInvokeLLM, type TrackedInvokeOptions } from "../usageTracker";

export const PROBLEMS = ["unsupported", "changed_meaning", "grammar", "repetition", "stock_language", "unclear"] as const;
export type Finding = { id: string; problem: (typeof PROBLEMS)[number]; note: string };
export type Review = { findings: Finding[]; questions: string[] };
export type ReviewLine = { id: string; context: string; original: string; proposed: string };

const text = { type: "string" };
const SCHEMA = {
  type: "object",
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: { id: text, problem: { type: "string", enum: [...PROBLEMS] }, note: text },
        required: ["id", "problem", "note"],
        additionalProperties: false,
      },
    },
    questions: { type: "array", items: text },
  },
  required: ["findings", "questions"],
  additionalProperties: false,
};

export function parseJson<T>(raw: unknown): T {
  if (typeof raw !== "string" || !raw.trim()) throw new Error("No response from the model");
  return JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, "")) as T;
}

export async function reviewLines(
  lines: ReviewLine[],
  cvFacts: string,
  opts: TrackedInvokeOptions,
  timeoutMs = 40_000,
  /** What this kind of writing is checked for, when it isn't a rewritten CV line. */
  instructions?: string
): Promise<Review> {
  if (!lines.length) return { findings: [], questions: [] };
  const result = await trackedInvokeLLM(
    // Routed like reading a CV, so it can be a different model from the writer.
    "target",
    {
      messages: [
        {
          role: "system",
          content:
            instructions ??
            "You check rewritten CV lines. You did not write them. For each line compare 'proposed' with 'original' and the CV facts.\n" +
            "Report a finding only for a real problem:\n" +
            "- unsupported: states something (number, tool, scope, result, duty, seniority) that neither the original nor the CV facts state. " +
            "This includes saying a tool was used on a project or job that doesn't name it (a skills list doesn't show where a skill was used), and calling the candidate by a role they only want. " +
            "Also unsupported: joining tools or platforms from one job to work from another; an added purpose, method or qualifier such as 'production', 'backend' or 'regularly'; and one thing turned into several ('a service' into 'services').\n" +
            "- changed_meaning: says something different, bigger or smaller than the original, or drops an important fact. " +
            "'Handled' becoming 'Managed', 'work on' becoming 'develop', and dropping 'helped with' or 'take part in' are all bigger.\n" +
            "- grammar: a grammar, spelling or punctuation error, or a tense that differs from the original or from neighbouring lines of the same job.\n" +
            "- repetition: repeats the wording or opening of a neighbouring line.\n" +
            "- stock_language: generic filler that sounds machine-written.\n" +
            "- unclear: a reader would not understand it.\n" +
            "Style preference alone is not a finding. Say what to change in one short note.\n" +
            "In 'questions', ask the candidate (at most 3, one sentence each) only about facts in the CV that contradict each other. " +
            "Return empty arrays when there is nothing to report.",
        },
        { role: "user", content: `CV FACTS\n${cvFacts.slice(0, 9000)}\n\nLINES\n${JSON.stringify(lines)}` },
      ],
      response_format: { type: "json_schema", json_schema: { name: "cv_review", strict: true, schema: SCHEMA } },
      temperature: 0,
    },
    { ...opts, timeoutMs }
  );
  const review = parseJson<Review>(result.choices[0]?.message?.content);
  const known = new Set(lines.map(line => line.id));
  return {
    findings: (review.findings ?? []).filter(f => known.has(f.id)).map(f => ({ ...f, note: String(f.note ?? "").slice(0, 300) })),
    questions: (review.questions ?? []).map(q => String(q).slice(0, 200)).filter(Boolean).slice(0, 3),
  };
}
