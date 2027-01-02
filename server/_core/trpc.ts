import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { LimitError } from "./limitError";
import { onceAtATime } from "./singleFlight";
import { TOO_MANY_MESSAGE, userLimited } from "../middleware/security";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // A `cause` means something threw by itself (a provider, the database):
    // its text can carry internal detail. Errors written for people have none.
    if (error.code !== "INTERNAL_SERVER_ERROR" || !error.cause || error.cause instanceof LimitError) {
      return shape;
    }
    const { stack: _, ...data } = shape.data;
    return { ...shape, message: "Something went wrong. Please try again.", data };
  },
});

export const router = t.router;

/** Every procedure counts a signed-in person's calls by their account. */
export const publicProcedure = t.procedure.use(({ ctx, path, next }) => {
  if (ctx.user && userLimited(ctx.user.id, path)) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: TOO_MANY_MESSAGE });
  }
  return next();
});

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

const SIGN_IN_AGAIN = "Sign in again to confirm this: sign out, sign back in, then retry.";
const RECENT_SECONDS = 10 * 60;

/** Refuses a session that was revoked, or an account that was disabled, since the token was made. */
export const liveSession = t.middleware(async ({ ctx, next }) => {
  if (!ctx.session || !(await ctx.session.isLive())) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next();
});

/** For actions that move money, change access or can't be undone. Goes after `liveSession`. */
export const recentSignIn = t.middleware(({ ctx, next }) => {
  if (!ctx.session || Date.now() / 1000 - ctx.session.authTime > RECENT_SECONDS) {
    throw new TRPCError({ code: "FORBIDDEN", message: SIGN_IN_AGAIN });
  }
  return next();
});

/** Signed in, even if suspended: only for export and deletion of one's own data. */
export const signedInProcedure = publicProcedure.use(requireUser);

export const protectedProcedure = signedInProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.suspended) {
    throw new TRPCError({ code: "FORBIDDEN", message: SUSPENDED_MSG });
  }
  return next();
});

const adminOnly = publicProcedure.use(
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

export const adminProcedure = adminOnly.use(liveSession);
