/** What company forms ask again and again, answered once in a few taps. */
import { AddOwn, Ask, BigButton, Chip, Chips, quiet } from "@/components/home/Ask";
import SayInput from "@/components/home/SayInput";
import type { FormAsk } from "@/lib/setup";
import { NONE } from "@shared/formAnswers";
import type { Details } from "@shared/details";
import { useState } from "react";

type Props = {
  step: FormAsk;
  frame: Omit<React.ComponentProps<typeof Ask>, "title">;
  details: Details;
  busy: boolean;
  onSave: (details: Details) => void;
  onSkip: () => void;
};

const yes = (on: boolean) => (on ? "Yes" : "No");

/** Several things at once: what isn't tapped is a "no". */
function Several({ label, choices, details, render }: {
  label: string;
  choices: [field: string, text: string][];
  details: Details;
  render: (body: React.ReactNode, answers: Details) => React.ReactNode;
}) {
  const [on, setOn] = useState(() => choices.filter(([field]) => details[field] === "Yes").map(([field]) => field));
  return render(
    <Chips label={label}>
      {choices.map(([field, text], i) => (
        <Chip key={field} at={i} on={on.includes(field)} onClick={() => setOn(now => (now.includes(field) ? now.filter(f => f !== field) : [...now, field]))}>{text}</Chip>
      ))}
    </Chips>,
    Object.fromEntries(choices.map(([field]) => [field, yes(on.includes(field))]))
  );
}

function Address({ frame, details, busy, onSave, onSkip }: Omit<Props, "step">) {
  const [form, setForm] = useState({ address: details.address ?? "", state: details.state ?? "", pin: details.pin ?? "" });
  const asksState = !details.state;
  const box = "h-14 w-full rounded-full border-0 bg-white px-6 text-lg text-coal placeholder:text-[#5A6B63]";
  const ready = form.address.trim() && form.state.trim() && /^[A-Za-z0-9 -]{3,10}$/.test(form.pin.trim());
  const set = (patch: Partial<typeof form>) => setForm(now => ({ ...now, ...patch }));
  return (
    <Ask
      {...frame}
      title="What's your home address?"
      hint="Some forms ask for it. It isn't put in your CV."
      foot={
        <>
          <BigButton type="submit" form="address" disabled={busy || !ready}>Next</BigButton>
          <button type="button" className={quiet} disabled={busy} onClick={onSkip}>Skip for now</button>
        </>
      }
    >
      <form
        id="address"
        className="grid max-w-md gap-3"
        onSubmit={event => {
          event.preventDefault();
          if (ready) onSave({ address: form.address.trim(), state: form.state.trim(), pin: form.pin.trim() });
        }}
      >
        <SayInput ask="address" aria-label="House, street and area" autoComplete="street-address" placeholder="House, street and area" maxLength={200} value={form.address} onText={address => set({ address })} className={box} />
        {asksState && <SayInput ask="state" aria-label="State" autoComplete="address-level1" placeholder="State" maxLength={60} value={form.state} onText={state => set({ state })} className={box} />}
        <SayInput ask="pin" aria-label="PIN code" autoComplete="postal-code" inputMode="numeric" placeholder="PIN code" maxLength={10} value={form.pin} onText={pin => set({ pin })} className={box} />
      </form>
    </Ask>
  );
}

export default function FormAsks({ step, frame, details, busy, onSave, onSkip }: Props) {
  const save = (answers: Details) => !busy && onSave(answers);
  const skip = <button type="button" className={quiet} disabled={busy} onClick={onSkip}>Skip for now</button>;

  if (step === "address") return <Address frame={frame} details={details} busy={busy} onSave={save} onSkip={onSkip} />;

  if (step === "visa") {
    const now = details.workIndia === "Yes" && details.needsVisa === "No" ? "yes" : details.needsVisa === "Yes" ? "no" : "";
    return (
      <Ask {...frame} title="Can you work in India without a visa?" hint="Most company forms ask this." foot={skip}>
        <Chips label="Right to work">
          <Chip at={0} on={now === "yes"} onClick={() => save({ workIndia: "Yes", needsVisa: "No" })}>Yes, I'm an Indian citizen</Chip>
          <Chip at={1} on={now === "no"} onClick={() => save({ workIndia: "No", needsVisa: "Yes" })}>No, I need a visa</Chip>
        </Chips>
      </Ask>
    );
  }

  if (step === "english") {
    return (
      <Ask {...frame} title="How good is your English?" hint="I give this answer when a form asks." foot={skip}>
        <Chips label="Your English">
          {[["Basic", "Basic"], ["Good", "Good, I can work in it"], ["Fluent", "Fluent"]].map(([value, text], i) => (
            <Chip key={value} at={i} on={details.english === value} onClick={() => save({ english: value })}>{text}</Chip>
          ))}
        </Chips>
      </Ask>
    );
  }

  if (step === "past") {
    const named = details.pastCompanies && details.pastCompanies !== NONE ? details.pastCompanies : "";
    return (
      <Ask
        {...frame}
        title="Any past employer that's not in your CV?"
        hint="Count internships and contract work. Forms ask if you worked there before."
        foot={<>{named && <BigButton disabled={busy} onClick={() => save({ pastCompanies: named })}><span className="truncate">Keep {named}</span></BigButton>}{skip}</>}
      >
        <Chips label="Past employers">
          <Chip at={0} on={details.pastCompanies === NONE} onClick={() => save({ pastCompanies: NONE })}>No, my CV has them all</Chip>
        </Chips>
        <AddOwn ask="pastCompanies" label="Names of past employers" placeholder="Or type their names" max={60} onAdd={names => save({ pastCompanies: names.join(", ").slice(0, 300) })} />
      </Ask>
    );
  }

  const fine = step === "fine";
  return (
    <Several
      key={step}
      label={fine ? "Fine for you" : "What I may do"}
      details={details}
      choices={fine
        ? [["office", "Working from an office"], ["relocate", "Moving to another city"], ["shifts", "Night or changing shifts"]]
        : [["privacyOk", "Accept the company's privacy notice"], ["surveyOk", "Pick “prefer not to say” for gender and other personal questions"]]}
      render={(body, answers) => (
        <Ask
          {...frame}
          title={fine ? "Which of these are fine for you?" : "May I do these on forms?"}
          hint={fine ? "Tap all that are. I answer no to the rest." : "Tap what I may do. I ask you about the rest each time."}
          foot={<><BigButton disabled={busy} onClick={() => save(answers)}>Next</BigButton>{skip}</>}
        >
          {body}
        </Ask>
      )}
    />
  );
}
