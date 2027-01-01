/**
 * Turning Auto Apply on, one step at a time: CV, roles and places, Gmail,
 * limits, activate. What the CV already says is shown for checking, not asked.
 */
import { onError } from "@/components/automation/ItemActions";
import { Section } from "@/shared/layout/AppPage";
import { hint } from "@/components/career/Page";
import { ToggleChip, selectClass } from "@/components/jobs/parts";
import { useAuth } from "@/_core/hooks/useAuth";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
import { buildResumeFromParsed } from "@/lib/resumeSections";
import { setupSteps, type StepId } from "@/lib/setup";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";
import { Switch } from "@/shared/ui/switch";
import { resumeSections } from "@shared/applications";
import type { SendRules } from "@shared/automation";
import { CITIES, type CareerProfile } from "@shared/jobs";
import { fillBlanks, suggestProfile } from "@shared/suggestProfile";
import RoleSuggestions from "@/components/RoleSuggestions";
import { Check, Minus, Plus, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];
type Resume = RouterOutputs["resume"]["list"][number];

/** The rules as the server holds them, ready to send back with changes. */
export const rulesOf = ({ rule }: Overview, resumeId: string): SendRules => ({
  resumeId,
  dailyLimit: rule.dailyLimit,
  weeklyLimit: rule.weeklyLimit,
  monthlyLimit: rule.monthlyLimit,
  startTime: rule.startTime,
  endTime: rule.endTime,
  timezone: rule.timezone,
  safeMode: rule.safeMode,
});

export default function Setup({ data }: { data: Overview }) {
  const { user } = useAuth();
  const resumes = trpc.resume.list.useQuery(undefined, { enabled: !!user });
  const profile = trpc.profile.get.useQuery(undefined, { enabled: !!user, refetchOnWindowFocus: false });
  const [opened, setOpened] = useState<StepId | null>(null);

  if (!resumes.data || !profile.data) return <Skeleton className="h-64 rounded-xl" />;

  const steps = setupSteps(data, resumes.data.length > 0);
  const current = opened ?? steps.find(step => !step.done)!.id;
  const resumeId = data.rule.resumeId || resumes.data[0]?.id || "";
  const next = () => setOpened(null);

  return (
    <Section
      title="Set it up"
      note={
        <span aria-live="polite">
          {steps.filter(step => step.done).length} of {steps.length} done
        </span>
      }
    >
      <ol className="border-b border-border">
        {steps.map((step, index) => {
          const now = step.id === current;
          const saved =
            step.id === "cv"
              ? resumes.data.find(cv => cv.id === resumeId)?.title
              : step.id === "gmail"
                ? data.gmail.email
                : step.id === "roles"
                  ? profile.data!.targetRoles.join(", ")
                  : step.id === "limits"
                    ? `Up to ${data.rule.dailyLimit} a day, ${data.rule.startTime} to ${data.rule.endTime}${data.rule.safeMode ? ", test mode" : ""}`
                    : "";
          return (
            <li key={step.id} aria-current={now ? "step" : undefined} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 border-t border-border py-4">
              <span className={`flex size-7 items-center justify-center rounded-full text-sm font-medium ${now ? "bg-primary text-primary-foreground" : step.done ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"}`}>
                {step.done && !now ? <Check className="size-4" aria-label="Done" /> : index + 1}
              </span>
              <div className="min-w-0">
                <div className="flex min-h-7 items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className={now ? "text-lg font-semibold tracking-tight" : step.done ? "font-medium" : "text-muted-foreground"}>{step.title}</h3>
                    {step.done && !now && saved && <p className={`truncate ${hint}`}>{saved}</p>}
                  </div>
                  {step.done && !now && (
                    <Button variant="ghost" className="h-11 text-primary" aria-label={`Change: ${step.title}`} onClick={() => setOpened(step.id)}>
                      Change
                    </Button>
                  )}
                </div>
                {now && (
                  <div className="mt-2 max-w-xl pb-2">
                    {step.id === "cv" && <CvStep resumes={resumes.data} onDone={next} />}
                    {step.id === "roles" && <RolesStep profile={profile.data!} cv={resumes.data.find(cv => cv.id === resumeId)} onDone={next} />}
                    {step.id === "gmail" && <GmailStep data={data} />}
                    {step.id === "limits" && <LimitsStep data={data} resumeId={resumeId} onDone={next} />}
                    {step.id === "activate" && <ActivateStep data={data} ready={steps.slice(0, -1).every(s => s.done)} />}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function CvStep({ resumes, onDone }: { resumes: Resume[]; onDone: () => void }) {
  const utils = trpc.useUtils();
  const fileInput = useRef<HTMLInputElement>(null);
  const { parseFile, parsing, error } = useResumeUpload();
  const create = trpc.resume.create.useMutation({ onError });
  const [chosen, setChosen] = useState(resumes[0]?.id ?? "");
  const pick = trpc.automation.save.useMutation({ onError });
  const overview = utils.automation.overview.getData();

  const upload = async (file: File) => {
    const parsed = await parseFile(file);
    if (!parsed) return;
    const built = buildResumeFromParsed(parsed, { isAuthenticated: true });
    await create.mutateAsync({ title: built.title, templateId: "classic-ats-blue", content: JSON.stringify({ sections: built.sections }) });
    await Promise.all([utils.resume.list.invalidate(), utils.profile.invalidate(), utils.automation.invalidate()]);
    toast.success("CV saved.");
    onDone();
  };

  const busy = parsing || create.isPending;
  return (
    <div className="space-y-3">
      <p className={hint}>Each application starts from it. Upload a PDF, Word or text file.</p>
      {resumes.length > 1 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          CV to start from
          <select className={selectClass} value={chosen} onChange={e => setChosen(e.target.value)}>
            {resumes.map(cv => (
              <option key={cv.id} value={cv.id}>{cv.title}</option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        {resumes.length > 0 && (
          <Button
            className="h-11 sm:flex-none"
            loading={pick.isPending}
            onClick={async () => {
              // Once the other rules exist, the choice of CV is saved with them.
              if (overview?.rule.resumeId && overview.rule.resumeId !== chosen) {
                await pick.mutateAsync(rulesOf(overview, chosen));
                await utils.automation.invalidate();
              }
              onDone();
            }}
          >
            Use this CV
          </Button>
        )}
        <Button variant={resumes.length ? "outline" : "default"} className="h-11 sm:flex-none" disabled={busy} onClick={() => fileInput.current?.click()}>
          <Upload className="h-4 w-4" /> {busy ? "Reading your CV…" : "Upload a CV"}
        </Button>
        <Button asChild variant="ghost" className="h-11">
          <Link href="/builder">Write one instead</Link>
        </Button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept={RESUME_FILE_ACCEPT}
        className="hidden"
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function RolesStep({ profile, cv, onDone }: { profile: CareerProfile; cv?: Resume; onDone: () => void }) {
  const utils = trpc.useUtils();
  // A CV saved before the profile existed still fills the blanks here, for the person to check.
  const [filled] = useState(() => (cv && fillBlanks(profile, suggestProfile(resumeSections(cv.content)))) || profile);
  const [roles, setRoles] = useState(filled.targetRoles.join(", "));
  const [cities, setCities] = useState<string[]>(filled.cities);
  const [remote, setRemote] = useState(!profile.workModes.length || profile.workModes.includes("remote"));
  const [years, setYears] = useState<number | null>(filled.yearsExperience);
  const save = trpc.profile.save.useMutation({ onError });
  const confirm = trpc.automation.confirmProfile.useMutation({ onError });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetRoles = roles.split(",").map(r => r.trim().slice(0, 60)).filter(Boolean).slice(0, 5);
    if (!targetRoles.length) return toast.error("Add at least one role you want.");
    if (years === null) return toast.error("Choose your years of experience.");
    const modes = profile.workModes.length ? profile.workModes : remote ? [] : (["hybrid", "onsite"] as const);
    const workModes = remote
      ? modes.length ? Array.from(new Set([...modes, "remote" as const])) : []
      : modes.filter(mode => mode !== "remote");
    const { updatedAt: _, ...rest } = filled;
    await save.mutateAsync({
      ...rest,
      cities: cities as (typeof CITIES)[number][],
      targetRoles,
      yearsExperience: years,
      workModes: [...workModes],
    });
    await confirm.mutateAsync();
    await Promise.all([utils.profile.invalidate(), utils.automation.invalidate(), utils.jobs.invalidate()]);
    onDone();
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <p className={hint}>Read from your CV. Change anything that's wrong.</p>
      <div className="space-y-2">
        <Label htmlFor="setup-roles">Roles you want (separate with commas)</Label>
        <Input id="setup-roles" className="h-11" placeholder="Frontend developer, Web developer" value={roles} onChange={e => setRoles(e.target.value)} />
        <RoleSuggestions value={roles} onPick={setRoles} />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Cities you'd work in</legend>
        <div className="flex flex-wrap gap-2">
          {CITIES.map(city => (
            <ToggleChip key={city} pressed={cities.includes(city)} onClick={() => setCities(list => (list.includes(city) ? list.filter(c => c !== city) : [...list, city]))}>
              {city}
            </ToggleChip>
          ))}
          <ToggleChip pressed={remote} onClick={() => setRemote(value => !value)}>Remote jobs too</ToggleChip>
        </div>
      </fieldset>
      {profile.yearsExperience === null ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Years of full-time experience
          <select className={selectClass} value={years ?? ""} onChange={e => setYears(e.target.value === "" ? null : Number(e.target.value))}>
            <option value="">Choose</option>
            <option value="0">None yet (fresher)</option>
            {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
              <option key={n} value={n}>{n} {n === 1 ? "year" : "years"}</option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-sm">
          Experience: {profile.yearsExperience === 0 ? "fresher" : `${profile.yearsExperience} ${profile.yearsExperience === 1 ? "year" : "years"}`}.{" "}
          <Link href="/profile" className="underline">Edit the full profile</Link>
        </p>
      )}
      <Button type="submit" className="h-11 w-full sm:w-auto" loading={save.isPending || confirm.isPending}>
        That's right
      </Button>
    </form>
  );
}

function GmailStep({ data }: { data: Overview }) {
  const connect = trpc.gmail.connect.useMutation({ onSuccess: r => window.location.assign(r.url), onError });
  return (
    <div className="space-y-3">
      <p className={hint}>
        {data.gmail.status === "expired"
          ? "Google ended the access. Connect again to carry on."
          : "Emails go from your own address. HexaCV asks only to send; it cannot read your inbox."}
      </p>
      {data.gmail.available ? (
        <Button className="h-11 w-full sm:w-auto" loading={connect.isPending} onClick={() => connect.mutate()}>
          Connect Gmail
        </Button>
      ) : (
        <p className="text-sm">Gmail sending isn't set up on this server yet.</p>
      )}
    </div>
  );
}

export function Stepper({ label, value, max, step = 1, onChange }: { label: string; value: number; max: number; step?: number; onChange: (value: number) => void }) {
  const move = (by: number) => onChange(Math.min(max, Math.max(1, value + by)));
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Lower ${label.toLowerCase()}`} disabled={value <= 1} onClick={() => move(-step)}>
          <Minus className="h-4 w-4" />
        </Button>
        <output className="w-12 text-center font-semibold tabular-nums" aria-live="polite">{value}</output>
        <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Raise ${label.toLowerCase()}`} disabled={value >= max} onClick={() => move(step)}>
          <Plus className="h-4 w-4" />
        </Button>
      </span>
    </div>
  );
}

function LimitsStep({ data, resumeId, onDone }: { data: Overview; resumeId: string; onDone: () => void }) {
  const utils = trpc.useUtils();
  const { settings } = data;
  const [rules, setRules] = useState<SendRules>(() => ({
    ...rulesOf(data, resumeId),
    dailyLimit: Math.min(data.rule.dailyLimit, settings.maxDailyLimit),
  }));
  const set = (patch: Partial<SendRules>) => setRules(current => ({ ...current, ...patch }));
  const save = trpc.automation.save.useMutation({ onError });
  const test = rules.safeMode || settings.forceSafeMode;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // The week must not cut the day short.
    const weeklyLimit = Math.max(rules.weeklyLimit, Math.min(settings.maxWeeklyLimit, rules.dailyLimit * 7));
    await save.mutateAsync({ ...rules, resumeId, weeklyLimit });
    await utils.automation.invalidate();
    onDone();
  };

  return (
    <form className="space-y-3" onSubmit={submit}>
      <Stepper label="Most emails a day" value={rules.dailyLimit} max={settings.maxDailyLimit} onChange={dailyLimit => set({ dailyLimit })} />
      <p className={hint}>Never more than {Math.min(rules.monthlyLimit, settings.maxMonthlyLimit)} in 30 days.</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Send from
          <Input type="time" className="h-11" value={rules.startTime} onChange={e => set({ startTime: e.target.value })} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Until
          <Input type="time" className="h-11" value={rules.endTime} onChange={e => set({ endTime: e.target.value })} required />
        </label>
      </div>
      <p className={hint}>Times are in {rules.timezone}.</p>
      <label className="flex items-start justify-between gap-4 text-sm">
        <span>
          <span className="block font-medium">Test mode</span>
          <span className={hint}>{settings.forceSafeMode ? "Kept on for everyone for now." : "Send every email to yourself first, so you can check it."}</span>
        </span>
        <Switch aria-label="Test mode" checked={test} disabled={settings.forceSafeMode} onCheckedChange={safeMode => set({ safeMode })} />
      </label>
      <Button type="submit" className="h-11 w-full sm:w-auto" loading={save.isPending}>
        Save limits
      </Button>
    </form>
  );
}

function ActivateStep({ data, ready }: { data: Overview; ready: boolean }) {
  const utils = trpc.useUtils();
  const [consent, setConsent] = useState(false);
  const activate = trpc.automation.activate.useMutation({
    onSuccess: async () => {
      toast.success("Auto Apply is on.");
      await utils.automation.invalidate();
    },
    onError,
  });
  const test = data.rule.safeMode || data.settings.forceSafeMode;

  if (!data.allowed) {
    return (
      <div className="space-y-3">
        <p className={hint}>Sending needs a Pro pass.</p>
        <Button asChild className="h-11">
          <Link href="/pricing">Get the Pro pass</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={consent} onChange={e => setConsent(e.target.checked)} />
        <span>
          {test
            ? "Prepare applications and email them to my own address."
            : "Email my CV to employers from my Gmail, without asking me each time, within these limits."}
        </span>
      </label>
      <p className={hint}>
        Each email waits at least {data.settings.delayMinutes} minutes before it goes, and you can pause at any time.
      </p>
      <Button className="h-11 w-full sm:w-auto" disabled={!consent || !ready || activate.isPending} onClick={() => activate.mutate({ consent: true })}>
        {activate.isPending ? "Turning on…" : "Activate Auto Apply"}
      </Button>
      {!ready && <p className={hint}>Finish the steps above first.</p>}
    </div>
  );
}
