/**
 * The workspace itself, with its own navigation working, filled with made-up data.
 * Built from the app's pieces where they exist, so it changes when they do.
 */
import { lazy, Suspense, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Briefcase, FileText, Home, Mic, Send } from "lucide-react";
import { MatchChecks, Chip, skillSummary } from "@/components/jobs/parts";
import { useIsMobile } from "@/shared/hooks/useMobile";
import type { JobMatch } from "@shared/jobs";
import Brand from "@/shared/ui/Brand";
import { InterviewDemo, TrackerDemo } from "./demos";

// The CV sheet brings the export templates with it, so it loads when its tab is opened.
const SampleSheet = lazy(() => import("./SampleSheet"));

const JOBS: { title: string; place: string; listed: string; about: string; match: JobMatch }[] = [
  {
    title: "Junior frontend developer",
    place: "Example company, Bengaluru",
    listed: "Hybrid, posted 2 days ago",
    about: "Build and maintain pages for a booking product with two other developers. You will work in React and write the SQL behind your own screens.",
    match: {
      checks: [
        { label: "Location", status: "meets", detail: "In Bengaluru" },
        { label: "Work mode", status: "meets", detail: "Listed as hybrid" },
        { label: "Experience", status: "differs", detail: "Asks for 2+ years, you have 1" },
      ],
      matched: ["JavaScript", "React", "SQL"],
      missing: ["Docker"],
    },
  },
  {
    title: "Graduate web engineer",
    place: "Sample labs, Pune",
    listed: "On-site, posted yesterday",
    about: "A first job for graduates. Six weeks of training, then small features on the public website, reviewed by a senior engineer.",
    match: {
      checks: [
        { label: "Location", status: "differs", detail: "In Pune, not one of your cities" },
        { label: "Work mode", status: "meets", detail: "Listed as on-site" },
        { label: "Experience", status: "meets", detail: "Open to freshers" },
      ],
      matched: ["JavaScript", "HTML", "CSS"],
      missing: ["TypeScript"],
    },
  },
  {
    title: "Support engineer",
    place: "Demo systems, remote",
    listed: "Remote, posted 5 days ago",
    about: "Answer technical questions from customers, find the cause in logs and databases, and write up what you learn for the team.",
    match: {
      checks: [
        { label: "Location", status: "meets", detail: "Remote in India" },
        { label: "Work mode", status: "meets", detail: "Listed as remote" },
        { label: "Experience", status: "unknown", detail: "The listing doesn't say" },
      ],
      matched: ["SQL"],
      missing: ["Linux", "Networking"],
    },
  },
];

const title = "text-xl font-semibold tracking-tight";

function JobsView() {
  const [chosen, setChosen] = useState(0);
  const job = JOBS[chosen];
  return (
    <div className="grid h-full md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)]">
      <ul className="list-none border-b border-border p-2 md:border-b-0 md:border-r" aria-label="Example jobs">
        {JOBS.map((item, i) => (
          <li key={item.title}>
            <button
              type="button"
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
              className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors md:py-3 ${i === chosen ? "bg-accent-soft" : "hover:bg-muted"}`}
            >
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="block text-sm text-muted-foreground">{item.place}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="p-4 md:p-6" aria-live="polite">
        <p className={title}>{job.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{job.place}. {job.listed}</p>
        <p className="mt-5 text-sm font-semibold">{skillSummary(job.match)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {job.match.matched.map(skill => <Chip key={skill} tone="have">{skill}</Chip>)}
          {job.match.missing.map(skill => <Chip key={skill} tone="missing">{skill}</Chip>)}
        </div>
        <div className="mt-5 border-t border-border pt-5">
          <MatchChecks match={job.match} />
        </div>
        <div className="mt-5 border-t border-border pt-5">
          <p className="text-sm font-semibold">About the job</p>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">{job.about}</p>
        </div>
      </div>
    </div>
  );
}

function HomeView() {
  return (
    <div className="p-4 md:p-6">
      <p className={title}>Next, get ready for Tuesday</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Your interview for Frontend developer at Example company is at 11:00. You have not practised for it yet.
      </p>
      <div className="mt-6 grid gap-x-8 gap-y-6 border-t border-border pt-5 lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div>
          <p className="text-sm font-semibold">Applications</p>
          <div className="mt-3"><TrackerDemo /></div>
        </div>
        <div>
          <p className="text-sm font-semibold">Your profile</p>
          <p className="mt-3 text-sm text-muted-foreground">JavaScript, React, SQL and 3 more skills. Used for matching, your CV and the assistant.</p>
        </div>
      </div>
    </div>
  );
}

const VIEWS = [
  { id: "home", label: "Home", icon: Home, view: <HomeView /> },
  { id: "jobs", label: "Find Jobs", icon: Briefcase, view: <JobsView /> },
  { id: "applications", label: "Applied", icon: Send, view: <div className="p-4 md:p-6"><p className={title}>Applications</p><div className="mt-5"><TrackerDemo /></div></div> },
  {
    id: "cv",
    label: "My CV",
    icon: FileText,
    view: (
      <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Opening the CV…</p>}>
        <SampleSheet />
      </Suspense>
    ),
  },
  { id: "interview", label: "Interview", icon: Mic, view: <div className="max-w-2xl p-4 md:p-6"><p className={`${title} mb-5`}>Interview practice</p><InterviewDemo /></div> },
];

export default function ProductView() {
  const phone = useIsMobile();
  return (
    <figure className="m-0">
      <Tabs.Root
        defaultValue="jobs"
        orientation={phone ? "horizontal" : "vertical"}
        className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-stage md:grid md:h-[29rem] md:grid-cols-[11.5rem_minmax(0,1fr)]"
      >
        {/* A column beside the page on a computer, a bar beneath it on a phone: as in the app. */}
        <div className="order-2 border-t border-border bg-sidebar md:order-1 md:border-r md:border-t-0 md:p-3">
          <div className="hidden px-3 pb-4 pt-2 md:block" aria-hidden><Brand /></div>
          <Tabs.List aria-label="Parts of HexaCV" className="grid grid-cols-5 md:grid-cols-1 md:gap-1">
            {VIEWS.map(({ id, label, icon: Icon }) => (
              <Tabs.Trigger
                key={id}
                value={id}
                className="group flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground data-[state=active]:font-semibold data-[state=active]:text-primary md:min-h-11 md:flex-row md:justify-start md:gap-2.5 md:rounded-lg md:px-3 md:text-sm md:data-[state=active]:bg-sidebar-accent md:data-[state=active]:text-foreground"
              >
                <Icon className="size-5 group-data-[state=active]:text-primary md:size-4" aria-hidden />
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>
        {VIEWS.map(({ id, view }) => (
          <Tabs.Content key={id} value={id} className="order-1 min-h-[27rem] min-w-0 md:order-2 md:h-full md:min-h-0 md:overflow-hidden">
            {view}
          </Tabs.Content>
        ))}
      </Tabs.Root>
      <figcaption className="mt-4 text-center text-sm text-muted-foreground">
        The HexaCV workspace with example data. Not real people, jobs or employers.
      </figcaption>
    </figure>
  );
}
