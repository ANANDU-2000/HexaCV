import { selectClass } from "@/components/jobs/parts";
import { PageHead } from "@/shared/layout/AppPage";
import { Skeleton } from "@/shared/ui/skeleton";
import { useLocation, useSearch } from "wouter";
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
  const [, navigate] = useLocation();
  const requested = new URLSearchParams(useSearch()).get(
    "tab"
  ) as AdminTab | null;
  const tab = requested && requested in VIEWS ? requested : "overview";

  if (loading) return <Skeleton className="h-64" />;
  // The server refuses non-admins too; this only saves them a page of errors.
  if (user?.role !== "admin" || user.suspended)
    return (
      <PageHead
        title="Admin access required"
        intro="Sign in with an administrator account to see this page."
      />
    );

  const View = VIEWS[tab];
  return (
    <>
      {/* Wider screens have these in the sidebar. */}
      <label className="mb-6 flex flex-col gap-1.5 text-sm font-medium md:hidden">
        Admin section
        <select
          className={selectClass}
          value={tab}
          onChange={e => navigate(`/admin?tab=${e.target.value}`)}
        >
          {ADMIN_TABS.map(item => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <PageHead
        title={ADMIN_TABS.find(item => item.id === tab)!.label}
        kicker="Admin"
      />
      <div className="mt-8">
        <View />
      </div>
    </>
  );
}
