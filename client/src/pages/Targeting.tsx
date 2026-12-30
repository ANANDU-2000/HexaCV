import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/shared/ui/button";
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useProCheckout } from "@/lib/checkout";
import { DEFAULT_PLANS, rupees } from "@shared/plans";
import { trpc } from "@/lib/trpc";
import { loadEntryDraft } from "@/lib/entryDraft";
import {
  loadTargetDraft,
  saveTargetDraft,
} from "@/lib/targetDraft";
import { FloatingLabelInput, FloatingLabelTextarea } from "@/shared/ui/floating-field";
import { toast } from "sonner";
import PipelineLoader from "@/components/PipelineLoader";
import { Section } from "@/shared/layout/AppPage";
import { selectClass } from "@/components/jobs/parts";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";
import { ALL_COUNTRIES } from "@shared/countriesData";
import { countryCodeToMarket } from "@/lib/resumeSections";

const STATIC_ROLES = [
  "Site Engineer",
  "Civil Engineer",
  "Accounts Manager",
  "Senior Accountant",
  "Sales Executive",
  "HR Executive",
  "Software Engineer",
  "Full Stack Developer",
  "Project Manager",
  "Quantity Surveyor",
  "Electrical Engineer",
  "Nurse",
  "Teacher",
  "Digital Marketing Executive",
  "Business Analyst",
];

export default function Targeting() {
  const { isAuthenticated, user } = useAuth();
  const [, setLocation] = useLocation();
  // Phase 5 — target country code (ISO alpha-2) replaces the hardcoded India/Gulf toggle.
  // Empty string = "Skip for now" (backward-compatible; pipeline treats "" as global).
  const [targetCountryCode, setTargetCountryCode] = useState("");
  const [role, setRole] = useState("");
  const [jd, setJd] = useState("");
  const [jdOpen, setJdOpen] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [roleMissing, setRoleMissing] = useState(false);
  const askForRole = () => {
    setRoleMissing(true);
    document.getElementById("target-role")?.focus();
  };
  const [building, setBuilding] = useState(false);
  const [buildId, setBuildId] = useState<string | null>(null);
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);

  const balanceQuery = trpc.credits.getBalance.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const startBuild = trpc.resume.startBuild.useMutation();
  const generate = trpc.ai.generateFullResume.useMutation();
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  const { pro } = plans.data ?? DEFAULT_PLANS;
  // After paying, carry on with the build the person asked for.
  const { buy, busy: paying } = useProCheckout({ onPaid: () => void runPipeline() });
  const utils = trpc.useUtils();

  useEffect(() => {
    const d = loadTargetDraft();
    if (!d) return;
    if (d.role) setRole(d.role);
    if (d.jobDescription) {
      setJd(d.jobDescription);
      setJdOpen(true);
    }
    // Restore a saved target country code (Phase 5); keep the legacy
    // market→code mapping so older drafts still prefill.
    setTargetCountryCode(d.targetCountryCode || marketToTargetCountryCode(d.market) || "");
  }, []);

  // Legacy market alias → target country code (Gulf → AE as primary).
  const marketToTargetCountryCode = (m?: string) =>
    m === "India" ? "IN" : m === "Gulf" ? "AE" : m === "US" ? "US" : "";

  // Backward-compat market string derived from the chosen target country.
  const effectiveMarket =
    (targetCountryCode && countryCodeToMarket(targetCountryCode)) || "Global";

  const flushTargetDraft = () => {
    saveTargetDraft({
      role,
      targetCountryCode: targetCountryCode || undefined,
      market: effectiveMarket,
      jobDescription: jd,
    });
  };

  const continueAsGuest = () => {
    if (!role.trim()) {
      askForRole();
      return;
    }
    flushTargetDraft();

    const draft = loadEntryDraft();
    const parsed = draft?.parsed as Record<string, unknown> | undefined;

    // Next stage after targeting is the editor — hand off like the AI pipeline does,
    // using the guest's on-device entry draft (no cloud AI / sign-in required yet).
    if (parsed && typeof parsed === "object") {
      const header =
        parsed.header && typeof parsed.header === "object"
          ? { ...(parsed.header as Record<string, unknown>) }
          : {};
      const result = {
        ...parsed,
        header: {
          ...header,
          jobTitle: role.trim(),
          targetRole: role.trim(),
        },
      };
      try {
        sessionStorage.setItem(
          "hexacv_pipeline_result",
          JSON.stringify({
            result,
            role,
            region: effectiveMarket,
            targetCountryCode: targetCountryCode || undefined,
            jd,
            buildId: null,
          })
        );
      } catch {
        toast.error("Could not open your draft. Try again.");
        return;
      }
      setLocation(
        `/builder/ai?fromPipeline=1&role=${encodeURIComponent(role.trim())}`
      );
      return;
    }

    if (draft?.rawText?.trim()) {
      // Pasted text without structured parse — continue in scratch with target prefilled.
      setLocation("/builder/scratch");
      return;
    }

    toast.message("Upload or paste your experience first, then continue.");
    setLocation("/");
  };

  useEffect(() => {
    const t = setTimeout(() => {
      flushTargetDraft();
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flush reads latest role/country/jd
  }, [role, targetCountryCode, jd]);

  const suggestions = useMemo(() => {
    const q = role.trim().toLowerCase();
    if (q.length < 3) return [];
    const draft = loadEntryDraft();
    const experienceHint = JSON.stringify(draft?.parsed || draft?.rawText || "").toLowerCase();
    const ranked = STATIC_ROLES.filter((r) => r.toLowerCase().includes(q)).map((r) => {
      const basedOnExperience =
        experienceHint.length > 20 &&
        r
          .toLowerCase()
          .split(" ")
          .some((w) => w.length > 3 && experienceHint.includes(w));
      return { role: r, basedOnExperience };
    });
    ranked.sort((a, b) => Number(b.basedOnExperience) - Number(a.basedOnExperience));
    return ranked.slice(0, 6);
  }, [role]);

  const balance = balanceQuery.data?.balance ?? 0;
  const ctaLabel = !isAuthenticated
    ? "Sign in to build your resume"
    : balanceQuery.data && balance < 1
      ? "Get Pro to build my resume"
      : "Build my resume";

  const experienceDetails = (): string => {
    const draft = loadEntryDraft();
    if (draft?.rawText) return draft.rawText;
    if (draft?.parsed) return JSON.stringify(draft.parsed);
    return role;
  };

  const runPipeline = async (existingBuildId?: string) => {
    setBuilding(true);
    try {
      let id = existingBuildId;
      if (!id) {
        const build = await startBuild.mutateAsync({ role, region: effectiveMarket });
        id = build.id;
        setBuildId(id);
      }
      const result = await generate.mutateAsync({
        jobTitle: role.trim(),
        experienceDetails: experienceDetails(),
        market: effectiveMarket,
        targetCountryCode: targetCountryCode || undefined,
        jobDescription: jd.trim() || undefined,
        buildId: id,
      });
      await utils.credits.getBalance.invalidate();
      // Stash result for ResumeBuilder to pick up
      try {
        sessionStorage.setItem(
          "hexacv_pipeline_result",
          JSON.stringify({
            result,
            role,
            region: effectiveMarket,
            targetCountryCode: targetCountryCode || undefined,
            jd,
            buildId: id,
          })
        );
      } catch {
        /* ignore */
      }
      setLocation(`/builder/ai?fromPipeline=1&role=${encodeURIComponent(role)}`);
    } catch (e: any) {
      const msg = e?.message || "Generation failed";
      if (e?.data?.code === "PAYMENT_REQUIRED") {
        setBuilding(false);
        setBuildId(null);
        setConfirmPayOpen(true);
        return;
      }
      toast.error(msg);
      setBuilding(false);
      setBuildId(null);
    }
  };

  const onCta = async () => {
    if (!role.trim()) {
      askForRole();
      return;
    }
    // "Sign in only when you build" — guests can fill the form but must sign in to build.
    if (!isAuthenticated) {
      // Flush before navigate so a pending 300ms debounce does not drop role/JD.
      flushTargetDraft();
      setLocation("/login?redirect=/builder/target&convert=true");
      return;
    }
    if (balance > 0) {
      await runPipeline();
    } else {
      setConfirmPayOpen(true);
    }
  };

  if (building && buildId) {
    return (
      <PipelineLoader
        buildId={buildId}
        role={role}
        region={effectiveMarket}
        onRetry={() => runPipeline(buildId)}
        failed={generate.isError}
        errorMessage={generate.error?.message}
      />
    );
  }

  if (building) {
    return (
      <PipelineLoader
        buildId={null}
        role={role}
        region={effectiveMarket}
        localPhase="extract"
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[1000px] flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-16">
        <h1 className="type-page">What are you applying for?</h1>
        <p className="mb-8 mt-2 text-base text-muted-foreground">
          A role is enough to start. A job description and country make the wording closer.
        </p>

        {/* Role */}
        <Section title="Role" note="The job title you want next.">
        <div className="relative">
          <FloatingLabelInput
            id="target-role"
            label="Target role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            required
            aria-invalid={roleMissing && !role.trim()}
            aria-describedby="role-error"
            wrapClassName="w-full"
            autoComplete="off"
          />
          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-border bg-popover shadow-float">
              {suggestions.map((s) => (
                <li key={s.role}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between px-3 text-left text-sm hover:bg-muted"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setRole(s.role);
                      setShowSuggestions(false);
                    }}
                  >
                    <span>{s.role}</span>
                    {s.basedOnExperience && (
                      <span className="text-xs text-muted-foreground">based on your experience</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p id="role-error" role="alert" className="mt-2 text-sm text-destructive empty:hidden">
          {roleMissing && !role.trim() ? "Enter the job title you want." : ""}
        </p>
        </Section>

        {/* JD expander */}
        <Section title="Job description" note="Optional. Paste it if you have one job in mind.">
          <button
            type="button"
            className="-ml-1 flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-semibold text-primary"
            aria-expanded={jdOpen}
            onClick={() => setJdOpen((v) => !v)}
          >
            {jdOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {jdOpen ? "Hide the job description" : "Add a job description"}
          </button>
          {jdOpen && (
            <>
              <FloatingLabelTextarea
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                label="Paste the job description"
                wrapClassName="mt-2 w-full"
              />
            </>
          )}
        </Section>

        {/* Target country (Phase 5) — full master country list, optional */}
        <Section title="Country" note="Optional. Tunes wording and layout. It never adds local experience, visas or certificates.">
          <select
            aria-label="Country"
            className={`${selectClass} w-full`}
            value={targetCountryCode}
            onChange={e => setTargetCountryCode(e.target.value)}
          >
            <option value="">Not set</option>
            {ALL_COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </Section>

        <div className="border-t border-border pt-8 lg:pl-[calc(240px+3rem)]">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" aria-busy={paying || generate.isPending} disabled={paying || generate.isPending} onClick={() => void onCta()}>
              {paying ? "Opening payment…" : ctaLabel}
            </Button>
            {!isAuthenticated && (
              <Button type="button" size="lg" variant="outline" disabled={paying || generate.isPending} onClick={continueAsGuest}>
                Continue as guest
              </Button>
            )}
          </div>
        </div>
      </main>

      {/* Confirm & Pay screen (Flow A step 7) */}
      {confirmPayOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-background font-sans"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm payment"
        >
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
            <button
              type="button"
              onClick={() => setConfirmPayOpen(false)}
              aria-label="Go back"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:bg-muted"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-muted-foreground">
              {user?.name?.split(" ")[0] || "Guest"}
            </span>
          </header>

          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6">
            <h1 className="type-page">
              Confirm and pay
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              You're out of credits. A Pro pass adds {pro.credits} of them.
            </p>

            <div className="mt-6 border-y border-border py-5">
              <p className="text-sm text-muted-foreground">
                Resume
              </p>
              <p className="mt-1 text-base font-semibold text-foreground">
                {role.trim() || "Untitled role"}, {effectiveMarket}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm text-muted-foreground">Pro, {pro.days} days</span>
                <span className="font-display text-lg font-semibold text-foreground">
                  {rupees(pro.pricePaise)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (Inclusive of taxes)
                  </span>
                </span>
              </div>
            </div>

            <Button
              type="button"
              className="mt-6 w-full"
              size="lg"
              disabled={paying}
              onClick={() => {
                setConfirmPayOpen(false);
                void buy();
              }}
            >
              {paying ? "Opening payment…" : `Pay ${rupees(pro.pricePaise)} with Razorpay`}
            </Button>
            <p className="mt-3 text-sm text-muted-foreground">
              By paying you agree to the <a href="/terms" className="underline">Terms</a> and{" "}
              <a href="/refund" className="underline">Refund Policy</a>.
            </p>

            <div className="mt-6 space-y-2.5">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                UPI, cards and net banking through Razorpay
              </p>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                Paid once, never renews by itself
              </p>
            </div>
          </main>
        </div>
      )}
      <SiteFooter />
    </div>
  );
}
