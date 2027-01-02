/**
 * Home while Auto Apply is set up and running, on one screen: when the next CV
 * goes, what needs the person, and a line for each application. Every number
 * comes from the person's own queue and the listings open now.
 */
import { advertisedPerDay } from "@shared/plans";
import { onError } from "@/components/automation/ItemActions";
import { FixButton } from "@/components/automation/Fixes";
import { GoLive, liveLimit, StopAll } from "@/components/automation/LiveControls";
import SentToday from "@/components/home/SentToday";
import Log from "@/components/home/Log";
import HexaSheet from "@/components/home/HexaSheet";
import CvNotice, { useCvNotice } from "@/components/home/CvNotice";
import FastApply from "@/components/home/FastApply";
import { MainCvPdf } from "@/components/CvPdf";
import Stage, { useMoment } from "@/components/home/Stage";
import Tell from "@/components/home/Tell";
import { greeting } from "@/lib/agentHome";
import { sentTotals } from "@/lib/desk";
import { homeLog, inThisMode, type Show } from "@/lib/homeLog";
import { cn } from "@/lib/utils";
import type { RouterOutputs } from "@/lib/trpc";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import type { ApplicationSummary } from "@shared/applications";
import { clock } from "@shared/automation";
import { CircleStop, SlidersHorizontal, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

export default function AgentHome({ data, name, apps, show, onShow }: {
  data: Overview;
  name: string;
  apps: ApplicationSummary[];
  show: Show;
  onShow: (show: Show) => void;
}) {
  const utils = trpc.useUtils();
  const options = { onSuccess: () => utils.automation.invalidate(), onError };
  const pause = trpc.automation.pause.useMutation(options);
  const resume = trpc.automation.resume.useMutation(options);
  const addMore = trpc.profile.save.useMutation({
    onSuccess: async () => {
      toast.success("Added. Hexa is looking again.");
      await Promise.all([utils.profile.invalidate(), utils.automation.invalidate(), utils.jobs.invalidate()]);
    },
    onError,
  });
  const moment = useMoment(data.items);
  const cv = useCvNotice();

  const { rule, settings, review, plan, byHand } = data;
  const zone = rule.timezone;
  const now = new Date();
  const paused = rule.status === "paused";
  const test = rule.safeMode || settings.forceSafeMode;
  const mine = inThisMode(data);
  const dayOf = (at: Date) => at.toLocaleDateString("en-CA", { timeZone: zone });
  const today = dayOf(now);
  const quiet = !paused && rule.quietDay === today;
  const sent = mine.filter(i => i.status === "sent" && i.sentAt).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  const coming = mine.filter(i => i.status === "scheduled" || i.status === "sending").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const next = coming.find(i => i.status === "scheduled");
  const limit = test ? Math.max(1, Math.min(rule.dailyLimit, settings.maxDailyLimit)) : liveLimit(data);
  const goneToday = sent.filter(i => dayOf(new Date(i.sentAt!)) === today);
  const left = test ? null : plan.left;

  const entries = homeLog(mine, apps);

  const addToProfile = async ({ city, role }: More) => {
    const { updatedAt: _, ...rest } = await utils.profile.get.fetch();
    addMore.mutate({
      ...rest,
      cities: (city ? [...rest.cities, city] : rest.cities) as Parameters<typeof addMore.mutate>[0]["cities"],
      ...(role && { targetRoles: [...rest.targetRoles, role] }),
    });
  };

  const hours = `${clock(rule.startTime)} to ${clock(rule.endTime)}`;

  return (
    <div className="hs-home">
      <header className="flex h-14 shrink-0 items-center gap-2.5 md:hidden">
        <Link href="/me" aria-label="Me" className="grid size-10 shrink-0 place-items-center rounded-full bg-night font-bold text-white no-underline active:scale-95">
          {name.charAt(0).toUpperCase() || "Me"}
        </Link>
        <p className="min-w-0 flex-1 truncate font-semibold">{greeting(name, now)}</p>
        <Link href={left === null ? "/dashboard/billing" : "/pricing"} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-sun px-3 font-bold tabular-nums text-coal no-underline active:scale-95">
          <Ticket className="size-5" aria-hidden /> {left === null ? "My plan" : `${left} left`}
        </Link>
      </header>

      <Stage
        paused={paused}
        quiet={quiet}
        test={test}
        going={coming.find(i => i.status === "sending")}
        next={next}
        moment={moment}
        since={Math.max(next ? Date.parse(next.createdAt) : 0, sent[0] ? Date.parse(sent[0].sentAt!) : 0)}
        sentToday={goneToday.length}
        totals={sentTotals(test ? sent.map(i => i.sentAt) : apps.map(a => a.appliedAt), now, zone)}
        limit={limit}
        fits={review.suitable}
        perDay={plan.perDay && advertisedPerDay(plan.perDay)}
        left={left}
        zone={zone}
        busy={pause.isPending || resume.isPending}
        onPause={() => pause.mutate()}
        onResume={() => resume.mutate()}
        settings={
          <span className="flex items-center gap-5 whitespace-nowrap lg:gap-3">
          <MainCvPdf className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold underline-offset-4 hover:underline" />
          <HexaSheet>
            <button type="button" className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold underline-offset-4 hover:underline">
              <SlidersHorizontal className="size-4" aria-hidden /> {hours}
            </button>
          </HexaSheet>
          <StopAll>
            <button type="button" className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold underline-offset-4 hover:underline">
              <CircleStop className="size-4" aria-hidden /> Stop all
            </button>
          </StopAll>
          </span>
        }
      />

      {/* A phone has this behind the round Hexa button. */}
      <div className="max-md:hidden"><Tell floating /></div>

      {rule.safeMode && !settings.forceSafeMode && !paused && (
        <div className="flex shrink-0 items-center justify-between gap-3 rounded-2xl bg-sun px-4 py-2 text-sm font-medium text-coal">
          <p className="min-w-0">Employers get nothing yet.</p>
          <GoLive data={data}><Button className="h-11 shrink-0 rounded-full bg-coal text-white hover:bg-coal/90">Send to employers</Button></GoLive>
        </div>
      )}
      {goneToday.length > 0 && <SentToday items={goneToday} test={test} zone={zone} onSee={() => onShow("sent")} />}
      {(!cv || rule.note) && <Notice data={data} paused={paused} busy={addMore.isPending} onAdd={addToProfile} />}
      {cv && <CvNotice ask={cv} />}
      <FastApply className="max-md:hidden" />

        <Log
          entries={entries}
          rule={rule}
          now={now}
          show={show}
          onShow={onShow}
          moment={moment}
          byHand={byHand}
          toPick={review.toPick}
          foot={
            review.found > 0 && (
              <li className="px-4 py-3 text-sm text-muted-foreground">
                Hexa checked {review.found} open {review.found === 1 ? "job" : "jobs"} in your line of work. {review.suitable} fit you.{" "}
                <Link href="/jobs?show=fits&view=left" className="font-medium text-primary underline">Why not the rest?</Link>
              </li>
            )
          }
        />
    </div>
  );
}

type More = { city?: string; role?: string };

/** The one thing worth saying above the log, if there is one. */
function Notice({ data, paused, busy, onAdd }: { data: Overview; paused: boolean; busy: boolean; onAdd: (more: More) => void }) {
  const { rule, review, aiSpent } = data;
  const box = "flex shrink-0 items-center justify-between gap-3 rounded-2xl px-4 py-2 text-sm font-medium";
  if (rule.note && !(paused && rule.note === "You paused it.")) {
    return <div role="alert" className={cn(box, "bg-warning-soft")}><p className="min-w-0">{rule.note}</p><FixButton note={rule.note} /></div>;
  }
  if (aiSpent) return <p className={cn(box, "bg-warning-soft")}>Your AI allowance for the last 30 days is used up. No new applications are written until it frees up.</p>;
  // On a computer they are beside the list already.
  const pick = review.toPick > 0 && (
    <Link href="/jobs?show=fits" className={cn(box, "min-h-12 bg-sun text-coal no-underline xl:hidden")}>
      {review.toPick} new {review.toPick === 1 ? "job fits" : "jobs fit"} you. Yes or no?
      <span className="font-bold">Look</span>
    </Link>
  );
  // Whichever lets more jobs in. An older server doesn't send the role.
  const { addCity, addRole } = review;
  const byRole = !!addRole && addRole.count > (addCity?.count ?? 0);
  const count = byRole ? addRole.count : addCity?.count;
  const name = byRole ? addRole.role : addCity?.city;
  if (!count || !name) return pick || null;
  return (
    <>
    {pick}
    <p className={cn(box, "bg-primary-soft text-primary-dark", pick && "max-xl:hidden")}>
      {count} more {count === 1 ? "job fits" : "jobs fit"} you {byRole ? "as" : "in"} {name}.
      <Button size="sm" className="h-10 shrink-0 rounded-full" loading={busy} onClick={() => onAdd(byRole ? { role: name } : { city: name })}>Add {byRole ? "it" : name}</Button>
    </p>
    </>
  );
}
