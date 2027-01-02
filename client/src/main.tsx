import { trpc } from "./lib/trpc";
import { UNAUTHED_ERR_MSG } from "../../shared/const";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, httpLink, splitLink } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { getIdToken, watchAuth } from "./lib/firebase";
import { preloadPage } from "./lib/publicPages";
import { getOrCreateDeviceUid, getOrCreateGuestSessionId } from "./lib/guestSession";
import { installClientErrorReporter } from "./lib/runtimeErrorReporter";
import "./index.css";
import { mutationEvent, track } from "@/lib/analytics";

if (typeof window !== "undefined") {
  // Earlier builds kept mock accounts, with plain-text passwords, in this browser.
  for (const key of [
    "hexacv_users",
    "hexacv_current_user",
    "hexacv_logged_out",
    "manus-runtime-user-info",
  ]) {
    localStorage.removeItem(key);
  }
  installClientErrorReporter();
}

// Register Service Worker for PWA support on all pages in production, or unregister in dev to prevent cache issues
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister().then((success) => {
          if (success) {
            console.log("Unregistered stale service worker in development:", registration.scope);
          }
        });
      }
      if (typeof caches !== "undefined") {
        caches.keys().then((keys) => {
          keys.forEach((key) => caches.delete(key));
        });
      }
    });
  } else {
    const registerSW = () => {
      navigator.serviceWorker
        .register("/service-worker.js", { scope: "/" })
        .then((registration) => {
          console.log("PWA Service Worker registered successfully:", registration.scope);
        })
        .catch((error) => {
          console.error("PWA Service Worker registration failed:", error);
        });
    };

    if (document.readyState === "complete") {
      registerSW();
    } else {
      window.addEventListener("load", registerSW);
    }
  }
}


const queryClient = new QueryClient();

// Signing in, out or switching accounts must not leave another session's data.
let knownUid: string | null | undefined;
watchAuth(user => {
  const uid = user?.uid ?? null;
  if (knownUid !== undefined && uid !== knownUid) {
    void queryClient.resetQueries();
  }
  knownUid = uid;
});

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    const msg = (error as any)?.message || "";
    if (msg.includes("Failed to fetch") || msg === UNAUTHED_ERR_MSG) {
      console.warn("[API Query Warning]", msg);
    } else {
      console.error("[API Query Error]", error);
    }
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "success") {
    // tRPC keys a mutation as [["router", "procedure"]].
    const key = event.mutation.options.mutationKey?.[0];
    const found = Array.isArray(key) ? mutationEvent(key.join(".")) : null;
    if (found) track(found.name, found.params);
  }
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    const msg = (error as any)?.message || "";
    if (msg.includes("Failed to fetch") || msg === UNAUTHED_ERR_MSG) {
      console.warn("[API Mutation Warning]", msg);
    } else {
      console.error("[API Mutation Error]", error);
    }
  }
});

const apiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "";
const trpcUrl = apiBase ? `${apiBase}/api/trpc` : "/api/trpc";

const transport = {
  url: trpcUrl,
  transformer: superjson,
  async headers() {
    // The server trusts only the verified ID token, never a client-sent id.
    const headers: Record<string, string> = {};
    const token = await getIdToken();
    if (token) headers.authorization = `Bearer ${token}`;
    // Guest session tracking — recorded only when no user is signed in.
    const deviceUid = getOrCreateDeviceUid();
    const guestSessionId = getOrCreateGuestSessionId();
    if (deviceUid) headers["x-device-uid"] = deviceUid;
    if (guestSessionId) headers["x-guest-session-id"] = guestSessionId;
    return headers;
  },
  // "Failed to fetch" tells nobody anything.
  fetch: (input: RequestInfo | URL, init?: unknown) =>
    fetch(input, init as RequestInit).catch(error => {
      if (error?.name !== "TypeError") throw error;
      throw new Error("Can't reach HexaCV. Check your connection and try again.");
    }),
};

const trpcClient = trpc.createClient({
  links: [
    // A CV upload goes on its own: only a lone upload may be large. The rest are batched.
    splitLink({
      condition: op => op.path === "resume.parse",
      true: httpLink(transport),
      false: httpBatchLink({ ...transport, maxItems: 20 }),
    }),
  ],
});

function start() {
  createRoot(document.getElementById("root")!).render(
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </trpc.Provider>
  );
}

// The prebuilt HTML stays on screen until the code for this page has arrived.
// If it cannot be fetched, start anyway and let the page show its error.
void preloadPage(window.location.pathname).then(start, start);
