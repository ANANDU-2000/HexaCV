/** Account settings: profile, sign-in, privacy, a copy of your data, and deletion. */
import { SignInPrompt } from "@/components/jobs/parts";
import { sendPasswordResetEmail } from "firebase/auth";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { analyticsAvailable, openConsentBanner } from "@/lib/analytics";
import { getFirebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <h2 id={id} className="font-display text-lg font-semibold">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

const hint = "text-sm leading-relaxed text-muted-foreground";

function Profile() {
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const update = trpc.auth.updateProfile.useMutation({
    onSuccess: async () => {
      toast.success("Name saved.");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return toast.error("Enter your name.");
    update.mutate({ name: name.trim() });
  };
  return (
    <Section title="Profile">
      <form onSubmit={save} className="space-y-4">
        <label className="block text-sm font-semibold">
          Name
          <Input value={name} onChange={e => setName(e.target.value)} maxLength={200} autoComplete="name" className="mt-1 min-h-11" />
        </label>
        <div>
          <p className="text-sm font-semibold">Email</p>
          <p className={`${hint} break-all`}>{user?.email ?? "No email on file"}</p>
        </div>
        <Button type="submit" className="min-h-11" disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save name"}
        </Button>
      </form>
    </Section>
  );
}

function SignIn() {
  const { user, logout } = useAuth();
  const [sending, setSending] = useState(false);
  const usesPassword = user?.loginMethod === "password";
  const reset = async () => {
    const auth = getFirebaseAuth();
    if (!auth || !user?.email) return;
    setSending(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast.success("Check your email for the reset link.");
    } catch {
      toast.error("The reset email couldn't be sent. Try again in a few minutes.");
    } finally {
      setSending(false);
    }
  };
  return (
    <Section title="Sign-in">
      <p className={hint}>
        {usesPassword
          ? "You sign in with an email and password. To change the password, we email you a link."
          : "You sign in with Google. Change your password in your Google account."}
      </p>
      <div className="flex flex-wrap gap-3">
        {usesPassword && (
          <Button type="button" variant="outline" className="min-h-11" onClick={reset} disabled={sending}>
            {sending ? "Sending…" : "Email me a reset link"}
          </Button>
        )}
        <Button type="button" variant="outline" className="min-h-11" onClick={logout}>
          Sign out
        </Button>
      </div>
    </Section>
  );
}

function Privacy() {
  const { user, refresh } = useAuth();
  const setOptOut = trpc.auth.setEvaluationOptOut.useMutation({
    onSuccess: () => refresh(),
    onError: err => toast.error(err.message),
  });
  const download = trpc.account.export.useMutation({
    onSuccess: data => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `hexacv-data-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    },
    onError: err => toast.error(err.message),
  });
  return (
    <Section title="Privacy and your data">
      <label className="flex min-h-11 items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-semibold">Keep my ratings of AI rewrites</span>
          <span className={hint}>
            When off, your thumbs up or down are not stored.{" "}
            <a href="/privacy#ratings" className="underline">Privacy policy</a>
          </span>
        </span>
        <Switch
          aria-label="Keep my ratings of AI rewrites"
          checked={!user?.evaluationOptOut}
          disabled={setOptOut.isPending}
          onCheckedChange={keep => setOptOut.mutate({ optOut: !keep })}
        />
      </label>
      {analyticsAvailable && (
        <Button type="button" variant="outline" className="min-h-11" onClick={openConsentBanner}>
          Cookie settings
        </Button>
      )}
      <div>
        <p className="text-sm font-semibold">Download your data</p>
        <p className={hint}>Your profile, resumes, applications, saved jobs and payment history, as one file.</p>
        <Button type="button" variant="outline" className="mt-2 min-h-11" onClick={() => download.mutate()} disabled={download.isPending}>
          {download.isPending ? "Preparing…" : "Download"}
        </Button>
      </div>
    </Section>
  );
}

function DeleteAccount() {
  const { logout } = useAuth();
  const [confirm, setConfirm] = useState("");
  const remove = trpc.account.delete.useMutation({
    onSuccess: async () => {
      toast.success("Your account is deleted.");
      await logout();
    },
    onError: err => toast.error(err.message),
  });
  return (
    <Section title="Delete account">
      <p className={hint}>
        This removes your resumes, applications, saved jobs, profile and any unused Pro pass, and cannot be undone.
        Payment records are kept for tax and refunds.
      </p>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (confirm === "DELETE") remove.mutate({ confirm: "DELETE" });
        }}
        className="space-y-3"
      >
        <label className="block text-sm font-semibold">
          Type DELETE to confirm
          <Input value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" className="mt-1 min-h-11" />
        </label>
        <Button type="submit" variant="destructive" className="min-h-11" disabled={confirm !== "DELETE" || remove.isPending}>
          {remove.isPending ? "Deleting…" : "Delete my account"}
        </Button>
      </form>
    </Section>
  );
}

/** Everything about the job search that used to have its own menu entry. */
function JobSearch() {
  const { user } = useAuth();
  const links = [
    { href: "/profile", title: "Job preferences", detail: "Roles, cities, experience, salary and companies to skip." },
    { href: "/auto-apply", title: "Auto Apply", detail: "Gmail, daily limit, sending hours, pause or stop." },
    { href: "/dashboard/billing", title: "Plan and billing", detail: "Your credits and Pro pass." },
    ...(user?.role === "admin" ? [{ href: "/admin", title: "Admin", detail: "Manage HexaCV." }] : []),
  ];
  return (
    <nav aria-label="Job search settings" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {links.map(link => (
        <Link key={link.href} href={link.href} className="flex min-h-16 items-center gap-3 px-4 py-3 text-foreground no-underline hover:bg-muted sm:px-6">
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{link.title}</span>
            <span className="block text-sm text-muted-foreground">{link.detail}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ))}
    </nav>
  );
}

export default function UserSettings() {
  const { user } = useAuth();
  if (!user) return <SignInPrompt title="Settings" body="Log in to manage your account and job search." />;
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <h1 className="font-display text-2xl font-semibold">Settings</h1>
      {user.suspended && (
        <p role="alert" className="rounded-xl border border-destructive p-4 text-sm">
          This account is suspended. You can still download or delete your data. Write to support to sort it out.
        </p>
      )}
      <JobSearch />
      <Profile />
      <SignIn />
      <Privacy />
      <DeleteAccount />
    </div>
  );
}
