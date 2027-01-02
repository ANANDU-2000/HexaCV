/** An application with no email in line: a form, a job applied to by hand, or one that has had an answer. */
import type { FormRow } from "@/components/home/useForms";
import { Pill, RowShell, type RowProps } from "@/components/automation/SendRow";
import { onError } from "@/components/automation/ItemActions";
import { shortCompany, shortPlace, whenParts } from "@/lib/agentHome";
import { nextStep, type Attention } from "@/lib/today";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { STATUS_LABEL, type ApplicationStatus, type ApplicationSummary } from "@shared/applications";
import { companyDomain } from "@shared/brand";
import { Ban, Check, Hand, MailSearch, MessageCircle } from "lucide-react";
import { Link } from "wouter";

const ASK: Record<Attention["kind"], string> = { interview: "Interview", "follow-up": "Follow up", ready: "Your turn", draft: "Finish it" };

/** What a form Hexa filled is waiting for. */
function formPill(form?: FormRow) {
  if (!form) return null;
  if (form.live) return <Pill tone="next">{form.live.submit ? "Sending" : "Filling"}</Pill>;
  if (form.status === "review") return <Pill tone="you" icon={Hand}>{form.questions ? "Answer it" : "Look, send"}</Pill>;
  if (form.status === "unconfirmed") return <Pill tone="you" icon={MailSearch}>Check mail</Pill>;
  return form.status === "handover" ? <Pill tone="you" icon={Hand}>Finish it</Pill> : null;
}

const isUnsent = (app: ApplicationSummary) => app.status === "draft" || app.status === "ready";

export default function AppRow({ app, kind, form, zone, now, ...row }: RowProps & { app: ApplicationSummary; form?: FormRow; kind?: Attention["kind"]; zone: string; now: Date }) {
  const [time, day] = whenParts(kind === "interview" && app.interviewAt ? app.interviewAt : (app.appliedAt ?? app.updatedAt), zone, now);
  const unsent = isUnsent(app);
  const closed = unsent || app.status === "rejected" || app.status === "withdrawn";
  const pill = (unsent && formPill(form)) || (kind ? (
    <Pill tone="you" icon={Hand}>{ASK[kind]}</Pill>
  ) : closed ? (
    <Pill tone="off" icon={Ban}>{unsent ? "Not sent" : "Closed"}</Pill>
  ) : app.status === "applied" ? (
    <Pill tone="done" icon={Check}>Sent</Pill>
  ) : (
    <Pill tone="done" icon={MessageCircle}>{STATUS_LABEL[app.status]}</Pill>
  ));
  return (
    <li className="relative">
      <RowShell
        {...row}
        company={app.company}
        domain={companyDomain({ company: app.company, email: app.delivery?.to })}
        site={null}
        siteLabel="Company site"
        title={app.title}
        detail={[shortCompany(app.company), shortPlace(app.location ?? null)].filter(Boolean).join(", ")}
        time={form?.live ? "Now" : time}
        day={form?.live ? undefined : day}
        pill={pill}
      />
    </li>
  );
}

export function AppNotes({ app }: { app: ApplicationSummary }) {
  const next = nextStep(app);
  return next ? <p>{next.text}.</p> : null;
}

export function AppActions({ app, kind }: { app: ApplicationSummary; kind?: Attention["kind"] }) {
  const utils = trpc.useUtils();
  const save = trpc.applications.save.useMutation({ onSuccess: () => utils.applications.invalidate(), onError });
  const mark = (label: string, status: ApplicationStatus) => (
    <Button variant="outline" className="h-11" disabled={save.isPending} onClick={() => save.mutate({ id: app.id, status })}>{label}</Button>
  );
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild className="h-11"><Link href={`/applications/${app.id}`}>{kind === "ready" || kind === "draft" ? "Open and apply" : "Open"}</Link></Button>
      {kind === "ready" && mark("I sent it", "applied")}
      {app.status === "applied" && mark("They replied", "replied")}
      {app.status === "applied" && mark("No luck", "rejected")}
    </div>
  );
}
