/** Chat about your career, grounded in your profile, resume and listed jobs. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { hint } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Confirm } from "@/shared/ui/confirm";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";
import { MAX_MESSAGE, MESSAGES_PER_CREDIT } from "@shared/career";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const STARTERS = [
  "Which roles suit my skills?",
  "What should I learn next?",
  "How do I explain my projects in an interview?",
];

export default function Assistant() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [chatId, setChatId] = useState<string | undefined>();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const list = trpc.assistant.list.useQuery(undefined, { enabled: !!user });
  const chat = trpc.assistant.get.useQuery(
    { id: chatId! },
    { enabled: !!user && !!chatId }
  );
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
  const submit = (value: string) =>
    value.trim().length >= 2 &&
    !send.isPending &&
    send.mutate({ conversationId: chatId, text: value.trim() });
  const left = list.data?.messagesLeft ?? 0;

  return (
    <Page
      title="Career assistant"
      intro="Answers come from AI and can be wrong. It uses your profile, resume and current listings."
    >
      <div className="mx-auto max-w-[720px]">
        <div className="flex items-end gap-2 border-b border-border pb-4">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium sm:max-w-xs">
            Chat
            <select
              className={`${selectClass} min-w-0`}
              value={chatId ?? ""}
              onChange={e => setChatId(e.target.value || undefined)}
            >
              <option value="">New chat</option>
              {list.data?.conversations.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          {chatId && (
            <Confirm
              title="Delete this chat?"
              text={<>Its questions and answers are removed for good.</>}
              action="Delete chat"
              onConfirm={() => remove.mutate({ id: chatId })}
            >
              <Button variant="ghost" className="h-11 text-muted-foreground">
                Delete chat
              </Button>
            </Confirm>
          )}
        </div>
        <section
          aria-label="Messages"
          aria-live="polite"
          className="min-h-64 py-6"
        >
          {chatId && chat.isLoading && (
            <p className={hint}>Opening the chat…</p>
          )}
          {!messages.length && !(chatId && chat.isLoading) && (
            <div>
              <h2 className="type-title">Start with a question</h2>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {STARTERS.map(s => (
                  <li key={s}>
                    <button
                      type="button"
                      disabled={send.isPending}
                      onClick={() => submit(s)}
                      className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground"
                    >
                      {s}
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className="space-y-8">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <li
                  key={i}
                  className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-background"
                >
                  <span className="sr-only">You: </span>
                  <span className="whitespace-pre-wrap break-words">
                    {m.text}
                  </span>
                </li>
              ) : (
                <li key={i}>
                  <span className="sr-only">Assistant: </span>
                  <p className="whitespace-pre-wrap break-words text-base leading-relaxed">
                    {m.text}
                  </p>
                  {!!m.jobs?.length && (
                    <ul className="mt-4 divide-y divide-border border-y border-border">
                      {m.jobs.map(job => (
                        <li key={job.id}>
                          <Link
                            href={`/jobs/${job.id}`}
                            className="flex min-h-14 items-center justify-between gap-3 py-2 text-foreground no-underline hover:text-primary"
                          >
                            <span className="min-w-0">
                              <span className="block font-medium">
                                {job.title}
                              </span>
                              <span className={`block ${hint}`}>
                                {job.company}, {job.location}
                              </span>
                            </span>
                            <ChevronRight
                              className="size-4 shrink-0 text-muted-foreground"
                              aria-hidden
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            )}
          </ul>
          {send.isPending && (
            <p className={`mt-6 ${hint}`} role="status">
              Reading your profile and the listings…
            </p>
          )}
          <div ref={end} />
        </section>
        {/* Stays above the phone tabs while the chat scrolls. */}
        <form
          className="sticky bottom-16 z-10 -mx-4 border-t border-border bg-background px-4 py-3 md:bottom-0 md:mx-0 md:px-0 md:pb-6"
          onSubmit={e => {
            e.preventDefault();
            submit(text);
          }}
        >
          <div className="flex items-end gap-2">
            <Textarea
              aria-label="Your question"
              rows={2}
              maxLength={MAX_MESSAGE}
              placeholder="Ask about your career"
              value={text}
              onChange={e => setText(e.target.value)}
            />
            <Button
              type="submit"
              className="h-11"
              disabled={send.isPending || text.trim().length < 2}
            >
              Send
            </Button>
          </div>
          <p className={`mt-2 ${hint}`}>
            {left
              ? `${left} messages left on this credit.`
              : `Your next message uses 1 credit, which covers ${MESSAGES_PER_CREDIT}.`}
          </p>
        </form>
      </div>
    </Page>
  );
}
