/** The signed-in home: what is waiting, where applications stand, and jobs worth a look. */
import { useAuth } from "@/_core/hooks/useAuth";
import { SignInPrompt, listedWhen, skillSummary } from "@/components/jobs/parts";
import { followUpDue, needsAttention, type Attention } from "@/lib/today";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { STATUS_LABEL, type ApplicationStatus } from "@shared/applications";
import { ChevronRight, CircleDashed } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

const PIPELINE: ApplicationStatus[] = ["draft", "ready", "applied", "interview", "offer"];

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
    document.title = "Today | HexaCV";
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
            <Link href="/cv">Open CV Studio</Link>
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
        { done: !!jobs.data?.hasProfile, href: "/profile", title: "Add your skills and cities", detail: "Jobs are compared with these." },
        { done: apps.length > 0, href: "/jobs", title: "Prepare your first application", detail: "Open a job and choose Prepare." },
      ];
  const todo = steps.filter(s => !s.done);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-4">
      <div>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="font-display text-3xl">{user.name ? `Hi, ${user.name.split(" ")[0]}` : "Today"}</h1>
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

      {apps.length > 0 && (
        <section>
          <h2 className="font-display text-xl">Where things stand</h2>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {PIPELINE.map(status => (
              <Link
                key={status}
                href={`/applications?status=${status}`}
                className="rounded-xl border border-border bg-card p-3 text-foreground no-underline hover:border-primary/40"
              >
                <span className="block font-display text-2xl">{apps.filter(a => a.status === status).length}</span>
                <span className="block text-xs text-muted-foreground">{STATUS_LABEL[status]}</span>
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
