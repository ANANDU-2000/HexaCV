/** The signed-in home: what is waiting, where applications stand, and jobs worth a look. */
import { useAuth } from "@/_core/hooks/useAuth";
import { SignInPrompt, listedWhen, skillSummary } from "@/components/jobs/parts";
import { APPLICATION_VIEWS, followUpDue, inView, needsAttention, type Attention } from "@/lib/today";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { ChevronRight, CircleDashed } from "lucide-react";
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

/** Auto Apply's state, with the one switch that matters from here. */
function AutoApply() {
  const utils = trpc.useUtils();
  const overview = trpc.automation.overview.useQuery();
  const done = { onSuccess: () => utils.automation.overview.invalidate(), onError: (error: { message: string }) => toast.error(error.message) };
  const pause = trpc.automation.pause.useMutation(done);
  const resume = trpc.automation.resume.useMutation(done);
  const data = overview.data;
  if (!data) return null;

  const status = data.rule.status;
  const next = data.items.filter(i => i.status === "scheduled").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return (
    <Section title="Sending" more={{ href: "/auto-apply", label: "Auto Apply settings" }}>
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="font-medium">Auto Apply is {status === "active" ? "on" : status === "paused" ? "paused" : "off"}</p>
          <p className="text-sm text-muted-foreground">
            {next.length ? `${next.length} email${next.length > 1 ? "s" : ""} waiting` : "No emails waiting"}
            {data.rule.note ? ` · ${data.rule.note}` : ""}
          </p>
        </div>
        {status === "active" && (
          <Button variant="outline" className="h-11" disabled={pause.isPending} onClick={() => pause.mutate()}>
            Pause
          </Button>
        )}
        {status === "paused" && (
          <Button className="h-11" disabled={resume.isPending} onClick={() => resume.mutate()}>
            Resume
          </Button>
        )}
      </div>
      {!!data.counts.asking && (
        <Row href="/auto-apply" title={`${data.counts.asking} waiting for your yes`} detail="Check the address, then it goes" />
      )}
      {next.slice(0, 3).map(item => (
        <Row key={item.id} href={`/applications/${item.applicationId}`} title={item.title} detail={`${item.company} · ${when(item.scheduledAt)}${item.test ? " · test, to you" : ""}`} />
      ))}
    </Section>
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
  const waiting = needsAttention(apps);
  const loading = applications.isLoading || resumes.isLoading || jobs.isLoading;
  const steps = loading
    ? []
    : [
        { done: !!resumes.data?.length, href: "/cv", title: "Add your CV", detail: "Upload one or write it here." },
        { done: !!jobs.data?.hasProfile, href: "/profile", title: "Check your job preferences", detail: "Roles, cities and experience, read from your CV." },
        { done: apps.length > 0, href: "/jobs", title: "Prepare your first application", detail: "Open a job and choose Prepare." },
      ];
  const todo = steps.filter(s => !s.done);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-4">
      <div>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="font-display text-3xl">{user.name ? `Hi, ${user.name.split(" ")[0]}` : "Home"}</h1>
      </div>

      {loading && <Skeleton className="h-32 rounded-xl" />}
      {applications.isError && <p className="text-sm">Your applications didn't load. Refresh to try again.</p>}

      {todo.length > 0 && (
        <Section title="Get set up">
          {todo.map(step => (
            <Link key={step.href} href={step.href} className="flex min-h-16 items-center gap-3 px-4 py-3 text-foreground no-underline hover:bg-muted">
              <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{step.title}</span>
                <span className="block text-sm text-muted-foreground">{step.detail}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </Section>
      )}

      {waiting.length > 0 && (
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
      )}

      <AutoApply />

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
  );
}
