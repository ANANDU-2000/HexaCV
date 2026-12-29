/** Practice questions, written answers and feedback, with progress by topic. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { bar, hint, panel } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { answerShape, firstOpenQuestion } from "@/lib/careerFlow";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";
import { INTERVIEW_TOPICS, MAX_ANSWER, MAX_ATTEMPTS, type Interview, type InterviewTopic } from "@shared/career";
import { useState } from "react";
import { toast } from "sonner";

function Question({ set, index, hidden }: { set: Interview; index: number; hidden: boolean }) {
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
      <p className="font-medium">{item.question}</p>
      <details className="mt-2 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 underline">How to structure your answer</summary>
        <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
          {answerShape(set.topic).map(line => <li key={line}>{line}</li>)}
        </ol>
      </details>
      <Textarea className="mt-2" rows={4} maxLength={MAX_ANSWER} aria-label={`Answer to question ${index + 1}`} value={answer} onChange={e => setAnswer(e.target.value)} />
      <Button
        variant="outline"
        className="mt-2 h-11"
        disabled={send.isPending || left < 1 || answer.trim().length < 10}
        onClick={() => send.mutate({ id: set.id, index, answer })}
      >
        {send.isPending ? "Reading your answer…" : left < 1 ? "No tries left" : `Get feedback (${left} left)`}
      </Button>
      {item.feedback && (
        <div className="mt-2 rounded-lg border border-primary/30 p-3 text-sm">
          <p className="font-semibold">Practice rating: {item.feedback.rating} of 5</p>
          {!!item.feedback.strengths.length && <p className="mt-1"><span className="font-medium">Worked:</span> {item.feedback.strengths.join(" ")}</p>}
          {!!item.feedback.improvements.length && <p className="mt-1"><span className="font-medium">Improve:</span> {item.feedback.improvements.join(" ")}</p>}
          {item.feedback.outline && <p className="mt-1"><span className="font-medium">A stronger shape:</span> {item.feedback.outline}</p>}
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
    <div className="mt-3 border-t border-border pt-3">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <p className="font-semibold" aria-live="polite">Question {at + 1} of {total}</p>
        <p className="text-muted-foreground">{answered} with feedback</p>
      </div>
      <progress className={`mt-2 ${bar}`} max={total} value={answered} aria-label="Questions with feedback" />
      <ul className="mt-3">
        {set.questions.map((_, i) => <Question key={i} set={set} index={i} hidden={i !== at} />)}
      </ul>
      <div className="mt-4 flex justify-between gap-2">
        <Button variant="outline" className="h-11" disabled={at === 0} onClick={() => setAt(at - 1)}>Previous</Button>
        <Button variant="outline" className="h-11" disabled={at === total - 1} onClick={() => setAt(at + 1)}>Next question</Button>
      </div>
    </div>
  );
}

const rated = (sets: Interview[]) => sets.flatMap(s => s.questions.flatMap(q => (q.feedback ? [q.feedback.rating] : [])));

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
  const remove = trpc.interview.remove.useMutation({ onSuccess: () => utils.interview.list.invalidate(), onError });
  const sets = list.data ?? [];
  const progress = INTERVIEW_TOPICS.map(name => ({ name, ratings: rated(sets.filter(s => s.topic === name)) })).filter(p => p.ratings.length);

  return (
    <Page title="Interview practice" intro="AI feedback is for practice. It doesn't predict or guarantee how a real interview will go.">
      <section className={`${panel} flex flex-col gap-2 sm:flex-row sm:items-end`}>
        <label className={`flex flex-1 flex-col gap-1 ${hint}`}>
          Topic
          <select className={selectClass} value={topic} onChange={e => setTopic(e.target.value as InterviewTopic)}>
            {INTERVIEW_TOPICS.map(t => <option key={t}>{t}</option>)}
          </select>
        </label>
        <Button className="h-11" disabled={start.isPending} onClick={() => start.mutate({ topic })}>
          {start.isPending ? "Writing questions…" : "New set of 5 (1 credit)"}
        </Button>
      </section>
      {!!progress.length && (
        <section className={panel}>
          <h2 className="font-display text-xl">Progress</h2>
          <ul className="mt-2 space-y-3 text-sm">
            {progress.map(p => {
              const average = p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length;
              return (
                <li key={p.name}>
                  <div className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground">{average.toFixed(1)} of 5 over {p.ratings.length} {p.ratings.length === 1 ? "answer" : "answers"}</span>
                  </div>
                  <progress className={`mt-1 ${bar}`} max={5} value={average} aria-label={`${p.name} average rating`} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {list.isError && <p className="text-sm">{list.error.message}</p>}
      {list.data && !sets.length && <p className={`${panel} ${hint}`}>No practice yet. Choose a topic to start.</p>}
      {sets.map(set => (
        <section key={set.id} className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg">{set.topic} · {new Date(set.createdAt).toLocaleDateString("en-IN")}</h2>
            <span className="flex gap-2">
              <Button variant="outline" className="h-11" aria-expanded={openId === set.id} onClick={() => setOpenId(openId === set.id ? null : set.id)}>
                {openId === set.id ? "Close" : "Open"}
              </Button>
              <Button variant="ghost" className="h-11 text-muted-foreground" onClick={() => confirm("Delete this practice set?") && remove.mutate({ id: set.id })}>
                Delete
              </Button>
            </span>
          </div>
          {openId === set.id && <Practice set={set} />}
        </section>
      ))}
    </Page>
  );
}
