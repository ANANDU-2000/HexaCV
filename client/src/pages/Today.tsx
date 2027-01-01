/**
 * The signed-in home. With Auto Apply on it is the agent's day; until then it
 * points to setting it up, and shows what is waiting and jobs worth a look.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import JobDeck from "@/components/home/JobDeck";
import { useIsMobile } from "@/shared/hooks/useMobile";
import AgentHome from "@/components/automation/AgentHome";
import { Hexa } from "@/components/landing/Characters";
import { firstName as nameOf } from "@/lib/firstVisit";
import { CAREER_TOOLS } from "@/lib/careerTools";
import { companyDomain, jobDomain } from "@shared/brand";
import { CompanyTile, FitBadge, SignInPrompt, listedWhen, skillSummary } from "@/components/jobs/parts";
import { APPLICATION_VIEWS, followUpDue, inView, needsAttention, type Attention } from "@/lib/today";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

const NEXT_STEP: Record<Attention["kind"], string> = {
  interview: "Prepare for the interview",
  "follow-up": "Follow up",
  ready: "Apply and mark it sent",
  draft: "Finish preparing",
};

function Section({ title, more, children }: { title: string; more?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="type-title">{title}</h2>
        {more && (
          <Link href={more.href} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">
            {more.label}
          </Link>
        )}
      </div>
      <div className="mt-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{children}</div>
    </section>
  );
}

function CvCard({ resume }: { resume?: { id: string; title: string } }) {
  return (
      <section>
        <h2 className="type-title">Your CV</h2>
        <div className="mt-2 rounded-2xl border border-border bg-card p-4">
          <p className="truncate font-medium">{resume?.title ?? "No CV yet"}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {resume ? "Applications are tailored from it." : "Upload one or write it here."}
          </p>
          <div className="mt-3 flex gap-2">
            <Button asChild className="h-11 flex-1">
              <Link href={resume ? `/cv/view?id=${encodeURIComponent(resume.id)}` : "/onboarding"}>
                {resume ? "Open" : "Upload a CV"}
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11 flex-1">
              <Link href="/builder/target">New CV</Link>
            </Button>
          </div>
        </div>
      </section>
  );
}

/** The CV and the tools, one tap from Home. */
function Shortcuts({ resume }: { resume?: { id: string; title: string } }) {
  return (
    <aside aria-label="Shortcuts" className="space-y-6">
      <CvCard resume={resume} />
      <section>
        <h2 className="type-title">Career tools</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {CAREER_TOOLS.map(tool => (
            <Link
              key={tool.href}
              href={tool.href}
              className="flex min-h-24 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-3 text-sm font-medium text-foreground no-underline transition-colors hover:border-primary"
            >
              <tool.icon className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden />
              {tool.label}
            </Link>
          ))}
        </div>
      </section>
    </aside>
  );
}

const sun = "loud inline-flex min-h-14 w-full items-center justify-center rounded-full bg-sun px-7 text-lg font-extrabold text-coal no-underline transition-transform hover:bg-[#FFD36B] active:scale-[0.98] sm:w-auto";
const plain = "inline-flex min-h-12 items-center justify-center rounded-full px-4 text-base font-semibold text-white underline decoration-white/50 underline-offset-4 hover:decoration-white";

/** The one thing to do next until Auto Apply is on: answer, swipe, then let Hexa send. */
function NextThing({ name, data, hasCv }: { name: string; data: Overview; hasCv: boolean }) {
  const jobs = data.review.toPick;
  const kept = data.review.suitable - jobs;
  const [title, words, main, other]: [string, string, [string, string], [string, string]?] =
    !hasCv
      ? ["Give me your CV.", "I read it once and find open jobs that fit you.", ["/onboarding", "Start with my CV"]]
      : !data.rule.confirmedAt
        ? ["A few quick questions.", "Tell me the job and the places you want. Then I show you what fits.", ["/onboarding", "Answer them"]]
        : jobs
          ? [`${jobs} open ${jobs === 1 ? "job fits" : "jobs fit"} you.`, "Swipe right for yes. Nothing is sent until you turn Auto Apply on.", ["/recommended", "Look at my jobs"], ["/auto-apply", "Turn on Auto Apply"]]
          : kept > 0
            ? [`You kept ${kept} ${kept === 1 ? "job" : "jobs"}.`, "Hexa can send your CV to the ones that take email, from your Gmail.", ["/auto-apply", "Turn on Auto Apply"], ["/onboarding?step=roles", "Change my answers"]]
            : ["Nothing new fits you right now.", "More places or more job names will show more.", ["/onboarding?step=roles", "Change my answers"], ["/auto-apply", "Turn on Auto Apply"]];
  return (
    <section className="grid min-h-[min(26rem,62dvh)] grid-rows-[1fr_auto] gap-5 rounded-3xl bg-loud p-5 text-white sm:min-h-0 sm:grid-cols-[minmax(0,1fr)_12rem] sm:grid-rows-1 sm:items-center sm:p-8">
      <Hexa mood={jobs && data.rule.confirmedAt ? "sending" : "happy"} className="mx-auto h-full max-h-52 min-h-28 w-auto sm:order-2 sm:max-h-60" />
      <div>
        <h1 className="loud text-balance text-[2rem] font-extrabold leading-[1.05] sm:text-[2.75rem]">{name && <>Hi, {name}.<br /></>}{title}</h1>
        <p className="mt-2 text-lg leading-snug">{words}</p>
        <div className="mt-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <Link href={main[0]} className={sun}>{main[1]}</Link>
          {other && <Link href={other[0]} className={plain}>{other[1]}</Link>}
        </div>
      </div>
    </section>
  );
}

function Row({ href, title, detail, note, company, domain, badge }: { href: string; title: string; detail: string; note?: string; company?: string; domain?: string | null; badge?: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3 text-foreground no-underline hover:bg-muted">
      {company && <CompanyTile name={company} domain={domain} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{detail}</span>
        {note && <span className="mt-0.5 block text-sm font-medium text-primary">{note}</span>}
      </span>
      {badge && <span className="hidden shrink-0 sm:block">{badge}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export default function Today() {
  const { user } = useAuth();
  const wide = !useIsMobile();
  const enabled = { enabled: !!user };
  const applications = trpc.applications.list.useQuery(undefined, enabled);
  const resumes = trpc.resume.list.useQuery(undefined, enabled);
  const jobs = trpc.jobs.search.useQuery({ earlyCareer: true, suggested: true, postedWithinDays: 60, sort: "match" }, enabled);
  const agent = trpc.automation.overview.useQuery(undefined, {
    ...enabled,
    // Quicker while an email is leaving or about to, so the row is seen to move.
    refetchInterval: ({ state }) => {
      const items = state.data?.items ?? [];
      const nextIn = Math.min(...items.filter(i => i.status === "scheduled").map(i => Date.parse(i.scheduledAt) - Date.now()));
      if (items.some(i => i.status === "sending") || nextIn < 20_000) return 10_000;
      return nextIn < 5 * 60_000 ? 25_000 : 60_000;
    },
  });
  useEffect(() => {
    document.title = "Home | HexaCV";
  }, []);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-4">
        <SignInPrompt title="Your job search in one place" body="Log in to see follow-ups, applications and jobs that fit you." />
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline" className="h-11">
            <Link href="/jobs">Browse jobs</Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/cv">Open My CV</Link>
          </Button>
        </div>
      </div>
    );
  }

  const apps = applications.data ?? [];
  const overview = agent.data;
  // What the agent has queued or is asking about is already on its own line, not the person's to apply for.
  const queued = new Set(
    overview?.items.filter(i => ["confirm", "scheduled", "sending", "failed", "check"].includes(i.status)).map(i => i.applicationId)
  );
  const waiting = needsAttention(apps).filter(({ app, kind }) => !(kind === "ready" && queued.has(app.id)));
  const firstName = nameOf(user.name);
  const followUpRows = waiting.slice(0, 5).map(({ app, kind }) => ({
    id: app.id,
    node: (
      <Row
        key={app.id}
        href={`/applications/${app.id}`}
        company={app.company}
        domain={companyDomain({ company: app.company, email: app.delivery?.to })}
        title={app.title}
        detail={app.company}
        note={kind === "follow-up" && followUpDue(app) ? "Follow-up due" : NEXT_STEP[kind]}
      />
    ),
  }));
  const followUps = waiting.length > 0 && (
    <Section title="Waiting on you" more={{ href: "/applications", label: "All applications" }}>
      {followUpRows.map(row => row.node)}
    </Section>
  );

  // On a phone the menu and Hexa already hold these.
  const shortcuts = wide && <Shortcuts resume={resumes.data?.[0]} />;
  const columns = "grid grid-cols-1 gap-6 pb-4 max-md:pt-3 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start";

  if (agent.isLoading) {
    return (
      <div className="w-full max-w-2xl py-2">
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (overview && overview.rule.status !== "off") {
    return <AgentHome data={overview} name={firstName} extra={followUpRows} aside={wide ? <JobDeck compact heading="New jobs that fit you" /> : undefined} />;
  }

  return (
    <div className={columns}>
      <div className="min-w-0 space-y-6">
      {overview && resumes.data ? (
        <NextThing name={firstName} data={overview} hasCv={resumes.data.length > 0} />
      ) : (
        <h1 className="type-page">{firstName ? `Hi, ${firstName}` : "Home"}</h1>
      )}
      {agent.isError && <p className="text-sm">Auto Apply didn't load. Refresh to try again.</p>}
      {applications.isError && <p className="text-sm">Your applications didn't load. Refresh to try again.</p>}

      {followUps}

      {apps.length > 0 && (
        <section>
          <h2 className="type-title">Where things stand</h2>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {APPLICATION_VIEWS.slice(1).map(({ id, label }) => (
              <Link
                key={id}
                href={`/applications?view=${id}`}
                className="rounded-2xl border border-border bg-card p-3 text-foreground no-underline transition-colors hover:border-primary"
              >
                <span className="block text-2xl font-semibold tabular-nums">{apps.filter(a => inView(a, id)).length}</span>
                <span className="block text-sm text-muted-foreground">{label}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!!jobs.data?.items.length && (wide || !overview?.review.toPick) && (
        <Section title={jobs.data.hasProfile ? "Close to what you want" : "Recent jobs"} more={{ href: "/jobs", label: "All jobs" }}>
          {jobs.data.items.slice(0, wide ? 5 : 3).map(({ job, match }) => (
            <Row
              key={job.id}
              company={job.company}
              domain={jobDomain(job)}
              badge={match && <FitBadge match={match} />}
              href={`/jobs/${job.id}`}
              title={job.title}
              detail={`${job.company} · ${job.location} · ${listedWhen(job)}`}
              note={(match?.matched.length && skillSummary(match)) || undefined}
            />
          ))}
        </Section>
      )}
      {jobs.data?.hasProfile && !jobs.data.items.length && (
        <Section title="Close to what you want" more={{ href: "/jobs", label: "All jobs" }}>
          <div className="p-4">
            <p className="font-medium">No current listing fits your roles and level</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Seen a job on LinkedIn, WhatsApp or a careers page? Paste it, and HexaCV prepares your CV and email for it.
            </p>
            <Button asChild variant="outline" className="mt-3 h-11">
              <Link href="/jobs/add">Paste a job post</Link>
            </Button>
          </div>
        </Section>
      )}
      </div>
      {shortcuts}
    </div>
  );
}
