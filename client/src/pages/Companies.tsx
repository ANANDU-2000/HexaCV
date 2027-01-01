/** Who is hiring, by place, and how an application reaches each of them. Counted from the open jobs. */
import { CompanyTile, ToggleChip } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { APPLY_WAYS, companyId, LINK_ONLY, REGIONS, WAY_LABEL, WAY_MEANS, type ApplyWay, type CompanyRow, type LinkOnly, type Region } from "@shared/companies";
import { ExternalLink } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "wouter";

const TITLE: Record<Region, string> = { Kerala: "Kerala", India: "Rest of India", Gulf: "Gulf" };
const FIRST = 24;

export default function Companies() {
  const list = trpc.jobs.companies.useQuery();
  const [text, setText] = useState("");
  const [way, setWay] = useState<ApplyWay | null>(null);
  useEffect(() => {
    document.title = "Companies hiring in Kerala, India and the Gulf | HexaCV";
  }, []);

  const rows = list.data?.rows ?? [];
  const links = list.data?.links ?? LINK_ONLY;
  const word = text.trim().toLowerCase();
  const fits = (name: string, places: string[], w: ApplyWay) => (!way || way === w) && (!word || `${name} ${places.join(" ")}`.toLowerCase().includes(word));
  const shown = REGIONS.map(region => ({
    region,
    rows: rows.filter(r => r.region === region && fits(r.name, r.places, r.way)),
    links: links.filter(l => l.region === region && fits(l.name, [], "link")),
  })).filter(group => group.rows.length || group.links.length);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />
      <main id="main" className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-16">
        <h1 className="type-display max-w-[20ch]">Companies hiring in Kerala, India and the Gulf</h1>
        <p className="type-lead mt-4 max-w-[60ch] text-muted-foreground">
          Infopark and Technopark firms first. {rows.length > 0 && `${new Set(rows.map(r => companyId(r.name))).size.toLocaleString("en-IN")} companies, `}counted from open jobs on company careers pages.
        </p>

        <div className="mt-7 flex flex-wrap gap-2">
          <Input type="search" value={text} onChange={e => setText(e.target.value)} placeholder="Company or city" aria-label="Search companies" className="h-11 w-full sm:w-72" />
          <div role="group" aria-label="How you apply" className="flex flex-wrap gap-2">
            {APPLY_WAYS.map(w => (
              <ToggleChip key={w} pressed={way === w} onClick={() => setWay(way === w ? null : w)}>{WAY_LABEL[w]}</ToggleChip>
            ))}
          </div>
        </div>
        <p className="mt-3 min-h-5 text-sm text-muted-foreground" aria-live="polite">{way && WAY_MEANS[way]}</p>

        {list.isPending && <p role="status" className="mt-6 text-muted-foreground">Counting open jobs…</p>}
        {list.isError && (
          <div role="alert" className="mt-6">
            <p>The list didn't load.</p>
            <Button className="mt-3 h-11" onClick={() => list.refetch()}>Try again</Button>
          </div>
        )}
        {list.data && !shown.length && <p className="mt-6">No company matches. Try another name or city.</p>}
        {shown.map(group => <Group key={group.region} {...group} all={!!word} />)}
      </main>
      <SiteFooter />
    </div>
  );
}

function Group({ region, rows, links, all }: { region: Region; rows: CompanyRow[]; links: LinkOnly[]; all: boolean }) {
  const [open, setOpen] = useState(false);
  const shown = open || all ? rows : rows.slice(0, FIRST);
  return (
    <section className="mt-8">
      <h2 className="type-section">{TITLE[region]}</h2>
      <ul className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(row => (
          <li key={`${row.name} ${row.region}`}>
            <Link href={`/jobs?q=${encodeURIComponent(row.name)}&exp=any${region === "Gulf" ? "&place=gulf" : ""}`} className="flex min-h-16 items-center gap-3 border-b border-border py-2 no-underline hover:bg-muted">
              <CompanyTile domain={row.domain} name={row.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{row.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{row.places.join(", ") || TITLE[region]}</span>
              </span>
              <Side top={`${row.open} ${row.open === 1 ? "job" : "jobs"}`} way={row.way} />
            </Link>
          </li>
        ))}
        {links.map(link => (
          <li key={link.name}>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="flex min-h-16 items-center gap-3 border-b border-border py-2 no-underline hover:bg-muted">
              <CompanyTile domain={link.domain} name={link.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{link.name}</span>
                <span className="block text-sm text-muted-foreground">Its own careers page</span>
              </span>
              <Side top={<ExternalLink className="size-4" aria-label="Opens in a new tab" />} way="link" />
            </a>
          </li>
        ))}
      </ul>
      {shown.length < rows.length && <Button variant="outline" className="mt-4 h-11" onClick={() => setOpen(true)}>Show all {rows.length}</Button>}
    </section>
  );
}

const Side = ({ top, way }: { top: ReactNode; way: ApplyWay }) => (
  <span className="shrink-0 text-right text-sm">
    <span className="flex justify-end font-medium tabular-nums">{top}</span>
    <span className={way === "fills" || way === "emails" ? "text-primary" : "text-muted-foreground"}>{WAY_LABEL[way]}</span>
  </span>
);
