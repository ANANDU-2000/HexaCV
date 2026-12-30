import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import LegalPageShell from "@/shared/layout/LegalPageShell";

export default function NotFound() {
  return (
    <LegalPageShell title="There's no page here">
      <p className="type-lead mt-5 max-w-[34rem]">The address may be mistyped, or the page has moved. Your saved work isn't affected.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg"><Link href="/">Go to HexaCV</Link></Button>
        <Button asChild size="lg" variant="outline"><Link href="/jobs">Browse jobs</Link></Button>
        <Button asChild size="lg" variant="ghost"><Link href="/contact">Contact support</Link></Button>
      </div>
    </LegalPageShell>
  );
}
