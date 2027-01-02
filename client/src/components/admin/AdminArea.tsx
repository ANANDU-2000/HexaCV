import type { ReactNode } from "react";
import Ai from "./Ai";
import Analytics from "./Analytics";
import Audit from "./Audit";
import AutoApply from "./AutoApply";
import ConfigVault from "./ConfigVault";
import Health from "./Health";
import Jobs from "./Jobs";
import Overview from "./Overview";
import Payments from "./Payments";
import Product from "./Product";
import Seo from "./Seo";
import Support from "./Support";
import type { AdminTab } from "./tabs";
import Users from "./Users";

const VIEWS: Record<AdminTab, () => ReactNode> = {
  overview: Overview,
  analytics: Analytics,
  product: Product,
  seo: Seo,
  users: Users,
  payments: Payments,
  support: Support,
  ai: Ai,
  jobs: Jobs,
  autoApply: AutoApply,
  health: Health,
  audit: Audit,
  config: ConfigVault,
};

/** The page for one tab. Who may see it is decided in Dashboard, and by the server on every request. */
export default function AdminArea({ id }: { id: AdminTab }) {
  const View = VIEWS[id];
  return (
    <div key={id} className="min-w-0 space-y-4">
      <View />
    </div>
  );
}
