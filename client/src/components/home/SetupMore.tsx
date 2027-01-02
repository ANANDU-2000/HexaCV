/**
 * The rest of setting up, after the first questions: what the CV didn't say,
 * then Gmail and one clear yes. Each answer is saved as it is given.
 */
import FormAsks from "@/components/home/FormAsks";
import SayInput from "@/components/home/SayInput";
import { AddOwn, Ask, BigButton, BigLink, Chip, Chips, quiet } from "@/components/home/Ask";
import { onError } from "@/components/automation/ItemActions";
import { rulesOf } from "@/components/automation/rules";
import { isFormAsk, stepsLeft, type Known } from "@/lib/setup";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { clock, sendGap } from "@shared/automation";
import type { Details } from "@shared/details";
import { placeOf } from "@shared/suggestProfile";
import { VOICE_ASKS, type VoiceAsk } from "@shared/voice";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Redirect, useLocation, useSearch } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

/** Details are asked like a person would, with the usual answers one tap away. */
const ASKS: Record<string, { title: string; hint: string; choices?: string[]; type?: "tel"; placeholder?: string }> = {
  phone: { title: "What's your phone number?", hint: "Employers call it. Your CV doesn't have one.", type: "tel", placeholder: "98765 43210" },
  city: { title: "Where do you live now?", hint: "Most forms ask for your city.", placeholder: "Your city" },
  country: { title: "Which country is that in?", hint: "Most forms ask for it.", choices: ["India", "United Arab Emirates", "Saudi Arabia", "Qatar"], placeholder: "Another country" },
  experience: { title: "How long have you worked full time?", hint: "In years. 0 if you're a fresher.", choices: ["0", "1", "2", "3", "5", "8"], placeholder: "Another number" },
  expectedCtc: { title: "What yearly pay do you want?", hint: "Used only when an employer asks. You can change it.", choices: ["3 LPA", "4 LPA", "5 LPA", "6 LPA", "8 LPA", "10 LPA", "12 LPA", "15 LPA"], placeholder: "Like 7.5 LPA" },
  noticePeriod: { title: "How soon can you join?", hint: "Your notice period, if you have a job.", choices: ["Immediately", "15 days", "30 days", "60 days", "90 days"], placeholder: "Something else" },
};

const WINDOWS: [string, string, string][] = [
  ["08:00", "11:00", "Morning (suggested)"],
  ["09:00", "18:00", "Work hours"],
  ["17:00", "20:00", "Evening"],
];

const KEY = "hexacv_setup_skipped";
/** Kept in this tab, so coming back from Google doesn't ask again. */
const skippedBefore = (): string[] => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};
const keepSkipped = (ids: string[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* It is only asked once more. */
  }
};

/** The questions before these, so the bar at the top goes on instead of starting again. */
const BEFORE = 4;

type KnownAt = (step: string, left: string[] | null) => Known[];

export default function SetupMore({ resumeId, name, known }: { resumeId: string; name?: string; known: KnownAt }) {
  const utils = trpc.useUtils();
  const params = new URLSearchParams(useSearch());
  const ticket = params.get("ticket");
  const answer = params.get("gmail");
  const [, navigate] = useLocation();
  // Read again each time, so an answer given a moment ago is never asked for.
  const fresh = { refetchOnWindowFocus: false, refetchOnMount: "always" } as const;
  const details = trpc.cloudApply.myDetails.useQuery(undefined, fresh);
  const overview = trpc.automation.overview.useQuery(undefined, fresh);
  const finishGmail = trpc.gmail.finish.useMutation();
  const [returning, setReturning] = useState(!!ticket);

  // Google sends the person back here with a one-time ticket.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current || (!ticket && !answer)) return;
    handled.current = true;
    const back = (ask: string) => navigate(`/onboarding?step=more&ask=${ask}`, { replace: true });
    if (!ticket) {
      toast.error(answer === "cancelled" ? "Gmail wasn't connected." : "Gmail couldn't be connected. Try again.", { id: "ask", position: "top-center" });
      return back("gmail");
    }
    void finishGmail
      .mutateAsync({ ticket })
      .then(() => "start", (error: { message: string }) => {
        toast.error(error.message, { id: "ask", position: "top-center" });
        return "gmail";
      })
      .then(async next => {
        await utils.automation.overview.invalidate();
        back(next);
        setReturning(false);
      });
  }, [ticket, answer]); // eslint-disable-line react-hooks/exhaustive-deps

  const wait = { id: "wait", done: BEFORE, of: BEFORE + 4, leave: "/dashboard" };
  if (details.isError || overview.isError) {
    return <Ask {...wait} id="offline" title="That didn't load" hint="Check the internet and try again." foot={<BigButton onClick={() => void Promise.all([details.refetch(), overview.refetch()])}>Try again</BigButton>} />;
  }
  if (!details.data || !overview.data || !details.isFetchedAfterMount || !overview.isFetchedAfterMount || returning) return <Ask {...wait} title="One moment"><p role="status" className="sr-only">Loading</p></Ask>;
  // Nothing can start before the first questions are answered.
  if (!overview.data.rule.confirmedAt) return <Redirect to="/onboarding" replace />;
  return <Questions details={details.data} data={overview.data} resumeId={resumeId} name={name} known={known} asked={params.get("ask")} />;
}

function Questions({ details, data, resumeId, name, known, asked }: { details: Details; data: Overview; resumeId: string; name?: string; known: KnownAt; asked: string | null }) {
  const utils = trpc.useUtils();
  const [, navigate] = useLocation();
  const [skipped, setSkipped] = useState(skippedBefore);
  /** Fixed at the start, so answering one doesn't renumber the rest. */
  const [steps, setSteps] = useState(() => stepsLeft({ details, rule: data.rule, allowed: data.allowed, gmail: data.gmail }, skipped.filter(id => id !== "gmail")));
  /** What has no answer yet, skipped or not, so the list never ticks what wasn't answered. */
  const missing = [
    ...stepsLeft({ details, rule: data.rule, allowed: data.allowed, gmail: data.gmail }),
    ...(data.gmail.status === "connected" ? [] : ["gmail"]),
    ...(data.rule.status === "off" ? ["start"] : []),
  ];
  const saveDetails = trpc.cloudApply.details.useMutation({ onError });
  const connect = trpc.gmail.connect.useMutation({ onSuccess: r => window.location.assign(r.url), onError });
  const saveRules = trpc.automation.save.useMutation({ onError });
  const activate = trpc.automation.activate.useMutation({ onError });

  const top = Math.max(1, Math.min(data.settings.maxDailyLimit, data.plan.perDay ?? Infinity));
  const [daily, setDaily] = useState(Math.min(data.rule.dailyLimit, top));
  const [hours, setHours] = useState<[string, string]>(() => {
    const { startTime, endTime, status } = data.rule;
    // The hours everyone starts with were never chosen, so the suggested ones come picked.
    return status === "off" && startTime === "09:00" && endTime === "18:00" ? ["08:00", "11:00"] : [startTime, endTime];
  });
  const [own, setOwn] = useState(false);
  const [weekdays, setWeekdays] = useState(!!data.rule.weekdaysOnly);
  const [changing, setChanging] = useState(false);
  /** Nothing can reach an employer while an admin keeps tests on. */
  const testOnly = data.settings.forceSafeMode;

  const open = data.review.toPick;
  const leave = () => {
    void utils.cloudApply.invalidate();
    navigate(open ? "/jobs?show=fits" : "/dashboard", { replace: true });
  };
  const at = Math.max(0, steps.indexOf(asked ?? ""));
  const step = steps[at];
  useEffect(() => {
    if (!step) leave();
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!step) return null;

  const show = (id: string) => navigate(`/onboarding?step=more&ask=${id}`);
  const next = () => (steps[at + 1] ? show(steps[at + 1]) : leave());
  const skip = () => {
    const list = Array.from(new Set([...skipped, step]));
    setSkipped(list);
    keepSkipped(list);
    if (step !== "gmail") return next();
    // The yes is for email, so it goes with it.
    setSteps(steps.filter(id => !["gmail", "start"].includes(id)));
    leave();
  };
  const frame = {
    id: step,
    done: BEFORE + at + 1,
    of: BEFORE + steps.length,
    leave: "/dashboard",
    known: known(step, missing),
    onBack: () => (at ? show(steps[at - 1]) : navigate("/onboarding?step=cities")),
  };

  const store = async (given: Details) => {
    toast.dismiss("ask");
    const place = given.city && !details.country ? placeOf(given.city) : undefined;
    const answers = { ...given, ...place };
    try {
      await saveDetails.mutateAsync({ details: answers });
    } catch {
      return; // Already said on screen.
    }
    utils.cloudApply.myDetails.setData(undefined, now => ({ ...now, ...answers }));
    if (!place) return next();
    const rest = steps.filter(id => id !== "country");
    setSteps(rest);
    const then = rest[rest.indexOf(step) + 1];
    if (then) show(then);
    else leave();
  };

  if (isFormAsk(step)) return <FormAsks key={step} step={step} frame={frame} details={details} busy={saveDetails.isPending} onSave={answers => void store(answers)} onSkip={skip} />;

  const ask = ASKS[step];
  if (ask) {
    const save = (value: string) => {
      if (step === "phone" && value.replace(/\D/g, "").length < 10) return toast.error("That number looks too short.", { id: "ask", position: "top-center" });
      if (step === "experience" && !/^\d{1,2}(\.\d)?$/.test(value)) return toast.error("Type a number of years.", { id: "ask", position: "top-center" });
      const offered = ask.choices?.find(c => c.toLowerCase() === value.toLowerCase());
      void store({ [step]: offered ?? value });
    };
    return <DetailAsk key={step} id={step} frame={frame} ask={ask} value={details[step] ?? ""} busy={saveDetails.isPending} onSave={save} onSkip={step === "experience" ? undefined : skip} />;
  }

  if (step === "pass") {
    return (
      <Ask
        {...frame}
        mood="sending"
        title="Want me to send them too?"
        hint="With a pass, I email your CV to employers from your own Gmail, at times you pick, even with your phone off."
        foot={
          <>
            <BigButton onClick={leave}>{open ? "Show my jobs first" : "Go to Home"}</BigButton>
            <button type="button" className={quiet} onClick={() => navigate("/pricing")}>See passes</button>
          </>
        }
      />
    );
  }

  if (step === "gmail") {
    return (
      <Ask
        {...frame}
        mood="sending"
        title="Send from your own Gmail?"
        hint="Many employers take applications by email. I can send from your address. I can't read your inbox."
        foot={
          <>
            <BigButton disabled={connect.isPending} onClick={() => connect.mutate({ returnTo: "/onboarding" })}>{connect.isPending ? "Opening Google" : "Connect Gmail"}</BigButton>
            <button type="button" className={quiet} onClick={skip}>Skip for now</button>
            <p className="text-center text-sm md:text-left">Nothing is sent until you say start.</p>
          </>
        }
      />
    );
  }

  const preset = WINDOWS.some(([from, to]) => from === hours[0] && to === hours[1]);
  const counts = Array.from(new Set([3, 5, 8, 10, daily])).filter(n => n <= top).sort((a, b) => a - b);
  const gap = sendGap({ startTime: hours[0], endTime: hours[1] }, daily);
  const first = Number(hours[0].slice(0, 2)) * 60 + Number(hours[0].slice(3, 5));
  const like = [0, 1, 2].slice(0, daily).map(i => clock(`${String(Math.floor((first + i * gap) / 60) % 24).padStart(2, "0")}:${String((first + i * gap) % 60).padStart(2, "0")}`));
  const wrong = hours[0] >= hours[1];
  const times = (
    <div id="times" className="mt-4">
      <Chips label="Hours">
        {WINDOWS.map(([from, to, label], i) => (
          <Chip key={from + to} at={i} on={!own && hours[0] === from && hours[1] === to} onClick={() => { setOwn(false); setHours([from, to]); }}>{label}, {clock(from)} to {clock(to)}</Chip>
        ))}
        <Chip at={3} on={own || !preset} onClick={() => setOwn(true)}>My own hours</Chip>
      </Chips>
      {(own || !preset) && (
        <div className="mt-3 flex max-w-sm gap-3">
          {(["From", "Until"] as const).map((label, i) => (
            <label key={label} className="flex-1 font-semibold">
              {label}
              <input type="time" step={300} required value={hours[i]} onChange={event => event.target.value && setHours(now => (i ? [now[0], event.target.value] : [event.target.value, now[1]]))} className="mt-1 h-12 w-full rounded-full border-0 bg-white px-5 text-base text-coal" />
            </label>
          ))}
        </div>
      )}
      <h2 className="mb-2 mt-5 text-lg font-bold">Days</h2>
      <Chips label="Days">
        <Chip at={4} on={!weekdays} onClick={() => setWeekdays(false)}>Every day</Chip>
        <Chip at={5} on={weekdays} onClick={() => setWeekdays(true)}>Monday to Friday</Chip>
      </Chips>
      <h2 className="mb-2 mt-5 text-lg font-bold">Most in a day</h2>
      <Chips label="Most emails in a day">
        {counts.map((n, i) => <Chip key={n} at={i + 3} on={daily === n} onClick={() => setDaily(n)}>{n}</Chip>)}
      </Chips>
      {!wrong && <p className="mt-5 text-base" aria-live="polite">On a full day, like {like.join(", ")}{daily > 3 ? " and so on" : ""}.</p>}
      {data.plan.warm < daily && <p className="mt-2 text-base">Your Gmail is new to this, so I start with {data.plan.warm} a day and build up.</p>}
    </div>
  );

  const start = async (test: boolean) => {
    if (wrong) {
      setChanging(true);
      return void toast.error("The end must be later than the start.", { id: "ask", position: "top-center" });
    }
    const rules = rulesOf(data, data.rule.resumeId || resumeId);
    try {
      await saveRules.mutateAsync({
        ...rules,
        dailyLimit: daily,
        // The week must not cut the day short.
        weeklyLimit: Math.max(rules.weeklyLimit, Math.min(data.settings.maxWeeklyLimit, daily * 7)),
        startTime: hours[0],
        endTime: hours[1],
        weekdaysOnly: weekdays,
        safeMode: test,
      });
      await activate.mutateAsync({ consent: true });
    } catch {
      return; // Already said on screen.
    }
    await utils.automation.invalidate();
    toast.success(test ? "Started. Test emails come to your inbox." : "Started. I'll send to jobs that fit you.", { id: "ask", position: "top-center" });
    leave();
  };
  const busy = saveRules.isPending || activate.isPending;
  return (
    <Ask
      {...frame}
      mood="sending"
      title={`Ready${name ? `, ${name}` : ""}. Shall I start?`}
      hint={
        testOnly
          ? "I write each application and email it to you, not to employers."
          : "I find jobs that fit, make your CV and email for each one, and send them from your Gmail without asking each time."
      }
      foot={
        <>
          <BigButton disabled={busy} onClick={() => void start(testOnly)}>{busy ? "Starting" : testOnly ? "Yes, start the test" : "Yes, send to employers"}</BigButton>
          {!testOnly && <button type="button" className={quiet} disabled={busy} onClick={() => void start(true)}>Send them to me first, as a test</button>}
          <button type="button" className={quiet} disabled={busy} onClick={leave}>Not now</button>
        </>
      }
    >
      <p className="text-base">
        <b className="font-bold">Up to {daily} a day, {clock(hours[0])} to {clock(hours[1])}{weekdays ? ", Monday to Friday" : ""}.</b>{" "}
        <button type="button" aria-expanded={changing} aria-controls="times" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" onClick={() => setChanging(now => !now)}>{changing ? "Done" : "Change"}</button>
      </p>
      {changing && times}
      <p className="mt-2 text-base">Each email waits at least {data.settings.delayMinutes} minutes, so you can stop it. You can stop everything from Home.</p>
    </Ask>
  );
}

function DetailAsk({ id, frame, ask, value, busy, onSave, onSkip }: {
  id: string;
  frame: Omit<React.ComponentProps<typeof Ask>, "title">;
  ask: (typeof ASKS)[string];
  value: string;
  busy: boolean;
  onSave: (value: string) => void;
  /** Left out when sending can't work without the answer. */
  onSkip?: () => void;
}) {
  const voice = id in VOICE_ASKS ? (id as VoiceAsk) : undefined;
  const [text, setText] = useState(value && !ask.choices?.includes(value) ? value : "");
  return (
    <Ask
      {...frame}
      title={ask.title}
      hint={ask.hint}
      foot={
        <>
          {!ask.choices && <BigButton type="submit" form="detail" disabled={busy || !text.trim()}>Next</BigButton>}
          {ask.choices && value && <BigButton disabled={busy} onClick={() => onSave(value)}>Keep {value}</BigButton>}
          {onSkip && <button type="button" className={quiet} disabled={busy} onClick={onSkip}>Skip for now</button>}
        </>
      }
    >
      {ask.choices ? (
        <>
          <Chips label={ask.title}>
            {ask.choices.map((choice, i) => <Chip key={choice} at={i} on={value === choice} onClick={() => !busy && onSave(choice)}>{choice}</Chip>)}
          </Chips>
          <AddOwn ask={voice} label={ask.placeholder ?? "Something else"} placeholder={ask.placeholder ?? ""} max={60} onAdd={([first]) => !busy && onSave(first)} />
        </>
      ) : (
        <form
          id="detail"
          className="max-w-md"
          onSubmit={event => {
            event.preventDefault();
            if (text.trim()) onSave(text.trim());
          }}
        >
          <SayInput
            ask={voice}
            aria-label={ask.title}
            type={ask.type ?? "text"}
            autoComplete={ask.type === "tel" ? "tel" : "address-level2"}
            placeholder={ask.placeholder}
            maxLength={60}
            value={text}
            onText={setText}
            enterKeyHint="next"
            className="h-14 w-full rounded-full border-0 bg-white px-6 text-lg text-coal placeholder:text-[#5A6B63]"
          />
        </form>
      )}
    </Ask>
  );
}
