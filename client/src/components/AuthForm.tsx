import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type Auth,
} from "firebase/auth";
import { Bookmark, Eye, EyeOff, FileText, Mic, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeStorage } from "@/_core/hooks/useResumeStorage";
import { guestHref, postLoginHref } from "@/const";
import { track } from "@/lib/analytics";
import { getFirebaseAuth, isAuthConfigured } from "@/lib/firebase";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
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

/** What an account keeps, as facts rather than promises. */
const KEPT = [
  { icon: FileText, name: "Your CVs", text: "Every version, with a copy for each job" },
  { icon: Send, name: "Your applications", text: "Stage, dates and notes in one list" },
  { icon: Bookmark, name: "Saved jobs", text: "With the skills you have and the ones you don't" },
  { icon: Mic, name: "Interview practice", text: "Your answers and the feedback on them" },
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
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Shown in the form, so it stays while the person fixes it. */
  const [problem, setProblem] = useState<string | null>(null);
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
    const auth = getFirebaseAuth();
    if (!auth) {
      toast.error("Sign-in is not set up on this site. You can continue as guest.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await action(auth);
    } catch (error) {
      const message = messageFor(error);
      setProblem(message);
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
      <main id="main" className="flex justify-center px-4 py-10 sm:px-8 md:py-16 lg:order-2 lg:items-center">
        <div className="w-full max-w-[400px]">
          <h1 className="type-page">{isSignUp ? "Create your account" : "Welcome back"}</h1>
          <p className="mb-7 mt-2 text-base text-muted-foreground">
            {isSignUp
              ? "Free to start. Drafts on this device move to your account."
              : "Drafts on this device move to your account when you log in."}
          </p>

          {accountError && (
            <p role="alert" className="mb-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive">
              We could not reach your account. Please try again in a moment.
            </p>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={withGoogle}
            size="lg"
            className="w-full"
          >
            Continue with Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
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
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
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
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                  minLength={isSignUp ? 8 : undefined}
                  aria-describedby={isSignUp ? "password-rule" : undefined}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="pr-12"
                />
                <button
                  type="button"
                  aria-label="Show password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(shown => !shown)}
                  className="absolute right-0 top-0 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                </button>
              </div>
              {isSignUp && (
                <p id="password-rule" className="text-sm text-muted-foreground">
                  At least 8 characters.
                </p>
              )}
            </div>
            {problem && (
              <p role="alert" className="rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive">{problem}</p>
            )}
            <Button
              type="submit"
              disabled={busy}
              size="lg"
              aria-busy={busy}
              className="w-full"
            >
              {busy ? "Please wait…" : isSignUp ? "Create account" : "Log in"}
            </Button>
          </form>

          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="mt-3 w-full"
            onClick={() => setLocation(guestHref(redirect))}
          >
            Continue as guest
          </Button>

          {!isAuthConfigured && (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Sign-in is not set up on this deploy. Guest mode still works.
            </p>
          )}

          <p className="mt-6 text-sm text-muted-foreground">
            {isSignUp ? "Already have an account? " : "Don't have an account? "}
            <Link
              href={`${isSignUp ? "/login" : "/register"}${window.location.search}`}
              className="min-w-11 inline-flex min-h-11 items-center font-semibold text-primary no-underline hover:underline"
            >
              {isSignUp ? "Log in" : "Sign up"}
            </Link>
          </p>

          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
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
      <aside aria-label="What your account keeps" className="hidden flex-col justify-center border-r border-border bg-muted px-12 py-16 lg:order-1 lg:flex xl:px-20">
        <p className="type-section max-w-[14ch]">{isSignUp ? "One place for your whole job search." : "Pick up where you left off."}</p>
        <ul className="mt-10 max-w-md list-none divide-y divide-border border-y border-border">
          {KEPT.map(({ icon: Icon, name, text }) => (
            <li key={name} className="flex gap-4 py-4">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <span>
                <span className="block font-semibold">{name}</span>
                <span className="text-sm text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
      </div>
    </div>
  );
}
