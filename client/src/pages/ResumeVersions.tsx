/** Saved versions of a resume: compare, restore, copy for a job, and what to improve. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { hint } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Section } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { adviseResume } from "@shared/resumeAdvice";
import { diffResumes } from "@shared/resumeDiff";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

export default function ResumeVersions() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [chosen, setChosen] = useState("");
  const [against, setAgainst] = useState("");
  const [name, setName] = useState("");
  const resumes = trpc.resume.list.useQuery(undefined, { enabled: !!user });
  const resume = resumes.data?.find(r => r.id === chosen) ?? resumes.data?.[0];
  const history = trpc.resume.getHistory.useQuery({ resumeId: resume?.id ?? "" }, { enabled: !!resume });
  const onError = (error: { message: string }) => toast.error(error.message);
  const restore = trpc.resume.restoreVersion.useMutation({
    onSuccess: () => {
      toast.success("Version restored. What you had is kept in the list.");
      return utils.resume.invalidate();
    },
    onError,
  });
  const copy = trpc.resume.duplicate.useMutation({
    onSuccess: made => {
      setName("");
      toast.success("Copy made.");
      if (made) setChosen(made.id);
      return utils.resume.list.invalidate();
    },
    onError,
  });

  const others = [
    ...(history.data ?? []).map(v => ({ id: v.id, label: `Version ${v.version}, ${new Date(v.createdAt).toLocaleString("en-IN")}`, content: v.content })),
    ...(resumes.data ?? []).filter(r => r.id !== resume?.id).map(r => ({ id: r.id, label: r.title, content: r.content })),
  ];
  const other = others.find(o => o.id === against);
  const changes = resume && other ? diffResumes(other.content, resume.content) : [];

  const advice = resume ? adviseResume(resume.content) : [];

  return (
    <Page title="Versions and comparison" intro="Keep a CV for each job, see what changed and go back when you need to.">
      {resumes.isLoading && <Skeleton className="h-64" />}
      {resumes.isError && <p role="alert" className="text-sm">Your CVs didn't load. Refresh to try again.</p>}
      {resumes.data && !resumes.data.length && (
        <div className="border-y border-border py-8">
          <h2 className="type-title">No CV saved yet</h2>
          <p className="mt-1 text-muted-foreground">Versions appear once you have a CV and change it.</p>
          <Button asChild className="mt-4"><Link href="/cv">Add one in My CV</Link></Button>
        </div>
      )}
      {resume && (
        <>
          <Section title="Which CV" note="Make a copy before you change it for one job.">
            <div className="space-y-5">
              <label className="block space-y-2 text-sm font-medium">
                <span className="block">CV</span>
                <select className={`${selectClass} w-full`} value={resume.id} onChange={e => { setChosen(e.target.value); setAgainst(""); }}>
                  {resumes.data!.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
                </select>
              </label>
              <form
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={e => {
                  e.preventDefault();
                  if (name.trim()) copy.mutate({ id: resume.id, title: name.trim() });
                }}
              >
                <label className="block flex-1 space-y-2 text-sm font-medium">
                  <span className="block">Name for the copy</span>
                  <Input maxLength={200} placeholder="Acme, frontend" value={name} onChange={e => setName(e.target.value)} />
                </label>
                <Button type="submit" disabled={!name.trim()} loading={copy.isPending}>Make a copy</Button>
              </form>
            </div>
          </Section>

          <Section title="Compare" note="Every saved change is kept as a version.">
            <label className="block space-y-2 text-sm font-medium">
              <span className="block">Compare it with</span>
              <select className={`${selectClass} w-full`} value={against} onChange={e => setAgainst(e.target.value)}>
                <option value="">Choose a version or another CV</option>
                {others.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
            {other && !changes.length && <p className="mt-5 text-sm">The text is the same in both.</p>}
            {changes.map(d => (
              <div key={d.section} className="mt-6">
                <h3 className="font-semibold first-letter:uppercase">{d.section}</h3>
                <div className="mt-2 grid gap-3 text-sm lg:grid-cols-2">
                  <Lines title={`Only in ${other!.label}`} mark="−" lines={d.removed} className="bg-muted text-muted-foreground" />
                  <Lines title="Only in this CV" mark="+" lines={d.added} className="bg-success-soft" />
                </div>
              </div>
            ))}
            {other && history.data?.some(v => v.id === other.id) && (
              <Button variant="outline" className="mt-5" loading={restore.isPending} onClick={() => restore.mutate({ resumeId: resume.id, versionId: other.id })}>
                Restore this version
              </Button>
            )}
            {history.data && !history.data.length && <p className={`mt-4 ${hint}`}>Versions appear here each time you save changes.</p>}
          </Section>

          <Section title="What to improve" note={<>For suggestions against a job, use <Link href="/dashboard/optimizer" className="underline">the optimizer</Link>.</>}>
            {advice.length ? (
              <ul className="list-none divide-y divide-border border-y border-border">
                {advice.map((a, i) => (
                  <li key={i} className="gap-4 py-3 text-sm sm:grid sm:grid-cols-[8rem_minmax(0,1fr)]">
                    <span className="font-medium">{a.section}</span>
                    <span className="block">{a.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm">Nothing stands out.</p>
            )}
          </Section>
        </>
      )}
    </Page>
  );
}

/** One side of a change. The sign and heading say which side, so colour isn't needed. */
function Lines({ title, mark, lines, className }: { title: string; mark: string; lines: string[]; className: string }) {
  return (
    <div className={`rounded-lg px-4 py-3 ${className}`}>
      <p className="font-medium text-foreground">{title}</p>
      {lines.length ? (
        <ul className="mt-1.5 list-none space-y-1.5">
          {lines.map((line, i) => (
            <li key={i} className="grid grid-cols-[1rem_minmax(0,1fr)] break-words"><span aria-hidden>{mark}</span>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5">Nothing</p>
      )}
    </div>
  );
}
