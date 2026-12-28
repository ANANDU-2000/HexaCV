/** Chat about your career, grounded in your profile, resume and listed jobs. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { hint, panel } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";
import { MAX_MESSAGE, MESSAGES_PER_CREDIT } from "@shared/career";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const STARTERS = ["Which roles suit my skills?", "What should I learn next?", "How do I explain my projects in an interview?"];

export default function Assistant() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [chatId, setChatId] = useState<string | undefined>();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const list = trpc.assistant.list.useQuery(undefined, { enabled: !!user });
  const chat = trpc.assistant.get.useQuery({ id: chatId! }, { enabled: !!user && !!chatId });
  const onError = (error: { message: string }) => toast.error(error.message);
  const send = trpc.assistant.send.useMutation({
    onSuccess: saved => {
      utils.assistant.get.setData({ id: saved.id }, saved);
      setChatId(saved.id);
      setText("");
      void utils.credits.invalidate();
      return utils.assistant.list.invalidate();
    },
    onError,
  });
  const remove = trpc.assistant.remove.useMutation({
    onSuccess: () => {
      setChatId(undefined);
      return utils.assistant.list.invalidate();
    },
    onError,
  });
  const messages = chatId ? (chat.data?.messages ?? []) : [];
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);
  const submit = (value: string) => value.trim().length >= 2 && !send.isPending && send.mutate({ conversationId: chatId, text: value.trim() });
  const left = list.data?.messagesLeft ?? 0;

  return (
    <Page title="Career assistant" intro="Answers come from AI and can be wrong. It uses your profile, resume and current listings.">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Past chats" className={`${selectClass} min-w-0 flex-1`} value={chatId ?? ""} onChange={e => setChatId(e.target.value || undefined)}>
          <option value="">New chat</option>
          {list.data?.conversations.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        {chatId && (
          <Button variant="ghost" className="h-11 text-muted-foreground" onClick={() => confirm("Delete this chat?") && remove.mutate({ id: chatId })}>
            Delete chat
          </Button>
        )}
      </div>
      <section className={panel} aria-live="polite">
        {!messages.length && (
          <div className="flex flex-col items-start gap-2">
            <p className={hint}>Ask a question, or start with one of these.</p>
            {STARTERS.map(s => (
              <Button key={s} variant="outline" className="h-auto min-h-11 whitespace-normal text-left" disabled={send.isPending} onClick={() => submit(s)}>
                {s}
              </Button>
            ))}
          </div>
        )}
        <ul className="space-y-3">
          {messages.map((m, i) => (
            <li key={i} className={m.role === "user" ? "ml-6 rounded-lg bg-muted p-3 text-sm" : "mr-6 rounded-lg border border-border p-3 text-sm"}>
              <p className="text-xs font-semibold">{m.role === "user" ? "You" : "Assistant"}</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{m.text}</p>
              {m.jobs?.map(job => (
                <Link key={job.id} href={`/jobs/${job.id}`} className="mt-2 block rounded-lg border border-border p-2 text-foreground no-underline hover:border-primary/40">
                  <span className="font-medium">{job.title}</span>
                  <span className={`block ${hint}`}>{job.company} · {job.location}</span>
                </Link>
              ))}
            </li>
          ))}
        </ul>
        {send.isPending && <p className={`mt-3 ${hint}`} role="status">Thinking…</p>}
        <div ref={end} />
      </section>
      {/* Stays above the phone tabs while the chat scrolls. */}
      <form
        className="sticky bottom-16 z-10 -mx-4 border-t border-border bg-background px-4 py-3 md:bottom-0 md:mx-0 md:border-0 md:px-0"
        onSubmit={e => {
          e.preventDefault();
          submit(text);
        }}
      >
        <Textarea aria-label="Your question" rows={2} maxLength={MAX_MESSAGE} placeholder="Ask about your career" value={text} onChange={e => setText(e.target.value)} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className={hint}>
            {left ? `${left} messages left on this credit.` : `Your next message uses 1 credit, which covers ${MESSAGES_PER_CREDIT}.`}
          </p>
          <Button type="submit" className="h-11" disabled={send.isPending || text.trim().length < 2}>Send</Button>
        </div>
      </form>
    </Page>
  );
}
