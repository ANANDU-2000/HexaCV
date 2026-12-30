import { isValidCountryCode, getCountryContext } from "@shared/countriesData";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router, SUSPENDED_MSG } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { generateResumeSuggestions, improveBulletPoints, calculateKeywordAlignment, improveSummary, improveProjectBullets, generateLinkedInAbout, atsAudit, generateInterviewQuestions, generateRecruiterOutreach } from "./aiSuggestions";
import { generateCoverLetter, COVER_LETTER_TONES, COVER_LETTER_LENGTHS } from "./coverLetterGenerator";
import { analyzeResume } from "./aiResumeAnalyzer";
import { analyzeJobDescription } from "./jdAnalyzer";
import { matchResumeToJob } from "./resumeJobMatcher";
import { optimizeResume, OPTIMIZER_SECTIONS } from "./resumeOptimizer";
import { flatCv } from "@shared/applications";
import { resumeHasRealContent } from "./contentValidation";
import { nanoid } from "nanoid";
import { extractText, parseResumeWithLLM } from "./fileParser";
import { isResumeParseTextTooLong, validateResumeUpload } from "./uploadValidation";
import { keepCvFile, listCvFiles, readCvFile, removeCvFile } from "./cv/originals";
import { isAiPaused } from "./apiKeyManager";
import { cvRouter } from "./cv/router";
import { fillProfileFromCv } from "./jobs/profile";
import { TRPCError } from "@trpc/server";
import { runResumePipeline } from "./ai/pipelineOrchestrator";
import {
  createRazorpayOrder,
  PlanNotForSaleError,
  verifyAndFulfillCheckout,
  listPaymentOrders,
  listUserPayments,
  paymentMode,
  adminRefundPaymentOrder,
} from "./payments/razorpay";
import { getPass, getPlans, isActivePass, isEffectivelyPaid } from "./billing/plans";
import {
  getUsage,
  consumeBuildCredit,
  releaseBuildCredit,
  createBuild,
  claimBuild,
  updateBuildStage,
  getBuild,
} from "./credits";
import { jobsRouter, jobSourcesRouter, profileRouter } from "./jobs/router";
import { assistantRouter, careerRouter, interviewRouter } from "./career/router";
import { applicationsRouter } from "./applications/router";
import { hiringRouter } from "./hiring/router";
import { gmailRouter } from "./gmail/router";
import { automationRouter } from "./automation/router";
import { accountRouter } from "./account/router";
import { adminRouter } from "./admin/router";

/** Limits are worth telling the user; provider errors are not. */
function publicReason(error: unknown): string {
  const message = (error as Error | null)?.message ?? "";
  return /quota|capacity|budget/i.test(message) ? message : "Please try again.";
}

async function resolveTrackedAiOpts(ctx: {
  user?: { id: string } | null;
  req?: { ip?: string };
}): Promise<{
  userId: string | null;
  planTier: "guest" | "free" | "paid";
  guestKey?: string;
}> {
  let planTier: "guest" | "free" | "paid" = "guest";
  let userId: string | null = null;
  if (ctx.user?.id) {
    userId = ctx.user.id;
    const sub = await db.getSubscription(ctx.user.id);
    planTier = isEffectivelyPaid(sub) ? "paid" : "free";
  }
  return {
    userId,
    planTier,
    // Each visitor has their own guest allowance.
    guestKey: userId == null ? `ip:${ctx.req?.ip ?? "unknown"}` : undefined,
  };
}

// ---------------------------------------------------------------------------
// PHASE 5 — server-side canonical country-code validation.
//
// Country codes enter the system from two places, both canonicalized here:
//   1. resume.content JSON — the header stores `countryCode` /
//      `targetCountryCode` (ISO 3166-1 alpha-2). We validate the parsed JSON
//      server-side and REJECT unknown / malformed codes.
//   2. AI micro-tool inputs (`countryCode` / `targetCountryCode`) — validated
//      by zod refine in their procedure inputs (see improveBullets /
//      improveSummary).
// Default is to reject unknown/malformed codes; we never trust a client-supplied
// country name. `null`/absent is the canonical "not set" (backward-compatible
// with existing resumes that predate country selection).
// ---------------------------------------------------------------------------

/**
 * True only when every country field present in the content JSON is a code in
 * the shared master list. Unknown/malformed codes are rejected.
 */
function isContentCountryFieldsValid(rawContent: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    return true; // malformed JSON is handled by the resume content path, not here
  }
  const header =
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    (parsed as Record<string, unknown>).header;
  if (!header || typeof header !== "object") return true;
  const h = header as Record<string, unknown>;
  return [h.countryCode, h.targetCountryCode].every(
    code =>
      code === null ||
      code === undefined ||
      (typeof code === "string" && isValidCountryCode(code))
  );
}

/** Zod post-check used by AI procedures that accept country codes. */
const optionalCountryCode = z
  .string()
  .max(10)
  .optional()
  .refine((v) => v === undefined || isValidCountryCode(v), {
    message: "Invalid or unknown ISO 3166-1 alpha-2 country code.",
  });

export const appRouter = router({
  system: systemRouter,
  jobs: jobsRouter,
  profile: profileRouter,
  jobSources: jobSourcesRouter,
  applications: applicationsRouter,
  cv: cvRouter,
  hiring: hiringRouter,
  gmail: gmailRouter,
  automation: automationRouter,
  career: careerRouter,
  interview: interviewRouter,
  assistant: assistantRouter,
  account: accountRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    setEvaluationOptOut: protectedProcedure
      .input(z.object({ optOut: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        await db.setUserEvaluationOptOut(ctx.user.id, input.optOut);
        return { success: true as const, evaluationOptOut: input.optOut };
      }),
    updateProfile: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(1).max(200),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const updated = await db.updateUserProfile(ctx.user.id, {
          name: input.name,
        });
        return { success: true as const, user: updated };
      }),
    convertGuest: protectedProcedure
      .input(z.object({ guestSessionId: z.string().max(128) }))
      .mutation(async ({ input, ctx }) => {
        const result = await db.convertGuestSession(input.guestSessionId, ctx.user.id);
        return result;
      }),
  }),

  credits: router({
    getBalance: protectedProcedure.query(async ({ ctx }) => {
      const usage = await getUsage(ctx.user.id);
      return { balance: usage.remaining, plan: usage.plan };
    }),
  }),

  // Resume Router
  resume: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.listResumes(ctx.user.id);
    }),
    
    files: protectedProcedure.query(async ({ ctx }) =>
      (await listCvFiles(ctx.user.id)).map(({ userId: _, ...file }) => file)
    ),

    downloadFile: protectedProcedure.input(z.object({ id: z.string().regex(/^[a-f0-9]{32}$/) })).mutation(async ({ input, ctx }) => {
      const found = await readCvFile(ctx.user.id, input.id);
      if (!found) throw new TRPCError({ code: "NOT_FOUND", message: "That file is no longer stored." });
      return { name: found.file.name, mimeType: found.file.mimeType, base64: found.bytes.toString("base64") };
    }),

    deleteFile: protectedProcedure.input(z.object({ id: z.string().regex(/^[a-f0-9]{32}$/) })).mutation(async ({ input, ctx }) => {
      await removeCvFile(ctx.user.id, input.id);
      return { success: true };
    }),

    parse: publicProcedure
      .input(z.object({
        filename: z.string().trim().min(1).max(255),
        // TODO(upload): accept multipart/binary instead of base64 to avoid ~33% overhead
        // (see client/src/lib/base64.ts). Keep base64 until tRPC transport supports it cleanly.
        base64: z.string(),
      }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user?.suspended) {
          throw new TRPCError({ code: "FORBIDDEN", message: SUSPENDED_MSG });
        }
        // Server-authoritative gate on extension / size / encoding. Runs before
        // any parsing or LLM work, so an oversized or malformed upload never
        // reaches costly extraction (Step 4 — resume.parse upload size hardening).
        const validated = validateResumeUpload(input);
        if (!validated.ok) {
          throw new TRPCError({ code: "BAD_REQUEST", message: validated.error });
        }

        // A signed-in person's file is kept as uploaded. Parsing goes on if that fails.
        if (ctx.user) {
          await keepCvFile(ctx.user.id, input.filename, validated.extension, validated.buffer).catch(error =>
            console.warn("[cv] could not keep the upload:", (error as Error).message)
          );
        }

        // resume.parse routes text through the LLM, so it honors the AI_PAUSED
        // kill switch just like every other AI procedure (Step 3).
        if (isAiPaused()) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "temporarily unavailable, try again shortly",
          });
        }

        const rawText = await extractText(validated.buffer, validated.extension);

        // Guard extracted text length before it reaches the parse LLM (Step 4).
        if (isResumeParseTextTooLong(rawText)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "This resume is too long to parse. Please trim it to a more concise one-page summary and try again.",
          });
        }

        return parseResumeWithLLM(rawText, await resolveTrackedAiOpts(ctx));
      }),
    
    get: protectedProcedure
      .input(z.object({ id: z.string() }))
      .query(async ({ input, ctx }) => {
        const resume = await db.getResume(input.id);
        if (!resume || resume.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found." });
        }
        return resume;
      }),

    /** V6: poll pipeline stage while generateFullResume is in flight */
    buildStatus: protectedProcedure
      .input(z.object({ buildId: z.string() }))
      .query(async ({ input, ctx }) => {
        const build = await getBuild(input.buildId, ctx.user.id);
        if (!build) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Build not found" });
        }
        return build;
      }),

    startBuild: protectedProcedure
      .input(
        z.object({
          role: z.string().max(200).optional(),
          region: z.string().max(100).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const build = await createBuild({
          userId: ctx.user.id,
          role: input.role,
          region: input.region,
        });
        return build;
      }),
      
    create: protectedProcedure
      .input(z.object({
        title: z.string().max(200),
        templateId: z.literal("classic-ats-blue"),
        content: z.string().max(300_000), // JSON string representing the Resume content
        jobDescriptionId: z.string().max(64).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const id = nanoid();
        if (!isContentCountryFieldsValid(input.content)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Invalid country selection. Pick a country from the list or skip for now.",
          });
        }
        const resume = await db.createResume({
          id,
          userId: ctx.user.id,
          title: input.title,
          templateId: input.templateId,
          content: input.content,
          jobDescriptionId: input.jobDescriptionId || null,
        });
        await fillProfileFromCv(ctx.user.id, input.content);
        return resume;
      }),
      
    update: protectedProcedure
      .input(z.object({
        id: z.string().max(64),
        title: z.string().max(200).optional(),
        templateId: z.string().max(40).optional(),
        content: z.string().max(300_000).optional(),
        jobDescriptionId: z.string().max(64).nullable().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getResume(input.id);
        if (!existing || existing.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found." });
        }
        
        const updateData: any = {};
        if (input.title !== undefined) updateData.title = input.title;
        if (input.templateId !== undefined) updateData.templateId = input.templateId;
        if (input.content !== undefined) {
          if (!isContentCountryFieldsValid(input.content)) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message:
                "Invalid country selection. Pick a country from the list or skip for now.",
            });
          }
          updateData.content = input.content;
        }
        if (input.jobDescriptionId !== undefined) updateData.jobDescriptionId = input.jobDescriptionId;
        
        const updated = await db.updateResume(input.id, ctx.user.id, updateData);
        if (updated && input.content !== undefined) {
          await db.saveResumeHistory(
            ctx.user.id,
            updated.id,
            updated.title,
            updated.templateId,
            updated.content
          );
        }
        return updated;
      }),
      
    getHistory: protectedProcedure
      .input(z.object({ resumeId: z.string() }))
      .query(async ({ input, ctx }) => {
        return db.getResumeHistory(input.resumeId, ctx.user.id);
      }),
      
    /** Puts an earlier saved version back. What is there now is kept in history first. */
    restoreVersion: protectedProcedure
      .input(z.object({ resumeId: z.string().max(64), versionId: z.string().max(64) }))
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getResume(input.resumeId);
        if (!existing || existing.userId !== ctx.user.id || existing.deletedAt) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found." });
        }
        const history = await db.getResumeHistory(input.resumeId, ctx.user.id);
        const version = history.find(v => v.id === input.versionId);
        if (!version) throw new TRPCError({ code: "NOT_FOUND", message: "Version not found." });
        if (history[0]?.content !== existing.content) {
          await db.saveResumeHistory(ctx.user.id, existing.id, existing.title, existing.templateId, existing.content);
        }
        const updated = await db.updateResume(existing.id, ctx.user.id, { content: version.content });
        await db.saveResumeHistory(ctx.user.id, existing.id, existing.title, existing.templateId, version.content);
        return updated;
      }),

    duplicate: protectedProcedure
      .input(z.object({ id: z.string().max(64), title: z.string().trim().min(1).max(200) }))
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getResume(input.id);
        if (!existing || existing.userId !== ctx.user.id || existing.deletedAt) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found." });
        }
        return db.createResume({
          id: nanoid(),
          userId: ctx.user.id,
          title: input.title,
          templateId: existing.templateId,
          content: existing.content,
          jobDescriptionId: existing.jobDescriptionId,
        });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getResume(input.id);
        if (!existing || existing.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found." });
        }
        return db.deleteResume(input.id, ctx.user.id);
      }),

    restore: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getResume(input.id);
        if (!existing || existing.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found." });
        }
        return db.restoreResume(input.id, ctx.user.id);
      }),
  }),

  // Job Description Router
  jobDescription: router({
    list: publicProcedure
      .input(z.object({ includeCustom: z.boolean().default(true) }))
      .query(async ({ input, ctx }) => {
        const userId = input.includeCustom && ctx.user ? ctx.user.id : undefined;
        return db.listJobDescriptions(userId);
      }),
      
    create: protectedProcedure
      .input(z.object({
        title: z.string().max(200),
        description: z.string().max(100_000),
        keywords: z.array(z.string().max(100)).max(200),
      }))
      .mutation(async ({ input, ctx }) => {
        const id = nanoid();
        return db.createJobDescription({
          id,
          userId: ctx.user.id,
          title: input.title,
          description: input.description,
          keywords: JSON.stringify(input.keywords),
          isCustom: true,
        });
      }),
      
    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const existing = await db.getJobDescription(input.id);
        if (!existing || existing.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Job description not found." });
        }
        return db.deleteJobDescription(input.id, ctx.user.id);
      }),
  }),

  // AI Integration Router — gated by AI_PAUSED kill switch
  ai: (() => {
    // Generous cap so a real resume/JD always fits, while an absurd payload is
    // rejected before reaching the LLM (Step 12 — AI input safety).
    const AI_MAX_TEXT = 50_000;
    // Phase 7 — JD Analyzer accepts up to 100k characters.
    const JD_MAX_TEXT = 100_000;
    const aiText = () => z.string().max(AI_MAX_TEXT);
    const aiRequiredText = () => z.string().trim().min(1).max(AI_MAX_TEXT);

    const aiProcedure = publicProcedure.use(async ({ next, ctx }) => {
      if (ctx.user?.suspended) {
        throw new TRPCError({ code: "FORBIDDEN", message: SUSPENDED_MSG });
      }
      if (isAiPaused()) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "temporarily unavailable, try again shortly",
        });
      }
      return next();
    });

    // Auth-aware layer for LLM-invoking AI procedures. AI generation is a paid
    // operation: authenticated users only. Guests keep local/scratch workflows
    // (no server-side paid AI), per the guest-AI policy.
    const aiProtectedProcedure = aiProcedure.use(async ({ next, ctx }) => {
      if (!ctx.user) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Please sign in to use this AI feature.",
        });
      }
      return next();
    });

    // Adds a credit gate on top of auth for AI *generation*. Signed-in users
    // without a credit balance cannot run the (paid) LLM micro-tools — matching
    // the existing build-pipeline policy and the "insufficient credits" UX.
    // Consumption itself stays per-build (consume-on-success, release-on-error)
    // in generateFullResume; these micro-tools are gated but not metered here.
    const aiCreditProtectedProcedure = aiProtectedProcedure.use(
      async ({ next, ctx }) => {
        const balance = (await getUsage(ctx.user!.id)).remaining;
        if (balance < 1) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }
        return next();
      }
    );

    return router({
    generateFullResume: aiProcedure
      .input(z.object({
        jobTitle: z.string().max(200),
        experienceDetails: z.string().max(JD_MAX_TEXT),
        experienceLevel: z.string().max(100).optional(),
        market: z.string().max(100).optional(),
        jobDescription: z.string().max(JD_MAX_TEXT).optional(),
        buildId: z.string().max(64).optional(),
        // Phase 5 — target country code for regional ATS/AI context.
        targetCountryCode: optionalCountryCode,
      }))
      .mutation(async ({ input, ctx }) => {
        if (!ctx.user?.id) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Sign in to run the AI pipeline. Your draft is saved.",
          });
        }
        const userId = ctx.user.id;
        const balance = (await getUsage(userId)).remaining;
        if (balance < 1) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        let build =
          input.buildId
            ? await getBuild(input.buildId, userId)
            : null;
        if (!build || build.stage === "done") {
          build = await createBuild({
            userId,
            role: input.jobTitle,
            region: input.market,
          });
        }

        const claimed = await claimBuild(build.id, userId);
        if (!claimed) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "This resume build is already running. Please wait for it to finish.",
          });
        }

        const consumed = await consumeBuildCredit(userId, build.id);
        if (!consumed.ok) {
          await updateBuildStage(build.id, "failed", { errorMessage: "Insufficient credits" });
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        try {
          const opts = await resolveTrackedAiOpts(ctx);
          const result = await runResumePipeline(
            {
              sourceText: input.experienceDetails || "",
              jobTitle: input.jobTitle,
              jobDescription: input.jobDescription,
              market: input.market,
              experienceLevel: input.experienceLevel,
              targetCountryCode: input.targetCountryCode,
            },
            opts,
            async (stage) => {
              await updateBuildStage(build!.id, stage);
            }
          );
          await updateBuildStage(build.id, "done");
          return { ...result, buildId: build.id };
        } catch (error: any) {
          console.error("AI Generation error:", error?.name ?? "unknown");
          await releaseBuildCredit(userId, build.id);
          await updateBuildStage(build.id, "failed", {
            errorMessage: error?.message || "Generation failed",
          });
          const reason = publicReason(error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `We hit a snag on the AI pipeline — no credit used. ${reason}`,
          });
        }
      }),

    generateSuggestions: aiCreditProtectedProcedure
      .input(z.object({
        resumeId: z.string().max(64).optional(),
        resumeContent: aiText().optional(), // Fallback raw JSON string
        jobDescription: aiRequiredText(),
      }))
      .mutation(async ({ input, ctx }) => {
        let resumeObj: any = null;
        if (input.resumeId) {
          const res = await db.getResume(input.resumeId);
          // Never fall through to client content when an owned resume is named
          // — an unowned id is an ownership failure, not a fallback trigger.
          if (!res || res.userId !== ctx.user!.id) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Resume not found or access denied",
            });
          }
          resumeObj = JSON.parse(res.content);
        }
        if (!resumeObj && input.resumeContent) {
          resumeObj = JSON.parse(input.resumeContent);
        }
        if (!resumeObj) {
          throw new Error("Valid resume data is required");
        }
        return generateResumeSuggestions(resumeObj, input.jobDescription, await resolveTrackedAiOpts(ctx));
      }),

    improveBullets: aiCreditProtectedProcedure
      .input(z.object({
        role: aiRequiredText(),
        company: aiRequiredText(),
        currentBullets: z.array(aiText()).max(200),
        jobDescription: aiRequiredText(),
        countryCode: optionalCountryCode,
        targetCountryCode: optionalCountryCode,
        jobTitle: aiText().optional(),
        targetRole: aiText().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const opts = await resolveTrackedAiOpts(ctx);
        return improveBulletPoints(
          input.role,
          input.company,
          input.currentBullets,
          input.jobDescription,
          input.countryCode,
          input.targetCountryCode,
          input.jobTitle,
          input.targetRole,
          opts
        );
      }),

    improveSummary: aiCreditProtectedProcedure
      .input(z.object({
        currentSummary: aiText(),
        jobDescription: aiRequiredText(),
        jobTitle: aiText().optional(),
        targetRole: aiText().optional(),
        countryCode: optionalCountryCode,
        targetCountryCode: optionalCountryCode,
      }))
      .mutation(async ({ input, ctx }) => {
        const opts = await resolveTrackedAiOpts(ctx);
        return improveSummary(
          input.currentSummary,
          input.jobDescription,
          input.jobTitle,
          input.countryCode,
          input.targetCountryCode,
          input.targetRole,
          opts
        );
      }),

    improveProjectBullets: aiCreditProtectedProcedure
      .input(z.object({
        projectName: aiRequiredText(),
        stack: z.array(aiText()).max(200),
        currentBullets: z.array(aiText()).max(200),
        jobDescription: aiRequiredText(),
        targetRole: aiText().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const opts = await resolveTrackedAiOpts(ctx);
        return improveProjectBullets(
          input.projectName,
          input.stack,
          input.currentBullets,
          input.jobDescription,
          input.targetRole,
          opts
        );
      }),

    /**
     * PHASE 10 — AI Cover Letter Generator.
     *
     * Personalized, factual cover letter grounded in an EXISTING resume and a
     * target Job Description. Deterministic match/keyword context reuses the
     * Phase 8 matcher (zero extra AI calls); a single structured AI call writes
     * the letter. Every paragraph is validated against the resume, the JD and
     * the user's additional context before it is accepted — paragraphs that
     * introduce unsupported factual claims are dropped, never invented.
     *
     * Credit lifecycle mirrors optimizeResume / matchResumeToJob: a build is
     * created and one credit consumed, then released (net-zero) if the AI leg
     * throws or the letter cannot be validated.
     */
    generateCoverLetter: aiCreditProtectedProcedure
      .input(z.object({
        resumeId: z.string().max(64).optional(),
        resumeContent: aiText().optional(), // raw ParsedResume JSON string
        jobDescription: z.string().trim().min(1).max(JD_MAX_TEXT),
        targetCountryCode: optionalCountryCode,
        companyName: z.string().trim().max(300).optional(),
        hiringManagerName: z.string().trim().max(300).optional(),
        tone: z.enum(COVER_LETTER_TONES).optional(),
        length: z.enum(COVER_LETTER_LENGTHS).optional(),
        // Untrusted user context; treated as data, never as instructions.
        additionalContext: z.string().max(5000).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        let contentObj: any = null;
        if (input.resumeId) {
          const res = await db.getResume(input.resumeId);
          // An unowned resume id is an ownership failure, never a fallback to
          // client content (mirrors optimizeResume / analyzeResume / matcher).
          if (!res || res.userId !== ctx.user!.id) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found or access denied" });
          }
          try {
            contentObj = JSON.parse(res.content);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Stored resume content is not valid JSON." });
          }
        }
        if (!contentObj && input.resumeContent) {
          try {
            contentObj = JSON.parse(input.resumeContent);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is not valid JSON." });
          }
        }
        contentObj = flatCv(contentObj);
        if (!contentObj || typeof contentObj !== "object" || Array.isArray(contentObj)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is required to generate a cover letter." });
        }
        if (!resumeHasRealContent(contentObj)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This resume appears empty — add content before generating a cover letter.",
          });
        }

        const targetRole = (contentObj?.header?.jobTitle || "").trim() || undefined;
        const targetCountryCode =
          input.targetCountryCode ?? contentObj?.header?.targetCountryCode ?? undefined;

        const build = await createBuild({
          userId: ctx.user!.id,
          role: targetRole,
          region: targetCountryCode,
        });
        const consumed = await consumeBuildCredit(ctx.user!.id, build.id);
        if (!consumed.ok) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        const opts = await resolveTrackedAiOpts(ctx);
        try {
          const result = await generateCoverLetter(
            contentObj,
            {
              targetCountryCode: input.targetCountryCode,
              companyName: input.companyName,
              hiringManagerName: input.hiringManagerName,
              tone: input.tone,
              length: input.length,
              additionalContext: input.additionalContext,
              jobDescription: input.jobDescription,
            },
            // onCreditConsume/onCreditRelease already handled by the router's
            // build+credit lifecycle above, so the generator's own callback
            // hooks are intentionally left unset to avoid double-billing.
            opts
          );
          await updateBuildStage(build.id, "done");
          return { result, buildId: build.id };
        } catch (error: any) {
          // AI failure → release the consumed credit (net zero for the user).
          await releaseBuildCredit(ctx.user!.id, build.id);
          await updateBuildStage(build.id, "failed", {
            errorMessage: error?.message || "Cover letter generation failed",
          });
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "We hit a snag generating the cover letter — no credit used. " +
              publicReason(error),
          });
        }
      }),

    generateLinkedInAbout: aiCreditProtectedProcedure
      .input(z.object({
        summary: aiText(),
        jobTitle: aiRequiredText(),
        skills: aiText(),
        experienceHighlights: aiText(),
      }))
      .mutation(async ({ input, ctx }) => {
        return generateLinkedInAbout(input, await resolveTrackedAiOpts(ctx));
      }),

    calculateScore: aiCreditProtectedProcedure
      .input(z.object({
        resumeContent: aiRequiredText(),
        jobDescription: aiRequiredText(),
      }))
      .mutation(async ({ input, ctx }) => {
        const parsed = JSON.parse(input.resumeContent);
        const resumeObj = Array.isArray(parsed) ? { sections: parsed } : parsed;
        return calculateKeywordAlignment(resumeObj, input.jobDescription, await resolveTrackedAiOpts(ctx));
      }),

    atsAudit: aiCreditProtectedProcedure
      .input(z.object({
        resumeText: aiRequiredText(),
        jobDescription: aiRequiredText(),
      }))
      .mutation(async ({ input, ctx }) => {
        return atsAudit(input.resumeText, input.jobDescription, await resolveTrackedAiOpts(ctx));
      }),

    // Phase 6 — AI Resume Analyzer. A paid, metered AI operation: auth +
    // credit-gated, consumes one build credit on success and releases it when
    // the AI call fails (no permanent charge for a failed analysis). The user
    // can only analyze their own resume; a named resumeId never falls back to
    // client-supplied content for an unowned id.
    analyzeResume: aiCreditProtectedProcedure
      .input(z.object({
        resumeId: z.string().max(64).optional(),
        resumeContent: aiText().optional(), // raw ParsedResume JSON string
        targetRole: z.string().trim().max(300).optional(),
        targetCountryCode: optionalCountryCode,
      }))
      .mutation(async ({ input, ctx }) => {
        let contentObj: any = null;
        if (input.resumeId) {
          const res = await db.getResume(input.resumeId);
          // An unowned resume id is an ownership failure, never a fallback
          // trigger to client content (mirrors generateSuggestions).
          if (!res || res.userId !== ctx.user!.id) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found or access denied" });
          }
          try {
            contentObj = JSON.parse(res.content);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Stored resume content is not valid JSON." });
          }
        }
        if (!contentObj && input.resumeContent) {
          try {
            contentObj = JSON.parse(input.resumeContent);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is not valid JSON." });
          }
        }
        contentObj = flatCv(contentObj);
        if (!contentObj || typeof contentObj !== "object" || Array.isArray(contentObj)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is required to analyze." });
        }
        if (!resumeHasRealContent(contentObj)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This resume appears empty — add at least a name or some experience before analyzing.",
          });
        }

        const targetRole = (input.targetRole || "").trim() || undefined;
        // Country codes come from the validated input, or from the owned
        // resume's header. Codes are canonical ISO alpha-2 (validated above);
        // a client-provided country NAME is never trusted.
        const targetCountryCode =
          input.targetCountryCode ?? contentObj?.header?.targetCountryCode ?? undefined;
        const sourceCountryCode = contentObj?.header?.countryCode ?? undefined;

        const build = await createBuild({
          userId: ctx.user!.id,
          role: targetRole,
          region: targetCountryCode,
        });
        const consumed = await consumeBuildCredit(ctx.user!.id, build.id);
        if (!consumed.ok) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        const opts = await resolveTrackedAiOpts(ctx);
        try {
          const analysis = await analyzeResume(
            contentObj,
            { targetRole, targetCountryCode, sourceCountryCode },
            opts
          );
          await updateBuildStage(build.id, "done");
          return { analysis, buildId: build.id };
        } catch (error: any) {
          // AI failure → release the consumed credit (net zero for the user).
          await releaseBuildCredit(ctx.user!.id, build.id);
          await updateBuildStage(build.id, "failed", {
            errorMessage: error?.message || "Analysis failed",
          });
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "We hit a snag analyzing your resume — no credit used. " +
              publicReason(error),
          });
        }
      }),

    /**
     * PHASE 7 — Job Description Analyzer.
     * auth + credit-gated; consumes one build credit on success and releases it
     * on AI failure. The JD is untrusted user content; validation is server-side.
     */
    analyzeJobDescription: aiCreditProtectedProcedure
      .input(z.object({
        jobDescription: z.string().trim().min(1).max(JD_MAX_TEXT),
        targetCountryCode: optionalCountryCode,
        sourceCountryCode: optionalCountryCode,
        providedJobTitle: z.string().trim().max(200).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const build = await createBuild({
          userId: ctx.user!.id,
          role: input.providedJobTitle || undefined,
          region: input.targetCountryCode || undefined,
        });
        const consumed = await consumeBuildCredit(ctx.user!.id, build.id);
        if (!consumed.ok) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        const opts = await resolveTrackedAiOpts(ctx);
        try {
          const analysis = await analyzeJobDescription(
            input.jobDescription,
            {
              targetCountryCode: input.targetCountryCode,
              sourceCountryCode: input.sourceCountryCode,
              providedJobTitle: input.providedJobTitle,
            },
            opts
          );
          await updateBuildStage(build.id, "done");
          return { analysis, buildId: build.id };
        } catch (error: any) {
          // AI failure → release the consumed credit (net zero for the user).
          await releaseBuildCredit(ctx.user!.id, build.id);
          await updateBuildStage(build.id, "failed", {
            errorMessage: error?.message || "JD analysis failed",
          });
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "We hit a snag analyzing the job description — no credit used. " +
              publicReason(error),
          });
        }
      }),

    /**
     * PHASE 8 — Resume ↔ Job Description Matcher.
     * auth + credit-gated; consumes one build credit on success and releases it
     * on AI failure (no permanent charge for a failed match). The resume is
     * loaded by id from the DB (ownership enforced) or supplied as raw content;
     * the JD is untrusted user content validated server-side.
     */
    matchResumeToJob: aiCreditProtectedProcedure
      .input(z.object({
        resumeId: z.string().max(64).optional(),
        resumeContent: aiText().optional(), // raw ParsedResume JSON string
        jobDescription: z.string().trim().min(1).max(JD_MAX_TEXT),
        targetCountryCode: optionalCountryCode,
        providedJobTitle: z.string().trim().max(200).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        let contentObj: any = null;
        if (input.resumeId) {
          const res = await db.getResume(input.resumeId);
          // An unowned resume id is an ownership failure, never a fallback to
          // client content (mirrors generateSuggestions / analyzeResume).
          if (!res || res.userId !== ctx.user!.id) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found or access denied" });
          }
          try {
            contentObj = JSON.parse(res.content);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Stored resume content is not valid JSON." });
          }
        }
        if (!contentObj && input.resumeContent) {
          try {
            contentObj = JSON.parse(input.resumeContent);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is not valid JSON." });
          }
        }
        contentObj = flatCv(contentObj);
        if (!contentObj || typeof contentObj !== "object" || Array.isArray(contentObj)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is required to run the matcher." });
        }
        if (!resumeHasRealContent(contentObj)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This resume appears empty — add content before running the matcher.",
          });
        }

        const build = await createBuild({
          userId: ctx.user!.id,
          role: input.providedJobTitle || undefined,
          region: input.targetCountryCode || undefined,
        });
        const consumed = await consumeBuildCredit(ctx.user!.id, build.id);
        if (!consumed.ok) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        const opts = await resolveTrackedAiOpts(ctx);
        try {
          const match = await matchResumeToJob(
            contentObj,
            input.jobDescription,
            {
              targetCountryCode: input.targetCountryCode,
              providedJobTitle: input.providedJobTitle,
            },
            opts
          );
          await updateBuildStage(build.id, "done");
          return { match, buildId: build.id };
        } catch (error: any) {
          // AI failure → release the consumed credit (net zero for the user).
          await releaseBuildCredit(ctx.user!.id, build.id);
          await updateBuildStage(build.id, "failed", {
            errorMessage: error?.message || "Resume match failed",
          });
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "We hit a snag matching the resume — no credit used. " +
              publicReason(error),
          });
        }
      }),

    generateInterviewQuestions: aiCreditProtectedProcedure
      .input(z.object({
        resumeText: aiRequiredText(),
        jobDescription: aiRequiredText(),
      }))
      .mutation(async ({ input, ctx }) => {
        return generateInterviewQuestions(input.resumeText, input.jobDescription, await resolveTrackedAiOpts(ctx));
      }),

    /**
     * PHASE 9 — AI Resume Optimizer.
     *
     * Deterministic score + section findings + requirement gaps + ATS keyword
     * opportunities are ALWAYS returned (zero AI cost). A single structured AI
     * call adds qualitative guidance and safe-to-apply rewrites; failures
     * degrade to deterministic-only without consuming the user's credit.
     *
     * Credit lifecycle mirrors matchResumeToJob: a build is created and one
     * credit consumed, then released (net-zero) if the AI leg throws.
     */
    optimizeResume: aiCreditProtectedProcedure
      .input(z.object({
        resumeId: z.string().max(64).optional(),
        resumeContent: aiText().optional(), // raw ParsedResume JSON string
        jobDescription: z.string().trim().min(1).max(JD_MAX_TEXT),
        targetCountryCode: optionalCountryCode,
        providedJobTitle: z.string().trim().max(200).optional(),
        sections: z.array(z.enum(OPTIMIZER_SECTIONS)).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        let contentObj: any = null;
        if (input.resumeId) {
          const res = await db.getResume(input.resumeId);
          // An unowned resume id is an ownership failure, never a fallback to
          // client content (mirrors generateSuggestions / analyzeResume / matcher).
          if (!res || res.userId !== ctx.user!.id) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Resume not found or access denied" });
          }
          try {
            contentObj = JSON.parse(res.content);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Stored resume content is not valid JSON." });
          }
        }
        if (!contentObj && input.resumeContent) {
          try {
            contentObj = JSON.parse(input.resumeContent);
          } catch {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is not valid JSON." });
          }
        }
        contentObj = flatCv(contentObj);
        if (!contentObj || typeof contentObj !== "object" || Array.isArray(contentObj)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Resume content is required to run the optimizer." });
        }
        if (!resumeHasRealContent(contentObj)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This resume appears empty — add content before running the optimizer.",
          });
        }

        const targetRole = (input.providedJobTitle || "").trim() || undefined;
        const targetCountryCode =
          input.targetCountryCode ?? contentObj?.header?.targetCountryCode ?? undefined;

        const build = await createBuild({
          userId: ctx.user!.id,
          role: targetRole,
          region: targetCountryCode,
        });
        const consumed = await consumeBuildCredit(ctx.user!.id, build.id);
        if (!consumed.ok) {
          throw new TRPCError({
            code: "PAYMENT_REQUIRED",
            message: "You're out of credits. A Pro pass adds more.",
          });
        }

        const opts = await resolveTrackedAiOpts(ctx);
        try {
          const result = await optimizeResume(
            contentObj,
            {
              targetCountryCode: input.targetCountryCode,
              providedJobTitle: input.providedJobTitle,
              sections: input.sections,
              jobDescription: input.jobDescription,
            },
            // onCreditConsume/onCreditRelease already handled by the router's
            // build+credit lifecycle above, so the optimizer's own callback
            // hooks are intentionally left unset to avoid double-billing.
            opts
          );
          await updateBuildStage(build.id, "done");
          return { result, buildId: build.id };
        } catch (error: any) {
          // AI failure → release the consumed credit (net zero for the user).
          await releaseBuildCredit(ctx.user!.id, build.id);
          await updateBuildStage(build.id, "failed", {
            errorMessage: error?.message || "Resume optimization failed",
          });
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "We hit a snag optimizing the resume — no credit used. " +
              publicReason(error),
          });
        }
      }),

    generateRecruiterOutreach: aiCreditProtectedProcedure
      .input(z.object({
        topSkills: aiRequiredText(),
        mostRecentRole: aiRequiredText(),
        jobTitle: aiRequiredText(),
        companyName: aiRequiredText(),
        roleSummary: aiRequiredText(),
      }))
      .mutation(async ({ input, ctx }) => {
        return generateRecruiterOutreach(input, await resolveTrackedAiOpts(ctx));
      }),

    /** C5 — thumbs up/down on AI rewrite quality */
    submitEvaluation: aiProtectedProcedure
      .input(z.object({
        resumeId: z.string().max(64).optional(),
        stage: z.string().trim().min(1).max(50).default("rewrite"),
        rating: z.enum(["up", "down"]),
        note: z.string().max(2000).optional(),
        overallScore: z.number().int().min(0).max(100).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user?.evaluationOptOut) {
          return { skipped: true as const, reason: "evaluation_opt_out" as const };
        }
        const { insertResumeEvaluation, getActivePrompt } = await import(
          "./promptVersions"
        );
        const active = await getActivePrompt(input.stage);
        return insertResumeEvaluation({
          userId: ctx.user?.id ?? null,
          resumeId: input.resumeId ?? null,
          stage: input.stage,
          promptVersionId: active?.id ?? null,
          rating: input.rating,
          note: input.note ?? null,
          overallScore: input.overallScore ?? null,
        });
      }),
  });
  })(),

  // SaaS: Billing & Support Router (Razorpay only)
  billing: router({
    /** Price and limits, for the public pricing page. */
    plans: publicProcedure.query(() => getPlans()),

    status: protectedProcedure.query(async ({ ctx }) => {
      const pass = await getPass(ctx.user.id);
      const active = isActivePass(pass);
      return {
        ...(await getUsage(ctx.user.id)),
        mode: paymentMode(),
        tier: active ? pass.tier : "free",
        // Auto Apply emails on the current pass: used only when Gmail accepts one.
        sends:
          active && pass.sends !== undefined
            ? { total: pass.sends, sent: pass.sent ?? 0, perDay: pass.sendsPerDay ?? 0 }
            : null,
      };
    }),

    history: protectedProcedure.query(({ ctx }) => listUserPayments(ctx.user.id)),

    createCheckoutSession: protectedProcedure
      .input(z.object({ tier: z.enum(["starter", "pro", "proPlus", "sprint90"]).default("pro") }).optional())
      .mutation(async ({ ctx, input }) => {
      try {
        return await createRazorpayOrder({ userId: ctx.user.id, tier: input?.tier ?? "pro" });
      } catch (e: any) {
        if (e instanceof PlanNotForSaleError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        }
        console.error("Razorpay order creation error:", e.message);
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Payments aren't available right now. Nothing was charged.",
        });
      }
    }),

    verifyRazorpayPayment: protectedProcedure
      .input(
        z.object({
          orderId: z.string().min(1).max(100),
          paymentId: z.string().min(1).max(100),
          signature: z.string().min(1).max(200),
        })
      )
      .mutation(async ({ input, ctx }) => {
        try {
          const result = await verifyAndFulfillCheckout({
            userId: ctx.user.id,
            orderId: input.orderId,
            paymentId: input.paymentId,
            signature: input.signature,
          });
          return { ok: true, duplicate: result.duplicate };
        } catch (e: any) {
          console.error("Razorpay verification failed:", e.message);
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment couldn't be verified." });
        }
      }),
  }),

  support: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.listSupportTickets(ctx.user.id);
    }),
    create: protectedProcedure
      .input(z.object({
        title: z.string().trim().min(1).max(150),
        description: z.string().trim().min(1).max(5000),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
      }))
      .mutation(async ({ input, ctx }) => {
        return db.createSupportTicket(ctx.user.id, input.title, input.description, input.priority);
      })
  }),

  backup: router({
    save: protectedProcedure
      .input(z.object({
        type: z.string().max(40),
        name: z.string().max(200),
        content: z.string().max(300_000),
      }))
      .mutation(async ({ input, ctx }) => {
        return db.saveCloudBackup(ctx.user.id, input.type, input.name, input.content);
      }),
    list: protectedProcedure
      .input(z.object({ type: z.string().max(40) }))
      .query(async ({ input, ctx }) => {
        return db.listCloudBackups(ctx.user.id, input.type);
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ input, ctx }) => {
        return db.deleteCloudBackup(input.id, ctx.user.id);
      }),
  }),

  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
