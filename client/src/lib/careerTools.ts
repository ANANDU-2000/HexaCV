/** The career tools, listed once for the sidebar and Home. */
import type { Section } from "@/lib/nav";
import { CircleUser, MessageCircle, Mic, Target, type LucideIcon } from "lucide-react";

export const CAREER_TOOLS: { section: Section; href: string; label: string; icon: LucideIcon }[] = [
  { section: "assistant", href: "/assistant", label: "Assistant", icon: MessageCircle },
  { section: "interview", href: "/interview", label: "Interview practice", icon: Mic },
  { section: "gaps", href: "/gaps", label: "Skill gaps", icon: Target },
  { section: "profile", href: "/profile", label: "Career profile", icon: CircleUser },
];
