/** A box to type in or speak to. What was heard is shown in the box; nothing is saved until they go on. */
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { canRecord, record, type Recording } from "@/lib/voice";
import type { VoiceAsk } from "@shared/voice";
import { LoaderCircle, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Props = Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onText: (text: string) => void;
  /** Left out where speaking makes no sense. */
  ask?: VoiceAsk;
};

/** Listening is off at our end: the microphone goes until the page is loaded again. */
let off = false;

export default function SayInput({ value, onText, ask, className, ...rest }: Props) {
  const { user } = useAuth();
  const write = trpc.voice.write.useMutation();
  const [state, setState] = useState<"idle" | "asking" | "listening" | "writing">("idle");
  const running = useRef<Recording | null>(null);
  const here = useRef(true);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      running.current?.cancel();
    };
  }, []);

  const say = (message: string) => toast.error(message, { id: "ask", position: "top-center" });
  const listen = async () => {
    if (state === "listening") return running.current?.stop();
    if (state !== "idle" || !ask) return;
    toast.dismiss("ask");
    setState("asking");
    try {
      const recording = await record();
      if (!here.current) return recording.cancel();
      running.current = recording;
      setState("listening");
      const audio = await recording.done;
      running.current = null;
      if (!audio || !here.current) return;
      setState("writing");
      const { text } = await write.mutateAsync({ ask, audio });
      if (!here.current) return;
      if (text) onText(text);
      else say("I didn't catch that. Try again, or type it.");
      box.current?.focus();
    } catch (error) {
      if ((error as { data?: { code?: string } }).data?.code === "PRECONDITION_FAILED") off = true;
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") say("The microphone is off for this site. Allow it in your browser, or type.");
      else if (name === "NotFoundError") say("I can't find a microphone. Please type it.");
      else say((error as { data?: unknown; message?: string }).data ? (error as Error).message : "I couldn't hear that. Try again, or type it.");
    } finally {
      if (here.current) setState("idle");
    }
  };

  // Speaking costs money for each use, so it needs an account.
  const mic = !!ask && !!user && !off && canRecord();
  const busy = state === "listening" ? "Listening. Tap to stop." : state === "writing" ? "Writing it down" : state === "asking" ? "Allow the microphone" : "";
  return (
    <span className="relative block min-w-0 flex-1">
      <input {...rest} ref={box} value={value} onChange={event => onText(event.target.value)} placeholder={busy || rest.placeholder} className={cn(className, mic && "pr-14")} />
      {mic && (
        <button
          type="button"
          // Keeps the box focused, so leaving it doesn't add half an answer.
          onMouseDown={event => event.preventDefault()}
          onClick={() => void listen()}
          disabled={state === "asking" || state === "writing"}
          aria-pressed={state === "listening"}
          aria-label={state === "listening" ? "Stop listening" : "Speak your answer"}
          className={cn("say-mic absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-coal", state === "listening" && "is-on")}
        >
          {state === "listening" ? <Square className="size-4 fill-current" aria-hidden /> : state === "idle" ? <Mic className="size-5" aria-hidden /> : <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        </button>
      )}
      <span role="status" className="sr-only">{busy}</span>
    </span>
  );
}
