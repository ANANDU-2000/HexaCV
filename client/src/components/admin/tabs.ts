import {
  Bot,
  Briefcase,
  ChartNoAxesCombined,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  MousePointerClick,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type AdminTab =
  | "overview"
  | "analytics"
  | "product"
  | "seo"
  | "users"
  | "payments"
  | "support"
  | "ai"
  | "jobs"
  | "autoApply"
  | "health"
  | "audit"
  | "config";

export type AdminGroup = "Overview" | "Insights" | "Customers" | "Operations" | "Platform";

/** Ids stay in the address, so older links and bookmarks keep working. */
export const ADMIN_TABS: {
  id: AdminTab;
  label: string;
  title?: string;
  about: string;
  group: AdminGroup;
  icon: LucideIcon;
}[] = [
  { id: "overview", label: "Overview", title: "HexaCV Control Center", about: "Monitor product performance, customers, revenue and platform health.", group: "Overview", icon: LayoutDashboard },
  { id: "analytics", label: "Analytics", about: "How accounts, money and the path from sign-up to payment change over time.", group: "Insights", icon: ChartNoAxesCombined },
  { id: "product", label: "Product Analytics", about: "What people make and do in HexaCV, counted from saved records.", group: "Insights", icon: MousePointerClick },
  { id: "seo", label: "Marketing & SEO", about: "Visitors from Google Analytics, search clicks and checks on public pages.", group: "Insights", icon: Search },
  { id: "users", label: "Users", about: "Find an account, see what it has used and change its access.", group: "Customers", icon: Users },
  { id: "payments", label: "Revenue", about: "Money from Razorpay orders, every checkout, and refunds.", group: "Customers", icon: CreditCard },
  { id: "support", label: "Support", about: "Requests people have sent, and where each one stands.", group: "Customers", icon: LifeBuoy },
  { id: "ai", label: "AI Intelligence", about: "What AI costs, which models run, and the switch that stops it.", group: "Operations", icon: Bot },
  { id: "jobs", label: "Job Management", about: "Listings people can find, and the sources they come from.", group: "Operations", icon: Briefcase },
  { id: "autoApply", label: "Automation", about: "Application emails, cloud browser runs, and their limits.", group: "Operations", icon: Workflow },
  { id: "health", label: "Infrastructure", about: "Whether the database, keys and outside services are working now.", group: "Platform", icon: Server },
  { id: "audit", label: "Security & Audit", about: "Every sensitive change: who made it, when and why.", group: "Platform", icon: ShieldCheck },
  { id: "config", label: "Settings", about: "Keys and limits the server reads. Secrets are never shown again once saved.", group: "Platform", icon: Settings },
];

export const ADMIN_GROUPS: AdminGroup[] = ["Overview", "Insights", "Customers", "Operations", "Platform"];

export const tabLink = (tab: AdminTab, params: Record<string, string> = {}) =>
  `/admin?${new URLSearchParams({ tab, ...params })}`;
