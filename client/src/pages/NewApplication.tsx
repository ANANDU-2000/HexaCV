/**
 * Start an application. From a listed job or a hiring post there is nothing to
 * ask: it starts from the main CV and goes straight to preparing. Otherwise,
 * describe the job here.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt, selectClass } from "@/components/jobs/parts";
import { Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Textarea } from "@/shared/ui/textarea";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link, useLocation, useSearch } from "wouter";

const EMPTY_JOB = { title: "", company: "", location: "", applyUrl: "", description: "" };

export default function NewApplication() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const query = new URLSearchParams(useSearch());
  const jobId = query.get("job") ?? "";
  const postId = query.get("post") ?? "";
  const presetUrl = query.get("url") ?? "";
  const presetTitle = query.get("title") ?? "";
  const posts = trpc.hiring.list.useQuery(undefined, { enabled: !!user && !!postId });
  const post = posts.data?.find(p => p.id === postId);
  const listed = trpc.jobs.get.useQuery({ id: jobId }, { enabled: !!jobId, retry: false });
  const resumes = trpc.resume.list.useQuery(undefined, { enabled: !!user });
  const utils = trpc.useUtils();
  const [resumeId, setResumeId] = useState("");
  const [job, setJob] = useState(() => ({
    ...EMPTY_JOB,
    ...(presetUrl && /^https:\/\//i.test(presetUrl) ? { applyUrl: presetUrl.slice(0, 2000) } : {}),
    ...(presetTitle ? { title: presetTitle.slice(0, 150) } : {}),
  }));

  const create = trpc.applications.create.useMutation({
    onSuccess: async ({ id }) => {
      await utils.applications.list.invalidate();
      setLocation(`/applications/${id}?prepare=1`, { replace: true });
    },
    onError: error => {
      // Field checks come back as a list; show the first message of it.
      const message = error.data?.code === "BAD_REQUEST" ? error.message.match(/"message":\s*"([^"]+)"/)?.[1] : null;
      toast.error(message ?? error.message);
    },
  });

  useEffect(() => {
    document.title = "New application | HexaCV";
  }, []);
  const existing = listed.data?.applicationId;
  useEffect(() => {
    if (existing) setLocation(`/applications/${existing}`, { replace: true });
  }, [existing]);

  const fromListing = !!jobId || !!postId;
  const started = useRef(false);
  const ready = !!user && !!resumes.data?.length && (jobId ? !!listed.data && !existing : !!postId && !!post);
  const start = () => create.mutate(jobId ? { jobId } : { postId });
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    start();
  }, [ready]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ ...(resumeId && { resumeId }), job });
  };
  const field = (key: keyof typeof EMPTY_JOB) => ({
    id: `job-${key}`,
    value: job[key],
    onChange: (e: { target: { value: string } }) => setJob(current => ({ ...current, [key]: e.target.value })),
  });

  return (
    <DashboardLayout>
      <div className="max-w-2xl">
        <Link
          href={jobId ? `/jobs/${jobId}` : postId ? "/jobs/add" : "/applications"}
          className="inline-flex h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <h1 className="font-display text-3xl">Prepare an application</h1>

        {!user && (
          <div className="mt-5">
            <SignInPrompt title="Prepare this application" body="Log in to tailor your resume and track it." />
          </div>
        )}
        {user && (resumes.isLoading || (jobId && listed.isLoading)) && <Skeleton className="mt-5 h-48 rounded-xl" />}
        {listed.isError && <p className="mt-5 text-sm">{listed.error.message}</p>}
        {postId && posts.data && !post && <p className="mt-5 text-sm">That hiring post was deleted.</p>}

        {user && resumes.data?.length === 0 && (
          <div className="mt-5 rounded-xl border border-border bg-card p-6 text-center">
            <p className="font-display text-lg">Add your resume first</p>
            <p className="mt-1 text-sm text-muted-foreground">Upload or write one, then come back here.</p>
            <Button asChild className="mt-4 h-11">
              <Link href="/cv">Add your CV</Link>
            </Button>
          </div>
        )}

        {user && !!resumes.data?.length && fromListing && (
          <div className="mt-5 rounded-xl border border-border bg-card p-4">
            {create.isError ? (
              <Button className="h-12 w-full" onClick={start}>
                Try again
              </Button>
            ) : (
              <p className="flex items-center gap-2 text-sm" role="status">
                <Loader2 className="h-4 w-4 animate-spin" /> Starting your application
              </p>
            )}
          </div>
        )}

        {user && !!resumes.data?.length && !fromListing && (
          <form onSubmit={submit} className="mt-5 space-y-4 rounded-xl border border-border bg-card p-4">
            {resumes.data.length > 1 && (
              <label className="flex flex-col gap-1 text-sm font-medium">
                CV to start from
                <select className={selectClass} value={resumeId} onChange={e => setResumeId(e.target.value)}>
                  <option value="">Your main CV</option>
                  {resumes.data.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.title || "Untitled CV"}
                    </option>
                  ))}
                </select>
              </label>
            )}
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Job title
                  <Input {...field("title")} required minLength={2} maxLength={150} className="h-11" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Company
                  <Input {...field("company")} required maxLength={100} className="h-11" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Location
                  <Input {...field("location")} maxLength={150} className="h-11" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Link to the application page
                  <Input {...field("applyUrl")} type="url" placeholder="https://" maxLength={2000} className="h-11" />
                </label>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Job description
                  <Textarea {...field("description")} rows={8} maxLength={20000} />
                  <span className="text-xs font-normal text-muted-foreground">
                    Paste it from the listing. The AI draft needs it.
                  </span>
                </label>

            <Button type="submit" className="h-12 w-full" disabled={create.isPending}>
              {create.isPending ? "Starting…" : "Prepare and apply"}
            </Button>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
