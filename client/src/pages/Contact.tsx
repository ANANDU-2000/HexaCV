/** How to reach us. Signed-in users can send a request that an admin sees. */
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import SupportEmail from "@/components/SupportEmail";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Section } from "@/shared/layout/AppPage";
import LegalPageShell from "@/shared/layout/LegalPageShell";
import { Textarea } from "@/shared/ui/textarea";

function RequestForm() {
  const utils = trpc.useUtils();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const mine = trpc.support.list.useQuery();
  const create = trpc.support.create.useMutation({
    onSuccess: async () => {
      toast.success("Sent. We'll reply to your account's email.");
      setTitle("");
      setDescription("");
      await utils.support.list.invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const send = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ title, description });
  };
  return (
    <>
      <form onSubmit={send} className="space-y-4">
        <label className="block text-sm font-medium">
          Subject
          <Input name="subject" value={title} onChange={e => setTitle(e.target.value)} maxLength={150} required className="mt-1.5" />
        </label>
        <label className="block text-sm font-medium">
          What happened?
          <Textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={5000} required rows={6} className="mt-1.5" />
        </label>
        <Button type="submit" className="min-h-11" disabled={create.isPending}>
          {create.isPending ? "Sending…" : "Send request"}
        </Button>
      </form>
      {Boolean(mine.data?.length) && (
        <section>
          <h2 className="type-title">Your requests</h2>
          <ul className="mt-2 divide-y divide-border">
            {mine.data!.map(ticket => (
              <li key={ticket.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 break-words">{ticket.title}</span>
                <span className="shrink-0 text-muted-foreground">{ticket.status.replace("_", " ")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function Contact() {
  const { user } = useAuth();
  return (
    <LegalPageShell title="Contact and support">
      <div className="mt-10">
        <Section title="Email us" note="For anything, with or without an account.">
          <p className="text-base leading-relaxed">
            Write to <SupportEmail />. For a payment problem, use your account's email and include the payment ID shown under Plan
            and billing.
          </p>
        </Section>
        <Section title="Send a request" note="We answer to your account's email.">
          {user && !user.suspended ? (
            <RequestForm />
          ) : (
            !user && (
              <p className="text-base text-muted-foreground">
                <Link href="/login?redirect=/contact" className="text-primary underline">Sign in</Link> to send a request from here.
              </p>
            )
          )}
        </Section>
      </div>
    </LegalPageShell>
  );
}
