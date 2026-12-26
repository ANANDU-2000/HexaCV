/** The frame the career pages share: heading, one line on what it does, and sign-in. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt } from "@/components/jobs/parts";
import { useEffect, type ReactNode } from "react";

export default function Page({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const { user } = useAuth();
  useEffect(() => {
    document.title = `${title} | HexaCV`;
  }, [title]);
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-3xl">{title}</h1>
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
