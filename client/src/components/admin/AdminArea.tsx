import { Link, useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import Ai from "./Ai";
import Audit from "./Audit";
import AutoApply from "./AutoApply";
import Health from "./Health";
import Jobs from "./Jobs";
import Overview from "./Overview";
import Payments from "./Payments";
import Seo from "./Seo";
import Support from "./Support";
import { ADMIN_TABS, type AdminTab } from "./tabs";
import Users from "./Users";

const VIEWS: Record<AdminTab, () => React.ReactNode> = {
  overview: Overview,
  users: Users,
  jobs: Jobs,
  autoApply: AutoApply,
  payments: Payments,
  ai: Ai,
  seo: Seo,
  support: Support,
  health: Health,
  audit: Audit,
};

export default function AdminArea() {
  const { user, loading } = useAuth();
  const requested = new URLSearchParams(useSearch()).get("tab") as AdminTab | null;
  const tab = requested && requested in VIEWS ? requested : "overview";

  if (loading) return <p className="text-sm" role="status">Loading…</p>;
  // The server refuses non-admins too; this only saves them a page of errors.
  if (user?.role !== "admin" || user.suspended) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-xl font-semibold">Admin access required</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in with an administrator account to see this page.</p>
      </div>
    );
  }

  const View = VIEWS[tab];
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <h1 className="font-display text-2xl font-semibold">Admin</h1>
      {/* Wider screens have these in the sidebar. */}
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2 md:hidden">
        {ADMIN_TABS.map(item => (
          <Link
            key={item.id}
            href={`/admin?tab=${item.id}`}
            aria-current={tab === item.id ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${
              tab === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
            }`}
          >
            <item.icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
          </Link>
        ))}
      </nav>
      <View />
    </div>
  );
}
