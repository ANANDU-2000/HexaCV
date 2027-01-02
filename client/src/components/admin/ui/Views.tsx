import { useEffect, useRef, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { useAddress } from "./address";

/** The parts of one admin page. The open one is in the address. */
export function Views({ label, views }: { label: string; views: { id: string; label: string; body: () => ReactNode }[] }) {
  const { get, set } = useAddress();
  const asked = get("view");
  const current = views.find(view => view.id === asked) ?? views[0]!;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On a narrow phone the open one can be past the edge.
    const open = list.current?.querySelector<HTMLElement>("[data-state=active]");
    if (open) list.current!.scrollLeft = open.offsetLeft - 48;
  }, [current.id]);
  return (
    <Tabs value={current.id} onValueChange={id => set({ view: id === views[0]!.id ? null : id })} className="gap-4">
      <TabsList ref={list} aria-label={label} className="pointer-coarse:h-12">
        {views.map(view => <TabsTrigger key={view.id} value={view.id}>{view.label}</TabsTrigger>)}
      </TabsList>
      {views.map(view => (
        <TabsContent key={view.id} value={view.id} className="min-w-0 space-y-4">
          {view.id === current.id && <view.body />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
