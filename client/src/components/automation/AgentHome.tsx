/**
 * Home while Auto Apply is set up and running: what went out, what goes next,
 * what needs the person, and what was left out. Every number comes from the
 * person's own queue and the listings open now.
 */
import ItemActions, { onError } from "@/components/automation/ItemActions";
import type { RouterOutputs } from "@/lib/trpc";
import { trpc } from "@/lib/trpc";
import { headline, dayAndTime, timeOf } from "@/lib/agentHome";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { LEFT_LABEL, QUEUE_LABEL, type QueueItem } from "@shared/automation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

const DOT = {
  done: "border-success bg-success",
  next: "border-primary bg-background",
  you: "border-warning bg-warning",
  out: "border-border bg-border",
};

/** One moment on the day's line. */
function Event({ when, tone, tag, title, detail, open, children }: {
  when: string;
  tone: keyof typeof DOT;
  tag?: string;
  title: string;
  detail: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative pl-20">
      <span className="absolute left-0 top-3.5 w-14 text-right text-xs leading-tight tabular-nums text-muted-foreground">{when}</span>
      <span aria-hidden className={`absolute left-[3.85rem] top-4 z-10 h-3 w-3 rounded-full border-2 ${DOT[tone]}`} />
      <details open={open} className={`rounded-xl border border-border ${tone === "out" ? "border-dashed" : "bg-card"}`}>
        <summary className="min-h-14 cursor-pointer list-none px-3 py-3 [&::-webkit-details-marker]:hidden">
          {tag && (
            <span className={`float-right ml-2 text-xs font-semibold ${tone === "you" ? "text-warning" : tone === "done" ? "text-success" : "text-primary"}`}>
              {tag}
            </span>
          )}
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-muted-foreground">{detail}</span>
        </summary>
        <div className="space-y-2 border-t border-border px-3 py-3 text-sm">{children}</div>
      </details>
    </li>
  );
}

function ItemEvent({ item, zone, now, open }: { item: QueueItem; zone: string; now: Date; open?: boolean }) {
  const sent = item.status === "sent";
  const waiting = item.status === "scheduled" || item.status === "sending";
  return (
    <Event
      when={sent && item.sentAt ? timeOf(item.sentAt, zone) : waiting ? dayAndTime(item.scheduledAt, zone, now) : "Now"}
      tone={item.bouncedAt || (!sent && !waiting) ? "you" : sent ? "done" : "next"}
      tag={item.bouncedAt ? "Bounced" : sent ? (item.test ? "Sent to you" : "Accepted by Gmail") : QUEUE_LABEL[item.status]}
      title={item.title}
      detail={item.company}
      open={open}
    >
      <p>
        {item.test ? "A test: it goes to your own address, not " : "To "}
        <b className="break-all">{item.to}</b>
      </p>
      {item.quote && <p className="rounded-lg bg-muted px-3 py-2 text-muted-foreground">"{item.quote}"</p>}
      {item.why?.map(reason => <p key={reason}>{reason}</p>)}
      {item.status === "confirm" && item.askFor === "details" ? (
        <p>
          The listing also asks for your salary or notice period.{" "}
          <Link href={`/applications/${item.applicationId}`} className="underline">Add them to the email</Link> before you say yes.
        </p>
      ) : (
        item.status === "confirm" && <p>The listing only names this as its contact email. We'll remember your answer.</p>
      )}
      {sent && !item.test && !item.bouncedAt && <p className="text-muted-foreground">Accepted by Gmail does not mean read.</p>}
      {item.error && <p>{item.error}</p>}
      <ItemActions item={item}>
        <Button asChild variant={waiting ? "default" : "outline"} className="h-11">
          <Link href={`/applications/${item.applicationId}`}>{waiting ? "Read it first" : "See email and CV"}</Link>
        </Button>
      </ItemActions>
    </Event>
  );
}

/** Held, so it isn't pressed by accident. A keyboard or screen reader press acts at once. */
function HoldButton({ label, onHeld, disabled }: { label: string; onHeld: () => void; disabled?: boolean }) {
  const [down, setDown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const release = () => {
    clearTimeout(timer.current);
    setDown(false);
  };
  return (
    <button
      type="button"
      disabled={disabled}
      className="relative min-h-12 w-full touch-none select-none overflow-hidden rounded-lg border border-foreground font-semibold disabled:border-transparent disabled:bg-disabled disabled:text-disabled-ink"
      onPointerDown={() => {
        setDown(true);
        timer.current = setTimeout(() => {
          release();
          onHeld();
        }, 1000);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={event => event.detail === 0 && onHeld()}
      onContextMenu={event => event.preventDefault()}
    >
      <span
        aria-hidden
        className={`absolute inset-0 origin-left bg-accent-warm/20 ${down ? "scale-x-100 transition-transform duration-1000 ease-linear" : "scale-x-0"}`}
      />
      <span className="relative">{label}</span>
    </button>
  );
}

export default function AgentHome({ data, name }: { data: Overview; name: string }) {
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

  const { rule, settings, review, used, items, byHand } = data;
  const zone = rule.timezone;
  const now = new Date();
  const paused = rule.status === "paused";
  const test = rule.safeMode || settings.forceSafeMode;
  const mine = items.filter(i => i.test === test);
  const today = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: zone }) === now.toLocaleDateString("en-CA", { timeZone: zone });
  const sent = mine.filter(i => i.status === "sent" && i.sentAt && today(i.sentAt)).sort((a, b) => a.sentAt!.localeCompare(b.sentAt!));
  const coming = mine.filter(i => i.status === "scheduled" || i.status === "sending").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const asking = mine.filter(i => i.status === "confirm" || i.status === "failed" || i.status === "check");
  const leftCount = review.found - review.suitable;
  const needYou = asking.length + byHand.length;

  const addTheCity = async (city: string) => {
    const profile = await utils.profile.get.fetch();
    const { updatedAt: _, ...rest } = profile;
    addCity.mutate({ ...rest, cities: [...rest.cities, city] as Parameters<typeof addCity.mutate>[0]["cities"] });
  };

  const top = headline({ sent: sent.length, next: coming[0]?.scheduledAt, needYou, found: review.found, suitable: review.suitable, zone, now });

  return (
    <div className="space-y-4">
      <header className="rounded-xl bg-muted p-5 md:p-7">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span>{name ? `Hi, ${name}` : "Home"}</span>
          <span className="flex items-center gap-2">
            {test && <Badge variant="info">Test mode</Badge>}
            <Badge variant={paused ? "warning" : "success"}>{paused ? "Paused" : "Auto Apply is on"}</Badge>
          </span>
        </div>
        <h1 className="type-page mt-3">
          {paused ? "Paused. Nothing goes until you resume." : top.lead} {!paused && top.next && <em className="not-italic text-muted-foreground">{top.next}</em>}
        </h1>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
          {([
            ["found", review.found],
            ["you can apply to", review.suitable],
            ["left out", leftCount],
          ] as const).map(([label, count]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums tracking-tight">{count}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">Open listings from the last {settings.maxAgeDays} days in your line of work.</p>
      </header>

      {rule.note && (
        <p role="alert" className="rounded-lg bg-warning-soft px-4 py-3 text-sm">
          {rule.note}{" "}
          <Link href="/auto-apply" className="font-medium underline">Open settings</Link>
        </p>
      )}

      <ol className="relative space-y-3 before:absolute before:bottom-3 before:left-[4.15rem] before:top-3 before:w-0.5 before:bg-border">
        {sent.map(item => <ItemEvent key={item.id} item={item} zone={zone} now={now} />)}
        {coming.map((item, index) => <ItemEvent key={item.id} item={item} zone={zone} now={now} open={index === 0} />)}
        {asking.map((item, index) => <ItemEvent key={item.id} item={item} zone={zone} now={now} open={!coming.length && index === 0} />)}
        {byHand.slice(0, 3).map(job => (
          <Event key={job.jobId ?? job.postId} when="Any time" tone="you" tag="Needs you" title={job.title} detail={`${job.company}. Applies on their site`}>
            {job.reasons.slice(0, 3).map(reason => <p key={reason}>{reason}</p>)}
            <div className="flex flex-wrap gap-2">
              <Button asChild className="h-11">
                <Link href={job.jobId ? `/jobs/${job.jobId}` : `/apply/new?post=${job.postId}`}>Prepare and apply</Link>
              </Button>
              {job.applyUrl && (
                <Button asChild variant="outline" className="h-11">
                  <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">Open their site</a>
                </Button>
              )}
            </div>
          </Event>
        ))}
        {byHand.length > 3 && (
          <li className="pl-20 text-sm">
            <Link href="/recommended" className="font-medium text-primary underline">
              {byHand.length - 3} more apply on their site
            </Link>
          </li>
        )}
        {leftCount > 0 && (
          <Event when="" tone="out" title={`${leftCount} left out`} detail="Tap to see why" open={!review.suitable}>
            {review.leftOut.map(({ reason, count }) => (
              <p key={reason} className="flex justify-between gap-3">
                <span>{LEFT_LABEL[reason]}</span>
                <span className="tabular-nums">{count}</span>
              </p>
            ))}
            <Link href="/recommended?view=left" className="inline-flex min-h-11 items-center font-medium text-primary underline">
              See which jobs
            </Link>
          </Event>
        )}
      </ol>

      {review.addCity && (
        <div className="border-y border-border py-4">
          <p className="font-semibold">Add {review.addCity.city}?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {review.addCity.count} left-out {review.addCity.count === 1 ? "job" : "jobs"} would then fit.
          </p>
          <Button variant="outline" className="mt-3" disabled={addCity.isPending} onClick={() => addTheCity(review.addCity!.city)}>
            Add it
          </Button>
        </div>
      )}

      <Button asChild variant="outline" className="h-12 w-full">
        <Link href="/jobs/add">Paste a hiring post</Link>
      </Button>

      <p className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
        <span>{used.today} of {Math.min(rule.dailyLimit, settings.maxDailyLimit)} today</span>
        <span>{used.month} of {Math.min(rule.monthlyLimit, settings.maxMonthlyLimit)} in 30 days</span>
        <span>{data.aiSpent ? "AI budget used up" : "AI within budget"}</span>
      </p>
      {paused ? (
        <HoldButton label="Hold to start again" disabled={resume.isPending} onHeld={() => resume.mutate()} />
      ) : (
        <HoldButton label="Hold to pause everything" disabled={pause.isPending} onHeld={() => pause.mutate()} />
      )}
    </div>
  );
}
