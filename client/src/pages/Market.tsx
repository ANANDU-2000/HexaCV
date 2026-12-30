/** The hiring snapshot: pick a field, see what its open listings ask for. */
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowRight, Share2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD_LABEL, type FieldKey, type FieldSnapshot } from "@shared/snapshot";
import { useAuth } from "@/_core/hooks/useAuth";
import Popup from "@/components/Popup";
import { trpc } from "@/lib/trpc";
import { ToggleChip } from "@/components/jobs/parts";
import { Section } from "@/shared/layout/AppPage";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function share(label: string) {
  const data = { title: `${label} hiring snapshot | HexaCV`, url: window.location.href };
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(data.url);
      toast.success("Link copied");
    }
  } catch (error) {
    if ((error as Error).name !== "AbortError") toast.error("Could not share. Copy the address from your browser.");
  }
}

function Report({ field }: { field: FieldSnapshot }) {
  const label = FIELD_LABEL[field.key];
  const facts = [
    { value: field.newThisWeek, text: "posted in the last 7 days" },
    { value: field.freshers, text: "ask for one year or less" },
    { value: field.remote, text: "say remote" },
  ];
  const most = (rows: Array<{ count: number }>) => Math.max(...rows.map(row => row.count), 1);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
        <div>
          <h2 className="type-section">
            {label}: {plural(field.total, "open listing")}
          </h2>
          <p className="mt-3 max-w-[60ch] text-lg">
            {facts.map((fact, i) => (
              <span key={fact.text}>
                <strong className="font-semibold tabular-nums">{fact.value}</strong> {fact.text}
                {i < facts.length - 1 ? ", " : "."}
              </span>
            ))}
          </p>
          {field.yearsNotStated > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">{plural(field.yearsNotStated, "listing")} did not say how many years they want.</p>
          )}
        </div>
        <Button variant="outline" className="h-11" onClick={() => share(label)}>
          <Share2 aria-hidden /> Share
        </Button>
      </div>

      {field.roles.length > 0 && (
        <Section title="Titles listed most" note="Open one to see its jobs.">
          <ol>
            {field.roles.map(role => (
              <li key={role.name}>
                {/* Filters off, or the jobs page would hide senior and non-tech titles. */}
                <Link
                  href={`/jobs?exp=any&tech=0&q=${encodeURIComponent(role.name)}`}
                  className="group block rounded-lg px-3 py-3 text-foreground no-underline hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:-mx-3"
                >
                  <Measure name={role.name} value={plural(role.count, "listing")} share={role.count / most(field.roles)} strong />
                  <span className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-primary group-hover:underline">
                    See these jobs <ArrowRight className="size-4" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section title="Skills the listings name" note={`How many of the ${field.total} name each one.`}>
        {field.skills.length === 0 && <p className="text-muted-foreground">These listings name no skills we recognise.</p>}
        <ul className="grid gap-x-12 gap-y-4 sm:grid-cols-2">
          {field.skills.map(skill => (
            <li key={skill.name}>
              <Measure name={skill.name} value={`${skill.count} of ${field.total}`} share={skill.count / field.total} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Where they are">
        {field.cities.length === 0 && <p className="text-muted-foreground">These listings name no city we recognise.</p>}
        <ul className="grid gap-x-12 gap-y-4 sm:grid-cols-2">
          {field.cities.map(city => (
            <li key={city.name}>
              <Measure name={city.name} value={plural(city.count, "listing")} share={city.count / most(field.cities)} />
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

/** A name, its number, and a bar that repeats the number. */
function Measure({ name, value, share, strong = false }: { name: string; value: string; share: number; strong?: boolean }) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className={strong ? "text-lg font-semibold" : "font-medium"}>{name}</span>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{value}</span>
      </span>
      <span className="mt-2 block h-1.5 rounded-full bg-muted" aria-hidden>
        <span className="block h-full rounded-full bg-foreground" style={{ width: `${Math.round(share * 100)}%` }} />
      </span>
    </>
  );
}

export default function Market() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const wanted = new URLSearchParams(useSearch()).get("field") as FieldKey | null;
  const snapshot = trpc.jobs.snapshot.useQuery();
  const fields = snapshot.data?.fields ?? [];
  const field = fields.find(row => row.key === wanted) ?? fields[0];
  const [shownAt] = useState(() => new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }));
  useEffect(() => {
    document.title = "Hiring snapshot | HexaCV";
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />
      <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-20 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <h1 className="type-display max-w-[18ch]">What employers are asking for, {shownAt}</h1>
        <p className="type-lead mt-5 max-w-[60ch] text-muted-foreground">
          Counted from the open listings HexaCV holds from company careers pages in India. It is not the whole job market.
        </p>

        {snapshot.isPending && <p role="status" className="mt-10 text-muted-foreground">Counting listings…</p>}
        {snapshot.isError && (
          <div role="alert" className="mt-10">
            <p>The listings could not be loaded.</p>
            <Button className="mt-3 h-11" onClick={() => snapshot.refetch()}>Try again</Button>
          </div>
        )}
        {field && field.total === 0 && <p className="mt-10 text-muted-foreground">There are no open listings right now. Check back soon.</p>}
        {field && field.total > 0 && (
          <>
            <div role="group" aria-label="Choose a field" className="my-10 flex flex-wrap gap-2">
              {fields.map(row => (
                <ToggleChip key={row.key} pressed={row.key === field.key} onClick={() => navigate(row.key === "all" ? "/market" : `/market?field=${row.key}`, { replace: true })}>
                  {FIELD_LABEL[row.key]}
                </ToggleChip>
              ))}
            </div>
            <Report field={field} />
            <Popup
              id={user ? "market-gaps" : "market-join"}
              title={user ? "How do you compare?" : "Which of these skills do you have?"}
              body={user ? "Compare your profile with a role and see which skills it asks for that you don't list." : "Create a free account to see how each listing fits your skills."}
              action={user ? "Check my skill gaps" : "Create free account"}
              href={user ? "/gaps" : "/register"}
              delay={8000}
            />
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
