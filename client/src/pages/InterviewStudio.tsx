/** Practice questions, written answers and feedback, with progress by topic. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { bar, hint } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { answerShape, firstOpenQuestion } from "@/lib/careerFlow";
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
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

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
      <p className="max-w-[40ch] text-2xl font-semibold leading-snug tracking-tight">
        {item.question}
      </p>
      <details className="mt-2 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-primary">
          How to structure your answer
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
        <div className="mt-6 rounded-xl bg-muted p-5" role="status">
          <h3 className="font-semibold">
            Practice rating: {item.feedback.rating} of 5
          </h3>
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

/** One question at a time, starting where the person left off. */
function Practice({ set }: { set: Interview }) {
  const [at, setAt] = useState(() => firstOpenQuestion(set));
  const total = set.questions.length;
  const answered = set.questions.filter(q => q.feedback).length;
  return (
    <section aria-label={`${set.topic} practice`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <h2 className="font-medium" aria-live="polite">
          {set.topic}: question {at + 1} of {total}
        </h2>
        <p className="text-muted-foreground">{answered} with feedback</p>
      </div>
      <progress
        className={`mt-2 ${bar}`}
        max={total}
        value={answered}
        aria-label="Questions with feedback"
      />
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
          Previous
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={at === total - 1}
          onClick={() => setAt(at + 1)}
        >
          Next question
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
  const [openId, setOpenId] = useState<string | null>(null);
  const list = trpc.interview.list.useQuery(undefined, { enabled: !!user });
  const onError = (error: { message: string }) => toast.error(error.message);
  const start = trpc.interview.start.useMutation({
    onSuccess: set => {
      setOpenId(set.id);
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

  const aside = (
    <>
      {sets.length > 0 && (
        <section>
          <h2 className="type-title">Your sets</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {sets.map(set => {
              const done = set.questions.filter(q => q.feedback).length;
              const open = set.id === current?.id;
              return (
                <li key={set.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-current={open ? "true" : undefined}
                    onClick={() => setOpenId(set.id)}
                    className={`min-h-14 min-w-0 flex-1 border-l-2 py-2 pl-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${open ? "border-primary bg-accent-soft" : "border-transparent hover:bg-muted"}`}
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
      <div className="mb-8 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end">
        <label className="flex flex-col gap-1.5 text-sm font-medium sm:w-64">
          Topic
          <select
            className={selectClass}
            value={topic}
            onChange={e => setTopic(e.target.value as InterviewTopic)}
          >
            {INTERVIEW_TOPICS.map(t => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <Button
          variant={current ? "outline" : "default"}
          className="h-11"
          loading={start.isPending}
          onClick={() => start.mutate({ topic })}
        >
          {start.isPending ? "Writing questions…" : "New set of 5 (1 credit)"}
        </Button>
      </div>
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
        {list.data && !current && (
          <div>
            <h2 className="type-title">No practice yet</h2>
            <p className="mt-1 max-w-[52ch] text-muted-foreground">
              Choose a topic to start. You get five questions, one at a time,
              and can leave and come back to them.
            </p>
          </div>
        )}
        {current && <Practice key={current.id} set={current} />}
      </WithAside>
    </Page>
  );
}
