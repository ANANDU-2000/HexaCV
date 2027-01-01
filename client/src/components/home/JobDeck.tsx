/**
 * Jobs that fit, one card at a time: swipe right or press Yes, swipe left or
 * press Skip. A yes puts the job first in line; nothing is sent from here.
 */
import { onError } from "@/components/automation/ItemActions";
import { Hexa } from "@/components/landing/Characters";
import { shortCompany, shortPlace } from "@/lib/agentHome";
import { burst } from "@/lib/burst";
import { cn } from "@/lib/utils";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { CompanyTile } from "@/shared/ui/Logo";
import { Skeleton } from "@/shared/ui/skeleton";
import { Check, FormInput, Mail, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

type Job = RouterOutputs["automation"]["jobs"]["matched"][number];

const TONES = ["#FFC53D", "#BFE8D3", "#C9E3EE", "#FFD9CB"];
const keyOf = (job: Job) => job.jobId ?? job.postId ?? "";
/** The same job keeps its colour while the cards around it come and go. */
const toneOf = (job: Job) => TONES[Array.from(keyOf(job)).reduce((sum, c) => sum + c.charCodeAt(0), 0) % TONES.length];
const pageOf = (job: Job) => (job.jobId ? `/jobs/${job.jobId}` : `/apply/new?post=${job.postId}`);
/** What a yes leads to, which depends on whether Auto Apply is running. */
const yesWords = (status: string | undefined, company: string) =>
  status === "active" ? `Yes to ${company}. Hexa writes it next.`
  : status === "paused" ? `Saved. Hexa writes to ${company} when you start again.`
  : status === "off" ? `Saved. Turn on Auto Apply to send it to ${company}.`
  : `Yes to ${company}. Saved.`;
/** How far a card is pulled before letting go counts as an answer. */
const FAR = 90;

function Card({ job, tone, depth, compact, leaving, sends, onPull }: { job: Job; tone: string; /** Auto Apply is set up, so a yes is what sends it. */ sends: boolean; compact?: boolean; depth: number; leaving: boolean | null; onPull: (yes: boolean) => void }) {
  const start = useRef<number | null>(null);
  const [pulled, setPulled] = useState(0);
  const x = leaving === null ? pulled : 0;
  const move = leaving !== null ? `translateX(${leaving ? 130 : -130}%) rotate(${leaving ? 16 : -16}deg)` : depth ? `translateY(${depth * 7}px) scale(${1 - depth * 0.035})` : `translateX(${x}px) rotate(${x / 18}deg)`;
  const drop = (released: boolean) => {
    if (start.current === null) return;
    start.current = null;
    // A touch the browser took over, to scroll the card, is no answer.
    if (released && Math.abs(pulled) > FAR) onPull(pulled > 0);
    setPulled(0);
  };
  const verdict = (yes: boolean) => (leaving === yes ? 1 : Math.min(1, Math.max(0, (yes ? pulled : -pulled) / FAR)));
  return (
    <article
      aria-hidden={depth > 0}
      inert={depth > 0}
      style={{ transform: move, zIndex: 5 - depth }}
      className={cn("absolute inset-x-0 bottom-3.5 top-0 flex cursor-grab touch-pan-y select-none flex-col overflow-hidden rounded-3xl border-[1.5px] border-coal bg-card dark:border-border", start.current === null && "transition-transform duration-[420ms] ease-[var(--ease-out)]")}
      onPointerDown={e => {
        if (depth || leaving !== null || (e.target as Element).closest("a")) return;
        start.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => start.current !== null && setPulled(e.clientX - start.current)}
      onPointerUp={() => drop(true)}
      onPointerCancel={() => drop(false)}
    >
      <div className={cn("relative shrink-0 p-4 text-coal", compact ? "flex h-20 items-center gap-3" : "h-32")} style={{ background: tone }}>
        <CompanyTile name={job.company} domain={job.domain} site={job.site} className={compact ? "size-12" : "size-14"} />
        {!compact && <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-coal px-3 py-1.5 text-sm font-semibold text-white">
          {job.to ? <Mail className="size-4" aria-hidden /> : <FormInput className="size-4" aria-hidden />}
          {!job.to ? "You press submit" : sends ? "Hexa sends it" : "Takes email"}
        </span>}
        <p className={cn("font-bold", compact ? "line-clamp-2 leading-snug" : "absolute inset-x-4 bottom-3 truncate")}>{[shortCompany(job.company), shortPlace(job.location)].filter(Boolean).join(", ")}</p>
      </div>
      <span aria-hidden style={{ opacity: verdict(true) }} className="loud absolute left-4 top-20 z-10 -rotate-[10deg] rounded-xl border-[5px] border-loud bg-white px-3.5 py-0.5 text-3xl font-extrabold text-loud">YES</span>
      <span aria-hidden style={{ opacity: verdict(false) }} className="loud absolute right-4 top-20 z-10 rotate-[10deg] rounded-xl border-[5px] border-[#B3361F] bg-white px-3.5 py-0.5 text-3xl font-extrabold text-[#B3361F]">SKIP</span>
      {/* A scroller sets its own touch rule: without this the browser takes sideways swipes that start on the text. */}
      <div className="flex min-h-0 flex-1 touch-pan-y flex-col gap-3 overflow-y-auto p-4 [scrollbar-width:none]">
        <h3 className={cn("loud shrink-0 font-extrabold leading-[1.1]", compact ? "line-clamp-2 text-xl" : "line-clamp-3 text-2xl")}>{job.title}</h3>
        <ul className="grid gap-2 leading-snug">
          {job.reasons.slice(0, compact ? 2 : 3).map(reason => (
            <li key={reason} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-success" strokeWidth={3} aria-hidden /><span className="line-clamp-2">{reason}</span></li>
          ))}
        </ul>
        <p className="mt-auto shrink-0 rounded-2xl bg-muted px-3.5 py-2.5 text-sm">
          {job.to ? <>{sends ? "Your CV goes to" : "They take CVs at"} <b className="break-all">{job.to}</b>. </> : "They only take their own form. HexaCV prepares your CV. "}
          <Link href={pageOf(job)} className="font-semibold text-primary underline">Read the post</Link>
        </p>
      </div>
    </article>
  );
}

export default function JobDeck({ className, heading, compact: small }: { className?: string; heading?: string; compact?: boolean }) {
  const compact = small || window.innerHeight < 700;
  const utils = trpc.useUtils();
  const [, go] = useLocation();
  const query = trpc.automation.jobs.useQuery();
  const status = trpc.automation.overview.useQuery(undefined, { staleTime: 60_000 }).data?.rule.status;
  const [answered, setAnswered] = useState<string[]>([]);
  const [leaving, setLeaving] = useState<boolean | null>(null);
  const yesButton = useRef<HTMLButtonElement>(null);
  const refresh = () => Promise.all([utils.automation.jobs.invalidate(), utils.automation.overview.invalidate()]);
  const pick = trpc.automation.pick.useMutation();

  const jobs = (query.data?.matched ?? []).filter(job => !job.picked);
  const waiting = jobs.filter(job => !answered.includes(keyOf(job)));
  const top = waiting[0];
  const sends = status !== "off";
  /** Said yes to, with nothing yet to send them. */
  const kept = sends ? 0 : (query.data?.matched ?? []).filter(job => job.picked && job.to).length;

  const answer = async (yes: boolean) => {
    if (!top || leaving !== null) return;
    const job = top;
    const id = { jobId: job.jobId, postId: job.postId };
    setLeaving(yes);
    if (yes) burst(yesButton.current, 12);
    setTimeout(() => {
      setAnswered(list => [...list, keyOf(job)]);
      setLeaving(null);
    }, 260);
    const back = () => setAnswered(list => list.filter(k => k !== keyOf(job)));
    try {
      await pick.mutateAsync({ ...id, yes });
    } catch (error) {
      back();
      return onError(error as { message: string });
    }
    if (yes && !job.to) {
      void refresh();
      return go(pageOf(job));
    }
    toast(!yes ? `Skipped ${shortCompany(job.company)}.` : yesWords(status, shortCompany(job.company)), {
      // One at a time, and clear of the buttons for the next card.
      id: "pick",
      position: "top-center",
      duration: 8000,
      action: {
        label: "Undo",
        onClick: async () => {
          await pick.mutateAsync({ ...id, yes: null }).then(back, onError);
          await refresh();
        },
      },
    });
    void refresh();
  };

  const title = (
    <div className="flex min-h-11 shrink-0 items-center justify-between gap-3">
      <h2 className="text-base font-bold md:text-lg">{heading ?? "Swipe right for yes"}</h2>
      {top && <span className="text-sm font-semibold tabular-nums text-muted-foreground">{waiting.length} to go</span>}
    </div>
  );

  if (query.isLoading) return <section className={cn("flex flex-col", className)}>{title}<Skeleton className="flex-1 rounded-3xl" /></section>;
  if (query.isError) {
    return (
      <section className={className} role="alert">
        <p>The jobs didn't load.</p>
        <Button variant="outline" className="mt-3 h-11" onClick={() => query.refetch()}>Try again</Button>
      </section>
    );
  }

  return (
    <section aria-label="Jobs that fit you" className={cn("flex min-h-0 flex-col", className)}>
      {title}
      {top ? (
        <>
          <div className={cn("relative flex-1", compact ? "min-h-[17rem]" : "min-h-[21rem]")}>
            {waiting.slice(0, 3).map((job, depth) => (
              <Card key={keyOf(job)} job={job} sends={sends} compact={compact} depth={depth} tone={toneOf(job)} leaving={depth === 0 ? leaving : null} onPull={answer} />
            ))}
          </div>
          <div className="grid shrink-0 grid-cols-[3.5rem_minmax(0,1fr)] gap-2.5">
            <button type="button" onClick={() => answer(false)} aria-label={`Skip ${top.title}`} className="grid size-14 place-items-center rounded-full border-2 border-foreground active:scale-95"><X className="size-6" aria-hidden /></button>
            <button ref={yesButton} type="button" onClick={() => answer(true)} className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-sun px-4 text-[1.0625rem] font-bold text-coal transition-transform hover:bg-[#FFD36B] active:scale-[0.97]">
              <Check className="size-5" strokeWidth={3} aria-hidden /> {!top.to ? "Yes, prepare my CV" : sends ? "Yes, send my CV" : "Yes, keep this one"}
            </button>
          </div>
        </>
      ) : (
        <div className="grid min-h-0 flex-1 place-content-center justify-items-center gap-2 overflow-y-auto rounded-3xl bg-primary-soft p-6 text-center">
          <Hexa mood={answered.length ? "happy" : "asleep"} className="h-32 w-auto" />
          <h3 className="loud text-2xl font-extrabold leading-tight">{answered.length ? "You've seen them all." : "No new job to pick now."}</h3>
          {kept ? (
            <>
              <p className="max-w-xs text-sm">You kept {kept === 1 ? "one that takes" : `${kept} that take`} email. Hexa can send your CV from your Gmail.</p>
              <Button asChild className="mt-2 h-12 rounded-full px-6"><Link href="/auto-apply">Turn on Auto Apply</Link></Button>
            </>
          ) : (
            <>
              <p className="max-w-xs text-sm">Hexa looks again every few minutes. Seen one on WhatsApp or LinkedIn? Paste it.</p>
              <Button asChild className="mt-2 h-12 rounded-full px-6"><Link href="/jobs/add"><Plus className="size-4" aria-hidden /> Paste a job post</Link></Button>
            </>
          )}
          <Link href="/jobs?show=fits&view=left" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">See what was left out</Link>
        </div>
      )}
    </section>
  );
}
