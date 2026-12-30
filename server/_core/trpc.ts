import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { onceAtATime } from "./singleFlight";

/** Limits are worth telling the user; anything else unexpected is not. */
const LIMIT_MESSAGE = /quota|capacity|budget/i;

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // A `cause` means something threw by itself (a provider, the database):
    // its text can carry internal detail. Errors written for people have none.
    if (error.code !== "INTERNAL_SERVER_ERROR" || !error.cause || LIMIT_MESSAGE.test(error.message)) {
      return shape;
    }
    const { stack: _, ...data } = shape.data;
    return { ...shape, message: "Something went wrong. Please try again.", data };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

/** For paid work: the same person can't run the same request twice at once. */
export const singleFlight = t.middleware(async ({ ctx, path, getRawInput, next }) => {
  if (!ctx.user) return next();
  // A new build id on a second click doesn't make it a different request.
  const { buildId: _, ...input } = ((await getRawInput()) ?? {}) as Record<string, unknown>;
  return onceAtATime([ctx.user.id, path, input], () => next());
});

export const SUSPENDED_MSG = "This account is suspended. Write to support to sort it out.";

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

/** Signed in, even if suspended: only for export and deletion of one's own data. */
export const signedInProcedure = t.procedure.use(requireUser);

export const protectedProcedure = signedInProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.suspended) {
    throw new TRPCError({ code: "FORBIDDEN", message: SUSPENDED_MSG });
  }
  return next();
});

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin' || ctx.user.suspended) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
