import Analytics from "@/components/Analytics";
import { LoadingMark } from "@/shared/ui/DynamicLoader";
import { Toaster } from "@/shared/ui/sonner";
import { TooltipProvider } from "@/shared/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { lazy, Suspense } from "react";
import { Redirect, Route, Switch, useSearch } from "wouter";
import ErrorBoundary from "./shared/layout/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Landing from "./pages/Landing";
import {
  ComparisonPage,
  Contact,
  CookiePolicy,
  Market,
  Companies,
  Pricing,
  Privacy,
  Refund,
  ResumeExampleLanding,
  SeoPage,
  Terms,
} from "./lib/publicPages";
const ResumeBuilder = lazy(() => import("./pages/ResumeBuilder"));
const Targeting = lazy(() => import("./pages/Targeting"));
const ParseReview = lazy(() => import("./pages/ParseReview"));

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const PaymentFailed = lazy(() => import("./pages/BillingResult").then(m => ({ default: m.PaymentFailed })));
const PaymentSuccess = lazy(() => import("./pages/BillingResult").then(m => ({ default: m.PaymentSuccess })));
const Jobs = lazy(() => import("./pages/Jobs"));
const HiringPosts = lazy(() => import("./pages/HiringPosts"));
const CareerProfilePage = lazy(() => import("./pages/CareerProfilePage"));
const AutoApply = lazy(() => import("./pages/AutoApply"));
const ApplicationPage = lazy(() => import("./pages/ApplicationPage"));
const NewApplication = lazy(() => import("./pages/NewApplication"));
const CvStudio = lazy(() => import("./pages/CvStudio"));
const CvView = lazy(() => import("./pages/CvView"));
const ResumeVersions = lazy(() => import("./pages/ResumeVersions"));
const Me = lazy(() => import("./pages/Me"));
const CareerGaps = lazy(() => import("./pages/CareerGaps"));
const InterviewStudio = lazy(() => import("./pages/InterviewStudio"));
const Assistant = lazy(() => import("./pages/Assistant"));
import { COMPARISONS } from "./lib/comparisons";
import { SEO_PAGES } from "./lib/marketing";
const Onboarding = lazy(() => import("./pages/Onboarding"));

/** Shown while a page's code is fetched. */
function Loading() {
  return (
    <div role="status" className="grid min-h-[60vh] place-items-center">
      <span className="sr-only">Loading�</span>
      <LoadingMark />
    </div>
  );
}

/** Addresses from before pages were joined. What came with them goes along. */
function Moved({ to, show }: { to: string; show?: string }) {
  const params = new URLSearchParams(useSearch());
  if (show) params.set("show", show);
  const query = params.toString();
  return <Redirect to={query ? `${to}?${query}` : to} replace />;
}

const TRACKER_VIEWS: Record<string, string> = { submit: "you", scheduled: "next", queue: "next", sent: "sent", replies: "sent" };
function MovedTracker() {
  const show = TRACKER_VIEWS[new URLSearchParams(useSearch()).get("view") ?? ""];
  return <Redirect to={show ? `/dashboard?show=${show}` : "/dashboard"} replace />;
}

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Suspense fallback={<Loading />}>
    <Switch>
      <Route path={"/"} component={Landing} />
      {/* One route for list and job, so the two-pane view keeps its place. */}
      <Route path="/jobs/add" component={HiringPosts} />
      <Route path="/jobs/:id?" component={Jobs} />
      <Route path="/market" component={Market} />
      <Route path="/companies" component={Companies} />
      <Route path="/cv" component={CvStudio} />
      <Route path="/cv/view" component={CvView} />
      <Route path="/cv/versions" component={ResumeVersions} />
      <Route path="/me" component={Me} />
      <Route path="/recommended"><Moved to="/jobs" show="fits" /></Route>
      <Route path="/gaps" component={CareerGaps} />
      <Route path="/interview" component={InterviewStudio} />
      <Route path="/assistant" component={Assistant} />
      <Route path="/saved"><Moved to="/jobs" show="saved" /></Route>
      <Route path="/profile" component={CareerProfilePage} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/auto-apply" component={AutoApply} />
      <Route path="/applications"><MovedTracker /></Route>
      <Route path="/applications/:id" component={ApplicationPage} />
      <Route path="/apply/new" component={NewApplication} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/refund" component={Refund} />
      <Route path="/billing/success" component={PaymentSuccess} />
      <Route path="/billing/failed" component={PaymentFailed} />
      <Route path="/cookies" component={CookiePolicy} />
      <Route path="/contact" component={Contact} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/builder/review-draft" component={ParseReview} />
      <Route path="/builder/target" component={Targeting} />
      <Route path="/builder/upload" component={ResumeBuilder} />
      <Route path="/builder/scratch" component={ResumeBuilder} />
      <Route path="/builder/ai" component={ResumeBuilder} />
      <Route path="/builder/linkedin" component={ResumeBuilder} />
      <Route path="/builder" component={ResumeBuilder} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/dashboard/*?" component={Dashboard} />
      <Route path="/admin" component={Dashboard} />
      <Route path="/resume-examples/:country/:role" component={ResumeExampleLanding} />

      {SEO_PAGES.map(page => (
        <Route key={page.path} path={page.path}>
          <SeoPage page={page} />
        </Route>
      ))}

      {COMPARISONS.map(page => (
        <Route key={page.path} path={page.path}>
          <ComparisonPage page={page} />
        </Route>
      ))}

      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
    </Suspense>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          {/* Before the routes, so the page view is counted ahead of anything on the page. */}
          <Analytics />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
