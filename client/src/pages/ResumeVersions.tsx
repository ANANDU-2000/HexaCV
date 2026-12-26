/** Saved versions of a resume: compare, restore, copy for a job, and what to improve. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { hint, panel } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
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

  return (
    <Page title="Resume versions" intro="Keep a version for each job, see what changed and go back when you need to.">
      {resumes.data && !resumes.data.length && (
        <p className={`${panel} ${hint}`}>No saved resumes yet. <Link href="/cv" className="underline">Add one in CV Studio.</Link></p>
      )}
      {resume && (
        <>
          <section className={panel}>
            <label className={`flex flex-col gap-1 ${hint}`}>
              Resume
              <select className={selectClass} value={resume.id} onChange={e => { setChosen(e.target.value); setAgainst(""); }}>
                {resumes.data!.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
            </label>
            <form
              className="mt-3 flex flex-col gap-2 sm:flex-row"
              onSubmit={e => {
                e.preventDefault();
                if (name.trim()) copy.mutate({ id: resume.id, title: name.trim() });
              }}
            >
              <Input aria-label="Name for the copy" className="h-11" maxLength={200} placeholder="Name a copy, such as Acme frontend" value={name} onChange={e => setName(e.target.value)} />
              <Button type="submit" className="h-11" disabled={!name.trim() || copy.isPending}>Make a copy</Button>
            </form>
          </section>

          <section className={panel}>
            <h2 className="font-display text-xl">Compare</h2>
            <label className={`mt-2 flex flex-col gap-1 ${hint}`}>
              Compare it with
              <select className={selectClass} value={against} onChange={e => setAgainst(e.target.value)}>
                <option value="">Choose a version or resume</option>
                {others.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
            {other && !changes.length && <p className={`mt-3 ${hint}`}>The text is the same.</p>}
            {changes.map(d => (
              <div key={d.section} className="mt-3 text-sm">
                <h3 className="font-semibold capitalize">{d.section}</h3>
                {d.removed.map((line, i) => <p key={`r${i}`} className="mt-1 break-words text-muted-foreground line-through">{line}</p>)}
                {d.added.map((line, i) => <p key={`a${i}`} className="mt-1 break-words text-primary">+ {line}</p>)}
              </div>
            ))}
            {other && history.data?.some(v => v.id === other.id) && (
              <Button variant="outline" className="mt-3 h-11" disabled={restore.isPending} onClick={() => restore.mutate({ resumeId: resume.id, versionId: other.id })}>
                Restore this version
              </Button>
            )}
            {history.data && !history.data.length && <p className={`mt-3 ${hint}`}>Versions appear here each time you save changes.</p>}
          </section>

          <section className={panel}>
            <h2 className="font-display text-xl">What to improve</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {adviseResume(resume.content).map((a, i) => (
                <li key={i}><span className="font-medium">{a.section}.</span> {a.message}</li>
              ))}
            </ul>
            {!adviseResume(resume.content).length && <p className={`mt-2 ${hint}`}>Nothing stands out.</p>}
            <p className={`mt-3 ${hint}`}>For AI suggestions against a job, use <Link href="/dashboard/optimizer" className="underline">the optimizer</Link>.</p>
          </section>
        </>
      )}
    </Page>
  );
}
