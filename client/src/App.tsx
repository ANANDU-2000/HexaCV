import Analytics from "@/components/Analytics";
import { Toaster } from "@/shared/ui/sonner";
import { TooltipProvider } from "@/shared/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./shared/layout/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Landing from "./pages/Landing";
import ResumeBuilder from "./pages/ResumeBuilder";
import Targeting from "./pages/Targeting";
import ParseReview from "./pages/ParseReview";

import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import Refund from "./pages/Refund";
import { PaymentFailed, PaymentSuccess } from "./pages/BillingResult";
import CookiePolicy from "./pages/Cookie";
import Contact from "./pages/Contact";
import Pricing from "./pages/Pricing";
import ResumeExampleLanding from "./pages/ResumeExampleLanding";
import Jobs from "./pages/Jobs";
import SavedJobs from "./pages/SavedJobs";
import CareerProfilePage from "./pages/CareerProfilePage";
import Applications from "./pages/Applications";
import ApplicationPage from "./pages/ApplicationPage";
import NewApplication from "./pages/NewApplication";
import CvStudio from "./pages/CvStudio";
import ResumeVersions from "./pages/ResumeVersions";
import Recommended from "./pages/Recommended";
import CareerGaps from "./pages/CareerGaps";
import InterviewStudio from "./pages/InterviewStudio";
import Assistant from "./pages/Assistant";
import SeoPage from "./pages/SeoPage";
import { SEO_PAGES } from "./lib/marketing";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Landing} />
      {/* One route for list and job, so the two-pane view keeps its place. */}
      <Route path="/jobs/:id?" component={Jobs} />
      <Route path="/cv" component={CvStudio} />
      <Route path="/cv/versions" component={ResumeVersions} />
      <Route path="/recommended" component={Recommended} />
      <Route path="/gaps" component={CareerGaps} />
      <Route path="/interview" component={InterviewStudio} />
      <Route path="/assistant" component={Assistant} />
      <Route path="/saved" component={SavedJobs} />
      <Route path="/profile" component={CareerProfilePage} />
      <Route path="/applications" component={Applications} />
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

      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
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
