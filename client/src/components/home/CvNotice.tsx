/** What Home asks about the CV, one thing at a time: use the new one, update the old ones, or anything new to add. */
import { onError } from "@/components/automation/ItemActions";
import { useUseCv } from "@/components/UseCv";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SKILL_NAMES } from "@shared/skills";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type State = RouterOutputs["cv"]["state"];
type Ask = { kind: "offer" | "update" | "news"; state: State };

/** The one question to ask now, or null. */
export function useCvNotice(): Ask | null {
  const { user } = useAuth();
  const state = trpc.cv.state.useQuery(undefined, { enabled: !!user }).data;
  if (!state) return null;
  const kind = state.offer ? "offer" : state.remind ? "update" : state.askNews ? "news" : null;
  return kind && { kind, state };
}

const card = "shrink-0 rounded-2xl bg-primary-soft px-4 py-3 text-sm text-primary-dark";
const pill = "h-10 rounded-full";

export default function CvNotice({ ask: { kind, state } }: { ask: Ask }) {
  const utils = trpc.useUtils();
  const use = useUseCv();
  const keep = trpc.cv.keep.useMutation({ onSuccess: () => utils.cv.state.invalidate(), onError });
  if (kind === "news") return <News cvId={state.current!.id} />;
  const offer = kind === "offer";
  const n = state.outdated;
  return (
    <section aria-label="Your CV" className={`${card} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`}>
      <p className="min-w-0 flex-1 basis-56">
        <b className="font-semibold">{offer ? <>Use your CV “{state.offer!.title}”?</> : `Your CV changed. Update ${n} unsent ${n === 1 ? "application" : "applications"}?`}</b>{" "}
        {offer && (state.current!.sample ? "Now it's the sample CV. " : "Unsent applications switch to it. ")}
        Sent ones stay as they are.
      </p>
      <div className="flex gap-2">
        <Button size="sm" className={pill} loading={use.isPending} onClick={() => use.mutate({ resumeId: offer ? state.offer!.id : state.current!.id })}>
          {offer ? "Use this CV" : "Update them"}
        </Button>
        {/* A sample can't go to an employer, so there is nothing to keep. */}
        {!state.current!.sample && (
          <Button size="sm" variant="ghost" className={pill} disabled={keep.isPending || use.isPending} onClick={() => keep.mutate()}>Not now</Button>
        )}
      </div>
    </section>
  );
}

type Kind = "skill" | "course" | "pay";

/** "Anything new?" Typed facts only: nothing is added that the person didn't write. */
function News({ cvId }: { cvId: string }) {
  const utils = trpc.useUtils();
  const [open, setOpen] = useState<Kind | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const set = (id: string) => (e: { target: { value: string } }) => setValues(now => ({ ...now, [id]: e.target.value }));
  const value = (id: string) => (values[id] ?? "").trim();
  const news = trpc.cv.news.useMutation({
    onSuccess: async ({ added }, sent) => {
      if (sent.skills || sent.course) toast.success(added ? "Added to your CV." : "That's already on your CV.");
      await Promise.all([utils.cv.invalidate(), utils.resume.invalidate(), utils.profile.invalidate(), utils.automation.invalidate(), utils.jobs.invalidate()]);
    },
    onError,
  });
  const pay = trpc.cloudApply.details.useMutation({
    onSuccess: async () => {
      toast.success("Pay saved. Forms and emails use it from now on.");
      await utils.cloudApply.invalidate();
      news.mutate({});
    },
    onError,
  });
  const busy = news.isPending || pay.isPending;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (open === "skill") {
      const skills = value("skill").split(",").map(s => s.trim().slice(0, 40)).filter(Boolean).slice(0, 10);
      if (skills.length) news.mutate({ skills });
    } else if (open === "course") news.mutate({ course: { name: value("course"), issuer: value("issuer"), date: value("date") } });
    else if (open === "pay") {
      const details = { ...(value("current") && { currentCtc: value("current") }), ...(value("expected") && { expectedCtc: value("expected") }) };
      if (Object.keys(details).length) pay.mutate({ details });
    }
  };
  const field = "h-11 min-w-0 flex-1 basis-40 bg-card text-foreground";
  return (
    <section aria-label="Anything new?" className={card}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="font-semibold">Anything new for your CV?</p>
        <div className="flex flex-wrap gap-1.5">
          {(["skill", "course", "pay"] as const).map(kind => (
            <Button key={kind} size="sm" variant={open === kind ? "default" : "outline"} className={`${pill} capitalize`} aria-expanded={open === kind} onClick={() => setOpen(open === kind ? null : kind)}>
              {kind}
            </Button>
          ))}
          <Button asChild size="sm" variant="outline" className={pill}><Link href={`/dashboard/builder/edit?id=${cvId}`}>Job</Link></Button>
          <Button size="sm" variant="ghost" className={pill} disabled={busy} onClick={() => news.mutate({})}>No</Button>
        </div>
      </div>
      {open && (
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={submit}>
          {open === "skill" && (
            <>
              <Input key="skill" autoFocus required aria-label="New skill" list="news-skills" maxLength={200} placeholder="New skill, or several with commas" className={field} value={values.skill ?? ""} onChange={set("skill")} />
              <datalist id="news-skills">{SKILL_NAMES.map(name => <option key={name} value={name} />)}</datalist>
            </>
          )}
          {open === "course" && (
            <>
              <Input key="course" autoFocus required minLength={2} aria-label="Course or certificate" maxLength={120} placeholder="Course or certificate" className={field} value={values.course ?? ""} onChange={set("course")} />
              <Input aria-label="Who gave it" maxLength={120} placeholder="Who gave it" className={field} value={values.issuer ?? ""} onChange={set("issuer")} />
              <Input aria-label="Year" maxLength={20} placeholder="Year" className="h-11 w-24 bg-card text-foreground" value={values.date ?? ""} onChange={set("date")} />
            </>
          )}
          {open === "pay" && (
            <>
              <Input key="pay" autoFocus aria-label="Pay now, a year" maxLength={60} placeholder="Pay now, a year" className={field} value={values.current ?? ""} onChange={set("current")} />
              <Input aria-label="Pay you want, a year" maxLength={60} placeholder="Pay you want, a year" className={field} value={values.expected ?? ""} onChange={set("expected")} />
            </>
          )}
          <Button type="submit" className="h-11" loading={busy}>{open === "pay" ? "Save" : "Add"}</Button>
        </form>
      )}
    </section>
  );
}
