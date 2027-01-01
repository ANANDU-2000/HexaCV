/** Chat about your career, grounded in your profile, resume and listed jobs. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { hint } from "@/components/career/Page";
import { CompanyTile, selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/shared/ui/Brand";
import { Confirm } from "@/shared/ui/confirm";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";
import { MAX_MESSAGE, MESSAGES_PER_CREDIT, type ChatMessage } from "@shared/career";
import { ArrowUp, ChevronRight, Compass, Copy, FileText, Map, MessageSquarePlus, Mic, RotateCcw, Search, Target, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const STARTERS = [
  { icon: Search, text: "Find roles matching my experience" },
  { icon: Compass, text: "Explain why the closest job fits me, and where it doesn't" },
  { icon: FileText, text: "What should I improve in my CV for my target role?" },
  { icon: Target, text: "Identify my skill gaps" },
  { icon: Mic, text: "Prepare me for an interview" },
  { icon: Map, text: "Help me plan my next career move" },
];

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("Couldn't copy. Select the text and copy it.");
  }
}

function You({ text }: { text: string }) {
  return (
    <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-background">
      <span className="sr-only">You: </span>
      <span className="whitespace-pre-wrap break-words">{text}</span>
    </div>
  );
}

function Reply({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft" aria-hidden>
        <BrandMark className="size-5" />
      </span>
      <div className="min-w-0 flex-1 pt-1">{children}</div>
    </div>
  );
}

function Answer({ message, onRetry }: { message: ChatMessage; onRetry?: () => void }) {
  return (
    <Reply>
      <span className="sr-only">Assistant: </span>
      <p className="whitespace-pre-wrap break-words text-base leading-relaxed">{message.text}</p>
      {!!message.jobs?.length && (
        <ul aria-label="Listings named in this answer" className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {message.jobs.map(job => (
            <li key={job.id}>
              <Link
                href={`/jobs/${job.id}`}
                className="flex h-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-foreground no-underline transition-colors hover:border-primary"
              >
                <CompanyTile name={job.company} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{job.title}</span>
                  <span className={`block truncate ${hint}`}>
                    {job.company}, {job.location}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="-ml-3 mt-1 flex gap-1">
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => copy(message.text)}>
          <Copy aria-hidden /> Copy
        </Button>
        {onRetry && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onRetry}>
            <RotateCcw aria-hidden /> Ask again
          </Button>
        )}
      </div>
    </Reply>
  );
}

/** What the server hands the assistant with every question. */
function Context() {
  const { user } = useAuth();
  const enabled = { enabled: !!user };
  const profile = trpc.profile.get.useQuery(undefined, enabled).data;
  const resumes = trpc.resume.list.useQuery(undefined, enabled).data;
  const applications = trpc.applications.list.useQuery(undefined, enabled).data;
  const rows = [
    {
      label: "Career profile",
      href: "/profile",
      value: profile && (profile.skills.length ? `${profile.targetRoles[0] ?? "No target role"}, ${profile.skills.length} skills` : "No skills added yet"),
    },
    { label: "Latest CV", href: "/cv", value: resumes && (resumes[0]?.title || "None yet") },
    { label: "Applications", href: "/dashboard", value: applications && (applications.length ? `The latest ${Math.min(applications.length, 10)}` : "None yet") },
    { label: "Listings", href: "/jobs?show=fits", value: "Up to 8 closest to your profile" },
  ];
  return (
    <section aria-labelledby="context-title">
      <h2 id="context-title" className="font-semibold">
        What it reads
      </h2>
      <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
        {rows.map(row => (
          <li key={row.label}>
            <Link href={row.href} className="block py-2.5 text-foreground no-underline hover:text-primary">
              <span className="block text-muted-foreground">{row.label}</span>
              <span className="block truncate font-medium">{row.value || "Loading…"}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">It doesn't search the web or other job sites.</p>
    </section>
  );
}

export default function Assistant() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [chatId, setChatId] = useState<string | undefined>();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const list = trpc.assistant.list.useQuery(undefined, { enabled: !!user });
  const chat = trpc.assistant.get.useQuery({ id: chatId! }, { enabled: !!user && !!chatId });
  const send = trpc.assistant.send.useMutation({
    onSuccess: saved => {
      utils.assistant.get.setData({ id: saved.id }, saved);
      setChatId(saved.id);
      setText("");
      void utils.credits.invalidate();
      return utils.assistant.list.invalidate();
    },
  });
  const remove = trpc.assistant.remove.useMutation({
    onSuccess: () => {
      setChatId(undefined);
      return utils.assistant.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const messages = chatId ? (chat.data?.messages ?? []) : [];
  const asked = send.variables?.text;
  useEffect(() => {
    if (messages.length || send.isPending) end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, send.isPending]);
  const submit = (value: string) =>
    value.trim().length >= 2 && !send.isPending && send.mutate({ conversationId: chatId, text: value.trim() });
  const open = (id?: string) => {
    send.reset();
    setChatId(id);
  };
  const left = list.data?.messagesLeft ?? 0;
  const lastQuestion = messages.filter(m => m.role === "user").at(-1)?.text;
  const chats = list.data?.conversations ?? [];
  const empty = !messages.length && !send.isPending && !send.isError && !(chatId && chat.isLoading);

  const deleteChat = chatId && (
    <Confirm
      title="Delete this chat?"
      text={<>Its questions and answers are removed for good.</>}
      action="Delete chat"
      onConfirm={() => remove.mutate({ id: chatId })}
    >
      <Button variant="ghost" size="icon-lg" className="text-muted-foreground" aria-label="Delete this chat">
        <Trash2 aria-hidden />
      </Button>
    </Confirm>
  );

  return (
    <Page title="Career assistant" intro="Ask about roles, your CV or your next step. Answers come from AI and can be wrong.">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-2 lg:hidden">
            <select aria-label="Chat" className={`${selectClass} min-w-0 flex-1`} value={chatId ?? ""} disabled={send.isPending} onChange={e => open(e.target.value || undefined)}>
              <option value="">New chat</option>
              {chats.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            {deleteChat}
          </div>

          <section aria-label="Messages" aria-live="polite" className="min-h-[22rem] flex-1 py-6 lg:pt-0">
            {chatId && chat.isLoading && <p className={hint}>Opening the chat…</p>}
            {chatId && chat.isError && (
              <p role="alert">This chat didn't open. Refresh to try again.</p>
            )}
            {empty && !chat.isError && (
              <div>
                <BrandMark className="size-12" />
                <h2 className="mt-4 text-2xl font-semibold tracking-tight">What do you want to work on?</h2>
                <p className="mt-1 max-w-[52ch] text-muted-foreground">
                  I know what's in your profile, your latest CV and the listings closest to you. I won't invent the rest.
                </p>
                <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                  {STARTERS.map(({ icon: Icon, text }) => (
                    <li key={text}>
                      <button
                        type="button"
                        onClick={() => submit(text)}
                        className="hx-press flex h-full min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left text-sm font-medium transition-colors hover:border-primary hover:bg-highlight-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                        {text}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ul className="space-y-7">
              {messages.map((m, i) => (
                <li key={i} className={i >= messages.length - 2 ? "hx-panel-in" : undefined}>
                  {m.role === "user" ? (
                    <You text={m.text} />
                  ) : (
                    <Answer
                      message={m}
                      onRetry={i === messages.length - 1 && lastQuestion && !send.isPending ? () => submit(lastQuestion) : undefined}
                    />
                  )}
                </li>
              ))}
              {(send.isPending || send.isError) && asked && (
                <li>
                  <You text={asked} />
                </li>
              )}
              {send.isPending && (
                <li>
                  <Reply>
                    <p role="status" className={`flex items-center gap-3 ${hint}`}>
                      <span className="flex gap-1" aria-hidden>
                        {[0, 140, 280].map(delay => (
                          <span key={delay} className="hx-dot size-2 rounded-full bg-primary" style={{ "--delay": `${delay}ms` } as CSSProperties} />
                        ))}
                      </span>
                      Reading your profile and the listings
                    </p>
                  </Reply>
                </li>
              )}
              {send.isError && asked && (
                <li>
                  <Reply>
                    <div role="alert">
                      <p>{send.error.message}</p>
                      <Button variant="outline" className="mt-3" onClick={() => submit(asked)}>
                        <RotateCcw aria-hidden /> Try again
                      </Button>
                    </div>
                  </Reply>
                </li>
              )}
            </ul>
            <div ref={end} />
          </section>

          {/* Stays above the phone tabs while the chat scrolls. */}
          <form
            className="sticky bottom-16 z-10 -mx-4 bg-background px-4 pb-3 pt-2 md:bottom-0 md:mx-0 md:px-0 md:pb-6"
            onSubmit={e => {
              e.preventDefault();
              submit(text);
            }}
          >
            <div className="flex items-end gap-2 rounded-2xl border border-input bg-card p-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/25">
              <Textarea
                aria-label="Your question"
                rows={1}
                maxLength={MAX_MESSAGE}
                placeholder="Ask about your career"
                className="max-h-40 min-h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
                  e.preventDefault();
                  submit(text);
                }}
              />
              <Button type="submit" size="icon-lg" aria-label="Send" disabled={send.isPending || text.trim().length < 2}>
                <ArrowUp aria-hidden />
              </Button>
            </div>
            <p className={`mt-2 ${hint}`}>
              {left ? `${left} messages left on this credit.` : `Your next message uses 1 credit, which covers ${MESSAGES_PER_CREDIT}.`}
            </p>
          </form>
        </div>

        <aside className="space-y-8">
          <section aria-labelledby="chats-title" className="hidden lg:block">
            <div className="flex min-h-11 items-center justify-between">
              <h2 id="chats-title" className="font-semibold">
                Chats
              </h2>
              {deleteChat}
            </div>
            <Button variant="outline" className="w-full" disabled={!chatId || send.isPending} onClick={() => open(undefined)}>
              <MessageSquarePlus aria-hidden /> New chat
            </Button>
            <ul className="mt-2 space-y-0.5">
              {chats.map(c => (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={c.id === chatId ? "true" : undefined}
                    disabled={send.isPending}
                    onClick={() => open(c.id)}
                    className={cn(
                      "block min-h-10 w-full truncate rounded-lg px-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      c.id === chatId ? "bg-primary-soft font-medium text-primary-dark" : "hover:bg-muted"
                    )}
                  >
                    {c.title}
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <Context />
        </aside>
      </div>
    </Page>
  );
}
