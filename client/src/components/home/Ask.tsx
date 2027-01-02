/** The full-screen frame of the first visit: one question, its answers, one button. */
import SayInput from "@/components/home/SayInput";
import { Hexa } from "@/components/landing/Characters";
import type { Known } from "@/lib/setup";
import type { VoiceAsk } from "@shared/voice";
import { cn } from "@/lib/utils";
import Brand, { BrandMark } from "@/shared/ui/Brand";
import { ArrowLeft, ArrowRight, Check, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";

type Props = {
  id: string;
  title: ReactNode;
  hint?: ReactNode;
  /** How far along this is. */
  done: number;
  of: number;
  onBack?: () => void;
  /** Where the cross leads. */
  leave: string;
  children?: ReactNode;
  /** Stays in reach at the bottom of a phone. */
  foot?: ReactNode;
  mood?: "happy" | "sending";
  /** What Hexa knows so far, beside the question on a computer. */
  known?: Known[];
  /** Shown in place of `known`, and under the question on a phone. */
  side?: ReactNode;
};

export function Ask({ id, title, hint, done, of, onBack, leave, children, foot, mood = "happy", known, side }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  // A new question is read from its heading, by screen readers and on long phone pages.
  useEffect(() => {
    if (first.current) return void (first.current = false);
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [id]);
  const round = "grid size-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/15";
  return (
    <div className="ask flex min-h-dvh flex-col bg-loud text-white">
      <header className="mx-auto flex h-16 w-full max-w-6xl shrink-0 items-center gap-2 px-3 md:px-8">
        <span className="flex w-11 items-center gap-3 md:w-44">
          {onBack ? (
            <button type="button" onClick={onBack} aria-label="Back to the question before" className={round}><ArrowLeft className="size-6" aria-hidden /></button>
          ) : (
            <BrandMark className="ml-1.5 size-8 text-white md:hidden" />
          )}
          <Brand className="hidden text-white md:inline-flex [&_svg]:text-white" />
        </span>
        <div role="progressbar" aria-label="Setup" aria-valuemin={0} aria-valuemax={of} aria-valuenow={done} className="mx-auto flex w-full max-w-sm gap-1.5">
          {Array.from({ length: of }, (_, i) => <span key={i} className={cn("ask-bar", i < done && "is-done")} />)}
        </div>
        <span className="flex w-11 justify-end md:w-44">
          <Link href={leave} aria-label="Leave, and finish later" className={round}><X className="size-6" aria-hidden /></Link>
        </span>
      </header>
      <main key={id} className="ask-in mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 md:grid-cols-[minmax(0,1fr)_18rem] md:items-center md:px-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex h-full min-w-0 flex-col md:h-auto md:max-w-2xl">
          <h1 ref={heading} tabIndex={-1} className="loud text-balance pt-2 text-[2.125rem] font-extrabold leading-[1.05] outline-none md:text-5xl">{title}</h1>
          {hint && <p className="mt-2.5 text-pretty text-lg leading-snug text-white">{hint}</p>}
          <div className="flex flex-1 flex-col pt-5 md:flex-none">{side && <div className="mb-3 rounded-3xl bg-white p-5 text-coal md:hidden">{side}</div>}{children}</div>
          {foot && <div className="sticky bottom-0 -mx-4 mt-auto grid gap-2 bg-loud px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:static md:mx-0 md:mt-4 md:max-w-sm md:px-0">{foot}</div>}
        </div>
        {side ? (
          <aside className="hidden md:block">
            <Hexa mood={mood} className="mx-auto -mb-3 h-36 w-auto" />
            <div className="relative rounded-3xl bg-white p-5 text-coal">{side}</div>
          </aside>
        ) : known ? (
          <aside aria-label="Your profile so far" className="hidden md:block">
            <Hexa mood={mood} className="mx-auto -mb-3 h-36 w-auto" />
            <ul className="relative rounded-3xl bg-white p-5 text-coal">
              {known.map(({ label, value, state }) => (
                <li key={label} className={cn("flex min-h-9 items-center gap-3 text-base", state === "later" && "text-[#5A6B63]")}>
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", state === "done" ? "bg-loud text-white" : state === "now" ? "bg-sun" : "border-[1.5px] border-[#9FB0A7]")}>
                    {state === "done" ? <Check className="size-3.5" strokeWidth={3.5} aria-hidden /> : state === "now" ? <ArrowRight className="size-3.5" strokeWidth={3} aria-hidden /> : null}
                  </span>
                  <span className={cn("shrink-0", state === "now" && "font-bold")}>{label}</span>
                  {value && <span className="ml-auto truncate text-sm text-[#45554D]">{value}</span>}
                  <span className="sr-only">{state === "done" ? "done" : state === "now" ? "now" : "not yet"}</span>
                </li>
              ))}
            </ul>
          </aside>
        ) : (
          <Hexa mood={mood} className="hidden h-auto w-full md:block" />
        )}
      </main>
    </div>
  );
}

const bigButton = "loud inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-sun px-6 text-lg font-extrabold text-coal no-underline transition-transform hover:bg-[#FFD36B] active:scale-[0.98] disabled:opacity-60";
export const BigButton = (props: React.ComponentProps<"button">) => <button type="button" {...props} className={cn(bigButton, props.className)} />;
export const BigLink = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className={bigButton}>{children}</Link>;
export const quiet = "inline-flex min-h-12 items-center justify-center rounded-full px-5 text-base font-semibold text-white underline decoration-white/50 underline-offset-4 hover:decoration-white";

export function Chips({ label, children }: { label: string; children: ReactNode }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2 max-md:[@media(max-height:700px)]:gap-1.5">{children}</div>;
}

export function Chip({ on, at, onClick, children }: { on: boolean; at: number; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="ask-chip" style={{ "--i": at } as React.CSSProperties}>
      {on && <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />}
      {children}
    </button>
  );
}

/** Something that isn't on offer, typed or spoken. Commas add several. */
export function AddOwn({ label, placeholder, max, onAdd, ask, first }: { label: string; placeholder: string; max: number; ask?: VoiceAsk; /** Above the choices, so a phone shows it without scrolling. */ first?: boolean; onAdd: (items: string[]) => void }) {
  const [text, setText] = useState("");
  const add = () => {
    const items = text.split(",").map(t => t.trim().slice(0, max)).filter(Boolean);
    if (items.length) onAdd(items);
    setText("");
  };
  return (
    <form
      className={cn("flex max-w-md gap-2", first ? "mb-4" : "mt-4")}
      onSubmit={event => {
        event.preventDefault();
        add();
      }}
    >
      <SayInput
        ask={ask}
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onText={setText}
        // Typed and then straight on to the big button: it still counts.
        onBlur={add}
        enterKeyHint="done"
        className="h-12 w-full rounded-full border-0 bg-white px-5 text-base text-coal placeholder:text-[#5A6B63]"
      />
      <button type="submit" aria-label={label} className="grid size-12 shrink-0 place-items-center rounded-full border-[1.5px] border-white text-white active:scale-95"><Plus className="size-5" aria-hidden /></button>
    </form>
  );
}
