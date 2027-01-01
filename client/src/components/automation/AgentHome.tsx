/**
 * Home while Auto Apply is set up and running, on one screen: when the next CV
 * goes, what needs the person, and a line for each application. Every number
 * comes from the person's own queue and the listings open now.
 */
import { onError } from "@/components/automation/ItemActions";
import SendRow, { Pill, RowList, RowShell } from "@/components/automation/SendRow";
import HexaSheet from "@/components/home/HexaSheet";
import Stage, { useMoment } from "@/components/home/Stage";
import StatRail, { type Show } from "@/components/home/StatRail";
import { Hexa } from "@/components/landing/Characters";
import { greeting, shortCompany, shortPlace } from "@/lib/agentHome";
import { cn } from "@/lib/utils";
import type { RouterOutputs } from "@/lib/trpc";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { clock } from "@shared/automation";
import { Hand, Plus, SlidersHorizontal, Ticket } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

const LOG: { id: Show; label: string; empty: string }[] = [
  { id: "all", label: "All", empty: "Nothing yet. Each application gets a line here." },
  { id: "next", label: "In line", empty: "Nothing is waiting to go." },
  { id: "you", label: "Needs you", empty: "Nothing needs you." },
  { id: "sent", label: "Sent", empty: "Nothing has gone yet." },
];

export default function AgentHome({ data, name, extra = [], aside }: {
  data: Overview;
  name: string;
  /** What else waits on the person, such as an interview to prepare for. */
  extra?: { id: string; node: ReactNode }[];
  /** Beside the log on a wide screen. */
  aside?: ReactNode;
}) {
  const utils = trpc.useUtils();
  const options = { onSuccess: () => utils.automation.invalidate(), onError };
  const pause = trpc.automation.pause.useMutation(options);
  const resume = trpc.automation.resume.useMutation(options);
  const addCity = trpc.profile.save.useMutation({
    onSuccess: async () => {
      toast.success("City added.");
      await Promise.all([utils.profile.invalidate(), utils.automation.invalidate(), utils.jobs.invalidate()]);
    },
    onError,
  });
  const [show, setShow] = useState<Show>("all");
  const moment = useMoment(data.items);

  const { rule, settings, review, plan, items, byHand } = data;
  const zone = rule.timezone;
  const now = new Date();
  const paused = rule.status === "paused";
  const test = rule.safeMode || settings.forceSafeMode;
  const mine = items.filter(i => i.test === test);
  const dayOf = (at: Date) => at.toLocaleDateString("en-CA", { timeZone: zone });
  const today = dayOf(now);
  const sent = mine.filter(i => i.status === "sent" && i.sentAt).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  const coming = mine.filter(i => i.status === "scheduled" || i.status === "sending").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const asking = mine.filter(i => i.status === "confirm" || i.status === "failed" || i.status === "check");
  const next = coming.find(i => i.status === "scheduled");
  const limit = Math.max(1, Math.min(rule.dailyLimit, settings.maxDailyLimit, test ? Infinity : (plan.perDay ?? Infinity)));
  const left = test ? null : plan.left;
  const weekAgo = now.getTime() - 7 * 86_400_000;

  const row = (item: (typeof mine)[number]) => (
    <SendRow key={item.id} item={item} rule={rule} now={now} moment={moment?.item.id === item.id ? (moment.ok ? "sent" : "failed") : undefined} />
  );
  const byHandRows = byHand.map(job => (
    <li key={job.jobId ?? job.postId}>
      <RowShell
        company={job.company}
        domain={job.domain}
        site={job.site}
        siteLabel="Company site"
        title={job.title}
        detail={[shortCompany(job.company), shortPlace(job.location)].filter(Boolean).join(", ")}
        time="Any time"
        pill={<Pill tone="you" icon={Hand}>Your turn</Pill>}
      >
        <p>This one takes applications on its own site. HexaCV prepares the CV; you press submit.</p>
        {job.reasons.slice(0, 3).map(reason => <p key={reason}>{reason}</p>)}
        <div className="flex flex-wrap gap-2">
          <Button asChild className="h-11">
            <Link href={job.jobId ? `/jobs/${job.jobId}` : `/apply/new?post=${job.postId}`}>Prepare my CV</Link>
          </Button>
          {job.applyUrl && (
            <Button asChild variant="outline" className="h-11">
              <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">Open their site</a>
            </Button>
          )}
        </div>
      </RowShell>
    </li>
  ));
  const yours = [...extra.map(({ id, node }) => <li key={id}>{node}</li>), ...asking.map(row), ...byHandRows];
  // What just moved stays where it was until the moment has been seen.
  const [justSent, before] = [sent.filter(i => i.id === moment?.item.id), sent.filter(i => i.id !== moment?.item.id)];
  const lists: Record<Show, ReactNode[]> = {
    all: [...justSent.map(row), ...asking.filter(i => i.status === "failed").map(row), ...coming.map(row), ...extra.map(({ id, node }) => <li key={id}>{node}</li>), ...asking.filter(i => i.status !== "failed").map(row), ...byHandRows.slice(0, 3), ...before.map(row)],
    next: [...justSent.map(row), ...coming.map(row)],
    you: yours,
    sent: sent.map(row),
  };
  const counts = { next: coming.length, you: yours.length, sent: sent.length };
  const rows = lists[show];

  const addTheCity = async (city: string) => {
    const profile = await utils.profile.get.fetch();
    const { updatedAt: _, ...rest } = profile;
    addCity.mutate({ ...rest, cities: [...rest.cities, city] as Parameters<typeof addCity.mutate>[0]["cities"] });
  };

  const hours = `${clock(rule.startTime)} to ${clock(rule.endTime)}`;

  return (
    <div className="hs-home">
      <header className="flex h-14 shrink-0 items-center gap-2.5 md:hidden">
        <Link href="/dashboard/settings" aria-label="Account settings" className="grid size-10 shrink-0 place-items-center rounded-full bg-night font-bold text-white no-underline active:scale-95">
          {name.charAt(0).toUpperCase() || "Me"}
        </Link>
        <p className="min-w-0 flex-1 truncate font-semibold">{greeting(name, now)}</p>
        <Link href={left === null ? "/dashboard/billing" : "/pricing"} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-sun px-3 font-bold tabular-nums text-coal no-underline active:scale-95">
          <Ticket className="size-5" aria-hidden /> {left === null ? "My plan" : `${left} left`}
        </Link>
      </header>

      <Stage
        paused={paused}
        test={test}
        going={coming.find(i => i.status === "sending")}
        next={next}
        moment={moment}
        since={Math.max(next ? Date.parse(next.createdAt) : 0, sent[0] ? Date.parse(sent[0].sentAt!) : 0)}
        sentToday={sent.filter(i => dayOf(new Date(i.sentAt!)) === today).length}
        waitingToday={coming.filter(i => dayOf(new Date(i.scheduledAt)) === today).length}
        limit={limit}
        left={left}
        zone={zone}
        busy={pause.isPending || resume.isPending}
        onPause={() => pause.mutate()}
        onResume={() => resume.mutate()}
        settings={
          <HexaSheet>
            <button type="button" className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold underline-offset-4 hover:underline">
              <SlidersHorizontal className="size-4" aria-hidden /> {hours}
            </button>
          </HexaSheet>
        }
      />

      <StatRail toPick={review.toPick} needsYou={yours.length} sentThisWeek={sent.filter(i => Date.parse(i.sentAt!) > weekAgo).length} show={show} onShow={setShow} addCity={review.addCity} adding={addCity.isPending} onAddCity={addTheCity} />

      <Notice data={data} paused={paused} busy={addCity.isPending} onAddCity={addTheCity} />

      <div className="hs-columns">
        <section aria-label="Your applications" className="flex min-h-72 min-w-0 flex-col md:min-h-0">
          <div className="flex min-h-11 shrink-0 items-center justify-between gap-3">
            <h2 className="text-base font-bold md:text-lg">{show === "all" ? "Your log" : LOG.find(l => l.id === show)!.label}</h2>
            <div role="group" aria-label="Show" className="flex gap-1 max-md:hidden">
              {LOG.map(l => (
                <button key={l.id} type="button" aria-pressed={show === l.id} onClick={() => setShow(l.id)} className={cn("h-10 rounded-full px-3.5 text-sm font-semibold", show === l.id ? "bg-foreground text-background" : "hover:bg-muted")}>
                  {l.label}{l.id !== "all" && ` ${counts[l.id as keyof typeof counts]}`}
                </button>
              ))}
            </div>
            {show !== "all" && <button type="button" className="min-h-11 text-sm font-semibold text-primary md:hidden" onClick={() => setShow("all")}>Show all</button>}
            {show === "all" && <Link href="/jobs/add" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary no-underline md:hidden"><Plus className="size-4" aria-hidden />Paste a job</Link>}
          </div>
          <RowList key={show}>
            {rows.length ? rows : (
              <li className="px-5 py-6 text-center">
                <Hexa className="mx-auto h-24 w-auto" />
                <p className="mt-2 font-semibold">{LOG.find(l => l.id === show)!.empty}</p>
                <Button asChild variant="outline" className="mt-3 h-11"><Link href="/jobs/add"><Plus className="size-4" aria-hidden /> Paste a job I found</Link></Button>
              </li>
            )}
            {rows.length > 0 && show === "all" && review.found > 0 && (
              <li className="px-4 py-3 text-sm text-muted-foreground">
                Hexa checked {review.found} open {review.found === 1 ? "job" : "jobs"} in your line of work. {review.suitable} fit you.{" "}
                <Link href="/recommended?view=left" className="font-medium text-primary underline">Why not the rest?</Link>
              </li>
            )}
          </RowList>
        </section>
        {aside}
      </div>
    </div>
  );
}

/** The one thing worth saying above the log, if there is one. */
function Notice({ data, paused, busy, onAddCity }: { data: Overview; paused: boolean; busy: boolean; onAddCity: (city: string) => void }) {
  const { rule, review, aiSpent } = data;
  const box = "flex shrink-0 items-center justify-between gap-3 rounded-2xl px-4 py-2 text-sm font-medium";
  if (rule.note && !(paused && rule.note === "You paused it.")) {
    return <p role="alert" className={cn(box, "bg-warning-soft")}>{rule.note} <Link href="/auto-apply" className="shrink-0 font-semibold underline">Fix it</Link></p>;
  }
  if (aiSpent) return <p className={cn(box, "bg-warning-soft")}>Your AI allowance for the last 30 days is used up. No new applications are written until it frees up.</p>;
  if (!review.addCity) return null;
  const { city, count } = review.addCity;
  return (
    <p className={cn(box, "bg-primary-soft text-primary-dark max-md:hidden")}>
      {count} more {count === 1 ? "job fits" : "jobs fit"} you in {city}.
      <Button size="sm" className="h-10 shrink-0 rounded-full" loading={busy} onClick={() => onAddCity(city)}>Add {city}</Button>
    </p>
  );
}
