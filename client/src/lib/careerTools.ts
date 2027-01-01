/** The career tools, opened from Hexa. */
import type { Section } from "@/lib/nav";
import { MessageCircle, Mic, Target, type LucideIcon } from "lucide-react";

export const CAREER_TOOLS: { section: Section; href: string; label: string; icon: LucideIcon }[] = [
  { section: "assistant", href: "/assistant", label: "Assistant", icon: MessageCircle },
  { section: "interview", href: "/interview", label: "Interview practice", icon: Mic },
  { section: "gaps", href: "/gaps", label: "Skill gaps", icon: Target },
];
