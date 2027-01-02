import { Ban, CheckCircle2, CircleAlert, CircleDashed, CircleDot, CircleX, Clock, Copy, Undo2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/shared/ui/badge";

type Look = { icon: LucideIcon; variant: "success" | "warning" | "danger" | "info" | "neutral"; label: string };

const LOOKS: Record<string, Look> = {
  // Payments
  verified: { icon: CheckCircle2, variant: "success", label: "Paid" },
  pending: { icon: Clock, variant: "neutral", label: "Not paid" },
  failed: { icon: CircleX, variant: "danger", label: "Failed" },
  refunded: { icon: Undo2, variant: "warning", label: "Refunded" },
  // Accounts
  active: { icon: CheckCircle2, variant: "success", label: "Active" },
  suspended: { icon: Ban, variant: "danger", label: "Suspended" },
  // Requests
  open: { icon: CircleDot, variant: "warning", label: "Open" },
  in_progress: { icon: CircleDashed, variant: "info", label: "In progress" },
  resolved: { icon: CheckCircle2, variant: "success", label: "Resolved" },
  // Checks
  ok: { icon: CheckCircle2, variant: "success", label: "Working" },
  warn: { icon: CircleAlert, variant: "warning", label: "Check" },
  check: { icon: CircleAlert, variant: "warning", label: "Check" },
  fail: { icon: CircleX, variant: "danger", label: "Not working" },
  failing: { icon: CircleX, variant: "danger", label: "Failing" },
  off: { icon: Ban, variant: "neutral", label: "Off" },
  // Listings
  shown: { icon: CheckCircle2, variant: "success", label: "Shown" },
  duplicate: { icon: Copy, variant: "neutral", label: "Hidden duplicate" },
  removed: { icon: Ban, variant: "danger", label: "Removed" },
};

/** Always an icon and a word, so colour is never the only sign. */
export function Status({ of, children }: { of: string; children?: ReactNode }) {
  const look = LOOKS[of] ?? { icon: CircleDot, variant: "neutral" as const, label: of };
  return (
    <Badge variant={look.variant}>
      <look.icon aria-hidden />
      {children ?? look.label}
    </Badge>
  );
}
