import { AlertCircle, CheckCircle2, MinusCircle } from "lucide-react";
import type { NamedCheck, NamedCheckState } from "@shared/namedChecks";

const STATE: Record<NamedCheckState, { label: string; color: string; Icon: typeof CheckCircle2 }> = {
  found: { label: "Looks fine", color: "var(--success)", Icon: CheckCircle2 },
  attention: { label: "Needs attention", color: "var(--warning)", Icon: AlertCircle },
  not_checked: { label: "Not checked", color: "var(--muted-foreground)", Icon: MinusCircle },
};

/** Each check says what was read and what was found. There is no overall score. */
export default function NamedCheckList({ title, checks }: { title: string; checks: NamedCheck[] }) {
  if (!checks.length) return null;
  const attention = checks.filter((c) => c.state === "attention").length;
  return (
    <section className="rounded-xl border p-4" style={{ borderColor: "var(--border)", backgroundColor: "var(--card)" }}>
      <h2 className="text-sm font-bold" style={{ color: "var(--foreground)" }}>{title}</h2>
      <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
        {attention === 0 ? "Nothing needs attention" : `${attention} of ${checks.length} need attention`}
      </p>
      <ul className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
        {checks.map((check) => {
          const { label, color, Icon } = STATE[check.state];
          return (
            <li key={check.id} className="flex items-start gap-2.5 py-3">
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" style={{ color }} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <h3 className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>{check.name}</h3>
                  <span className="text-xs font-semibold" style={{ color: "var(--foreground)" }}>{label}</span>
                </div>
                <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>Looked at: {check.looked}</p>
                {check.details.map((detail) => (
                  <p key={detail} className="text-xs mt-1 break-words" style={{ color: "var(--foreground)" }}>{detail}</p>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
