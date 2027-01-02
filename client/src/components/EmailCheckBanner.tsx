import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { refreshConfirmation, sendConfirmationEmail } from "@/lib/firebase";
import { Button } from "@/shared/ui/button";

/** Shown to a new password account until its email is confirmed. */
export function EmailCheckBanner() {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user?.needsEmailCheck) return null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch {
      toast.error("That didn't work. Please try again in a few minutes.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border bg-muted p-4 text-sm">
      <p className="min-w-52 flex-1">
        Confirm your email to use AI features. Open the link we sent to {user.email}.
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await sendConfirmationEmail();
            toast.success("Link sent. Check your inbox and spam folder.");
          })
        }
      >
        Send again
      </Button>
      <Button
        size="sm"
        disabled={busy}
        onClick={() =>
          run(async () => {
            if (await refreshConfirmation()) await refresh();
            else toast.error("Not confirmed yet. Open the link in the email first.");
          })
        }
      >
        I've confirmed
      </Button>
    </div>
  );
}
