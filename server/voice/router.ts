import { z } from "zod";
import { VOICE_ASKS, type VoiceAsk } from "@shared/voice";
import { protectedProcedure, router, singleFlight } from "../_core/trpc";
import { transcribe } from "./transcribe";

const asks = Object.keys(VOICE_ASKS) as [VoiceAsk, ...VoiceAsk[]];

export const voiceRouter = router({
  write: protectedProcedure
    .use(singleFlight)
    .input(z.object({ ask: z.enum(asks), audio: z.string().min(1).max(950_000).regex(/^[A-Za-z0-9+/]+=*$/) }))
    .mutation(({ ctx, input }) => transcribe(ctx.user.id, input.ask, input.audio)),
});
