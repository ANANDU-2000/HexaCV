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
import { PageHead, WithAside } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { ChevronRight } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link } from "wouter";

const NEXT_STEP: Record<Attention["kind"], string> = {
  interview: "Prepare for the interview",
  "follow-up": "Follow up",
  ready: "Apply and mark it sent",
  draft: "Finish preparing",
};

function Block({ title, more, children }: { title: string; more?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-title">{title}</h2>
        {more && (
          <Link href={more.href} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary no-underline hover:underline">
            {more.label}
          </Link>
        )}
      </div>
      <div className="mt-1 divide-y divide-border border-y border-border">{children}</div>
    </section>
  );
}

/** The CV and the tools, one tap from Home. */
function Shortcuts({ resume, state }: { resume?: { id: string; title: string }; state: "loading" | "failed" | "ready" }) {
  return (
    <>
      <section>
        <h2 className="type-title">Your CV</h2>
        <div className="mt-3 flex gap-4">
          <span aria-hidden className={`flex h-20 w-[3.6rem] shrink-0 flex-col gap-1 p-2 ${resume ? "border border-border bg-card shadow-paper" : "border-2 border-dashed border-input"}`}>
            {resume && <i className="h-1 w-3/4 bg-foreground" />}
            {resume && ["w-full", "w-5/6", "w-full", "w-2/3", "w-full", "w-4/5"].map((w, i) => <i key={i} className={`h-0.5 bg-border ${w}`} />)}
          </span>
          <div className="min-w-0">
            <p className="line-clamp-2 break-words font-semibold">
              {resume?.title ?? (state === "loading" ? "Loading…" : state === "failed" ? "Your CV didn't load" : "No CV yet")}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {resume ? "Applications are tailored from it." : state === "failed" ? "Refresh to try again." : "Upload one or write it here."}
            </p>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <Button asChild variant="outline" className="flex-1">
            <Link href={resume ? `/cv/view?id=${encodeURIComponent(resume.id)}` : state === "ready" ? "/builder/upload" : "/cv"}>
              {resume ? "Open" : state === "ready" ? "Upload a CV" : "My CV"}
            </Link>
          </Button>
          <Button asChild variant="outline" className="flex-1">
            <Link href="/builder/target">New CV</Link>
          </Button>
        </div>
      </section>
      <section>
        <h2 className="type-title">Career tools</h2>
        <ul className="mt-2 list-none divide-y divide-border border-y border-border">
          {CAREER_TOOLS.map(tool => (
            <li key={tool.href}>
              <Link href={tool.href} className="flex min-h-12 items-center gap-3 text-sm font-medium text-foreground no-underline hover:text-primary">
                <tool.icon className="size-4 text-muted-foreground" aria-hidden />
                <span className="flex-1">{tool.label}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The one thing to do now. It holds the only filled button on the page. */
function NextStep({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <section aria-label="Next step" className="rounded-xl bg-muted p-5 md:p-7">
      <h2 className="text-xl font-semibold leading-snug tracking-tight md:text-2xl">{title}</h2>
      <p className="mt-2 max-w-[52ch] text-base text-muted-foreground">{body}</p>
      <Button asChild size="lg" className="mt-5 w-full sm:w-auto">
        <Link href={href}>{action}</Link>
      </Button>
    </section>
  );
}

const WHY: Record<Attention["kind"], string> = {
  interview: "Your interview is coming up. Read the job again and practise a few answers.",
  "follow-up": "It has been a while since you applied. A short, polite message is enough.",
  ready: "Everything is prepared. Apply on the employer's site, then mark it sent.",
  draft: "You started this one and it isn't finished yet.",
};

function Row({ href, title, detail, note }: { href: string; title: string; detail: string; note?: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 py-3 text-foreground no-underline hover:text-primary">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{detail}</span>
        {note && <span className="mt-0.5 block text-sm text-foreground sm:hidden">{note}</span>}
      </span>
      {note && <span className="hidden max-w-[45%] shrink-0 text-right text-sm text-foreground sm:block">{note}</span>}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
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
      <div className="mx-auto max-w-2xl space-y-4 py-8">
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
    <Block title="Waiting on you" more={{ href: "/applications", label: "All applications" }}>
      {waiting.slice(0, 5).map(({ app, kind }) => (
        <Row
          key={app.id}
          href={`/applications/${app.id}`}
          title={app.title}
          detail={app.company}
          note={kind === "follow-up" && followUpDue(app) ? "Follow-up due" : NEXT_STEP[kind]}
        />
      ))}
    </Block>
  );

  const shortcuts = (
    <Shortcuts resume={resumes.data?.[0]} state={resumes.isError ? "failed" : resumes.data ? "ready" : "loading"} />
  );
  // Only once both answers are in, so nothing is asked for that already exists.
  const basic = resumes.data && profile.data ? missingBasic(resumes.data.length > 0, profile.data) : null;
  const openSaved = saved.data?.filter(job => job.open) ?? [];
  const steps = overview && resumes.data ? setupSteps(overview, resumes.data.length > 0) : [];
  const nextSetup = steps.find(step => !step.done);
  const setupDone = steps.filter(step => step.done).length;
  const urgent = waiting[0];

  if (agent.isLoading) {
    return (
      <div aria-busy="true">
        <h1 className="sr-only">Home</h1>
        <Skeleton className="h-9 w-40" />
        <Skeleton className="mt-8 h-44 rounded-xl" />
        <Skeleton className="mt-8 h-16" />
        <Skeleton className="mt-3 h-16" />
      </div>
    );
  }

  if (overview && overview.rule.status !== "off") {
    return (
      <WithAside aside={shortcuts}>
        <div className="space-y-10">
          <AgentHome data={overview} name={firstName} />
          {followUps}
        </div>
      </WithAside>
    );
  }

  return (
    <>
      <PageHead
        title={firstName ? `Hi, ${firstName}` : "Home"}
        kicker={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
      />
      <div className="mt-6 md:mt-8">
      <WithAside aside={shortcuts}>
      <div className="space-y-10">
      {agent.isError && <p role="alert" className="text-sm">Auto Apply didn't load. Refresh to try again.</p>}
      {basic ? (
        <NextStep title={basic.title} body={basic.body} href={basic.href} action={basic.action} />
      ) : urgent ? (
        <NextStep
          title={`${NEXT_STEP[urgent.kind]}: ${urgent.app.title}, ${urgent.app.company}`}
          body={WHY[urgent.kind]}
          href={`/applications/${urgent.app.id}`}
          action="Open the application"
        />
      ) : (
        profile.data && nextSetup && (
          <NextStep
            title="Set up Auto Apply"
            body={`It finds jobs that take applications by email, writes each one and sends it from your Gmail, within limits you set. ${setupDone} of ${steps.length} steps done.`}
            href="/auto-apply"
            action={setupDone ? `Continue: ${nextSetup.title}` : "Start with your CV"}
          />
        )
      )}
      {applications.isError && <p role="alert" className="text-sm">Your applications didn't load. Refresh to try again.</p>}

      {followUps}

      {apps.length > 0 && (
        <section>
          <h2 className="type-title">Where things stand</h2>
          <ul className="mt-3 flex list-none flex-wrap gap-x-8 border-y border-border">
            {APPLICATION_VIEWS.slice(1).map(({ id, label }) => (
              <li key={id}>
                <Link href={`/applications?view=${id}`} className="flex min-h-12 items-center gap-2 text-sm text-muted-foreground no-underline hover:text-primary">
                  {label}
                  <span className="font-semibold tabular-nums text-foreground">{apps.filter(a => inView(a, id)).length}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!basic && urgent && profile.data && nextSetup && (
        <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-border py-4">
          <div>
            <h2 className="type-title">Auto Apply is off</h2>
            <p className="text-sm text-muted-foreground">{setupDone} of {steps.length} set-up steps done.</p>
          </div>
          <Button asChild variant="outline"><Link href="/auto-apply">Continue: {nextSetup.title}</Link></Button>
        </section>
      )}

      {openSaved.length > 0 && (
        <Block title="Saved jobs" more={{ href: "/saved", label: "All saved" }}>
          {openSaved.slice(0, 3).map(job => (
            <Row key={job.jobId} href={`/jobs/${job.jobId}`} title={job.title} detail={`${job.company}, ${job.location}`} />
          ))}
        </Block>
      )}

      {!!jobs.data?.items.length && (
        <Block title={jobs.data.hasProfile ? "Closest to your profile" : "Recent jobs"} more={{ href: "/jobs", label: "All jobs" }}>
          {jobs.data.items.slice(0, 5).map(({ job, match }) => (
            <Row
              key={job.id}
              href={`/jobs/${job.id}`}
              title={job.title}
              detail={`${job.company}, ${job.location}. ${listedWhen(job)}`}
              note={(match && skillSummary(match)) || undefined}
            />
          ))}
        </Block>
      )}
      </div>
      </WithAside>
      </div>
    </>
  );
}
