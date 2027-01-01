import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

/** The one loud button on the green blocks. The arrow leaves and comes back when it is pointed at. */
export default function SunLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("hx-sun loud", className)}>
      {children}
      <span className="hx-sun-arrow" aria-hidden>
        <ArrowRight strokeWidth={2.75} />
        <ArrowRight strokeWidth={2.75} />
      </span>
    </Link>
  );
}
