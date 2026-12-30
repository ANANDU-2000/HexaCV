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
import { Check, CheckCircle2, Mail, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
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
import { CITIES, EMPTY_PROFILE, type CareerProfile } from "@shared/jobs";
import { fillBlanks, suggestProfile } from "@shared/suggestProfile";
import type { ParsedResume } from "@shared/types";

const STEPS = [
  { id: 1, title: "Your CV", short: "CV" },
  { id: 2, title: "Confirm profile", short: "Profile" },
  { id: 3, title: "Job preferences", short: "Roles" },
  { id: 4, title: "Application channel", short: "Channel" },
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
  const profile = trpc.profile.get.useQuery(undefined, { enabled: !!user, refetchOnWindowFocus: false });
  const overview = trpc.automation.overview.useQuery(undefined, { enabled: !!user });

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
  const confirmProfile = trpc.automation.confirmProfile.useMutation({ onError });
  const connectGmail = trpc.gmail.connect.useMutation({ onSuccess: r => window.location.assign(r.url), onError });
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

  // Handle Google OAuth return to /onboarding?ticket=...
  const handledOAuth = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(search);
    const ticket = params.get("ticket");
    const result = params.get("gmail");
    if (!user || handledOAuth.current || (!ticket && !result)) return;
    handledOAuth.current = true;
    if (ticket) finishGmail.mutate({ ticket });
    else toast.error(result === "cancelled" ? "Gmail wasn't connected." : "Gmail couldn't be connected. Try again.");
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
    const built = buildResumeFromParsed(draft.parsed as ParsedResume, { isAuthenticated: true });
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
        await Promise.all([utils.resume.list.invalidate(), utils.profile.invalidate(), utils.automation.invalidate()]);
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
    const cv = resumes.data?.find(r => r.id === (selectedResumeId || resumes.data?.[0]?.id));
    const parsedFromDraft = draft?.parsed;

    if (user && (profile.isLoading || resumes.isLoading)) return;
    if (!user && !parsedFromDraft) return;

    const filled = (cv ? fillBlanks(base, suggestProfile(resumeSections(cv.content))) : null) ?? base;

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
  }, [hydrated, user, profile.data, profile.isLoading, resumes.data, resumes.isLoading, draft, selectedResumeId]);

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
      await Promise.all([utils.resume.list.invalidate(), utils.profile.invalidate(), utils.automation.invalidate()]);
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
    const targetRoles = rolesText.split(",").map(r => r.trim().slice(0, 60)).filter(Boolean).slice(0, 5);
    if (!targetRoles.length) {
      toast.error("Add at least one target role.");
      return;
    }
    const skills = skillsText.split(",").map(s => s.trim().slice(0, 50)).filter(Boolean).slice(0, 40);
    const currentModes = profile.data?.workModes ?? [];
    const baseModes = currentModes.length ? currentModes : remote ? [] : (["hybrid", "onsite"] as const);
    const workModes = remote
      ? baseModes.length ? Array.from(new Set([...baseModes, "remote" as const])) : []
      : baseModes.filter(m => m !== "remote");
    const parsedSalary = minSalary.trim() ? Number(minSalary.replace(/[^\d.]/g, "")) : null;

    await saveProfile.mutateAsync({
      ...(profile.data ? { ...profile.data } : EMPTY_PROFILE),
      targetRoles,
      cities: cities as (typeof CITIES)[number][],
      workModes: [...workModes],
      yearsExperience: years ?? 0,
      minSalaryLpa: parsedSalary && Number.isFinite(parsedSalary) && parsedSalary > 0 ? parsedSalary : null,
      skills: skills.length ? skills : (profile.data?.skills ?? []),
    });
    await confirmProfile.mutateAsync();
    await Promise.all([utils.profile.invalidate(), utils.automation.invalidate(), utils.jobs.invalidate()]);
    toast.success("Preferences saved.");
    setStep(4);
  };

  if (authLoading || savingDraft) {
    return (
      <div className="max-w-2xl space-y-4">
        <h1 className="font-display text-3xl">Setting up your profile…</h1>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  const gmail = overview.data?.gmail;
  const gmailConnected = gmail?.status === "connected";

  return (
    <div className="max-w-2xl space-y-6 pb-8">
      <header>
        <h1 className="font-display text-3xl">Set up HexaCV</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One profile. Four short steps. Nothing is sent to an employer without your approval.
        </p>
      </header>

      {/* Linear step indicator */}
      <ol className="grid grid-cols-4 gap-1.5 list-none p-0 sm:gap-2" aria-label="Onboarding progress">
        {STEPS.map(item => {
          const done = step > item.id;
          const active = step === item.id;
          return (
            <li key={item.id} className="min-w-0">
              <button
                type="button"
                onClick={() => (done ? setStep(item.id) : undefined)}
                disabled={!done && !active}
                className={`flex w-full min-w-0 flex-col items-start overflow-hidden rounded-xl border px-2.5 py-2 text-left transition-colors sm:px-3 sm:py-2.5 ${
                  active
                    ? "border-primary bg-primary/5 text-foreground"
                    : done
                      ? "border-border bg-card text-foreground hover:bg-muted"
                      : "border-border bg-muted/40 text-muted-foreground"
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  {done ? <Check className="h-3.5 w-3.5 text-[color:var(--success)]" aria-hidden /> : `0${item.id}`}
                </span>
                <span className="mt-0.5 w-full truncate text-xs font-medium sm:hidden">{item.short}</span>
                <span className="mt-0.5 hidden w-full truncate text-xs font-medium sm:block">{item.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <ParseLoader open={parsing} phase={phase} />

      {/* STEP 1 — CV */}
      {step === 1 && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <div>
            <h2 className="font-display text-xl">1. Upload your CV</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We extract your experience and skills once. No account required to start.
            </p>
          </div>

          {user && (resumes.data?.length ?? 0) > 0 && (
            <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
              <Label htmlFor="onb-cv">Use an existing saved CV</Label>
              <select
                id="onb-cv"
                className={`${selectClass} w-full`}
                value={selectedResumeId}
                onChange={e => setSelectedResumeId(e.target.value)}
              >
                {resumes.data!.map(cv => (
                  <option key={cv.id} value={cv.id}>{cv.title}</option>
                ))}
              </select>
              <Button className="mt-2 h-11 w-full sm:w-auto" onClick={() => setStep(2)}>
                Continue with this CV
              </Button>
            </div>
          )}

          {draft && !user && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
              <p className="font-semibold text-foreground">
                Draft ready: {draft.name || draft.filename || "Your CV"}
              </p>
              {!!draft.sectionsFound?.length && (
                <p className="mt-0.5 text-muted-foreground">Found: {draft.sectionsFound.join(", ")}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button className="h-11" asChild>
                  <a href={getLoginUrl("/onboarding")}>Sign in to save &amp; continue</a>
                </Button>
                <Button variant="outline" className="h-11" asChild>
                  <Link href="/cv/view?from=draft">Preview draft first</Link>
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant={user && (resumes.data?.length ?? 0) > 0 ? "outline" : "accent"}
              className="h-12 flex-1"
              disabled={parsing || createResume.isPending}
              onClick={() => fileInput.current?.click()}
            >
              <Upload className="mr-2 h-4 w-4" aria-hidden />
              {parsing ? "Reading your CV…" : "Upload PDF or Word CV"}
            </Button>
            <Button asChild variant="outline" className="h-12">
              <Link href="/builder/scratch">Write from scratch</Link>
            </Button>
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
          {uploadError && <p role="alert" className="text-sm text-destructive">{uploadError}</p>}
          <p className="text-xs text-muted-foreground">
            Prefer LinkedIn text? <Link href="/builder/linkedin" className="text-primary underline">Paste your LinkedIn profile</Link>.
          </p>
        </section>
      )}

      {/* STEP 2 — Confirm Profile */}
      {step === 2 && (
        <form onSubmit={handleConfirmProfile} className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <div>
            <h2 className="font-display text-xl">2. Confirm your profile</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Check what we read from your CV. Fix anything that doesn't look right.
            </p>
          </div>

          {!user && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
              <p className="font-medium text-foreground">Save your draft to continue</p>
              <p className="mt-1 text-muted-foreground">
                Your uploaded CV stays safely in this browser until you sign in.
              </p>
              <Button asChild className="mt-3 h-11">
                <a href={getLoginUrl("/onboarding")}>Sign in or create free account</a>
              </Button>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="onb-name">Full name</Label>
            <Input id="onb-name" className="h-11" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-years">Years of full-time experience</Label>
            <select
              id="onb-years"
              className={`${selectClass} w-full`}
              value={years ?? ""}
              onChange={e => setYears(e.target.value === "" ? null : Number(e.target.value))}
            >
              <option value="">Choose experience</option>
              <option value="0">None yet (fresher / student)</option>
              {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
                <option key={n} value={n}>{n} {n === 1 ? "year" : "years"}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-skills">Key skills (separate with commas)</Label>
            <Input
              id="onb-skills"
              className="h-11"
              value={skillsText}
              onChange={e => setSkillsText(e.target.value)}
              placeholder="Excel, SQL, React, Sales, Tally, Digital Marketing…"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button type="submit" variant="accent" className="h-12 px-6">
              Looks right — continue
            </Button>
            <Button type="button" variant="outline" className="h-12" onClick={() => setStep(1)}>
              Back
            </Button>
          </div>
        </form>
      )}

      {/* STEP 3 — Preferences */}
      {step === 3 && (
        <form onSubmit={handleSavePreferences} className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <div>
            <h2 className="font-display text-xl">3. Job preferences</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell HexaCV which openings to match — across tech, sales, HR, finance or marketing.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-roles">Target roles (up to 5, comma-separated)</Label>
            <Input
              id="onb-roles"
              className="h-11"
              value={rolesText}
              onChange={e => setRolesText(e.target.value)}
              placeholder="Business Analyst, Sales Executive, Frontend Developer, HR Associate"
            />
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Preferred cities &amp; work mode</legend>
            <div className="flex flex-wrap gap-2">
              {CITIES.map(city => (
                <ToggleChip
                  key={city}
                  pressed={cities.includes(city)}
                  onClick={() => setCities(list => (list.includes(city) ? list.filter(c => c !== city) : [...list, city]))}
                >
                  {city}
                </ToggleChip>
              ))}
              <ToggleChip pressed={remote} onClick={() => setRemote(v => !v)}>
                Remote jobs too
              </ToggleChip>
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="onb-salary">Minimum expected annual salary in LPA (optional)</Label>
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
            <Button type="submit" variant="accent" className="h-12 px-6" disabled={saveProfile.isPending || confirmProfile.isPending}>
              {saveProfile.isPending ? "Saving…" : "Save preferences"}
            </Button>
            <Button type="button" variant="outline" className="h-12" onClick={() => setStep(2)}>
              Back
            </Button>
          </div>
        </form>
      )}

      {/* STEP 4 — Channel selection */}
      {step === 4 && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <div>
            <h2 className="font-display text-xl">4. Choose how you apply</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick one or switch anytime. Auto Apply stays off until you explicitly activate it.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">Authorized Gmail Auto Apply</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {gmailConnected
                    ? `Connected as ${gmail?.email}. HexaCV asks only to send email — never to read your inbox.`
                    : "Emails go from your own Gmail only to verified application addresses. HexaCV asks only to send — never to read your inbox."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {gmailConnected ? (
                    <Button asChild variant="accent" className="h-11">
                      <Link href="/auto-apply">Configure limits &amp; activate</Link>
                    </Button>
                  ) : gmail?.available ? (
                    <Button className="h-11" disabled={connectGmail.isPending} onClick={() => connectGmail.mutate()}>
                      Connect Gmail
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                      Gmail sending isn't configured on this server yet.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--success)]" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">Review &amp; apply manually (free)</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Browse matching openings, inspect grounded CV tailoring and track every application. You can turn on Gmail Auto Apply later.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="h-11">
                    <Link href="/jobs">Browse matching jobs</Link>
                  </Button>
                  <Button asChild variant="ghost" className="h-11">
                    <Link href="/dashboard">Go to Home</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" variant="ghost" className="h-11" onClick={() => setStep(3)}>
              Back to preferences
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
