/** The hiring snapshot: pick a field, see what its open listings ask for. */
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD_LABEL, type FieldKey, type FieldSnapshot } from "@shared/snapshot";
import { useAuth } from "@/_core/hooks/useAuth";
import Popup from "@/components/Popup";
import { bar } from "@/components/career/Page";
import { trpc } from "@/lib/trpc";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";

/** One colour per place in the list; each holds white text. */
const TILES = ["bg-[#0066CC]", "bg-[#8944AB]", "bg-[#1D1D1F]", "bg-[#0F6E5A]"];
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
  return (
    <div className="space-y-14">
      <section aria-labelledby="reading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="reading" className="font-display text-3xl sm:text-4xl">{label}: {plural(field.total, "open listing")}</h2>
          <Button variant="outline" className="h-11" onClick={() => share(label)}>
            <Share2 aria-hidden /> Share
          </Button>
        </div>
        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          {facts.map(fact => (
            <div key={fact.text} className="flex flex-col-reverse rounded-3xl bg-muted p-6">
              <dt className="text-sm text-muted-foreground">{fact.text}</dt>
              <dd className="font-display text-5xl font-semibold tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {field.yearsNotStated > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">{plural(field.yearsNotStated, "listing")} did not say how many years they want.</p>
        )}
      </section>

      {field.roles.length > 0 && (
        <section aria-labelledby="roles">
          <h2 id="roles" className="font-display text-2xl">Titles listed most</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {field.roles.map((role, i) => (
              <li key={role.name}>
                {/* Filters off, or the jobs page would hide senior and non-tech titles. */}
                <Link href={`/jobs?exp=any&tech=0&q=${encodeURIComponent(role.name)}`} className={`flex h-full min-h-48 flex-col justify-between rounded-3xl p-6 text-white no-underline transition-transform hover:-translate-y-1 motion-reduce:transition-none ${TILES[i % TILES.length]}`}>
                  <span className="font-display text-4xl font-semibold tabular-nums">{role.count}</span>
                  <span>
                    <span className="block font-display text-lg font-semibold leading-snug">{role.name}</span>
                    <span className="text-sm text-white/80">See these jobs</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="skills">
          <h2 id="skills" className="font-display text-2xl">Skills the listings name</h2>
          {field.skills.length === 0 && <p className="mt-3 text-sm text-muted-foreground">These listings name no skills we recognise.</p>}
          <ul className="mt-4 space-y-4">
            {field.skills.map(skill => {
              const percent = Math.round((skill.count / field.total) * 100);
              return (
                <li key={skill.name}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium">{skill.name}</span>
                    <span className="text-muted-foreground">{skill.count} of {field.total}</span>
                  </div>
                  <progress className={`mt-1.5 ${bar}`} value={percent} max={100} aria-label={`${skill.name}: ${percent}% of listings`} />
                </li>
              );
            })}
          </ul>
        </section>
        <section aria-labelledby="cities">
          <h2 id="cities" className="font-display text-2xl">Where they are</h2>
          {field.cities.length === 0 && <p className="mt-3 text-sm text-muted-foreground">These listings name no city we recognise.</p>}
          <ul className="mt-4 divide-y divide-border">
            {field.cities.map(city => (
              <li key={city.name} className="flex min-h-12 items-center justify-between">
                <span className="font-medium">{city.name}</span>
                <span className="text-sm text-muted-foreground">{plural(city.count, "listing")}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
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
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-10 sm:px-8">
        <h1 className="max-w-3xl font-display text-4xl sm:text-6xl">What employers are asking for, {shownAt}</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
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
            <div role="group" aria-label="Choose a field" className="my-8 flex gap-2 overflow-x-auto pb-1">
              {fields.map(row => (
                <button
                  key={row.key}
                  type="button"
                  aria-pressed={row.key === field.key}
                  onClick={() => navigate(row.key === "all" ? "/market" : `/market?field=${row.key}`, { replace: true })}
                  className="min-h-11 shrink-0 rounded-full border border-border px-5 text-sm font-medium aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  {FIELD_LABEL[row.key]}
                </button>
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
