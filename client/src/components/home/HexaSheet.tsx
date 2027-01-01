/** What Hexa does and when, one tap from anywhere: pause, hours, tools and settings. */
import { onError } from "@/components/automation/ItemActions";
import SchedulePanel from "@/components/automation/SchedulePanel";
import { Hexa } from "@/components/landing/Characters";
import { CAREER_TOOLS } from "@/lib/careerTools";
import { setupHref } from "@/lib/setup";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { useIsMobile } from "@/shared/hooks/useMobile";
import { ChevronRight, CreditCard, Pause, Play, Settings, Zap } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "wouter";

const PLACES = [
  { icon: Zap, label: "Auto Apply settings", href: "/auto-apply" },
  ...CAREER_TOOLS,
  { icon: CreditCard, label: "Plan and billing", href: "/dashboard/billing" },
  { icon: Settings, label: "Account settings", href: "/dashboard/settings" },
];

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
      <SchedulePanel data={data} />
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
            <SheetDescription className="sr-only">Pause sending, change the hours, or open a tool.</SheetDescription>
          </div>
        </div>
        <div className="z-10 grid gap-4 bg-card p-4 pb-8">
          {user && open && <Controls />}
          <ul className="grid gap-1.5" onClick={e => (e.target as Element).closest("a") && setOpen(false)}>
            {PLACES.map(place => (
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
