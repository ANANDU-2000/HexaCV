import { trpc } from "./lib/trpc";
import { UNAUTHED_ERR_MSG } from "../../shared/const";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth, getIdToken } from "./lib/firebase";
import { getOrCreateDeviceUid, getOrCreateGuestSessionId } from "./lib/guestSession";
import { installClientErrorReporter } from "./lib/runtimeErrorReporter";
import "./index.css";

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


// Dynamic analytics loader
const analyticsEndpoint = import.meta.env.VITE_ANALYTICS_ENDPOINT;
const analyticsWebsiteId = import.meta.env.VITE_ANALYTICS_WEBSITE_ID;
if (analyticsEndpoint && analyticsWebsiteId) {
  const script = document.createElement("script");
  script.defer = true;
  script.src = `${analyticsEndpoint}/umami`;
  script.setAttribute("data-website-id", analyticsWebsiteId);
  document.head.appendChild(script);
}

const queryClient = new QueryClient();

// Signing in, out or switching accounts must not leave another session's data.
const auth = getFirebaseAuth();
if (auth) {
  let knownUid: string | null | undefined;
  onAuthStateChanged(auth, user => {
    const uid = user?.uid ?? null;
    if (knownUid !== undefined && uid !== knownUid) {
      void queryClient.resetQueries();
    }
    knownUid = uid;
  });
}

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

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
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
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
