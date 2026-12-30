/**
 * The signed-in home. With Auto Apply on it is the agent's day; until then it
 * points to setting it up, and shows what is waiting and jobs worth a look.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import AgentHome from "@/components/automation/AgentHome";
import { missingBasic, setupSteps } from "@/lib/setup";
import { CAREER_TOOLS } from "@/lib/careerTools";
import { SignInPrompt, listedWhen, skillSummary } from "@/components/jobs/parts";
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
        <h2 className="font-display text-xl">{title}</h2>
        {more && (
          <Link href={more.href} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">
            {more.label}
          </Link>
        )}
      </div>
      <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">{children}</div>
    </section>
  );
}

/** The CV and the tools, one tap from Home. */
function Shortcuts({ resume, state }: { resume?: { id: string; title: string }; state: "loading" | "failed" | "ready" }) {
  return (
    <aside aria-label="Shortcuts" className="space-y-6">
      <section>
        <h2 className="font-display text-xl">Your CV</h2>
        <div className="mt-2 rounded-xl border border-border bg-card p-4">
          <p className="truncate font-medium">
            {resume?.title ?? (state === "loading" ? "Loading…" : state === "failed" ? "Your CV didn't load" : "No CV yet")}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {resume ? "Applications are tailored from it." : state === "failed" ? "Refresh to try again." : "Upload one or write it here."}
          </p>
          <div className="mt-3 flex gap-2">
            <Button asChild className="h-11 flex-1">
              <Link href={resume ? `/cv/view?id=${encodeURIComponent(resume.id)}` : state === "ready" ? "/builder/upload" : "/cv"}>
                {resume ? "Open" : state === "ready" ? "Upload a CV" : "My CV"}
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11 flex-1">
              <Link href="/builder/target">New CV</Link>
            </Button>
          </div>
        </div>
      </section>
      <section>
        <h2 className="font-display text-xl">Career tools</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {CAREER_TOOLS.map(tool => (
            <Link
              key={tool.href}
              href={tool.href}
              className="flex min-h-24 flex-col justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm font-medium text-foreground no-underline hover:border-primary/40"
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
    <section className="rounded-2xl bg-primary p-5 text-primary-foreground">
      <p className="text-sm opacity-90">
        Auto Apply is off · {done} of {steps.length} steps done
      </p>
      <h2 className="mt-2 font-display text-[1.6rem] leading-tight">
        Set it up once. It finds, writes and sends while you do something else.
      </h2>
      <Button asChild className="mt-4 h-12 w-full bg-card text-foreground hover:bg-card/90 sm:w-auto">
        <Link href="/auto-apply">{done ? `Continue: ${next.title}` : "Start with your CV"}</Link>
      </Button>
    </section>
  );
}

/** The next thing to fill in, until the CV and profile are both there. */
function BasicsCard({ step }: { step: NonNullable<ReturnType<typeof missingBasic>> }) {
  return (
    <section className="rounded-2xl border border-primary/30 bg-card p-5">
      <h2 className="font-display text-xl">{step.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
      <Button asChild className="mt-4 h-12 w-full sm:w-auto">
        <Link href={step.href}>{step.action}</Link>
      </Button>
    </section>
  );
}

function Row({ href, title, detail, note }: { href: string; title: string; detail: string; note?: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3 text-foreground no-underline hover:bg-muted">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{detail}</span>
        {note && <span className="mt-0.5 block text-sm font-medium text-primary">{note}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export default function Today() {
  const { user } = useAuth();
  const enabled = { enabled: !!user };
  const applications = trpc.applications.list.useQuery(undefined, enabled);
  const resumes = trpc.resume.list.useQuery(undefined, enabled);
  const jobs = trpc.jobs.search.useQuery({ earlyCareer: true, techOnly: true, sort: "match" }, enabled);
  const profile = trpc.profile.get.useQuery(undefined, enabled);
  const saved = trpc.jobs.saved.useQuery(undefined, enabled);
  const agent = trpc.automation.overview.useQuery(undefined, { ...enabled, refetchInterval: 60_000 });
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
  const followUps = waiting.length > 0 && (
    <Section title="Waiting on you" more={{ href: "/applications", label: "All applications" }}>
      {waiting.slice(0, 5).map(({ app, kind }) => (
        <Row
          key={app.id}
          href={`/applications/${app.id}`}
          title={app.title}
          detail={app.company}
          note={kind === "follow-up" && followUpDue(app) ? "Follow-up due" : NEXT_STEP[kind]}
        />
      ))}
    </Section>
  );

  const shortcuts = (
    <Shortcuts resume={resumes.data?.[0]} state={resumes.isError ? "failed" : resumes.data ? "ready" : "loading"} />
  );
  // Only once both answers are in, so nothing is asked for that already exists.
  const basic = resumes.data && profile.data ? missingBasic(resumes.data.length > 0, profile.data) : null;
  const openSaved = saved.data?.filter(job => job.open) ?? [];
  const columns = "grid gap-6 pb-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start";

  if (agent.isLoading) {
    return (
      <div className="w-full max-w-2xl py-2">
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (overview && overview.rule.status !== "off") {
    return (
      <div className={columns}>
        <div className="min-w-0 space-y-6">
          <AgentHome data={overview} name={firstName} />
          {followUps}
        </div>
        {shortcuts}
      </div>
    );
  }

  return (
    <div className={columns}>
      <div className="min-w-0 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="font-display text-3xl">{firstName ? `Hi, ${firstName}` : "Home"}</h1>
      </div>

      {agent.isError && <p className="text-sm">Auto Apply didn't load. Refresh to try again.</p>}
      {basic && <BasicsCard step={basic} />}
      {!basic && profile.data && overview && resumes.data && <SetupCard steps={setupSteps(overview, resumes.data.length > 0)} />}
      {applications.isError && <p className="text-sm">Your applications didn't load. Refresh to try again.</p>}

      {followUps}

      {apps.length > 0 && (
        <section>
          <h2 className="font-display text-xl">Where things stand</h2>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {APPLICATION_VIEWS.slice(1).map(({ id, label }) => (
              <Link
                key={id}
                href={`/applications?view=${id}`}
                className="rounded-xl border border-border bg-card p-3 text-foreground no-underline hover:border-primary/40"
              >
                <span className="block font-display text-2xl">{apps.filter(a => inView(a, id)).length}</span>
                <span className="block text-xs text-muted-foreground">{label}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {openSaved.length > 0 && (
        <Section title="Saved jobs" more={{ href: "/saved", label: "All saved" }}>
          {openSaved.slice(0, 3).map(job => (
            <Row key={job.jobId} href={`/jobs/${job.jobId}`} title={job.title} detail={`${job.company} · ${job.location}`} />
          ))}
        </Section>
      )}

      {!!jobs.data?.items.length && (
        <Section title={jobs.data.hasProfile ? "Closest to your profile" : "Recent jobs"} more={{ href: "/jobs", label: "All jobs" }}>
          {jobs.data.items.slice(0, 5).map(({ job, match }) => (
            <Row
              key={job.id}
              href={`/jobs/${job.id}`}
              title={job.title}
              detail={`${job.company} · ${job.location} · ${listedWhen(job)}`}
              note={(match && skillSummary(match)) || undefined}
            />
          ))}
        </Section>
      )}
      </div>
      {shortcuts}
    </div>
  );
}
