import {
  Activity,
  BarChart3,
  Briefcase,
  HeartPulse,
  LifeBuoy,
  Receipt,
  Search,
  ShieldCheck,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type AdminTab =
  | "overview"
  | "users"
  | "jobs"
  | "autoApply"
  | "payments"
  | "ai"
  | "seo"
  | "support"
  | "health"
  | "audit";

export const ADMIN_TABS: { id: AdminTab; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "users", label: "Users", icon: Users },
  { id: "jobs", label: "Jobs and sources", icon: Briefcase },
  { id: "autoApply", label: "Applications and email", icon: Zap },
  { id: "payments", label: "Payments", icon: Receipt },
  { id: "ai", label: "AI cost", icon: Activity },
  { id: "seo", label: "SEO", icon: Search },
  { id: "support", label: "Support", icon: LifeBuoy },
  { id: "health", label: "System health", icon: HeartPulse },
  { id: "audit", label: "Audit log", icon: ShieldCheck },
];
