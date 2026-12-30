import { AlertCircle, CheckCircle2, MinusCircle } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import type { NamedCheck, NamedCheckState } from "@shared/namedChecks";

const STATE = {
  found: { label: "Looks fine", variant: "success", Icon: CheckCircle2 },
  attention: { label: "Needs attention", variant: "warning", Icon: AlertCircle },
  not_checked: { label: "Not checked", variant: "neutral", Icon: MinusCircle },
} as const satisfies Record<NamedCheckState, unknown>;

/** Each check says what was read and what was found. There is no overall score. */
export default function NamedCheckList({ title, checks }: { title: string; checks: NamedCheck[] }) {
  if (!checks.length) return null;
  const attention = checks.filter(c => c.state === "attention").length;
  return (
    <section className="pb-6">
      <h2 className="type-title">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {attention === 0 ? "Nothing needs attention" : `${attention} of ${checks.length} need attention`}
      </p>
      <ul className="mt-4 divide-y divide-border border-t border-border">
        {checks.map(check => {
          const { label, variant, Icon } = STATE[check.state];
          return (
            <li key={check.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h3 className="font-semibold">{check.name}</h3>
                <Badge variant={variant}>
                  <Icon aria-hidden /> {label}
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">Looked at: {check.looked}</p>
              {check.details.map(detail => (
                <p key={detail} className="mt-1.5 max-w-[70ch] break-words text-sm">
                  {detail}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
