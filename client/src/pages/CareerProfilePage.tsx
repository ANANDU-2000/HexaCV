/** What the person can do and wants. Only they change it. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import Details from "@/components/automation/Details";
import { SignInPrompt, ToggleChip, selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { PageHead, Section } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";
import { Switch } from "@/shared/ui/switch";
import { CITIES, EDUCATION_LABEL, EDUCATION_LEVELS, EMPLOYMENT_TYPES, STATES, WORK_MODES, type CareerProfile } from "@shared/jobs";
import { SKILL_NAMES, canonicalSkill } from "@shared/skills";
import { CheckCircle2, CircleDashed, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const MODE_LABEL = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

function ProfileForm({ initial }: { initial: CareerProfile }) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState(initial);
  const [roles, setRoles] = useState(initial.targetRoles.join(", "));
  const [skill, setSkill] = useState("");
  const [excluded, setExcluded] = useState(initial.excludedCompanies.join(", "));
  const update = (patch: Partial<CareerProfile>) => setForm(current => ({ ...current, ...patch }));

  const addSkills = (names: string[]) =>
    setForm(current => ({
      ...current,
      skills: Array.from(new Set([...current.skills, ...names.map(canonicalSkill).filter(Boolean)])).slice(0, 60),
    }));
  const addTyped = () => {
    addSkills(skill.split(",").map(s => s.slice(0, 40)));
    setSkill("");
  };

  const fromResume = async () => {
    const found = await utils.profile.skillsFromResume.fetch();
    if (!found) return toast.info("You don't have a saved resume yet.");
    if (!found.skills.length) return toast.info(`No known skills found in “${found.resumeTitle}”.`);
    addSkills(found.skills);
    toast.success(`Added from “${found.resumeTitle}”. Remove anything that isn't true, then save.`);
  };

  const save = trpc.profile.save.useMutation({
    onSuccess: saved => {
      utils.profile.get.setData(undefined, saved);
      utils.jobs.invalidate();
      setForm(saved);
      toast.success("Profile saved.");
    },
    onError: error => toast.error(error.message),
  });

  const parts: [string, boolean][] = [
    ["Headline", !!form.headline.trim()],
    ["Skills", form.skills.length > 0],
    ["Experience", form.yearsExperience !== null],
    ["Target roles", !!roles.trim()],
    ["Where", form.cities.length > 0 || form.states.length > 0 || form.workModes.length > 0],
  ];
  const filled = parts.filter(([, done]) => done).length;

  return (
    <>
    <section aria-label="Profile progress" className="mt-6 rounded-2xl border border-border bg-highlight-wash p-5">
      <p className="font-semibold">
        {filled === parts.length ? "Everything matching needs is here" : `${filled} of ${parts.length} parts matching uses are filled in`}
      </p>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {parts.map(([name, done]) => {
          const Icon = done ? CheckCircle2 : CircleDashed;
          return (
            <li key={name} className={done ? "flex items-center gap-1.5" : "flex items-center gap-1.5 text-muted-foreground"}>
              <Icon className={done ? "size-4 text-primary" : "size-4"} aria-hidden /> {name}
              <span className="sr-only">{done ? ", filled in" : ", empty"}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">
        Education history, projects and links live in{" "}
        <Link href="/cv" className="font-medium text-primary underline">
          your CV
        </Link>
        .
      </p>
    </section>
    <form
      className="mt-8 [&_input]:scroll-mb-40 [&_select]:scroll-mb-40"
      onSubmit={event => {
        event.preventDefault();
        const { updatedAt, ...input } = form;
        save.mutate({
          ...input,
          cities: input.cities as (typeof CITIES)[number][],
          targetRoles: roles.split(",").map(r => r.trim().slice(0, 60)).filter(Boolean).slice(0, 5),
          excludedCompanies: excluded.split(",").map(c => c.trim().slice(0, 80)).filter(Boolean).slice(0, 50),
        });
      }}
    >
      <Section title="What you do" note="Matching compares these skills with the ones a listing names.">
      <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="headline">Headline</Label>
        <Input id="headline" maxLength={120} placeholder="Computer science graduate, web development" value={form.headline} onChange={e => update({ headline: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="skill">Skills</Label>
        <div className="flex gap-2">
          <Input
            id="skill"
            list="skill-names"
           
            placeholder="Type a skill and press Enter"
            value={skill}
            onChange={e => setSkill(e.target.value)}
            onKeyDown={e => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              addTyped();
            }}
          />
          <Button type="button" variant="outline" onClick={addTyped}>
            Add
          </Button>
        </div>
        <datalist id="skill-names">
          {SKILL_NAMES.map(name => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <div className="flex flex-wrap gap-2">
          {form.skills.map(name => (
            <button
              key={name}
              type="button"
              onClick={() => update({ skills: form.skills.filter(s => s !== name) })}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary-soft px-4 text-sm font-medium text-primary-dark hover:bg-destructive-soft hover:text-destructive"
              aria-label={`Remove ${name}`}
            >
              {name} <X className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
        <Button type="button" variant="secondary" onClick={fromResume}>
          Add skills from my latest resume
        </Button>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="years">Years of full-time experience</Label>
        <select
          id="years"
          className={`${selectClass} w-full`}
          value={form.yearsExperience ?? ""}
          onChange={e => update({ yearsExperience: e.target.value === "" ? null : Number(e.target.value) })}
        >
          <option value="">Choose</option>
          <option value="0">None yet (fresher)</option>
          {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
            <option key={n} value={n}>
              {n} {n === 1 ? "year" : "years"}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="education">Highest qualification</Label>
        <select id="education" className={`${selectClass} w-full`} value={form.education} onChange={e => update({ education: e.target.value as CareerProfile["education"] })}>
          {EDUCATION_LEVELS.map(level => (
            <option key={level} value={level}>
              {EDUCATION_LABEL[level]}
            </option>
          ))}
        </select>
      </div>
      </div>
      </div>
      </Section>

      <Section title="What you want" note="Up to five roles, and the kind of contract.">
      <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="roles">Roles you want (up to five, separated by commas)</Label>
        <Input id="roles" placeholder="Frontend developer, Data analyst" value={roles} onChange={e => setRoles(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Kind of job</legend>
        <div className="flex flex-wrap gap-2">
          {EMPLOYMENT_TYPES.map(type => (
            <ToggleChip key={type} pressed={form.employmentTypes.includes(type)} onClick={() => update({ employmentTypes: toggle(form.employmentTypes, type) })}>
              <span className="capitalize">{type}</span>
            </ToggleChip>
          ))}
        </div>
      </fieldset>
      </div>
      </Section>

      <Section title="Where" note="Jobs elsewhere are marked as different, not hidden.">
      <div className="space-y-6">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Cities you'd work in</legend>
        <div className="flex flex-wrap gap-2">
          {CITIES.map(city => (
            <ToggleChip key={city} pressed={form.cities.includes(city)} onClick={() => update({ cities: toggle(form.cities, city) })}>
              {city}
            </ToggleChip>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="sr-only">States and moving</legend>
        <details open={initial.states.length > 0} className="border-y border-border">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium">
          Or anywhere in these states{form.states.length > 0 && ` (${form.states.length} chosen)`}
        </summary>
        <div className="flex flex-wrap gap-2 pb-4">
          {STATES.map(state => (
            <ToggleChip key={state} pressed={form.states.includes(state)} onClick={() => update({ states: toggle(form.states, state) })}>
              {state}
            </ToggleChip>
          ))}
        </div>
        </details>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-primary" checked={form.relocate} onChange={e => update({ relocate: e.target.checked })} />
          I'd move for a job outside these places
        </label>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Work mode</legend>
        <div className="flex flex-wrap gap-2">
          {WORK_MODES.map(mode => (
            <ToggleChip key={mode} pressed={form.workModes.includes(mode)} onClick={() => update({ workModes: toggle(form.workModes, mode) })}>
              {MODE_LABEL[mode]}
            </ToggleChip>
          ))}
        </div>
      </fieldset>
      </div>
      </Section>

      <Section title="Limits" note="Jobs below this pay, or at these companies, are left out.">
      <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="salary">Lowest yearly pay you'd take, in lakh rupees (optional)</Label>
        <Input id="salary" type="number" min={0} max={500} step="0.5" value={form.minSalaryLpa ?? ""} onChange={e => update({ minSalaryLpa: e.target.value === "" ? null : Number(e.target.value) })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="excluded">Companies to leave out (separated by commas)</Label>
        <Input id="excluded" value={excluded} onChange={e => setExcluded(e.target.value)} />
      </div>
      </div>
      </Section>

      {/* Stays in reach above the phone tabs while the long form scrolls. */}
      <div className="sticky bottom-16 z-10 -mx-4 flex gap-2 border-t border-border bg-background px-4 py-3 md:bottom-[5.5rem] md:mx-0 lg:bottom-0 md:justify-end md:px-0">
        <Button type="submit" size="lg" className="flex-1 md:order-2 md:flex-none" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save profile"}
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/jobs">See jobs</Link>
        </Button>
      </div>
    </form>
    </>
  );
}

/** The same details the setup questions save, all in one place to change. */
function FormDetails() {
  const utils = trpc.useUtils();
  const query = trpc.cloudApply.myDetails.useQuery(undefined, { refetchOnWindowFocus: false });
  const save = trpc.cloudApply.details.useMutation({
    onSuccess: () => {
      void utils.cloudApply.invalidate();
      toast.success("Details saved.");
    },
    onError: error => toast.error(error.message),
  });
  if (!query.data) return query.isError ? <p className="mt-8 text-sm">Your form details didn't load. Refresh to try again.</p> : null;
  return (
    <div className="mt-10">
      <Section title="For company forms" note="Read from your CV where it says. Used on forms, and in emails when an employer asks.">
        <Details saved={query.data} saving={save.isPending} hide={["experience"]} onSave={details => save.mutate({ details })} />
      </Section>
    </div>
  );
}

/** How often Home asks whether anything is new. */
function NewsOften() {
  const utils = trpc.useUtils();
  const state = trpc.cv.state.useQuery();
  const save = trpc.cv.newsWeekly.useMutation({ onSuccess: () => utils.cv.state.invalidate(), onError: error => toast.error(error.message) });
  if (!state.data) return null;
  return (
    <label className="mt-8 flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-border bg-card px-4 py-3">
      <span>
        <span className="block font-semibold">Ask me every week if anything is new</span>
        <span className="block text-sm text-muted-foreground">A new skill, job, course or pay. Otherwise we ask once a month.</span>
      </span>
      <Switch checked={save.isPending ? save.variables.weekly : state.data.weekly} disabled={save.isPending} onCheckedChange={weekly => save.mutate({ weekly })} />
    </label>
  );
}

export default function CareerProfilePage() {
  const { user } = useAuth();
  const profile = trpc.profile.get.useQuery(undefined, { enabled: !!user, refetchOnWindowFocus: false });

  return (
    <DashboardLayout>
      <div>
        <PageHead title="My details" intro="Used to compare jobs with what you can do. Only you change it." />
        {!user && <div className="mt-8"><SignInPrompt title="Your profile lives in your account" body="Log in to add your skills and preferences." /></div>}
        {user && profile.isLoading && <Skeleton className="mt-8 h-96" />}
        {profile.isError && <p className="text-sm">{profile.error.message}</p>}
        {user && profile.data && <><ProfileForm initial={profile.data} /><FormDetails /><NewsOften /></>}
      </div>
    </DashboardLayout>
  );
}
