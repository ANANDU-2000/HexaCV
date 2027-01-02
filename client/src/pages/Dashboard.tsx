import { lazy, Suspense } from "react";
import { Redirect, Route, Switch, useLocation } from "wouter";
import DashboardLayout from "@/components/DashboardLayout";
import BillingPortal from "@/components/BillingPortal";
import { DashboardLayoutSkeleton } from "@/components/DashboardLayoutSkeleton";
import UserSettings from "@/components/UserSettings";
import Today from "@/pages/Today";
import { SignInPrompt } from "@/components/jobs/parts";
import { opensAdmin } from "@/lib/adminHome";
import { useAuth } from "@/_core/hooks/useAuth";

// Its own download, so nobody but an admin pays for it.
const AdminShell = lazy(() => import("@/components/admin/layout/AdminShell"));

/** Preserve ?id= when retiring /dashboard/builder/edit → /builder */
function RedirectBuilderEdit() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const to = id ? `/builder?id=${encodeURIComponent(id)}` : "/builder";
  return <Redirect to={to} />;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [path] = useLocation();

  // The server checks every admin request as well.
  if (path === "/admin" && user?.role === "admin" && !user.suspended) {
    return (
      <Suspense fallback={<DashboardLayoutSkeleton />}>
        <AdminShell />
      </Suspense>
    );
  }

  return (
    <DashboardLayout>
      <Switch>
        <Route path="/dashboard">
          {opensAdmin(user?.role) ? <Redirect to="/admin" replace /> : <Today />}
        </Route>

        {/* STEP 6: hub retired — redirect bookmarked /dashboard/builder/* → /builder/* */}
        <Route path="/dashboard/builder/upload">
          <Redirect to="/builder/upload" />
        </Route>
        <Route path="/dashboard/builder/scratch">
          <Redirect to="/builder/scratch" />
        </Route>
        <Route path="/dashboard/builder/ai">
          <Redirect to="/builder/ai" />
        </Route>
        <Route path="/dashboard/builder/edit">
          <RedirectBuilderEdit />
        </Route>
        <Route path="/dashboard/builder">
          <Redirect to="/builder" />
        </Route>

        {/* Legacy AI tool routes consolidated into My CV (/cv?tool=...) */}
        <Route path="/dashboard/ats">
          <Redirect to="/cv?tool=ats" />
        </Route>
        <Route path="/dashboard/analyzer">
          <Redirect to="/cv?tool=analyzer" />
        </Route>
        <Route path="/dashboard/jd-analyzer">
          <Redirect to="/cv?tool=jd-analyzer" />
        </Route>
        <Route path="/dashboard/matcher">
          <Redirect to="/cv?tool=matcher" />
        </Route>
        <Route path="/dashboard/optimizer">
          <Redirect to="/cv?tool=optimizer" />
        </Route>
        <Route path="/dashboard/cover-letter">
          <Redirect to="/cv?tool=cover-letter" />
        </Route>

        {/* Subscriptions upgrade grid */}
        <Route path="/dashboard/billing">
          {!user ? (
            <SignInPrompt title="Sign in to view plan and billing" body="See your credits, Auto Apply sends, passes and payment history." />
          ) : (
            <BillingPortal />
          )}
        </Route>

        {/* Account configurations & User Settings */}
        <Route path="/dashboard/settings">
          <UserSettings />
        </Route>

        {/* Admin area */}
        <Route path="/dashboard/admin">
          <Redirect to="/admin" />
        </Route>
        <Route path="/admin">
          <div className="mx-auto max-w-md py-20 text-center">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-foreground">Admin access required</h1>
            <p className="mt-2 text-sm text-muted-foreground">Sign in with an administrator account to manage HexaCV.</p>
          </div>
        </Route>
      </Switch>
    </DashboardLayout>
  );
}
