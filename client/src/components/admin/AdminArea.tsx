import { Link, useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { DynamicLoader } from "@/shared/ui/DynamicLoader";
import Ai from "./Ai";
import Audit from "./Audit";
import AutoApply from "./AutoApply";
import ConfigVault from "./ConfigVault";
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
  health: Health,
  config: ConfigVault,
  ai: Ai,
  users: Users,
  jobs: Jobs,
  autoApply: AutoApply,
  payments: Payments,
  seo: Seo,
  support: Support,
  audit: Audit,
};

export default function AdminArea() {
  const { user, loading } = useAuth();
  const requested = new URLSearchParams(useSearch()).get("tab") as AdminTab | null;
  const tab = requested && requested in VIEWS ? requested : "overview";
  const currentMeta = ADMIN_TABS.find(t => t.id === tab)!;

  if (loading) {
    return (
      <DynamicLoader
        labels={["Verifying administrator access…", "Preparing Admin workspace…"]}
      />
    );
  }

  // The server refuses non-admins too; this saves them a page of errors.
  if (user?.role !== "admin" || user.suspended) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="font-display text-[22px] font-semibold tracking-[-0.025em] text-foreground">
          Admin access required
        </h1>
        <p className="mt-2 text-[14px] text-muted-foreground">
          Sign in with an administrator account to manage HexaCV.
        </p>
      </div>
    );
  }

  const View = VIEWS[tab];

  return (
    <div className="mx-auto w-full max-w-[1080px] space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">HexaCV Admin · {currentMeta.group}</p>
          <h1 className="mt-0.5 font-display text-[28px] font-semibold tracking-[-0.03em] text-foreground">
            {currentMeta.label}
          </h1>
        </div>
        {tab !== "config" && (
          <Link
            href="/admin?tab=config"
            className="rounded-lg inline-flex h-9 pointer-coarse:h-11 items-center border border-border bg-card px-3.5 text-[13px] font-medium text-foreground no-underline hover:bg-muted"
          >
            Config &amp; API Keys
          </Link>
        )}
      </header>

      {/* Wider screens navigate from the single grouped sidebar rail. */}
      <nav aria-label="Admin sections" className="flex gap-1.5 overflow-x-auto pb-1 md:hidden">
        {ADMIN_TABS.map(item => {
          const active = tab === item.id;
          return (
            <Link
              key={item.id}
              href={`/admin?tab=${item.id}`}
              aria-current={active ? "page" : undefined}
              className={`rounded-lg inline-flex h-9 pointer-coarse:h-11 shrink-0 items-center gap-1.5 px-3.5 text-[13px] font-medium no-underline ${
                active
                  ? "bg-foreground text-background"
                  : "border border-border-subtle bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div key={tab} className="hx-panel-in min-w-0">
        <View />
      </div>
    </div>
  );
}
