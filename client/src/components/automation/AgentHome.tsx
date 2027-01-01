/**
 * Home while Auto Apply is set up and running, on one screen: when the next CV
 * goes, what needs the person, and a line for each application. Every number
 * comes from the person's own queue and the listings open now.
 */
import { onError } from "@/components/automation/ItemActions";
import { FixButton } from "@/components/automation/Fixes";
import { Pill, RowShell } from "@/components/automation/SendRow";
import Log from "@/components/home/Log";
import HexaSheet from "@/components/home/HexaSheet";
import CvNotice, { useCvNotice } from "@/components/home/CvNotice";
import { MainCvPdf } from "@/components/CvPdf";
import Stage, { useMoment } from "@/components/home/Stage";
import { greeting, shortCompany, shortPlace } from "@/lib/agentHome";
import { homeLog, inThisMode, type Show } from "@/lib/homeLog";
import { cn } from "@/lib/utils";
import type { RouterOutputs } from "@/lib/trpc";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import type { ApplicationSummary } from "@shared/applications";
import { clock } from "@shared/automation";
import { Hand, SlidersHorizontal, Ticket } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

export default function AgentHome({ data, name, apps, show, onShow, aside }: {
  data: Overview;
  name: string;
  apps: ApplicationSummary[];
  show: Show;
  onShow: (show: Show) => void;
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
  const sent = mine.filter(i => i.status === "sent" && i.sentAt).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  const coming = mine.filter(i => i.status === "scheduled" || i.status === "sending").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const next = coming.find(i => i.status === "scheduled");
  const limit = Math.max(1, Math.min(rule.dailyLimit, settings.maxDailyLimit, test ? Infinity : (plan.perDay ?? Infinity)));
  const left = test ? null : plan.left;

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
  const entries = homeLog(mine, apps);

  const addTheCity = async (city: string) => {
    const profile = await utils.profile.get.fetch();
    const { updatedAt: _, ...rest } = profile;
    addCity.mutate({ ...rest, cities: [...rest.cities, city] as Parameters<typeof addCity.mutate>[0]["cities"] });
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
          <span className="flex items-center gap-4">
          <MainCvPdf className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold underline-offset-4 hover:underline" />
          <HexaSheet>
            <button type="button" className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold underline-offset-4 hover:underline">
              <SlidersHorizontal className="size-4" aria-hidden /> {hours}
            </button>
          </HexaSheet>
          </span>
        }
      />

      {(!cv || rule.note) && <Notice data={data} paused={paused} busy={addCity.isPending} onAddCity={addTheCity} />}
      {cv && <CvNotice ask={cv} />}

      <div className="hs-columns">
        <Log
          entries={entries}
          rule={rule}
          now={now}
          show={show}
          onShow={onShow}
          moment={moment}
          byHand={byHandRows}
          foot={
            review.found > 0 && (
              <li className="px-4 py-3 text-sm text-muted-foreground">
                Hexa checked {review.found} open {review.found === 1 ? "job" : "jobs"} in your line of work. {review.suitable} fit you.{" "}
                <Link href="/jobs?show=fits&view=left" className="font-medium text-primary underline">Why not the rest?</Link>
              </li>
            )
          }
        />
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
    return <div role="alert" className={cn(box, "bg-warning-soft")}><p className="min-w-0">{rule.note}</p><FixButton note={rule.note} /></div>;
  }
  if (aiSpent) return <p className={cn(box, "bg-warning-soft")}>Your AI allowance for the last 30 days is used up. No new applications are written until it frees up.</p>;
  // On a computer the jobs are beside the list already.
  const pick = review.toPick > 0 && (
    <Link href="/jobs?show=fits" className={cn(box, "min-h-12 bg-sun text-coal no-underline md:hidden")}>
      {review.toPick} new {review.toPick === 1 ? "job fits" : "jobs fit"} you. Yes or no?
      <span className="font-bold">Look</span>
    </Link>
  );
  if (!review.addCity) return pick || null;
  const { city, count } = review.addCity;
  return (
    <>
    {pick}
    <p className={cn(box, "bg-primary-soft text-primary-dark", pick && "max-md:hidden")}>
      {count} more {count === 1 ? "job fits" : "jobs fit"} you in {city}.
      <Button size="sm" className="h-10 shrink-0 rounded-full" loading={busy} onClick={() => onAddCity(city)}>Add {city}</Button>
    </p>
    </>
  );
}
