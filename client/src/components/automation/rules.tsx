/** The sending rules, and the plus and minus that change a number in them. */
import type { RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import type { SendRules } from "@shared/automation";
import { Minus, Plus } from "lucide-react";

type Overview = RouterOutputs["automation"]["overview"];

/** The rules as the server holds them, ready to send back with changes. */
export const rulesOf = ({ rule }: Overview, resumeId: string): SendRules => ({
  resumeId,
  dailyLimit: rule.dailyLimit,
  weeklyLimit: rule.weeklyLimit,
  monthlyLimit: rule.monthlyLimit,
  startTime: rule.startTime,
  endTime: rule.endTime,
  timezone: rule.timezone,
  safeMode: rule.safeMode,
  weekdaysOnly: !!rule.weekdaysOnly,
});

export function Stepper({ label, value, max, step = 1, onChange }: { label: string; value: number; max: number; step?: number; onChange: (value: number) => void }) {
  const move = (by: number) => onChange(Math.min(max, Math.max(1, value + by)));
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Lower ${label.toLowerCase()}`} disabled={value <= 1} onClick={() => move(-step)}>
          <Minus className="h-4 w-4" />
        </Button>
        <output className="w-12 text-center font-semibold tabular-nums" aria-live="polite">{value}</output>
        <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Raise ${label.toLowerCase()}`} disabled={value >= max} onClick={() => move(step)}>
          <Plus className="h-4 w-4" />
        </Button>
      </span>
    </div>
  );
}
