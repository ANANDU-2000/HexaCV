/** Say or type a change, see exactly what it does, then Yes or No. Nothing changes before Yes. */
import { onError } from "@/components/automation/ItemActions";
import SayInput from "@/components/home/SayInput";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { describe, TELL_MAX, understand, type TellChange, type Understood } from "@shared/tell";
import { ArrowRight, ArrowUp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const EXAMPLES = ["I learned React", "Only Kochi", "Stop today", "My notice is 30 days", "New job at ABC"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** `floating`: the answer opens over the page, so the list under it stays where it was. */
export default function Tell({ floating, onDone }: { floating?: boolean; onDone?: () => void }) {
  const utils = trpc.useUtils();
  const [text, setText] = useState("");
  const [heard, setHeard] = useState<Understood | null>(null);
  const [near, setNear] = useState(false);
  const now = trpc.tell.now.useQuery(undefined, { enabled: near || !!heard });

  const close = () => setHeard(null);
  const finish = async (done: string) => {
    toast.success(done);
    setText("");
    close();
    await utils.invalidate();
    onDone?.();
  };
  const change = trpc.tell.change.useMutation({ onSuccess: ({ done }) => finish(done), onError });
  const pause = trpc.automation.pause.useMutation({ onSuccess: () => finish("Paused. Nothing goes out until you start again."), onError });
  const start = trpc.automation.resume.useMutation({ onSuccess: () => finish("Sending is on again."), onError });
  const chat = trpc.assistant.send.useMutation({ onSuccess: () => utils.assistant.invalidate(), onError });
  const busy = change.isPending || pause.isPending || start.isPending;

  const listen = (said: string) => {
    setText(said);
    chat.reset();
    setHeard(understand(said));
  };
  const yes = (c: TellChange) => (c.kind === "pause" ? pause.mutate() : c.kind === "start" ? start.mutate() : change.mutate(c));

  return (
    <div className="relative shrink-0" onFocus={() => setNear(true)} onPointerEnter={() => setNear(true)}>
      <form
        className="flex items-center gap-2"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          listen(text);
        }}
      >
        <SayInput
          ask="tell"
          value={text}
          onText={value => {
            setText(value);
            setHeard(null);
          }}
          onKeyDown={event => event.key === "Escape" && close()}
          maxLength={TELL_MAX}
          aria-label="Tell Hexa what to change"
          placeholder='Tell Hexa a change, like "I learned React" or "only Kochi"'
          className="h-12 w-full rounded-full border border-input bg-card px-5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button type="submit" aria-label="Tell Hexa" disabled={!text.trim() || busy} className="grid size-12 shrink-0 place-items-center rounded-full bg-loud text-white active:scale-95 disabled:opacity-40">
          <ArrowUp className="size-5" aria-hidden />
        </button>
      </form>

      {heard && (
        <div role="region" aria-label="What Hexa understood" aria-live="polite" className={cn("pv-body mt-2 rounded-2xl border-2 border-loud bg-card p-4", floating && "absolute inset-x-0 top-full z-30 max-w-xl shadow-xl lg:bottom-full lg:top-auto lg:mb-2")}>
          {"change" in heard ? (
            heard.change.kind === "job" ? (
              <JobCard key={text} job={heard.change} leaving={now.data?.jobNow ?? null} busy={busy} onYes={yes} onNo={close} />
            ) : (
              <ChangeCard change={heard.change} now={now.data} failed={now.isError} busy={busy} onYes={() => "change" in heard && yes(heard.change)} onNo={close} />
            )
          ) : "question" in heard ? (
            chat.data ? (
              <>
                <p className="max-h-72 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed">{chat.data.messages[chat.data.messages.length - 1].text}</p>
                <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  <Link href="/assistant" className="font-semibold text-primary">Go on in the chat</Link>
                  <button type="button" className="min-h-11 font-semibold" onClick={close}>Close</button>
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold">That sounds like a question.</p>
                <p className="mt-0.5 text-sm text-muted-foreground">The career assistant can answer it. It uses your chat messages, and changes nothing.</p>
                <Buttons yes="Ask it" busy={chat.isPending} onYes={() => chat.mutate({ text: text.trim() })} onNo={close} />
              </>
            )
          ) : (
            <>
              <p className="font-semibold">{heard.ask}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EXAMPLES.map(example => (
                  <button key={example} type="button" onClick={() => listen(example)} className="min-h-10 rounded-full border border-border px-3.5 text-sm hover:bg-muted pointer-coarse:min-h-11">{example}</button>
                ))}
                {text.trim().length > 8 && (
                  <button type="button" onClick={() => setHeard({ question: true })} className="min-h-10 rounded-full px-3.5 text-sm font-semibold text-primary pointer-coarse:min-h-11">Ask it as a question</button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Buttons({ yes = "Yes, change it", busy, onYes, onNo }: { yes?: string; busy: boolean; onYes?: () => void; onNo: () => void }) {
  return (
    <div className="mt-3 flex gap-2">
      <Button type={onYes ? "button" : "submit"} className="h-11" loading={busy} onClick={onYes}>{yes}</Button>
      <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={onNo}>No</Button>
    </div>
  );
}

type Now = Parameters<typeof describe>[1];

function ChangeCard({ change, now, failed, busy, onYes, onNo }: { change: TellChange; now?: Now; failed: boolean; busy: boolean; onYes: () => void; onNo: () => void }) {
  if (!now) return <p className="text-sm">{failed ? "I couldn't check how it is now. Close this and try again." : "One moment."}</p>;
  const card = describe(change, now);
  if (card.becomes && card.becomes === card.was)
    return (
      <>
        <p className="font-semibold">That's how it is already: {card.was}.</p>
        <Button type="button" variant="outline" className="mt-3 h-11" onClick={onNo}>OK</Button>
      </>
    );
  return (
    <>
      <p className="text-lg font-semibold leading-snug">{card.title}?</p>
      {card.becomes && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2">
          <span className="text-muted-foreground"><span className="sr-only">Now: </span>{card.was}</span>
          <ArrowRight className="size-4" aria-hidden />
          <b className="font-semibold"><span className="sr-only">Becomes: </span>{card.becomes}</b>
        </p>
      )}
      {card.also && <p className="mt-1 text-sm text-muted-foreground">{card.also}</p>}
      <Buttons busy={busy} onYes={onYes} onNo={onNo} />
    </>
  );
}

/** A job needs a title and a month, and the sentence often has neither. */
function JobCard({ job, leaving, busy, onYes, onNo }: { job: Extract<TellChange, { kind: "job" }>; leaving: string | null; busy: boolean; onYes: (change: TellChange) => void; onNo: () => void }) {
  const today = new Date();
  const [company, setCompany] = useState(job.company);
  const [role, setRole] = useState(job.role);
  const [month, setMonth] = useState("");
  const [year, setYear] = useState(String(today.getFullYear()));
  const [left, setLeft] = useState(false);
  const field = "h-11 rounded-lg border border-input bg-card px-3 text-base";
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        onYes({ kind: "job", company: company.trim(), role: role.trim(), start: `${year}-${month}`, left: left && !!leaving });
      }}
    >
      <p className="text-lg font-semibold leading-snug">Add this job to your CV?</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Company<Input required maxLength={100} className="h-11" value={company} onChange={e => setCompany(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Your job title<Input required maxLength={80} autoFocus={!role} className="h-11" value={role} onChange={e => setRole(e.target.value)} /></label>
        <div className="grid gap-1 text-sm">
          <span>Started in</span>
          <span className="grid grid-cols-[1fr_6rem] gap-2">
            <select required aria-label="Month you started" className={field} value={month} onChange={e => setMonth(e.target.value)}>
              <option value="" disabled>Month</option>
              {MONTHS.map((name, i) => <option key={name} value={String(i + 1).padStart(2, "0")}>{name}</option>)}
            </select>
            <select aria-label="Year you started" className={field} value={year} onChange={e => setYear(e.target.value)}>
              {[0, 1, 2, 3, 4, 5].map(back => <option key={back}>{today.getFullYear() - back}</option>)}
            </select>
          </span>
        </div>
      </div>
      {leaving && leaving.toLowerCase() !== company.trim().toLowerCase() && (
        <label className="mt-2 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-primary" checked={left} onChange={e => setLeft(e.target.checked)} />I left {leaving}</label>
      )}
      <p className="mt-1 text-sm text-muted-foreground">Waiting applications are updated too. Sent ones stay as they are.</p>
      <Buttons yes="Yes, add it" busy={busy} onNo={onNo} />
    </form>
  );
}
