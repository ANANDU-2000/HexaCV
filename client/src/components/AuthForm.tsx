import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type Auth,
} from "firebase/auth";
import { Check, Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { guestHref, postLoginHref } from "@/const";
import { track } from "@/lib/analytics";
import { isAuthConfigured, loadFirebaseAuth } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SignInArt } from "@/shared/ui/Illustrations";
import { Label } from "@/shared/ui/label";
import MinimalHeader from "@/shared/layout/MinimalHeader";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/user-not-found": "Email or password is incorrect.",
  "auth/email-already-in-use":
    "An account with this email already exists. Log in instead.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/weak-password": "Use a longer password.",
  "auth/too-many-requests":
    "Too many attempts. Wait a few minutes and try again.",
  "auth/popup-blocked":
    "Your browser blocked the sign-in window. Allow pop-ups and try again.",
  "auth/operation-not-allowed": "This sign-in method is not switched on yet.",
  "auth/unauthorized-domain": "Sign-in is not enabled for this address.",
  "auth/network-request-failed":
    "No connection. Check your internet and try again.",
};

const ACCOUNT_USES = [
  "Build a CV and tailor it to each job",
  "Find verified early-career jobs across India and see how you fit",
  "Track every application and practise interviews",
];

function messageFor(error: unknown): string | null {
  const code = error instanceof FirebaseError ? error.code : "";
  // Closing the Google window is a choice, not an error.
  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  ) {
    return null;
  }
  return MESSAGES[code] ?? "That did not work. Please try again.";
}

/** Google's own "G", as its sign-in branding rules require: official colours, never recoloured. */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const isSignUp = mode === "register";
  const { isAuthenticated, error: accountError } = useAuth();
  const [, setLocation] = useLocation();
  const storage = useResumeStorage();
  const convertGuest = trpc.auth.convertGuest.useMutation();

  const redirect =
    new URLSearchParams(window.location.search).get("redirect") || "/";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const finished = useRef(false);

  const finishSignIn = async () => {
    const guestSessionId = localStorage.getItem("guest_session_id");
    if (guestSessionId) {
      await convertGuest
        .mutateAsync({ guestSessionId })
        .catch(error => console.warn("[Auth] Guest not linked:", error));
    }
    try {
      const { moved, failed } = await storage.syncGuestDataToCloud();
      if (failed) {
        toast.error(
          "Some drafts could not be saved to your account. They are still on this device."
        );
      } else if (moved) {
        toast.success("Your drafts are now on your account.");
      }
    } catch (error) {
      console.warn("[Auth] Draft sync failed:", error);
    }
    setLocation(postLoginHref(redirect));
  };

  useEffect(() => {
    if (isAuthenticated && !finished.current) {
      finished.current = true;
      void finishSignIn();
    }
  }, [isAuthenticated]);

  const run = async (action: (auth: Auth) => Promise<void>) => {
    if (!isAuthConfigured) {
      toast.error("Sign-in is not set up on this site. You can continue as guest.");
      return;
    }
    setBusy(true);
    try {
      // Already fetched when the page opened, so the Google popup is not held back.
      const auth = await loadFirebaseAuth();
      if (auth) await action(auth);
    } catch (error) {
      const message = messageFor(error);
      if (message) toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const withGoogle = () => {
    if (isSignUp) track("sign_up_start", { method: "google" });
    return run(async auth => {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      track(getAdditionalUserInfo(result)?.isNewUser ? "sign_up" : "login", { method: "google" });
    });
  };

  const withEmail = (event: FormEvent) => {
    event.preventDefault();
    if (isSignUp) track("sign_up_start", { method: "email" });
    void run(async auth => {
      if (!isSignUp) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        track("login", { method: "email" });
        return;
      }
      const { user } = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      track("sign_up", { method: "email" });
      // AI features wait for this; the banner in the app can send it again.
      await sendEmailVerification(user).catch(error => console.warn("[Auth] Confirmation email not sent:", error));
      if (name.trim()) {
        await updateProfile(user, { displayName: name.trim() });
        // The token issued at sign-up has no name yet.
        await user.getIdToken(true);
      }
    });
  };

  const resetPassword = () => {
    if (!email.trim()) {
      toast.error("Enter your email first, then choose Forgot password.");
      return;
    }
    void run(async auth => {
      await sendPasswordResetEmail(auth, email.trim());
      toast.success(
        "If an account exists for that email, a reset link is on its way."
      );
    });
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background font-sans text-foreground">
      <MinimalHeader />
      <div className="grid flex-1 lg:grid-cols-2">
      {/* What the account is for, beside the form on wide screens. */}
      <aside className="hidden flex-col justify-center dark relative isolate overflow-hidden bg-background px-12 py-16 text-foreground lg:flex xl:px-20">
        <SignInArt className="mb-10" />
        <p className="type-section max-w-md">One place for your whole job search.</p>
        <ul className="mt-8 max-w-md space-y-4 text-lg text-foreground/90">
          {ACCOUNT_USES.map(line => (
            <li key={line} className="flex gap-3">
              <Check aria-hidden className="mt-1 h-5 w-5 shrink-0 text-primary" />
              {line}
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-muted-foreground">Nothing is sent to an employer without you.</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[400px]">
          <h1 className="type-page mb-2">
            {isSignUp ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mb-7 text-base text-muted-foreground">
            {isSignUp
              ? "Free to start. Drafts on this device move to your account."
              : "Drafts on this device move to your account when you log in."}
          </p>

          {accountError && (
            <p role="alert" className="mb-4 text-center text-sm text-destructive">
              We could not reach your account. Please try again in a moment.
            </p>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={withGoogle}
            className="h-12 w-full text-base"
          >
            <GoogleLogo />
            Continue with Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={withEmail} className="space-y-4">
            {isSignUp && (
              <div className="space-y-1.5">
                <Label htmlFor="auth-name">Name</Label>
                <Input
                  id="auth-name"
                  autoComplete="name"
                  maxLength={200}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="min-h-11"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="min-h-11"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="auth-password">Password</Label>
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={resetPassword}
                    className="-my-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={shown ? "text" : "password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  minLength={isSignUp ? 8 : undefined}
                  aria-describedby={isSignUp ? "auth-password-hint" : undefined}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="min-h-11 pr-12"
                />
                <button
                  type="button"
                  aria-label="Show password"
                  aria-pressed={shown}
                  onClick={() => setShown(value => !value)}
                  className="absolute inset-y-0 right-0 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {shown ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                </button>
              </div>
              {isSignUp && (
                <p id="auth-password-hint" className="text-xs text-muted-foreground">
                  At least 8 characters.
                </p>
              )}
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="h-12 w-full text-base"
            >
              {isSignUp ? "Create account" : "Log in"}
            </Button>
          </form>

          <Button
            type="button"
            variant="ghost"
            className="mt-3 h-12 w-full text-base"
            onClick={() => setLocation(guestHref(redirect))}
          >
            Continue as guest
          </Button>

          {!isAuthConfigured && (
            <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
              Sign-in is not set up on this deploy. Guest mode still works.
            </p>
          )}

          <p className="mt-6 text-center text-[15px] text-muted-foreground">
            {isSignUp ? "Already have an account? " : "Don't have an account? "}
            <Link
              href={`${isSignUp ? "/login" : "/register"}${window.location.search}`}
              className="font-semibold text-primary no-underline hover:underline"
            >
              {isSignUp ? "Log in" : "Sign up"}
            </Link>
          </p>

          <p className="mt-5 text-center text-[13px] leading-relaxed text-muted-foreground">
            By continuing, you agree to HexaCV&apos;s{" "}
            <Link href="/terms" className="underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
      </div>
    </div>
  );
}
