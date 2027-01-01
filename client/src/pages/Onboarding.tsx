/**
 * The first visit. Hexa asks one thing at a time: the CV, whether it was read
 * right, the jobs wanted and the places. Nobody needs an account before that.
 * Then, once, what is left for applying: see SetupMore.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import { RESUME_FILE_ACCEPT, useResumeUpload } from "@/_core/hooks/useResumeUpload";
import { AddOwn, Ask, BigButton, BigLink, Chip, Chips, quiet } from "@/components/home/Ask";
import SetupMore from "@/components/home/SetupMore";
import { Hexa } from "@/components/landing/Characters";
import { getLoginUrl } from "@/const";
import { clearEntryDraft, createDraftId, loadEntryDraft, saveEntryDraft, summarizeParsed, type EntryDraft } from "@/lib/entryDraft";
import { answersFrom, firstName, keepAnswers, loadAnswers, profileWith, questionsFor, stillCounts, type Answers, type Question } from "@/lib/firstVisit";
import { knownRows } from "@/lib/setup";
import { buildResumeFromParsed } from "@/lib/resumeSections";
import { prefillTargetRoleFromParsed } from "@/lib/targetDraft";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { mergeContent, resumeSections } from "@shared/applications";
import { cityOf } from "@shared/suggestProfile";
import { CITIES, EMPTY_PROFILE, type City } from "@shared/jobs";
import { suggestRoles } from "@shared/roles";
import type { ParsedResume } from "@shared/types";
import { Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation, useSearch } from "wouter";

type Step = "cv" | "no-cv" | Question | "account" | "none";

type Review = Pick<RouterOutputs["automation"]["overview"], "review" | "counts">;

const MAX_ROLES = 5;
/** A short phone holds fewer before the page has to scroll. */
const FIRST_SKILLS = window.innerHeight < 700 ? 7 : 12;
const PHASE: Record<string, string> = {
  uploading: "Sending the file",
  extracting: "Finding your work, skills and studies",
  done: "Done",
};
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter(i => i !== item) : [...list, item]);

export default function Onboarding() {
  const { user, loading } = useAuth();
  const utils = trpc.useUtils();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());
  // Google comes back with its own words in the address, and no step.
  const more = params.get("step") === "more" || params.has("ticket") || params.has("gmail");
  const asked = params.get("step") as Step | null;

  const resumes = trpc.resume.list.useQuery(undefined, { enabled: !!user });
  const profile = trpc.profile.get.useQuery(undefined, { enabled: !!user, refetchOnWindowFocus: false });
  const createResume = trpc.resume.create.useMutation();
  const saveProfile = trpc.profile.save.useMutation();
  const confirmProfile = trpc.automation.confirmProfile.useMutation();
  const { parseFile, parsing, phase, error: uploadError } = useResumeUpload();

  const [draft, setDraft] = useState<EntryDraft | null>(() => loadEntryDraft());
  const [answers, setAnswers] = useState<Answers | null>(() => loadAnswers());
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  /** What was looked through when nothing fitted. */
  const [empty, setEmpty] = useState<Review | null>(null);
  const [shownSkills, setShownSkills] = useState(FIRST_SKILLS);
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Answered before this account was open. */
  const asGuest = useRef(!!draft);
  /** Setting up for the first time, so there is more to ask after the jobs are found. */
  const [firstTime, setFirstTime] = useState(false);

  useEffect(() => {
    document.title = "Get started | HexaCV";
  }, []);
  useEffect(() => keepAnswers(answers), [answers]);

  const go = (step: Step, replace = false) => {
    // A warning about this question is no help on the next one.
    toast.dismiss("ask");
    navigate(`/onboarding?step=${step}`, { replace });
  };
  const set = (patch: Partial<Answers>) => setAnswers(now => now && { ...now, ...patch });
  const sectionsOf = (parsed: unknown) => buildResumeFromParsed(parsed as ParsedResume, { isAuthenticated: !!user });

  /** Saves a CV that so far lives only in this browser. */
  const saveCv = async (parsed: unknown) => {
    const built = sectionsOf(parsed);
    await createResume.mutateAsync({ title: built.title, templateId: "classic-ats-blue", content: JSON.stringify({ sections: built.sections }) });
    clearEntryDraft();
    setDraft(null);
    await Promise.all([utils.resume.list.invalidate(), utils.profile.invalidate(), utils.automation.invalidate()]);
  };

  const finish = async (last: Answers) => {
    setSaving(true);
    setFailed(false);
    try {
      if (draft?.parsed) await saveCv(draft.parsed);
      const [saved, before] = await Promise.all([utils.profile.get.fetch(), utils.automation.overview.fetch().catch(() => null)]);
      // Going back to change a city doesn't end the setup early.
      const first = firstTime || !before?.rule.confirmedAt;
      setFirstTime(first);
      await saveProfile.mutateAsync(profileWith(last, saved, asGuest.current));
      await confirmProfile.mutateAsync();
      await Promise.all([utils.profile.invalidate(), utils.automation.invalidate(), utils.jobs.invalidate()]);
      // The cards are what matters; if they can't be counted, their own page says so.
      const found = await utils.automation.overview.fetch().catch(() => null);
      const open = found?.review.toPick ?? 0;
      if (found && !open) {
        setEmpty(found);
        setAnswers({ ...last, ready: false });
        setSaving(false);
        return go("none", true);
      }
      setAnswers({ ...last, ready: false });
      // This page may be gone before that is kept; kept as ready, they would be saved again next time.
      keepAnswers(null);
      setSaving(false);
      navigate(first ? "/onboarding?step=more" : "/jobs?show=fits", { replace: true });
      if (open) toast(`${open} open ${open === 1 ? "job fits" : "jobs fit"} you. ${first ? "A few quick questions first." : "Swipe right for yes."}`, { id: "pick", position: "top-center", duration: 6000 });
    } catch {
      setSaving(false);
      setFailed(true);
    }
  };

  const handleFile = async (file: File) => {
    const parsed = await parseFile(file);
    if (!parsed) return;
    const { name, sectionsFound } = summarizeParsed(parsed);
    prefillTargetRoleFromParsed(parsed);
    const next: EntryDraft = { id: createDraftId(), source: "upload", filename: file.name, parsed, name, sectionsFound, createdAt: new Date().toISOString() };
    // Kept here until an account holds it, so a failed save loses nothing.
    saveEntryDraft(next);
    setDraft(next);
    asGuest.current = !user;
    setAnswers({ ...answersFrom({ sections: sectionsOf(parsed).sections, profile: profile.data ?? EMPTY_PROFILE, name: name ?? user?.name, newCv: true }), draftId: next.id });
    setShownSkills(FIRST_SKILLS);
    go("found");
    if (user) await saveCv(parsed).catch(() => undefined);
  };

  const fromSaved = () => {
    const cv = resumes.data?.[0];
    if (!cv || !profile.data) return;
    setAnswers(answersFrom({ sections: resumeSections(cv.content), profile: profile.data, name: user?.name, newCv: false }));
  };

  // What is already here, a CV from this browser or the account, is read instead of asked for.
  const ready = !loading && (!user || (!!resumes.data && !!profile.data));
  const started = useRef(false);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (stillCounts(answers, draft?.id, !!user)) {
      if (user && answers.ready) void finish(answers);
      return;
    }
    if (draft?.parsed) {
      const { name } = summarizeParsed(draft.parsed);
      setAnswers({ ...answersFrom({ sections: sectionsOf(draft.parsed).sections, profile: profile.data ?? EMPTY_PROFILE, name: name ?? user?.name, newCv: true }), draftId: draft.id });
      if (user) void saveCv(draft.parsed).catch(() => undefined);
    } else if (draft?.rawText) {
      void handleFile(new File([draft.rawText], "cv.txt", { type: "text/plain" }));
    } else {
      setAnswers(null);
      fromSaved();
    }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const cvHere = draft?.parsed ?? resumes.data?.[0]?.content;
  const facts = useMemo(() => {
    if (!cvHere) return { cv: false };
    const { experiences = [], educations = [] } = mergeContent(draft?.parsed ? sectionsOf(draft.parsed).sections : resumeSections(cvHere as string));
    const now = experiences.find(e => e.current) ?? experiences[0];
    return { cv: true, work: [now?.role, now?.company].filter(Boolean).join(", "), study: educations[0]?.degree || educations[0]?.institution };
  }, [cvHere]); // eslint-disable-line react-hooks/exhaustive-deps

  const questions = answers ? questionsFor(answers) : [];
  const step: Step = !answers
    ? asked === "no-cv" ? "no-cv" : "cv"
    : asked === "cv" || asked === "no-cv" || asked === "years" || (asked === "account" && !user) || (asked === "none" && !!empty) || questions.includes(asked as Question)
      ? (asked as Step)
      : "found";
  const at = questions.indexOf(step as Question);
  const of = Math.max(4, questions.length + 1);
  const frame = {
    id: step,
    of,
    known: knownRows({ ...facts, skills: answers?.skills.length, roles: answers?.roles, cities: step === "account" || step === "none" || at > questions.indexOf("roles") ? answers?.cities : undefined, step, left: null }),
    done: step === "account" || step === "none" ? of : at < 0 ? 1 : at + 2,
    leave: user ? "/dashboard" : "/",
    onBack: step === "cv" ? undefined : () => go(step === "no-cv" ? "cv" : step === "account" || step === "none" ? "cities" : step === "years" && !answers?.askYears ? "found" : (questions[at - 1] ?? "cv")),
  };
  const onward = () => {
    const next = questions[at + 1];
    if (next) return go(next);
    if (!answers) return;
    const last = { ...answers, ready: true };
    setAnswers(last);
    if (user) void finish(last);
    else go("account");
  };

  const picker = (
    <input
      ref={fileInput}
      type="file"
      accept={RESUME_FILE_ACCEPT}
      aria-label="Your CV file"
      className="sr-only"
      tabIndex={-1}
      onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void handleFile(file);
      }}
    />
  );

  if (resumes.isError || profile.isError) {
    return (
      <Ask {...frame} id="offline" onBack={undefined} title="That didn't load" hint="Check the internet and try again." foot={<BigButton onClick={() => void Promise.all([resumes.refetch(), profile.refetch()])}>Try again</BigButton>} />
    );
  }

  if (!ready || saving || parsing) {
    return (
      <Ask {...frame} id="wait" onBack={undefined} mood={saving ? "sending" : "happy"} title={parsing ? "Reading your CV" : saving ? "Finding jobs that fit you" : "One moment"}>
        <div className="grid flex-1 place-content-center justify-items-center gap-6 py-10 md:place-content-start md:justify-items-start md:pl-4" role="status">
          {parsing ? (
            <>
              <div className="ask-scan" aria-hidden>{[60, 90, 80, 40, 95, 88, 70, 45, 92, 84].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</div>
              <p className="text-lg">{PHASE[phase] ?? "Opening the file"}. Usually under a minute.</p>
            </>
          ) : (
            <Hexa mood={saving ? "sending" : "happy"} className="h-56 w-auto md:hidden" />
          )}
        </div>
      </Ask>
    );
  }

  const mine = resumes.data?.find(r => !r.tailored) ?? resumes.data?.[0];
  if (user && more && mine) return <SetupMore resumeId={mine.id} name={answers?.name || firstName(user.name)} known={(step, left) => knownRows({ ...facts, skills: profile.data?.skills.length, roles: profile.data?.targetRoles, cities: profile.data?.cities, step, left })} />;

  if (failed && answers) {
    return (
      <Ask {...frame} id="failed" onBack={() => setFailed(false)} title="That didn't save" hint="Your answers are still here. Check the internet and try again." foot={<BigButton onClick={() => void finish(answers)}>Try again</BigButton>} />
    );
  }

  if (step === "none" && answers && empty) {
    const { addCity, addRole } = empty.review;
    const byRole = !!addRole && addRole.count > (addCity?.count ?? 0);
    const again = (cities: City[], roles = answers.roles) => {
      const last = { ...answers, cities, roles };
      setAnswers(last);
      void finish(last);
    };
    return (
      <Ask
        {...frame}
        title="Nothing fits all of that today."
        hint={`I looked through ${empty.counts.discovered.toLocaleString("en-IN")} jobs. Change one thing and I'll look again.`}
        foot={
          <>
            {byRole ? (
              <BigButton onClick={() => again(answers.cities, [...answers.roles, addRole.role])}>Add {addRole.role}: {addRole.count} {addRole.count === 1 ? "job" : "jobs"}</BigButton>
            ) : addCity ? (
              <BigButton onClick={() => again([...answers.cities, addCity.city as City])}>Add {addCity.city}: {addCity.count} {addCity.count === 1 ? "job" : "jobs"}</BigButton>
            ) : answers.cities.length ? (
              <BigButton onClick={() => again([])}>Look anywhere in India</BigButton>
            ) : (
              <BigButton onClick={() => go("roles")}>Add another job name</BigButton>
            )}
            {(byRole || addCity || answers.cities.length > 0) && <button type="button" className={quiet} onClick={() => go("roles")}>Add another job name</button>}
            {firstTime ? <button type="button" className={quiet} onClick={() => navigate("/onboarding?step=more")}>Go on anyway</button> : <Link href="/jobs" className={quiet}>Show me close ones</Link>}
          </>
        }
      >
        <div className="grid min-h-40 flex-1 place-items-center md:hidden"><Hexa className="h-[min(16rem,32dvh)] w-auto" /></div>
      </Ask>
    );
  }

  if (step === "no-cv") {
    return (
      <Ask
        {...frame}
        title="No problem. Which is easier?"
        hint="Both make a CV you can use anywhere."
        foot={<><BigLink href="/builder/scratch">Answer a few questions</BigLink><Link href="/builder/linkedin" className={quiet}>Paste my LinkedIn profile</Link></>}
      >
        <div className="grid flex-1 place-items-center md:hidden"><Hexa className="h-60 w-auto" /></div>
      </Ask>
    );
  }

  if (step === "cv" || !answers) {
    const saved = resumes.data?.[0];
    return (
      <div
        onDragOver={event => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={event => {
          event.preventDefault();
          setOver(false);
          const file = event.dataTransfer.files[0];
          if (file) void handleFile(file);
        }}
      >
        <Ask
          {...frame}
          title={over ? "Drop it here" : <>Hi, I'm Hexa.<br />Give me your CV.</>}
          hint="I read it once and find jobs that fit you."
          foot={
            <>
              <BigButton onClick={() => fileInput.current?.click()}><Upload className="size-5" strokeWidth={2.75} aria-hidden /> Upload my CV</BigButton>
              {saved ? (
                <button type="button" className={quiet} onClick={() => { fromSaved(); go("found"); }}><span className="truncate">Use my saved CV</span></button>
              ) : (
                <button type="button" className={quiet} onClick={() => go("no-cv")}>I don't have a CV yet</button>
              )}
              <p className="text-center text-sm md:text-left">{user ? "PDF or Word." : "PDF or Word. No account needed."}</p>
            </>
          }
        >
          {picker}
          {uploadError && <p role="alert" className="rounded-2xl bg-white px-4 py-3 font-medium text-[#B3361F]">{/temporarily unavailable/i.test(uploadError) ? "I can't read files right now. Try again in a few minutes." : uploadError}</p>}
          <div className="grid min-h-44 flex-1 place-items-center md:hidden"><Hexa className="h-[min(17rem,34dvh)] w-auto" /></div>
        </Ask>
      </div>
    );
  }

  if (step === "found") {
    const { skillChoices, skills, years } = answers;
    return (
      <Ask
        {...frame}
        title={`Here's what I found${answers.name ? `, ${answers.name}` : ""}.`}
        hint={skillChoices.length ? "Tap any skill that's wrong to take it off." : "I couldn't see any skills I know. Add two or three."}
        foot={
          <BigButton onClick={() => (skills.length ? onward() : toast.error("Keep or add at least one skill.", { id: "ask", position: "top-center" }))}>Looks right</BigButton>
        }
      >
        {years !== null && !answers.askYears && (
          <p className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white/12 py-1.5 pl-4 pr-1.5 font-semibold">
            {years === 0 ? "No full-time job yet" : `${years} ${years === 1 ? "year" : "years"} of full-time work`}
            <button type="button" className="min-h-11 rounded-full px-4 underline underline-offset-4" onClick={() => go("years")}>Change</button>
          </p>
        )}
        <Chips label="Your skills">
          {skillChoices.slice(0, shownSkills).map((skill, i) => <Chip key={skill} at={i} on={skills.includes(skill)} onClick={() => set({ skills: toggle(skills, skill) })}>{skill}</Chip>)}
          {skillChoices.length > shownSkills && <button type="button" className={quiet} onClick={() => setShownSkills(40)}>Show {skillChoices.length - shownSkills} more</button>}
        </Chips>
        <AddOwn
          ask="skills"
          label="Add a skill"
          placeholder="Add a skill"
          max={40}
          onAdd={added => {
            const fresh = added.filter(a => !skillChoices.some(s => s.toLowerCase() === a.toLowerCase()));
            set({ skillChoices: [...fresh, ...skillChoices].slice(0, 40), skills: [...fresh, ...skills].slice(0, 40) });
          }}
        />
      </Ask>
    );
  }

  if (step === "years") {
    const choose = (years: number) => {
      set({ years });
      if (answers.askYears) onward();
      else go("found");
    };
    return (
      <Ask {...frame} title="How long have you worked full time?" hint="Internships don't count here.">
        <Chips label="Years of full-time work">
          <Chip at={0} on={answers.years === 0} onClick={() => choose(0)}>Not yet, I'm a fresher</Chip>
          {Array.from({ length: 9 }, (_, i) => i + 1).map(n => <Chip key={n} at={n} on={answers.years === n} onClick={() => choose(n)}>{n} {n === 1 ? "year" : "years"}</Chip>)}
          <Chip at={10} on={(answers.years ?? 0) >= 10} onClick={() => choose(Math.max(10, answers.years ?? 0))}>10 or more</Chip>
        </Chips>
      </Ask>
    );
  }

  if (step === "roles") {
    const offered = suggestRoles(answers.roles, answers.skills, window.innerHeight < 700 ? 6 : window.innerWidth < 768 ? 8 : 12);
    return (
      <Ask
        {...frame}
        title="What job do you want?"
        hint={`Pick up to ${MAX_ROLES}.`}
        foot={<BigButton onClick={() => (answers.roles.length ? onward() : toast.error("Pick or type at least one job.", { id: "ask", position: "top-center" }))}>Next</BigButton>}
      >
        <RoleChips key={offered.length ? "roles" : "none"} offered={offered} chosen={answers.roles} onChange={roles => set({ roles })} />
      </Ask>
    );
  }

  if (step === "cities") {
    return (
      <Ask {...frame} mood="sending" title="Where can you work?" hint="Pick as many as you like." foot={<BigButton onClick={onward}>Show my jobs</BigButton>}>
        <AddOwn
          first
          ask="cities"
          label="Say or type a city"
          placeholder="Or type a city"
          max={40}
          onAdd={names => {
            const known = names.map(cityOf).filter((c): c is City => !!c);
            if (known.length) set({ cities: Array.from(new Set([...answers.cities, ...known])) });
            if (known.length < names.length) toast("I only look in the cities shown here. Pick the nearest one.", { id: "ask", position: "top-center" });
          }}
        />
        <Chips label="Places">
          <Chip at={0} on={!answers.cities.length} onClick={() => set({ cities: [] })}>Anywhere in India</Chip>
          <Chip at={1} on={answers.remote} onClick={() => set({ remote: !answers.remote })}>Work from home too</Chip>
          {CITIES.map((city: City, i) => <Chip key={city} at={i + 2} on={answers.cities.includes(city)} onClick={() => set({ cities: toggle(answers.cities, city) })}>{city}</Chip>)}
        </Chips>
      </Ask>
    );
  }

  return (
    <Ask
      {...frame}
      title={`Last thing${answers.name ? `, ${answers.name}` : ""}. Save your answers.`}
      hint="Make a free account and I'll show you the jobs that fit."
      foot={
        <>
          <BigLink href={`/register?redirect=${encodeURIComponent("/onboarding")}`}>Make my free account</BigLink>
          <Link href={getLoginUrl("/onboarding")} className={quiet}>I already have one</Link>
          <p className="text-center text-sm md:text-left">No card. Nothing is sent until you say so.</p>
        </>
      }
    >
      <div className="grid flex-1 place-items-center md:hidden"><Hexa className="h-[min(17rem,34dvh)] w-auto" /></div>
    </Ask>
  );
}

/** The roles on offer stay put while they are tapped on and off. */
function RoleChips({ offered, chosen, onChange }: { offered: string[]; chosen: string[]; onChange: (roles: string[]) => void }) {
  const [list, setList] = useState(offered);
  const full = () => toast(`That's ${MAX_ROLES}. Take one off to add another.`, { id: "ask", position: "top-center" });
  return (
    <>
      <AddOwn
        first
        ask="roles"
        label="Type another job"
        placeholder="Type another job"
        max={60}
        onAdd={added => {
          const same = (a: string) => list.find(l => l.toLowerCase() === a.toLowerCase()) ?? a;
          const wanted = Array.from(new Set([...chosen, ...added.map(same)]));
          if (wanted.length > MAX_ROLES) full();
          setList(now => Array.from(new Set([...wanted.slice(0, MAX_ROLES).filter(w => !now.includes(w)), ...now])));
          onChange(wanted.slice(0, MAX_ROLES));
        }}
      />
      <Chips label="Jobs">
        {list.map((role, i) => (
          <Chip key={role} at={i} on={chosen.includes(role)} onClick={() => (chosen.length >= MAX_ROLES && !chosen.includes(role) ? full() : onChange(toggle(chosen, role)))}>{role}</Chip>
        ))}
      </Chips>
    </>
  );
}
