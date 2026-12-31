/**
 * The signed-in home. With Auto Apply on it is the agent's day; until then it
 * points to setting it up, and shows what is waiting and jobs worth a look.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import AgentHome from "@/components/automation/AgentHome";
import { setupSteps } from "@/lib/setup";
import { CAREER_TOOLS } from "@/lib/careerTools";
import { companyDomain, jobDomain } from "@shared/brand";
import { CompanyTile, FitBadge, SignInPrompt, listedWhen, skillSummary } from "@/components/jobs/parts";
import { APPLICATION_VIEWS, followUpDue, inView, needsAttention, type Attention } from "@/lib/today";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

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
              <Link href={resume ? `/cv/view?id=${encodeURIComponent(resume.id)}` : "/builder/upload"}>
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

/** How far setting up Auto Apply has got, and the way in. */
function SetupCard({ steps }: { steps: ReturnType<typeof setupSteps> }) {
  const next = steps.find(step => !step.done);
  if (!next) return null;
  const done = steps.filter(step => step.done).length;
  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#14201B] p-6 text-white sm:p-8">
      <svg viewBox="0 0 320 180" className="pointer-events-none absolute bottom-0 right-0 hidden h-full sm:block" fill="none" aria-hidden>
        <path d="M0 176 110 132l70-6 140-74" stroke="#4FE0A0" strokeWidth="6" pathLength={1} className="hx-draw" />
      </svg>
      <div className="relative max-w-[30rem]">
        <p className="text-sm text-white/80">
          Auto Apply is off. {done} of {steps.length} steps done.
        </p>
        <h2 className="mt-2 text-balance text-2xl font-semibold leading-tight tracking-tight">
          Set it up once. It finds, writes and emails suitable jobs from your Gmail.
        </h2>
        <Button asChild size="lg" className="mt-5 w-full bg-white text-[#14201B] hover:bg-white/90 sm:w-auto">
          <Link href="/onboarding">{done ? `Continue: ${next.title}` : "Start with your CV"}</Link>
        </Button>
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
  const enabled = { enabled: !!user };
  const applications = trpc.applications.list.useQuery(undefined, enabled);
  const resumes = trpc.resume.list.useQuery(undefined, enabled);
  const jobs = trpc.jobs.search.useQuery({ earlyCareer: true, suggested: true, postedWithinDays: 60, sort: "match" }, enabled);
  const agent = trpc.automation.overview.useQuery(undefined, {
    ...enabled,
    // Quicker while an email is leaving or about to, so the row is seen to move.
    refetchInterval: ({ state }) => {
      const items = state.data?.items ?? [];
      if (items.some(i => i.status === "sending")) return 10_000;
      return items.some(i => i.status === "scheduled" && Date.parse(i.scheduledAt) - Date.now() < 5 * 60_000) ? 25_000 : 60_000;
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
  const firstName = user.name?.split(" ")[0] ?? "";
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

  const shortcuts = <Shortcuts resume={resumes.data?.[0]} />;
  const columns = "grid grid-cols-1 gap-6 pb-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start";

  if (agent.isLoading) {
    return (
      <div className="w-full max-w-2xl py-2">
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (overview && overview.rule.status !== "off") {
    return <AgentHome data={overview} name={firstName} extra={followUpRows} cv={<CvCard resume={resumes.data?.[0]} />} />;
  }

  return (
    <div className={columns}>
      <div className="min-w-0 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="type-page">{firstName ? `Hi, ${firstName}` : "Home"}</h1>
      </div>

      {agent.isError && <p className="text-sm">Auto Apply didn't load. Refresh to try again.</p>}
      {overview && resumes.data && <SetupCard steps={setupSteps(overview, resumes.data.length > 0)} />}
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

      {!!jobs.data?.items.length && (
        <Section title={jobs.data.hasProfile ? "Closest to your profile" : "Recent jobs"} more={{ href: "/jobs", label: "All jobs" }}>
          {jobs.data.items.slice(0, 5).map(({ job, match }) => (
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
        <Section title="Closest to your profile" more={{ href: "/jobs", label: "All jobs" }}>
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
