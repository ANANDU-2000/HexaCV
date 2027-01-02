/** Me: details, Gmail, Auto Apply and plan, each one tap away with what it is set to now. */
import { useAuth } from "@/_core/hooks/useAuth";
import { GmailCard } from "@/components/automation/Fixes";
import Page from "@/components/career/Page";
import { setupHref } from "@/lib/setup";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { clock } from "@shared/automation";
import { ChevronRight, Clock, CreditCard, LifeBuoy, LogOut, Settings, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { Link } from "wouter";

function Place({ icon: Icon, href, label, now }: { icon: LucideIcon; href: string; label: string; now?: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-16 items-center gap-4 px-4 py-2 text-foreground no-underline hover:bg-muted">
        <Icon className="size-5 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          {now && <span className="block truncate text-sm text-muted-foreground">{now}</span>}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

export default function Me() {
  return (
    <Page title="Me">
      <Settled />
    </Page>
  );
}

function Settled() {
  const { user, logout } = useAuth();
  const profile = trpc.profile.get.useQuery().data;
  const overview = trpc.automation.overview.useQuery();
  const credits = trpc.credits.getBalance.useQuery().data;
  const data = overview.data;
  const rule = data?.rule;

  const wants = profile && [...profile.targetRoles.slice(0, 2), ...profile.cities.slice(0, 2)].join(", ");
  const times =
    rule &&
    (rule.status === "off"
      ? "Not set up yet"
      : `${rule.status === "paused" ? "Paused. " : ""}Up to ${rule.dailyLimit} a day, ${clock(rule.startTime)} to ${clock(rule.endTime)}`);
  const plan = [
    credits && `${credits.balance} ${credits.balance === 1 ? "credit" : "credits"} left`,
    data && data.plan.left !== null && `${data.plan.left} sends left`,
  ].filter(Boolean).join(", ");

  return (
    <div className="max-w-2xl space-y-4">
      {data && <GmailCard gmail={data.gmail} />}
      {overview.isError && <p role="alert" className="text-sm">Gmail and Auto Apply didn't load. Refresh to try again.</p>}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        <Place icon={UserRound} href="/profile" label="My details" now={profile ? wants || "Add the jobs and cities you want" : undefined} />
        <Place icon={Clock} href={rule ? setupHref(rule) : "/auto-apply"} label="Auto Apply" now={times} />
        <Place icon={CreditCard} href="/dashboard/billing" label="Plan" now={plan} />
        <Place icon={Settings} href="/dashboard/settings" label="Account and privacy" now={user?.email ?? undefined} />
        <Place icon={LifeBuoy} href="/contact" label="Help" />
        {user?.role === "admin" && <Place icon={ShieldCheck} href="/admin" label="Back to admin" />}
      </ul>
      <Button variant="ghost" className="h-11" onClick={logout}><LogOut className="size-4" aria-hidden /> Sign out</Button>
    </div>
  );
}
