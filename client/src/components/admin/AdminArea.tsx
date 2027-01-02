import { lazy, Suspense, type ComponentType } from "react";
import { SkeletonStats } from "@/shared/ui/DynamicLoader";
import type { AdminTab } from "./tabs";

/** Each page downloads when it is opened, so a phone never fetches all of them. */
const VIEWS: Record<AdminTab, ComponentType> = {
  overview: lazy(() => import("./Overview")),
  analytics: lazy(() => import("./Analytics")),
  product: lazy(() => import("./Product")),
  seo: lazy(() => import("./Seo")),
  users: lazy(() => import("./Users")),
  payments: lazy(() => import("./Payments")),
  support: lazy(() => import("./Support")),
  ai: lazy(() => import("./Ai")),
  jobs: lazy(() => import("./Jobs")),
  autoApply: lazy(() => import("./AutoApply")),
  health: lazy(() => import("./Health")),
  audit: lazy(() => import("./Audit")),
  config: lazy(() => import("./ConfigVault")),
};

/** The page for one tab. Who may see it is decided in Dashboard, and by the server on every request. */
export default function AdminArea({ id }: { id: AdminTab }) {
  const View = VIEWS[id];
  return (
    <div key={id} className="min-w-0 space-y-4">
      <Suspense fallback={<SkeletonStats count={8} />}>
        <View />
      </Suspense>
    </div>
  );
}
