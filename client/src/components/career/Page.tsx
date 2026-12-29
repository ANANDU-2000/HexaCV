/** The frame the career pages share: heading, one line on what it does, and sign-in. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt } from "@/components/jobs/parts";
import { useEffect, type ReactNode } from "react";

type Props = { title: string; intro: string; tabs?: ReactNode; children: ReactNode };

export default function Page({ title, intro, tabs, children }: Props) {
  const { user } = useAuth();
  useEffect(() => {
    document.title = `${title} | HexaCV`;
  }, [title]);
  return (
    <DashboardLayout>
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl">{title}</h1>
        {tabs}
        <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
        <div className="mt-5 space-y-4">
          {user ? children : <SignInPrompt title={title} body="Log in to use this with your profile." />}
        </div>
      </div>
    </DashboardLayout>
  );
}

export const panel = "rounded-xl border border-border bg-card p-4";
export const hint = "text-sm text-muted-foreground";
/** A <progress> in the app's colours; the browser's own ignores them. */
export const bar = "block h-2 w-full appearance-none overflow-hidden rounded-full border-0 bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary";
