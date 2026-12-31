/** Practice questions, written answers and feedback, with progress by topic. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { bar, hint } from "@/components/career/Page";
import { InterviewArt } from "@/shared/ui/Illustrations";
import { cn } from "@/lib/utils";
import { answerShape, firstOpenQuestion } from "@/lib/careerFlow";
import { answersToRetry } from "@/lib/lists";
import { trpc } from "@/lib/trpc";
import { WithAside } from "@/shared/layout/AppPage";
import { Confirm } from "@/shared/ui/confirm";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";
import {
  INTERVIEW_TOPICS,
  MAX_ANSWER,
  MAX_ATTEMPTS,
  type Interview,
  type InterviewTopic,
} from "@shared/career";
import { Skeleton } from "@/shared/ui/skeleton";
import { ArrowLeft, ArrowRight, Check, Lightbulb, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

/** The same topics the server writes for, grouped so they can be scanned. */
const GROUPS: { name: string; topics: InterviewTopic[] }[] = [
  { name: "Web and data", topics: ["Python", "Django", "React", "JavaScript", "SQL"] },
  { name: "AI", topics: ["Machine learning", "AI engineering"] },
  { name: "About you", topics: ["HR", "Behavioural"] },
];

function Question({
  set,
  index,
  hidden,
}: {
  set: Interview;
  index: number;
  hidden: boolean;
}) {
  const utils = trpc.useUtils();
  const item = set.questions[index];
  const [answer, setAnswer] = useState(item.answer);
  const send = trpc.interview.answer.useMutation({
    onSuccess: () => utils.interview.list.invalidate(),
    onError: error => toast.error(error.message),
  });
  const left = MAX_ATTEMPTS - item.attempts;
  return (
    // Hidden rather than removed, so an answer being typed survives moving between questions.
    <li hidden={hidden}>
      <p className="max-w-[40ch] text-balance text-2xl font-semibold leading-snug tracking-tight">
        {item.question}
      </p>
      <details className="mt-2 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium text-primary [&::-webkit-details-marker]:hidden">
          <Lightbulb className="size-4" aria-hidden /> How to structure your answer
        </summary>
        <ol className="list-decimal space-y-1 pb-2 pl-5 text-muted-foreground">
          {answerShape(set.topic).map(line => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </details>
      <Textarea
        className="mt-2"
        rows={7}
        maxLength={MAX_ANSWER}
        placeholder="Write it the way you would say it"
        aria-label={`Answer to question ${index + 1}`}
        value={answer}
        onChange={e => setAnswer(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className={hint}>Only you can see your answers.</p>
        <Button
          className="h-11 w-full sm:w-auto"
          loading={send.isPending}
          disabled={left < 1 || answer.trim().length < 10}
          onClick={() => send.mutate({ id: set.id, index, answer })}
        >
          {send.isPending
            ? "Reading your answer…"
            : left < 1
              ? "No tries left"
              : `Get feedback (${left} left)`}
        </Button>
      </div>
      {item.feedback && (
        <div className="hx-panel-in mt-6 rounded-2xl border border-border bg-highlight-wash p-5" role="status">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="font-semibold">Feedback on this answer</h3>
            <p className="flex items-center gap-2 text-sm">
              <span className="flex gap-1" aria-hidden>
                {[1, 2, 3, 4, 5].map(n => (
                  <span key={n} className={cn("size-2.5 rounded-full", n <= item.feedback!.rating ? "bg-primary" : "bg-border")} />
                ))}
              </span>
              Practice rating: {item.feedback.rating} of 5
            </p>
          </div>
          <dl className="mt-3 max-w-[70ch] space-y-3">
            {!!item.feedback.strengths.length && (
              <div>
                <dt className="text-sm font-medium text-success">
                  What worked
                </dt>
                <dd>{item.feedback.strengths.join(" ")}</dd>
              </div>
            )}
            {!!item.feedback.improvements.length && (
              <div>
                <dt className="text-sm font-medium text-warning">
                  What to add
                </dt>
                <dd>{item.feedback.improvements.join(" ")}</dd>
              </div>
            )}
            {item.feedback.outline && (
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  A stronger shape
                </dt>
                <dd>{item.feedback.outline}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </li>
  );
}

/** One question at a time, starting where the person left off or at the one they chose. */
function Practice({ set, startAt }: { set: Interview; startAt: number | null }) {
  const [at, setAt] = useState(() => startAt ?? firstOpenQuestion(set));
  const total = set.questions.length;
  const answered = set.questions.filter(q => q.feedback).length;
  return (
    <section id="practice" aria-label={`${set.topic} practice`} className="rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <h2 className="font-semibold" aria-live="polite">
          {set.topic}: question {at + 1} of {total}
        </h2>
        <p className="text-muted-foreground">{answered} with feedback</p>
      </div>
      <ol className="mt-3 flex gap-2">
        {set.questions.map((q, i) => (
          <li key={i} className="flex-1">
            <button
              type="button"
              aria-current={i === at ? "step" : undefined}
              aria-label={`Question ${i + 1}${q.feedback ? ", has feedback" : ""}`}
              onClick={() => setAt(i)}
              className={cn(
                "grid h-11 w-full place-items-center rounded-lg border text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                i === at ? "border-primary bg-primary text-primary-foreground" : q.feedback ? "border-transparent bg-primary-soft text-primary-dark" : "border-border bg-card hover:border-input"
              )}
            >
              {q.feedback && i !== at ? <Check className="size-4" aria-hidden /> : i + 1}
            </button>
          </li>
        ))}
      </ol>
      <ul className="mt-6">
        {set.questions.map((_, i) => (
          <Question key={i} set={set} index={i} hidden={i !== at} />
        ))}
      </ul>
      <div className="mt-6 flex justify-between gap-2 border-t border-border pt-4">
        <Button
          variant="outline"
          className="h-11"
          disabled={at === 0}
          onClick={() => setAt(at - 1)}
        >
          <ArrowLeft aria-hidden /> Previous
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={at === total - 1}
          onClick={() => setAt(at + 1)}
        >
          Next question <ArrowRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}

const rated = (sets: Interview[]) =>
  sets.flatMap(s =>
    s.questions.flatMap(q => (q.feedback ? [q.feedback.rating] : []))
  );

export default function InterviewStudio() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [topic, setTopic] = useState<InterviewTopic>("Python");
  const [picking, setPicking] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  /** The question to open the set at, when one was chosen from the list of answers to retry. */
  const [startAt, setStartAt] = useState<number | null>(null);
  const open = (id: string, at: number | null = null) => {
    setOpenId(id);
    setStartAt(at);
    setPicking(false);
  };
  const profile = trpc.profile.get.useQuery(undefined, { enabled: !!user }).data;
  const list = trpc.interview.list.useQuery(undefined, { enabled: !!user });
  const onError = (error: { message: string }) => toast.error(error.message);
  const start = trpc.interview.start.useMutation({
    onSuccess: set => {
      open(set.id);
      void utils.credits.invalidate();
      return utils.interview.list.invalidate();
    },
    onError,
  });
  const remove = trpc.interview.remove.useMutation({
    onSuccess: () => utils.interview.list.invalidate(),
    onError,
  });
  const sets = list.data ?? [];
  const progress = INTERVIEW_TOPICS.map(name => ({
    name,
    ratings: rated(sets.filter(s => s.topic === name)),
  })).filter(p => p.ratings.length);

  // The one chosen, or the newest.
  const current = sets.find(s => s.id === openId) ?? sets[0];

  const retry = answersToRetry(sets);

  const years = profile?.yearsExperience;
  const level = years == null ? null : years === 0 ? "no full-time experience yet" : `${years} ${years === 1 ? "year" : "years"} of experience`;
  const writtenFor = [profile?.targetRoles[0], level].filter(Boolean).join(", ");

  const picker = (
    <section aria-labelledby="pick-title" className="rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h2 id="pick-title" className="text-2xl font-semibold tracking-tight">
            Choose a topic
          </h2>
          <p className="mt-1 max-w-[48ch] text-muted-foreground">
            You get five questions, from easier to harder, one at a time. Leave and come back whenever you like.
          </p>
        </div>
        <InterviewArt className="hidden sm:block" />
      </div>
      <fieldset className="mt-5 space-y-5">
        <legend className="sr-only">Topic</legend>
        {GROUPS.map(group => (
          <div key={group.name}>
            <h3 className="text-sm text-muted-foreground">{group.name}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {group.topics.map(name => (
                <label
                  key={name}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-input has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:text-primary-dark has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                >
                  <input type="radio" name="topic" className="sr-only" checked={topic === name} onChange={() => setTopic(name)} />
                  {name}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <p className="mt-5 text-sm">
        <span className="text-muted-foreground">Written for: </span>
        {writtenFor || "no target role yet"}.{" "}
        <Link href="/profile" className="font-medium text-primary underline">
          Change it in your profile
        </Link>
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button size="lg" className="w-full sm:w-auto" loading={start.isPending} onClick={() => start.mutate({ topic })}>
          {start.isPending ? "Writing questions…" : `Start ${topic} practice (1 credit)`}
        </Button>
        {current && (
          <Button size="lg" variant="ghost" onClick={() => setPicking(false)}>
            Back to my set
          </Button>
        )}
      </div>
    </section>
  );

  const aside = (
    <>
      {sets.length > 0 && (
        <section>
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-title">Your sets</h2>
            {!picking && (
              <Button variant="outline" size="sm" onClick={() => setPicking(true)}>
                <Plus aria-hidden /> New set
              </Button>
            )}
          </div>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {sets.map(set => {
              const done = set.questions.filter(q => q.feedback).length;
              const isOpen = set.id === current?.id;
              return (
                <li key={set.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-current={isOpen ? "true" : undefined}
                    onClick={() => open(set.id)}
                    className={`min-h-14 min-w-0 flex-1 border-l-2 py-2 pl-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isOpen ? "border-primary bg-primary-soft" : "border-transparent hover:bg-muted"}`}
                  >
                    <span className="block font-medium">{set.topic}</span>
                    <span className="block text-muted-foreground">
                      {new Date(set.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                      ,{" "}
                      {done === set.questions.length
                        ? "finished"
                        : `${done} of ${set.questions.length} done`}
                    </span>
                  </button>
                  <Confirm
                    title="Delete this practice set?"
                    text={
                      <>
                        Its {set.topic} questions, your answers and the feedback
                        are removed for good.
                      </>
                    }
                    action="Delete set"
                    onConfirm={() => remove.mutate({ id: set.id })}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 text-muted-foreground"
                      aria-label={`Delete the ${set.topic} set`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </Confirm>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {retry.length > 0 && (
        <section>
          <h2 className="type-title">Worth another go</h2>
          <p className={`mt-1 ${hint}`}>Your lowest rated answers with a try left.</p>
          <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
            {retry.map(item => (
              <li key={`${item.setId}-${item.index}`}>
                <button
                  type="button"
                  onClick={() => {
                    open(item.setId, item.index);
                    document.getElementById("practice")?.scrollIntoView({ block: "start" });
                  }}
                  className="w-full rounded-lg py-3 text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="line-clamp-2 font-medium">{item.question}</span>
                  <span className="mt-0.5 block text-muted-foreground">
                    {item.topic}, rated {item.rating} of 5
                  </span>
                  {item.improve && <span className="mt-1 line-clamp-2 text-muted-foreground">{item.improve}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!progress.length && (
        <section>
          <h2 className="type-title">Progress</h2>
          <ul className="mt-3 space-y-4 text-sm">
            {progress.map(p => {
              const average =
                p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length;
              return (
                <li key={p.name}>
                  <div className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground">
                      {average.toFixed(1)} of 5 over {p.ratings.length}{" "}
                      {p.ratings.length === 1 ? "answer" : "answers"}
                    </span>
                  </div>
                  <progress
                    className={`mt-1.5 ${bar}`}
                    max={5}
                    value={average}
                    aria-label={`${p.name} average rating`}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section>
        <h2 className="type-title">Before a real one</h2>
        <p className={`mt-1 ${hint}`}>
          Read the job and your application again, and put the date in the
          tracker.
        </p>
        <Link
          href="/applications?view=replies"
          className="inline-flex h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Open your applications
        </Link>
      </section>
    </>
  );

  return (
    <Page
      title="Interview practice"
      intro="Answer in your own words and get written feedback. It's for practice: it can't predict how a real interview will go."
    >
      <WithAside aside={aside}>
        {list.isLoading && <Skeleton className="h-72" />}
        {list.isError && (
          <div role="alert">
            <p>{list.error.message}</p>
            <Button
              variant="outline"
              className="mt-3 h-11"
              onClick={() => list.refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {list.data && (picking || !current) && picker}
        {current && !picking && <Practice key={`${current.id}-${startAt}`} set={current} startAt={startAt} />}
      </WithAside>
    </Page>
  );
}
