/** What Hexa does and when, one tap from anywhere: pause, hours and the career tools. */
import { onError } from "@/components/automation/ItemActions";
import { GoLive, StopAll } from "@/components/automation/LiveControls";
import SchedulePanel from "@/components/automation/SchedulePanel";
import Tell from "@/components/home/Tell";
import { Hexa } from "@/components/landing/Characters";
import { CAREER_TOOLS } from "@/lib/careerTools";
import { setupHref } from "@/lib/setup";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { useIsMobile } from "@/shared/hooks/useMobile";
import { ChevronRight, Pause, Play } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "wouter";

function Controls() {
  const utils = trpc.useUtils();
  const query = trpc.automation.overview.useQuery();
  const options = { onSuccess: () => utils.automation.invalidate(), onError };
  const pause = trpc.automation.pause.useMutation(options);
  const resume = trpc.automation.resume.useMutation(options);
  const data = query.data;
  if (!data) return query.isError ? <p>Auto Apply didn't load. Close this and try again.</p> : null;
  if (data.rule.status === "off") {
    return (
      <Button asChild className="h-12 w-full rounded-full text-base">
        <Link href={setupHref(data.rule)}>Set up Auto Apply</Link>
      </Button>
    );
  }
  const paused = data.rule.status === "paused";
  return (
    <div className="grid gap-3">
      <Button
        className="h-12 w-full rounded-full text-base"
        variant={paused ? "default" : "outline"}
        loading={pause.isPending || resume.isPending}
        onClick={() => (paused ? resume : pause).mutate()}
      >
        {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
        {paused ? "Start again" : "Pause all sending"}
      </Button>
      {data.rule.safeMode && !data.settings.forceSafeMode && (
        <GoLive data={data}><Button className="h-12 w-full rounded-full text-base">Send to employers</Button></GoLive>
      )}
      <SchedulePanel data={data} />
      <StopAll><Button variant="outline" className="h-12 w-full rounded-full text-base text-destructive">Stop all</Button></StopAll>
    </div>
  );
}

export default function HexaSheet({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent side={isMobile ? "bottom" : "right"} className="gap-0 overflow-y-auto p-0 max-md:max-h-[88dvh] max-md:rounded-t-[1.75rem] md:w-[26rem] md:max-w-none [&>button:last-child]:text-white">
        <div className="flex h-28 shrink-0 items-end gap-3 bg-loud px-5 text-white">
          <Hexa className="-mb-6 h-28 w-auto" />
          <div className="pb-5">
            <SheetTitle className="loud text-2xl font-extrabold leading-none text-white">What should Hexa do?</SheetTitle>
            <SheetDescription className="sr-only">Tell Hexa a change, pause sending, change the hours, or open a tool.</SheetDescription>
          </div>
        </div>
        <div className="z-10 grid gap-4 bg-card p-4 pb-8">
          {user && open && <Tell onDone={() => setOpen(false)} />}
          {user && open && <Controls />}
          <ul className="grid gap-1.5" onClick={e => (e.target as Element).closest("a") && setOpen(false)}>
            {CAREER_TOOLS.map(place => (
              <li key={place.href}>
                <Link href={place.href} className="flex min-h-12 items-center gap-3 rounded-xl bg-muted px-4 font-medium text-foreground no-underline active:scale-[0.98]">
                  <place.icon className="size-5" strokeWidth={1.9} aria-hidden />
                  {place.label}
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  );
}
