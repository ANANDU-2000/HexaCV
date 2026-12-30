/** tRPC routes for recommendations, roadmaps, interview practice and the assistant. All need a signed-in user. */
import { z } from "zod";
import { INTERVIEW_TOPICS, MAX_ANSWER, MAX_MESSAGE, QUESTIONS_PER_SET } from "@shared/career";
import { protectedProcedure, router, singleFlight } from "../_core/trpc";
import {
  deleteConversation,
  getConversation,
  listConversations,
  messagesLeft,
  sendMessage,
} from "./assistant";
import { answerQuestion, deleteInterview, listInterviews, startInterview } from "./interview";
import { gapsFor, recommendations } from "./recommend";
import { createRoadmap, deleteRoadmap, listRoadmaps, setActivityDone } from "./roadmap";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
const jobId = z.string().regex(/^[a-f0-9]{32}$/);
const target = z.union([z.object({ jobId }), z.object({ role: z.string().trim().min(2).max(60) })]);

export const careerRouter = router({
  recommendations: protectedProcedure.query(({ ctx }) => recommendations(ctx.user.id)),
  gaps: protectedProcedure.input(target).query(({ input, ctx }) => gapsFor(ctx.user.id, input)),
  roadmaps: protectedProcedure.query(({ ctx }) => listRoadmaps(ctx.user.id)),
  createRoadmap: protectedProcedure.use(singleFlight).input(target).mutation(({ input, ctx }) => createRoadmap(ctx.user.id, input)),
  setActivityDone: protectedProcedure
    .input(z.object({ id, activityId: z.string().max(12), done: z.boolean() }))
    .mutation(({ input, ctx }) => setActivityDone(ctx.user.id, input.id, input.activityId, input.done)),
  deleteRoadmap: protectedProcedure.input(z.object({ id })).mutation(async ({ input, ctx }) => {
    await deleteRoadmap(ctx.user.id, input.id);
    return { success: true };
  }),
});

export const interviewRouter = router({
  list: protectedProcedure.query(({ ctx }) => listInterviews(ctx.user.id)),
  start: protectedProcedure
    .use(singleFlight)
    .input(z.object({ topic: z.enum(INTERVIEW_TOPICS) }))
    .mutation(({ input, ctx }) => startInterview(ctx.user.id, input.topic)),
  answer: protectedProcedure
    .input(z.object({ id, index: z.number().int().min(0).max(QUESTIONS_PER_SET - 1), answer: z.string().trim().min(10).max(MAX_ANSWER) }))
    .mutation(({ input, ctx }) => answerQuestion(ctx.user.id, input.id, input.index, input.answer)),
  remove: protectedProcedure.input(z.object({ id })).mutation(async ({ input, ctx }) => {
    await deleteInterview(ctx.user.id, input.id);
    return { success: true };
  }),
});

export const assistantRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => ({
    conversations: await listConversations(ctx.user.id),
    messagesLeft: await messagesLeft(ctx.user.id),
  })),
  get: protectedProcedure.input(z.object({ id })).query(({ input, ctx }) => getConversation(ctx.user.id, input.id)),
  send: protectedProcedure
    .input(z.object({ conversationId: id.optional(), text: z.string().trim().min(2).max(MAX_MESSAGE) }))
    .mutation(({ input, ctx }) => sendMessage(ctx.user.id, input)),
  remove: protectedProcedure.input(z.object({ id })).mutation(async ({ input, ctx }) => {
    await deleteConversation(ctx.user.id, input.id);
    return { success: true };
  }),
});
