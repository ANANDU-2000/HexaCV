/**
 * Home while Auto Apply is set up and running. It answers one question: how many
 * applications go out, to whom, and when. Every number comes from the person's
 * own queue and the listings open now.
 */
import { onError } from "@/components/automation/ItemActions";
import SchedulePanel from "@/components/automation/SchedulePanel";
import SendRow, { Pill, RowList, RowShell } from "@/components/automation/SendRow";
import { Hexa } from "@/components/landing/Characters";
import { headline, untilText } from "@/lib/agentHome";
import { cn } from "@/lib/utils";
import type { RouterOutputs } from "@/lib/trpc";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { clock } from "@shared/automation";
import { Hand, Pause, Play, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];
type Tab = "next" | "sent" | "you";

/** One block for each email the day allows: gone, waiting or still free. */
function DayBar({ sent, waiting, limit }: { sent: number; waiting: number; limit: number }) {
  return (
    <span className="mt-2 flex h-2.5 gap-1" aria-hidden>
      {Array.from({ length: limit }, (_, i) => (
        <span key={i} className={cn("min-w-0 flex-1 rounded-full", i < sent ? "bg-sun" : i < sent + waiting ? "bg-white" : "bg-white/25")} />
      ))}
    </span>
  );
}

function Fact({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 bg-loud px-4 py-3 sm:px-5", className)}>
      <dt className="text-sm text-white">{label}</dt>
      <dd className="m-0 mt-0.5 font-semibold">{children}</dd>
    </div>
  );
}

export default function AgentHome({ data, name, extra = [], cv }: {
  data: Overview;
  name: string;
  /** What else waits on the person, such as an interview to prepare for. */
  extra?: { id: string; node: ReactNode }[];
  cv: ReactNode;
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

  const { rule, settings, review, used, plan, items, byHand } = data;
  const zone = rule.timezone;
  const now = new Date();
  const paused = rule.status === "paused";
  const test = rule.safeMode || settings.forceSafeMode;
  const mine = items.filter(i => i.test === test);
  const dayOf = (at: Date) => at.toLocaleDateString("en-CA", { timeZone: zone });
  const sent = mine.filter(i => i.status === "sent" && i.sentAt).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  const coming = mine.filter(i => i.status === "scheduled" || i.status === "sending").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const asking = mine.filter(i => i.status === "confirm" || i.status === "failed" || i.status === "check");
  const sentToday = sent.filter(i => dayOf(new Date(i.sentAt!)) === dayOf(now)).length;
  const comingToday = coming.filter(i => dayOf(new Date(i.scheduledAt)) === dayOf(now)).length;
  const needYou = asking.length + byHand.length + extra.length;
  const limit = Math.max(1, Math.min(rule.dailyLimit, settings.maxDailyLimit, test ? Infinity : (plan.perDay ?? Infinity)));
  const monthly = Math.min(rule.monthlyLimit, settings.maxMonthlyLimit);

  const [picked, setPicked] = useState<Tab | null>(null);
  const tab = picked ?? (coming.length ? "next" : needYou ? "you" : sent.length ? "sent" : "next");
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "next", label: "Up next", count: coming.length },
    { id: "sent", label: "Sent", count: sent.length },
    { id: "you", label: "Needs you", count: needYou },
  ];

  const addTheCity = async (city: string) => {
    const profile = await utils.profile.get.fetch();
    const { updatedAt: _, ...rest } = profile;
    addCity.mutate({ ...rest, cities: [...rest.cities, city] as Parameters<typeof addCity.mutate>[0]["cities"] });
  };

  const top = headline({ sent: sentToday, next: coming.find(i => i.status === "scheduled")?.scheduledAt, needYou, found: review.found, suitable: review.suitable, zone, now });
  const going = coming.find(i => i.status === "sending");
  const live = paused
    ? "Paused"
    : going
      ? `Sending to ${going.company}`
      : coming[0]
        ? `${coming[0].company} ${untilText(coming[0].scheduledAt, now)}`
        : "Looking for jobs that fit you";

  return (
    <div className="grid grid-cols-1 gap-5 pb-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
      <header className="overflow-hidden rounded-2xl bg-loud text-white xl:col-span-2">
        <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-6 sm:p-6">
          <Hexa mood={paused ? "asleep" : going ? "sending" : "happy"} className="h-24 w-auto sm:h-32" />
          <div className="min-w-0">
            <p className={cn("flex items-center gap-2 text-sm font-medium", !paused && "max-sm:pr-12")} role="status">
              <span className={cn("size-2.5 shrink-0 rounded-full", paused ? "bg-white/60" : "hx-ring bg-sun")} aria-hidden />
              <span className="min-w-0">{live}</span>
            </p>
            {test && <p className="mt-1.5 w-fit rounded-full bg-white px-2 py-0.5 text-[13px] font-semibold text-coal">Test mode: emails come to you</p>}
            <h1 className="mt-1.5 text-balance text-xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {paused ? `${name ? `${name}, nothing` : "Nothing"} goes until you start again.` : `${top.lead} ${top.next ?? ""}`}
            </h1>
          </div>
          {paused ? (
            <Button className="col-span-2 h-11 bg-sun text-coal hover:bg-sun/90 sm:col-span-1" loading={resume.isPending} onClick={() => resume.mutate()}>
              <Play className="size-4" aria-hidden /> Start again
            </Button>
          ) : (
            <Button className="h-11 border border-white bg-transparent text-white hover:bg-white/15 max-sm:absolute max-sm:right-3 max-sm:top-3 max-sm:w-11 max-sm:px-0" loading={pause.isPending} onClick={() => pause.mutate()}>
              <Pause className="size-4" aria-hidden /> <span className="max-sm:sr-only">Pause</span>
            </Button>
          )}
        </div>
        <dl className="m-0 grid grid-cols-2 gap-px bg-white/25 pt-px lg:grid-cols-[1.4fr_1fr_1fr]">
          <Fact label="Today" className="col-span-2 lg:col-span-1">
            {sentToday} sent, {comingToday} waiting, {limit} a day at most
            <DayBar sent={sentToday} waiting={comingToday} limit={limit} />
          </Fact>
          {test || plan.left === null ? (
            <Fact label="Last 30 days">{used.month} of {monthly} sent</Fact>
          ) : (
            <Fact label="Left in your pass">{plan.left} {plan.left === 1 ? "application" : "applications"}</Fact>
          )}
          <Fact label="Sending hours">
            {clock(rule.startTime)} to {clock(rule.endTime)}
          </Fact>
        </dl>
      </header>

      {rule.note && (
        <p role="alert" className="rounded-xl bg-warning-soft px-4 py-3 text-sm xl:col-span-2">
          {rule.note} <Link href="/auto-apply" className="font-medium underline">Open settings</Link>
        </p>
      )}

      <section className="min-w-0" aria-label="Your applications">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Show" className="flex gap-1 rounded-full bg-muted p-1">
            {tabs.map(t => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tab === t.id}
                onClick={() => setPicked(t.id)}
                className={cn(
                  "inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4",
                  tab === t.id ? "bg-foreground text-background" : "hover:bg-card"
                )}
              >
                {t.label}
                <span className="tabular-nums">{t.count}</span>
              </button>
            ))}
          </div>
          <Button asChild variant="outline" className="h-11 max-sm:hidden">
            <Link href="/jobs/add"><Plus className="size-4" aria-hidden /> Add a hiring post</Link>
          </Button>
        </div>

        {tab === "next" &&
          (coming.length ? (
            <RowList>{coming.map(item => <SendRow key={item.id} item={item} rule={rule} now={now} />)}</RowList>
          ) : (
            <Nothing title={paused ? "Nothing goes while it is paused." : "Nothing is waiting to go."}>
              {paused ? "Start again to pick up where you left off." : "HexaCV checks for new jobs every few minutes. Seen one yourself? Add the hiring post and it will write to them."}
            </Nothing>
          ))}

        {tab === "sent" &&
          (sent.length ? (
            <RowList>{sent.map(item => <SendRow key={item.id} item={item} rule={rule} now={now} />)}</RowList>
          ) : (
            <Nothing title="Nothing has gone yet.">Each application shows here the moment Gmail accepts it.</Nothing>
          ))}

        {tab === "you" &&
          (needYou ? (
            <RowList>
              {extra.map(({ id, node }) => <li key={id}>{node}</li>)}
              {asking.map(item => <SendRow key={item.id} item={item} rule={rule} now={now} />)}
              {byHand.map(job => (
                <li key={job.jobId ?? job.postId}>
                  <RowShell
                    company={job.company}
                    domain={job.domain}
                    site={job.site}
                    siteLabel="Company site"
                    title={job.title}
                    detail={[job.company, job.location].filter(Boolean).join(", ")}
                    time="Any time"
                    pill={<Pill tone="you" icon={Hand}>You apply</Pill>}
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
              ))}
            </RowList>
          ) : (
            <Nothing title="Nothing needs you.">Questions and jobs that only take their own form show here.</Nothing>
          ))}

        <Button asChild variant="outline" className="mt-3 h-11 w-full sm:hidden">
          <Link href="/jobs/add"><Plus className="size-4" aria-hidden /> Add a hiring post</Link>
        </Button>
        {review.found > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Checked {review.found} open {review.found === 1 ? "job" : "jobs"} in your line of work from the last {settings.maxAgeDays} days: {review.suitable} to apply to, {review.found - review.suitable} left out.{" "}
            <Link href="/recommended?view=left" className="font-medium text-primary underline">See why</Link>
          </p>
        )}
        {data.aiSpent && <p className="mt-2 text-sm">Your AI allowance for the last 30 days is used up, so no new applications are written until it frees up.</p>}
        {review.addCity && (
          <p className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-dark">
            <span>
              Add {review.addCity.city} and {review.addCity.count} more {review.addCity.count === 1 ? "job fits" : "jobs fit"} you.
            </span>
            <Button className="h-11" loading={addCity.isPending} onClick={() => addTheCity(review.addCity!.city)}>Add {review.addCity.city}</Button>
          </p>
        )}
      </section>

      <aside aria-label="Schedule and CV" className="grid gap-5 md:grid-cols-2 xl:grid-cols-1">
        <SchedulePanel data={data} />
        {cv}
      </aside>
    </div>
  );
}

function Nothing({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-input px-5 py-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
