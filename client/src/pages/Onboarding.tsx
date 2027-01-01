/**
 * Unified 4-step linear onboarding:
 *   1. Upload or pick your CV (works as guest via EntryDraft)
 *   2. Confirm extracted profile & experience
 *   3. Choose target roles, cities & work mode
 *   4. Choose application channel (connect Gmail for Safe Mode Auto Apply, or apply manually)
 *
 * Reuses existing APIs and preserves guest drafts across login redirects.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Check, Mail, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  RESUME_FILE_ACCEPT,
  useResumeUpload,
} from "@/_core/hooks/useResumeUpload";
import { onError } from "@/components/automation/ItemActions";
import DashboardLayout from "@/components/DashboardLayout";
import { ToggleChip, selectClass } from "@/components/jobs/parts";
import ParseLoader from "@/components/ParseLoader";
import { getLoginUrl } from "@/const";
import {
  clearEntryDraft,
  createDraftId,
  loadEntryDraft,
  saveEntryDraft,
  summarizeParsed,
  type EntryDraft,
} from "@/lib/entryDraft";
import { buildResumeFromParsed } from "@/lib/resumeSections";
import { prefillTargetRoleFromParsed } from "@/lib/targetDraft";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";
import { resumeSections } from "@shared/applications";
import { cn } from "@/lib/utils";
import { PageHead } from "@/shared/layout/AppPage";
import {
  FindArt,
  GrowthArt,
  ProgressArt,
  TailorArt,
} from "@/shared/ui/Illustrations";
import { CITIES, EMPTY_PROFILE, type CareerProfile } from "@shared/jobs";
import { fillBlanks, suggestProfile } from "@shared/suggestProfile";
import RoleSuggestions from "@/components/RoleSuggestions";
import type { ParsedResume } from "@shared/types";

const STEPS = [
  {
    id: 1,
    title: "Your CV",
    short: "CV",
    Art: TailorArt,
    aside: "What HexaCV reads",
    facts: [
      "PDF, Word or text, up to 10 MB",
      "Your work, skills and education",
      "Nothing is added that you didn't write",
    ],
  },
  {
    id: 2,
    title: "Your details",
    short: "Details",
    Art: ProgressArt,
    aside: "Why we ask",
    facts: [
      "Years and skills are compared with each listing",
      "Leave out skills you couldn't talk about",
      "You can change these in Career profile",
    ],
  },
  {
    id: 3,
    title: "The job you want",
    short: "Job",
    Art: FindArt,
    aside: "What this changes",
    facts: [
      "Which listings appear first",
      "The reasons shown beside each job",
      "Nothing is hidden: you can still search every listing",
    ],
  },
  {
    id: 4,
    title: "How you apply",
    short: "Apply",
    Art: GrowthArt,
    aside: "You stay in charge",
    facts: [
      "Auto Apply is off until you turn it on",
      "It sends email. It never submits a website form",
      "Every application is kept in your tracker",
    ],
  },
] as const;

type StepNum = (typeof STEPS)[number]["id"];

export default function Onboarding() {
  return (
    <DashboardLayout>
      <OnboardingFlow />
    </DashboardLayout>
  );
}

function OnboardingFlow() {
  const { user, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const search = useSearch();
  const [, navigate] = useLocation();

  const resumes = trpc.resume.list.useQuery(undefined, { enabled: !!user });
  const profile = trpc.profile.get.useQuery(undefined, {
    enabled: !!user,
    refetchOnWindowFocus: false,
  });
  const overview = trpc.automation.overview.useQuery(undefined, {
    enabled: !!user,
  });

  const [step, setStep] = useState<StepNum>(1);
  const [draft, setDraft] = useState<EntryDraft | null>(() => loadEntryDraft());
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");
  const [savingDraft, setSavingDraft] = useState(false);

  // Profile confirmation & preference state
  const [fullName, setFullName] = useState("");
  const [rolesText, setRolesText] = useState("");
  const [cities, setCities] = useState<string[]>([]);
  const [remote, setRemote] = useState(true);
  const [years, setYears] = useState<number | null>(null);
  const [minSalary, setMinSalary] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  const { parseFile, parsing, phase, error: uploadError } = useResumeUpload();
  const createResume = trpc.resume.create.useMutation({ onError });
  const saveProfile = trpc.profile.save.useMutation({ onError });
  const confirmProfile = trpc.automation.confirmProfile.useMutation({
    onError,
  });
  const connectGmail = trpc.gmail.connect.useMutation({
    onSuccess: r => window.location.assign(r.url),
    onError,
  });
  const finishGmail = trpc.gmail.finish.useMutation({
    onSuccess: () => {
      toast.success("Gmail connected.");
      void utils.automation.overview.invalidate();
      setStep(4);
    },
    onError,
  });

  useEffect(() => {
    document.title = "Get started | HexaCV";
  }, []);

  // A new step starts at its heading, for keyboards, screen readers and long phone pages.
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);

  // Handle Google OAuth return to /onboarding?ticket=...
  const handledOAuth = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(search);
    const ticket = params.get("ticket");
    const result = params.get("gmail");
    if (!user || handledOAuth.current || (!ticket && !result)) return;
    handledOAuth.current = true;
    if (ticket) finishGmail.mutate({ ticket });
    else
      toast.error(
        result === "cancelled"
          ? "Gmail wasn't connected."
          : "Gmail couldn't be connected. Try again."
      );
    navigate("/onboarding", { replace: true });
    setStep(4);
  }, [user, search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save guest EntryDraft once the user signs in so nothing is lost.
  const syncedDraft = useRef(false);
  useEffect(() => {
    if (!user || !draft?.parsed || syncedDraft.current || savingDraft) return;
    if (resumes.isLoading) return;
    syncedDraft.current = true;
    setSavingDraft(true);
    const built = buildResumeFromParsed(draft.parsed as ParsedResume, {
      isAuthenticated: true,
    });
    void createResume
      .mutateAsync({
        title: built.title,
        templateId: "classic-ats-blue",
        content: JSON.stringify({ sections: built.sections }),
      })
      .then(async created => {
        clearEntryDraft();
        setDraft(null);
        setSelectedResumeId(created.id);
        await Promise.all([
          utils.resume.list.invalidate(),
          utils.profile.invalidate(),
          utils.automation.invalidate(),
        ]);
        toast.success("Your CV draft was saved to your account.");
        setStep(2);
      })
      .catch(() => {
        syncedDraft.current = false;
      })
      .finally(() => setSavingDraft(false));
  }, [user, draft, resumes.isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-fill profile fields once from saved profile or active CV.
  useEffect(() => {
    if (hydrated) return;
    const base: CareerProfile = profile.data ?? EMPTY_PROFILE;
    const cv = resumes.data?.find(
      r => r.id === (selectedResumeId || resumes.data?.[0]?.id)
    );
    const parsedFromDraft = draft?.parsed;

    if (user && (profile.isLoading || resumes.isLoading)) return;
    if (!user && !parsedFromDraft) return;

    // Before the CV is saved to an account, it is still the draft in this browser.
    const sections = cv
      ? resumeSections(cv.content)
      : parsedFromDraft
        ? buildResumeFromParsed(parsedFromDraft as ParsedResume).sections
        : null;
    const filled =
      (sections ? fillBlanks(base, suggestProfile(sections)) : null) ?? base;

    const summaryName =
      (parsedFromDraft ? summarizeParsed(parsedFromDraft).name : undefined) ??
      user?.name ??
      "";
    setFullName(summaryName);
    setSelectedResumeId(prev => prev || cv?.id || "");
    setRolesText(filled.targetRoles.join(", "));
    setCities(filled.cities);
    setRemote(!filled.workModes.length || filled.workModes.includes("remote"));
    setYears(filled.yearsExperience);
    setMinSalary(filled.minSalaryLpa ? String(filled.minSalaryLpa) : "");
    setSkillsText(filled.skills.join(", "));
    setHydrated(true);

    // If user already has a saved CV & came back to finish, land on the next incomplete step.
    if (user && resumes.data && resumes.data.length > 0 && !draft?.parsed) {
      if (!filled.targetRoles.length || filled.yearsExperience === null) {
        setStep(2);
      }
    }
  }, [
    hydrated,
    user,
    profile.data,
    profile.isLoading,
    resumes.data,
    resumes.isLoading,
    draft,
    selectedResumeId,
  ]);

  const handleFile = async (file: File) => {
    const parsed = await parseFile(file);
    if (!parsed) return;
    const summary = summarizeParsed(parsed);
    const nextDraft: EntryDraft = {
      id: createDraftId(),
      source: "upload",
      filename: file.name,
      parsed,
      name: summary.name,
      sectionsFound: summary.sectionsFound,
      createdAt: new Date().toISOString(),
    };
    saveEntryDraft(nextDraft);
    setDraft(nextDraft);
    prefillTargetRoleFromParsed(parsed);

    if (user) {
      const built = buildResumeFromParsed(parsed, { isAuthenticated: true });
      const created = await createResume.mutateAsync({
        title: built.title,
        templateId: "classic-ats-blue",
        content: JSON.stringify({ sections: built.sections }),
      });
      clearEntryDraft();
      setDraft(null);
      setSelectedResumeId(created.id);
      setHydrated(false);
      await Promise.all([
        utils.resume.list.invalidate(),
        utils.profile.invalidate(),
        utils.automation.invalidate(),
      ]);
      toast.success("CV saved. Check the details we found.");
    }
    setStep(2);
  };

  const handleConfirmProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      window.location.assign(getLoginUrl("/onboarding"));
      return;
    }
    if (years === null) {
      toast.error("Choose your years of experience.");
      return;
    }
    setStep(3);
  };

  const handleSavePreferences = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      window.location.assign(getLoginUrl("/onboarding"));
      return;
    }
    const targetRoles = rolesText
      .split(",")
      .map(r => r.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 5);
    if (!targetRoles.length) {
      toast.error("Add at least one target role.");
      return;
    }
    const skills = skillsText
      .split(",")
      .map(s => s.trim().slice(0, 50))
      .filter(Boolean)
      .slice(0, 40);
    const currentModes = profile.data?.workModes ?? [];
    const baseModes = currentModes.length
      ? currentModes
      : remote
        ? []
        : (["hybrid", "onsite"] as const);
    const workModes = remote
      ? baseModes.length
        ? Array.from(new Set([...baseModes, "remote" as const]))
        : []
      : baseModes.filter(m => m !== "remote");
    const parsedSalary = minSalary.trim()
      ? Number(minSalary.replace(/[^\d.]/g, ""))
      : null;

    await saveProfile.mutateAsync({
      ...(profile.data ? { ...profile.data } : EMPTY_PROFILE),
      targetRoles,
      cities: cities as (typeof CITIES)[number][],
      workModes: [...workModes],
      yearsExperience: years ?? 0,
      minSalaryLpa:
        parsedSalary && Number.isFinite(parsedSalary) && parsedSalary > 0
          ? parsedSalary
          : null,
      skills: skills.length ? skills : (profile.data?.skills ?? []),
    });
    await confirmProfile.mutateAsync();
    await Promise.all([
      utils.profile.invalidate(),
      utils.automation.invalidate(),
      utils.jobs.invalidate(),
    ]);
    toast.success("Preferences saved.");
    setStep(4);
  };

  if (authLoading || savingDraft) {
    return (
      <div className="max-w-2xl space-y-4" role="status">
        <h1 className="type-page">Setting up your profile…</h1>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  const gmail = overview.data?.gmail;
  const gmailConnected = gmail?.status === "connected";

  const current = STEPS[step - 1];
  const hasCv = !!user && (resumes.data?.length ?? 0) > 0;

  return (
    <div className="pb-8">
      <PageHead
        title="Set up HexaCV"
        intro="Four short steps. Nothing goes to an employer without your approval."
      />

      <ol
        className="mt-6 grid grid-cols-4 overflow-hidden rounded-xl border border-border bg-card"
        aria-label="Setup steps"
      >
        {STEPS.map(item => {
          const done = step > item.id;
          const active = step === item.id;
          return (
            <li
              key={item.id}
              className="min-w-0 border-l border-border first:border-l-0"
            >
              <button
                type="button"
                onClick={() => (done ? setStep(item.id) : undefined)}
                disabled={!done && !active}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:flex-row sm:justify-start sm:gap-3 sm:px-4",
                  active
                    ? "bg-primary-soft text-primary-dark"
                    : done
                      ? "hover:bg-muted"
                      : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums",
                    active
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "bg-primary-soft text-primary-dark"
                        : "bg-muted"
                  )}
                >
                  {done ? (
                    <Check className="hx-pop size-4" aria-label="Done" />
                  ) : (
                    item.id
                  )}
                </span>
                <span className="text-sm font-semibold sm:hidden">
                  {item.short}
                </span>
                <span className="hidden min-w-0 truncate text-left text-sm font-semibold sm:block">
                  {item.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <ParseLoader open={parsing} phase={phase} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div key={step} className="hx-panel-in min-w-0">
          {/* STEP 1 — CV */}
          {step === 1 && (
            <section className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
              <div>
                <h2
                  className="type-title outline-none"
                  ref={heading}
                  tabIndex={-1}
                >
                  Start with your CV
                </h2>
                <p className="mt-1 text-muted-foreground">
                  HexaCV reads it once and fills in the rest. You don't need an
                  account to start.
                </p>
              </div>

              {hasCv && (
                <div className="flex flex-col gap-2 rounded-xl bg-muted p-4">
                  <Label htmlFor="onb-cv">Use a CV you saved</Label>
                  <select
                    id="onb-cv"
                    className={cn(selectClass, "w-full")}
                    value={selectedResumeId}
                    onChange={e => setSelectedResumeId(e.target.value)}
                  >
                    {resumes.data!.map(cv => (
                      <option key={cv.id} value={cv.id}>
                        {cv.title}
                      </option>
                    ))}
                  </select>
                  <Button
                    className="mt-2 h-11 w-full sm:w-auto"
                    onClick={() => setStep(2)}
                  >
                    Continue with this CV
                  </Button>
                </div>
              )}

              {draft && !user && (
                <div className="rounded-xl bg-highlight-wash p-4 text-[15px]">
                  <p className="font-semibold text-foreground">
                    Draft ready: {draft.name || draft.filename || "Your CV"}
                  </p>
                  {!!draft.sectionsFound?.length && (
                    <p className="mt-0.5 text-muted-foreground">
                      Found: {draft.sectionsFound.join(", ")}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button className="h-11" asChild>
                      <a href={getLoginUrl("/onboarding")}>
                        Log in and continue
                      </a>
                    </Button>
                    <Button variant="outline" className="h-11" asChild>
                      <Link href="/cv/view?from=draft">Preview it first</Link>
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-input bg-highlight-wash px-5 py-8 text-center">
                <p className="font-semibold">
                  {hasCv ? "Or bring a newer one" : "Bring the CV you have"}
                </p>
                <Button
                  variant={hasCv ? "outline" : "accent"}
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={parsing || createResume.isPending}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload aria-hidden />
                  {parsing ? "Reading your CV…" : "Upload a CV"}
                </Button>
                <p className="text-sm text-muted-foreground">
                  PDF, Word or text
                </p>
              </div>
              <input
                ref={fileInput}
                type="file"
                accept={RESUME_FILE_ACCEPT}
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void handleFile(file);
                }}
              />
              {uploadError && (
                <p role="alert" className="text-sm text-destructive">
                  {uploadError}
                </p>
              )}
              <p className="text-[15px] text-muted-foreground">
                No CV yet?{" "}
                <Link
                  href="/builder/scratch"
                  className="font-medium text-primary underline underline-offset-4"
                >
                  Write one
                </Link>{" "}
                or{" "}
                <Link
                  href="/builder/linkedin"
                  className="font-medium text-primary underline underline-offset-4"
                >
                  paste your LinkedIn profile
                </Link>
                .
              </p>
            </section>
          )}

          {/* STEP 2 — Confirm Profile */}
          {step === 2 && (
            <form
              onSubmit={handleConfirmProfile}
              className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7"
            >
              <div>
                <h2
                  className="type-title outline-none"
                  ref={heading}
                  tabIndex={-1}
                >
                  Check your details
                </h2>
                <p className="mt-1 text-muted-foreground">
                  This is what we read from your CV. Fix anything that's wrong.
                </p>
              </div>

              {!user && (
                <div className="rounded-xl bg-highlight-wash p-4 text-[15px]">
                  <p className="font-medium text-foreground">
                    Log in to keep going
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Your CV stays in this browser until you do.
                  </p>
                  <Button asChild className="mt-3 h-11">
                    <a href={getLoginUrl("/onboarding")}>Log in or sign up</a>
                  </Button>
                </div>
              )}

              {fullName && (
                <p className="rounded-xl bg-muted px-4 py-3 text-[15px]">
                  Name on your CV:{" "}
                  <strong className="font-semibold">{fullName}</strong>
                  <span className="block text-sm text-muted-foreground">
                    You can change it in the CV editor.
                  </span>
                </p>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="onb-years">Years of full-time experience</Label>
                <select
                  id="onb-years"
                  className={cn(selectClass, "w-full")}
                  value={years ?? ""}
                  onChange={e =>
                    setYears(
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                >
                  <option value="">Choose experience</option>
                  <option value="0">None yet (fresher / student)</option>
                  {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "year" : "years"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="onb-skills">
                  Key skills (separate with commas)
                </Label>
                <Input
                  id="onb-skills"
                  className="h-11"
                  value={skillsText}
                  onChange={e => setSkillsText(e.target.value)}
                  placeholder="Excel, SQL, React, Sales, Tally, Digital Marketing…"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" size="lg">
                  This is right
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setStep(1)}
                >
                  Back
                </Button>
              </div>
            </form>
          )}

          {/* STEP 3 — Preferences */}
          {step === 3 && (
            <form
              onSubmit={handleSavePreferences}
              className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7"
            >
              <div>
                <h2
                  className="type-title outline-none"
                  ref={heading}
                  tabIndex={-1}
                >
                  What are you looking for?
                </h2>
                <p className="mt-1 text-muted-foreground">
                  Any line of work: tech, sales, HR, finance or marketing.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="onb-roles">
                  Roles you want (up to five, with commas between)
                </Label>
                <Input
                  id="onb-roles"
                  className="h-11"
                  value={rolesText}
                  onChange={e => setRolesText(e.target.value)}
                  placeholder="Business Analyst, Sales Executive, Frontend Developer, HR Associate"
                />
                <RoleSuggestions value={rolesText} onPick={setRolesText} />
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">
                  Cities you would work in
                </legend>
                <div className="flex flex-wrap gap-2">
                  {CITIES.map(city => (
                    <ToggleChip
                      key={city}
                      pressed={cities.includes(city)}
                      onClick={() =>
                        setCities(list =>
                          list.includes(city)
                            ? list.filter(c => c !== city)
                            : [...list, city]
                        )
                      }
                    >
                      {city}
                    </ToggleChip>
                  ))}
                  <ToggleChip
                    pressed={remote}
                    onClick={() => setRemote(v => !v)}
                  >
                    Remote jobs too
                  </ToggleChip>
                </div>
              </fieldset>

              <div className="space-y-1.5">
                <Label htmlFor="onb-salary">
                  Lowest yearly pay you would take, in lakh rupees (optional)
                </Label>
                <Input
                  id="onb-salary"
                  className="h-11"
                  inputMode="decimal"
                  value={minSalary}
                  onChange={e => setMinSalary(e.target.value)}
                  placeholder="e.g. 4.5"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  type="submit"
                  size="lg"
                  disabled={saveProfile.isPending || confirmProfile.isPending}
                >
                  {saveProfile.isPending ? "Saving…" : "Save and continue"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setStep(2)}
                >
                  Back
                </Button>
              </div>
            </form>
          )}

          {/* STEP 4 — Channel selection */}
          {step === 4 && (
            <section className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
              <div>
                <h2
                  className="type-title outline-none"
                  ref={heading}
                  tabIndex={-1}
                >
                  Choose how you apply
                </h2>
                <p className="mt-1 text-muted-foreground">
                  Pick one now. You can switch at any time.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col rounded-xl border border-border p-5">
                  <Search className="size-5 text-primary" aria-hidden />
                  <h3 className="mt-3 font-semibold">Apply yourself</h3>
                  <p className="mt-1 text-[15px] text-muted-foreground">
                    Browse jobs that fit, check your CV for each one, and keep
                    track of every application. Free.
                  </p>
                  <div className="mt-auto pt-5">
                    <Button asChild className="w-full">
                      <Link href="/jobs">Browse jobs</Link>
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col rounded-xl border border-border p-5">
                  <Mail className="size-5 text-primary" aria-hidden />
                  <h3 className="mt-3 font-semibold">Auto Apply by email</h3>
                  <p className="mt-1 text-[15px] text-muted-foreground [overflow-wrap:anywhere]">
                    {gmailConnected
                      ? `Connected as ${gmail?.email}. HexaCV can send email and can't read your inbox.`
                      : "Sends from your own Gmail, only to verified application addresses. It can send email and can't read your inbox."}
                  </p>
                  <div className="mt-auto pt-5">
                    {gmailConnected ? (
                      <Button asChild variant="outline" className="w-full">
                        <Link href="/auto-apply">Set limits and turn on</Link>
                      </Button>
                    ) : gmail?.available ? (
                      <Button
                        variant="outline"
                        className="w-full"
                        disabled={connectGmail.isPending}
                        onClick={() => connectGmail.mutate()}
                      >
                        Connect Gmail
                      </Button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Gmail sending isn't available here yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(3)}
                >
                  Back
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/dashboard">Go to Home</Link>
                </Button>
              </div>
            </section>
          )}
        </div>

        <aside
          className="rounded-2xl bg-highlight-wash p-6"
          aria-labelledby="onb-aside"
        >
          <current.Art className="hidden lg:block" />
          <h2 id="onb-aside" className="font-semibold lg:mt-5">
            {current.aside}
          </h2>
          <ul className="mt-3 space-y-2.5 text-[15px]">
            {current.facts.map(fact => (
              <li key={fact} className="flex gap-2.5">
                <Check
                  className="mt-1 size-4 shrink-0 text-primary"
                  aria-hidden
                />
                {fact}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
