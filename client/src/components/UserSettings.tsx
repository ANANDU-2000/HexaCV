/** Account settings: profile, sign-in, privacy, a copy of your data, and deletion. */
import { SignInPrompt } from "@/components/jobs/parts";
import { sendPasswordResetEmail } from "firebase/auth";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { analyticsAvailable, openConsentBanner } from "@/lib/analytics";
import { loadFirebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { PageHead, Section } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";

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
    <Section title="Your name">
      <form onSubmit={save} className="max-w-md space-y-4">
        <label className="block text-sm font-medium">
          Name
          <Input
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={200}
            autoComplete="name"
            className="mt-1 h-11"
          />
        </label>
        <div>
          <p className="text-sm font-medium">Email</p>
          <p className={`${hint} break-all`}>
            {user?.email ?? "No email on file"}
          </p>
        </div>
        <Button type="submit" className="h-11" loading={update.isPending}>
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
    if (!user?.email) return;
    setSending(true);
    try {
      const auth = await loadFirebaseAuth();
      if (!auth) return;
      await sendPasswordResetEmail(auth, user.email);
      toast.success("Check your email for the reset link.");
    } catch {
      toast.error(
        "The reset email couldn't be sent. Try again in a few minutes."
      );
    } finally {
      setSending(false);
    }
  };
  return (
    <Section
      title="Sign-in"
      note={
        usesPassword
          ? "You sign in with an email and password. To change the password, we email you a link."
          : "You sign in with Google. Change your password in your Google account."
      }
    >
      <div className="flex flex-wrap gap-3">
        {usesPassword && (
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={reset}
            disabled={sending}
          >
            {sending ? "Sending…" : "Email me a reset link"}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={logout}
        >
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
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
      );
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
      <div className="space-y-6">
        <label className="flex min-h-11 max-w-2xl items-center justify-between gap-4">
          <span>
            <span className="block text-sm font-medium">
              Keep my ratings of AI rewrites
            </span>
            <span className={hint}>
              When off, your thumbs up or down are not stored.{" "}
              <a href="/privacy#ratings" className="underline">
                Privacy policy
              </a>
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
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={openConsentBanner}
          >
            Cookie settings
          </Button>
        )}
        <div>
          <p className="text-sm font-medium">Download your data</p>
          <p className={hint}>
            Your profile, resumes, applications, saved jobs and payment history,
            as one file.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-2 h-11"
            onClick={() => download.mutate()}
            disabled={download.isPending}
          >
            {download.isPending ? "Preparing…" : "Download"}
          </Button>
        </div>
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
      <p className={`max-w-[65ch] ${hint}`}>
        This removes your resumes, applications, saved jobs, profile and any
        unused Pro pass, and cannot be undone. Payment records are kept for tax
        and refunds.
      </p>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (confirm === "DELETE") remove.mutate({ confirm: "DELETE" });
        }}
        className="mt-4 max-w-md space-y-3"
      >
        <label className="block text-sm font-medium">
          Type DELETE to confirm
          <Input
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            autoComplete="off"
            className="mt-1 h-11"
          />
        </label>
        <Button
          type="submit"
          variant="destructive"
          className="h-11"
          disabled={confirm !== "DELETE" || remove.isPending}
        >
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
    {
      href: "/profile",
      title: "Job preferences",
      detail: "Roles, cities, experience, salary and companies to skip.",
    },
    {
      href: "/auto-apply",
      title: "Auto Apply",
      detail: "Gmail, daily limit, sending hours, pause or stop.",
    },
    {
      href: "/dashboard/billing",
      title: "Plan and billing",
      detail: "Your credits and Pro pass.",
    },
    ...(user?.role === "admin"
      ? [{ href: "/admin", title: "Admin", detail: "Manage HexaCV." }]
      : []),
  ];
  return (
    <Section title="Your job search">
      <nav aria-label="Job search settings">
        <ul className="-my-3 divide-y divide-border">
          {links.map(link => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="group flex min-h-16 items-center gap-3 py-3 text-foreground no-underline"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium group-hover:text-primary">
                    {link.title}
                  </span>
                  <span className={`block ${hint}`}>{link.detail}</span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Section>
  );
}

export default function UserSettings() {
  const { user } = useAuth();
  if (!user)
    return (
      <SignInPrompt
        title="Settings"
        body="Log in to manage your account and job search."
      />
    );
  return (
    <>
      <PageHead
        title="Settings"
        intro="Your account, your data, and where to change how HexaCV looks for jobs."
      />
      {user.suspended && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-destructive-soft p-4 text-sm text-destructive"
        >
          This account is suspended. You can still download or delete your data.
          Write to support to sort it out.
        </p>
      )}
      <div className="mt-8">
        <JobSearch />
        <Profile />
        <SignIn />
        <Privacy />
        <DeleteAccount />
      </div>
    </>
  );
}
