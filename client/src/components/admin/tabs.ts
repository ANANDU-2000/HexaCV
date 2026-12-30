import {
  Activity,
  BarChart3,
  Briefcase,
  HeartPulse,
  KeyRound,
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
  | "health"
  | "config"
  | "ai"
  | "users"
  | "jobs"
  | "autoApply"
  | "payments"
  | "support"
  | "seo"
  | "audit";

export type AdminGroup = "Monitor" | "Configuration" | "Manage" | "Governance";

export const ADMIN_TABS: { id: AdminTab; label: string; group: AdminGroup; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", group: "Monitor", icon: BarChart3 },
  { id: "health", label: "Health & DB", group: "Monitor", icon: HeartPulse },
  { id: "config", label: "Config & Keys", group: "Configuration", icon: KeyRound },
  { id: "ai", label: "AI Models & Usage", group: "Configuration", icon: Activity },
  { id: "users", label: "Users", group: "Manage", icon: Users },
  { id: "jobs", label: "Jobs & Sources", group: "Manage", icon: Briefcase },
  { id: "autoApply", label: "Queue & Email", group: "Manage", icon: Zap },
  { id: "payments", label: "Payments", group: "Manage", icon: Receipt },
  { id: "support", label: "Support", group: "Manage", icon: LifeBuoy },
  { id: "seo", label: "SEO", group: "Governance", icon: Search },
  { id: "audit", label: "Audit Log", group: "Governance", icon: ShieldCheck },
];

export const ADMIN_GROUPS: AdminGroup[] = ["Monitor", "Configuration", "Manage", "Governance"];
