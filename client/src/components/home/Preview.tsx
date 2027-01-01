/** One application up close: how far it has got, the CV and email it uses, and what can be done with it. */
import CvPages from "@/components/CvPages";
import { ApplicationPdf } from "@/components/CvPdf";
import type { Line } from "@/components/home/Log";
import { AppActions, AppNotes } from "@/components/home/AppRow";
import { SendActions, SendNotes, SendWhy } from "@/components/automation/SendRow";
import { shortCompany, shortPlace, whenParts } from "@/lib/agentHome";
import { stepsOf } from "@/lib/desk";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { CompanyTile } from "@/shared/ui/Logo";
import { Skeleton } from "@/shared/ui/skeleton";
import { applyChanges } from "@shared/applications";
import { layoutCv, PdfError } from "@shared/cvPdf";
import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "wouter";

type View = RouterOutputs["applications"]["get"];
type Tab = "cv" | "email" | "answers" | "why";

function usePage(view?: View) {
  return useMemo(() => {
    if (!view) return null;
    const { application: app, skills } = view;
    try {
      const layout = layoutCv(applyChanges(app.sections, app.changes, skills.matched), app.templateId);
      // Skills are only put in another order, so they aren't marked as new words.
      const fresh = app.changes
        .filter(c => c.accepted && c.kind !== "skills")
        .flatMap(c => c.after.filter((line, i) => !c.own?.includes(i) && !c.before.includes(line)));
      return { layout, fresh };
    } catch (error) {
      if (!(error instanceof PdfError)) throw error;
      return null;
    }
  }, [view]);
}

export default function Preview({ line, rule, now }: { line: Line; rule: RouterOutputs["automation"]["overview"]["rule"]; now: Date }) {
  const { item, app, hand } = line;
  const about = item ? line.about : app;
  const id = item?.applicationId ?? app?.id;
  const query = trpc.applications.get.useQuery({ id: id ?? "" }, { enabled: !!id, staleTime: 60_000 });
  const page = usePage(query.data);
  const [tab, setTab] = useState<Tab>("cv");
  const saved = query.data?.application;
  const [time, day] = item ? whenParts(item.sentAt ?? item.scheduledAt, rule.timezone, now) : ["", ""];
  const steps = hand ? [] : stepsOf({ item, app: about, when: day === "Today" ? time : `${day} ${time}` });

  const tabs: [Tab, string][] = hand
    ? []
    : [["cv", "CV"], ...(saved?.email ? [["email", "Email"] as [Tab, string]] : []), ...(saved?.answers.length ? [["answers", "Answers"] as [Tab, string]] : []), ...(item ? [["why", "Why this job"] as [Tab, string]] : [])];
  const shown = tabs.some(([t]) => t === tab) ? tab : "cv";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 pb-2 pt-3">
        <CompanyTile name={line.company} domain={line.domain} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold leading-tight">{line.title}</h3>
          <p className="truncate text-sm text-muted-foreground">{[shortCompany(line.company), shortPlace(line.location)].filter(Boolean).join(", ")}</p>
        </div>
        {id && <Link href={`/applications/${id}`} className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-primary">Open</Link>}
      </div>

      {steps.length > 0 && (
        <ol className="grid auto-cols-fr grid-flow-col px-4 pb-2">
          {steps.map((step, i) => (
            <li key={i} className={cn("pv-step relative grid justify-items-center gap-1 text-center text-xs", step.state === "later" ? "text-muted-foreground" : "font-semibold", step.state === "done" && "is-done")}>
              <span className={cn("z-10 grid size-5 place-items-center rounded-full", step.state === "done" ? "bg-loud text-white" : step.state === "now" ? "bg-sun text-coal" : "border border-border bg-card")}>
                {step.state === "done" ? <Check className="size-3" strokeWidth={3.5} aria-hidden /> : step.state === "now" ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
              </span>
              {step.label}
              <span className="sr-only">{step.state === "done" ? "done" : step.state === "now" ? "now" : "not yet"}</span>
            </li>
          ))}
        </ol>
      )}

      {tabs.length > 0 && (
        <div className="flex items-center gap-1 border-b border-border px-3">
          {tabs.map(([t, label]) => (
            <button key={t} type="button" aria-pressed={shown === t} onClick={() => setTab(t)} className={cn("-mb-px min-h-11 border-b-2 px-2 text-sm font-semibold", shown === t ? "border-primary" : "border-transparent text-muted-foreground")}>{label}</button>
          ))}
          {id && <span className="ml-auto"><ApplicationPdf id={id} small /></span>}
        </div>
      )}

      <div key={`${line.id}-${shown}`} className="pv-body min-h-0 flex-1 overflow-y-auto overscroll-contain bg-muted/50 p-3 text-sm">
        {hand ? (
          <div className="space-y-2">
            <p>This one takes applications on its own site. HexaCV prepares the CV; you press submit.</p>
            {hand.reasons.slice(0, 4).map(reason => <p key={reason} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{reason}</p>)}
          </div>
        ) : shown === "why" && item ? (
          <SendWhy item={item} about={line.about} />
        ) : query.isError ? (
          <p>This one didn't load. <button type="button" className="min-h-11 font-semibold underline" onClick={() => void query.refetch()}>Try again</button></p>
        ) : !saved ? (
          <Skeleton className="aspect-[1/1.3] w-full" />
        ) : shown === "email" && saved.email ? (
          <div className="space-y-3">
            <p className="font-semibold">{saved.email.subject}</p>
            <p className="whitespace-pre-wrap break-words leading-relaxed">{saved.email.body}</p>
          </div>
        ) : shown === "answers" ? (
          <dl className="space-y-3">
            {saved.answers.map(a => <div key={a.question}><dt className="font-semibold">{a.question}</dt><dd className="whitespace-pre-wrap">{a.answer}</dd></div>)}
          </dl>
        ) : page ? (
          <>
            {page.fresh.length > 0 && <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><span className="h-3 w-5 rounded-sm bg-[#bff0d0]" aria-hidden /> Reworded for this job</p>}
            <CvPages layout={page.layout} flat fresh={page.fresh} />
          </>
        ) : (
          <p>Open this one to see its CV.</p>
        )}
      </div>

      <div className="space-y-2 border-t border-border p-3 text-sm empty:hidden">
        {item && <><SendNotes item={item} /><SendActions key={item.id} item={item} rule={rule} /></>}
        {app && <><AppNotes app={app} /><AppActions app={app} kind={line.kind} /></>}
        {hand && (
          <div className="flex flex-wrap gap-2">
            <Button asChild className="h-11"><Link href={hand.jobId ? `/jobs/${hand.jobId}` : `/apply/new?post=${hand.postId}`}>Prepare my CV</Link></Button>
            {hand.applyUrl && <Button asChild variant="outline" className="h-11"><a href={hand.applyUrl} target="_blank" rel="noopener noreferrer">Open their site</a></Button>}
          </div>
        )}
      </div>
    </div>
  );
}
