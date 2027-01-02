import { Search, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/ui/dialog";
import { ADMIN_TABS, tabLink } from "../tabs";

/** Type part of a page's name, or of a person's name or email, and press Enter. */
export function QuickJump({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [, go] = useLocation();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!open) setText("");
  }, [open]);
  useEffect(() => {
    setAt(0);
    const timer = window.setTimeout(() => setAsked(text.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [text]);
  const looking = open && asked.length >= 2;
  const people = trpc.admin.userList.useQuery({ q: asked }, { enabled: looking });

  const words = text.toLowerCase().trim();
  const pages = ADMIN_TABS.filter(tab => `${tab.label} ${tab.group} ${tab.about}`.toLowerCase().includes(words));
  const found = looking && asked === text.trim() ? (people.data?.users ?? []).slice(0, 6) : [];
  const items = [
    ...pages.map(tab => ({ key: tab.id as string, icon: tab.icon, name: tab.label, note: tab.group as string, to: tabLink(tab.id) })),
    ...found.map(user => ({ key: user.id, icon: UserRound, name: user.name || user.email || user.id, note: user.email ?? "", to: tabLink("users", { user: user.id }) })),
  ];
  const choose = (to: string) => {
    onOpenChange(false);
    go(to);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[12svh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">Find a page or a person</DialogTitle>
        <DialogDescription className="sr-only">Type, then use the arrow keys and Enter.</DialogDescription>
        <div className="flex items-center gap-2.5 border-b border-border-subtle px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            role="combobox"
            aria-expanded
            aria-controls="admin-jump"
            aria-activedescendant={items[at] ? `admin-jump-${at}` : undefined}
            aria-label="Page name, or a person's name or email"
            placeholder="Page name, or a person's name or email"
            maxLength={100}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
              if (step && items.length) {
                e.preventDefault();
                setAt((at + step + items.length) % items.length);
              }
              if (e.key === "Enter" && items[at]) {
                e.preventDefault();
                choose(items[at].to);
              }
            }}
            className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none! placeholder:text-muted-foreground md:text-sm"
          />
        </div>
        <ul id="admin-jump" role="listbox" aria-label="Results" className="max-h-[50svh] overflow-y-auto p-2">
          {items.map((item, i) => (
            <li
              key={item.key}
              id={`admin-jump-${i}`}
              role="option"
              aria-selected={i === at}
              onPointerMove={() => setAt(i)}
              onClick={() => choose(item.to)}
              className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-sm pointer-coarse:min-h-11 ${i === at ? "bg-muted" : ""}`}
            >
              <item.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">{item.name}</span>
              <span className="max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">{item.note}</span>
            </li>
          ))}
          {items.length === 0 && (
            <li className="px-3 py-6 text-center text-[13px] text-muted-foreground">
              {people.isFetching || asked !== text.trim() ? "Looking…" : "No page or person matches."}
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
