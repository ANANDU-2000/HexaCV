/** Asking for Gmail: what Hexa can and can't do, shown before Google opens. */
import { onError } from "@/components/automation/ItemActions";
import { Hexa } from "@/components/landing/Characters";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Check, X } from "lucide-react";
import { useState, type ReactNode } from "react";

/** Turn on once Google's check of our app is finished, and the note about its warning goes. */
const GOOGLE_REVIEWED = false;

const FACTS: [boolean, string][] = [
  [true, "I can send the emails you allow"],
  [true, "I can see your email address"],
  [false, "I can't read your inbox"],
  [false, "I can't see your password"],
];

export function GmailFacts() {
  return (
    <div>
      <ul className="grid gap-2.5">
        {FACTS.map(([can, text]) => (
          <li key={text} className="flex items-center gap-3">
            <span className={`grid size-6 shrink-0 place-items-center rounded-full ${can ? "bg-loud text-white" : "bg-coal text-white"}`}>
              {can ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" strokeWidth={3} aria-hidden />}
            </span>
            {text}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm">If Google shows this box, tick it:</p>
      <p className="mt-1.5 flex items-center gap-3 rounded-lg border border-[#C4CFC9] bg-white px-3 py-2.5 text-sm text-coal">
        <span className="grid size-5 shrink-0 place-items-center rounded-sm bg-[#1A73E8] text-white"><Check className="size-4" strokeWidth={3} aria-hidden /></span>
        Send email on your behalf
      </p>
      <p className="mt-3 text-sm">Disconnect any time, in one tap, from Me.</p>
      {!GOOGLE_REVIEWED && (
        <p className="mt-2 text-sm">Google is still checking our app, so you may see a warning. Not sure? Go back and press Send yourself instead.</p>
      )}
    </div>
  );
}

/** `children` is the button. It explains first, then opens Google. */
export function GmailConnect({ children, returnTo, before }: {
  children: ReactNode;
  returnTo?: string;
  /** Saves what is on screen; false stops here. */
  before?: () => Promise<boolean>;
}) {
  const connect = trpc.gmail.connect.useMutation({ onSuccess: r => window.location.assign(r.url), onError });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const go = async () => {
    setSaving(true);
    const ready = before ? await before() : true;
    setSaving(false);
    if (ready) connect.mutate(returnTo ? { returnTo } : undefined);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="gap-0 overflow-x-hidden p-0 sm:p-0 [&>button:last-child]:text-white [&>button:last-child]:hover:bg-white/15">
        <div className="flex items-end gap-3 bg-loud px-5 pt-5 text-white">
          <div className="min-w-0 flex-1 pb-5">
            <DialogTitle className="loud text-balance text-[1.625rem] font-extrabold leading-[1.1] text-white">Let me send from your Gmail</DialogTitle>
            <DialogDescription className="mt-1.5 text-base text-white">Employers reply straight to you.</DialogDescription>
          </div>
          <Hexa mood="sending" className="-mb-2 mr-6 h-24 w-auto shrink-0" />
        </div>
        <div className="bg-card p-5">
          <GmailFacts />
          <Button className="mt-5 h-12 w-full rounded-full text-base" loading={saving || connect.isPending} onClick={() => void go()}>Connect Gmail</Button>
          <DialogClose asChild>
            <Button variant="ghost" className="mt-1 h-12 w-full rounded-full text-base">Not now. I'll press Send myself</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
