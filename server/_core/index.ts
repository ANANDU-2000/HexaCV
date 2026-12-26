import "dotenv/config";
import { runIngestion } from "../jobs/ingest";
import { runAutomation } from "../automation/worker";
import { createServer } from "http";
import net from "net";
import { createApp } from "./app";
import { setupVite } from "./vite";
import { reportServerError } from "./errorReporter";

// Runtime error reporting — catch process-level crashes so they land in runtime-errors/.
process.on("uncaughtException", (err) => {
  reportServerError({
    message: err?.message || "uncaughtException",
    stack: err?.stack,
  });
  console.error("[uncaughtException]", err);
});

process.on("unhandledRejection", (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  reportServerError({ message: err.message, stack: err.stack });
  console.error("[unhandledRejection]", reason);
});

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, "0.0.0.0", () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const isDev = process.env.NODE_ENV === "development";
  const app = createApp({ serveClient: !isDev });
  const server = createServer(app);

  if (isDev) {
    await setupVite(app, server);
  }

  const preferredPort = parseInt(process.env.PORT || "3000", 10);
  const isCloud = Boolean(process.env.RENDER || process.env.PORT);
  const port =
    isCloud && process.env.PORT
      ? preferredPort
      : await findAvailablePort(preferredPort);

  if (port !== preferredPort && !process.env.RENDER) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  const host = process.env.HOST || "0.0.0.0";
  server.listen(port, host, () => {
    console.log(`Server running on http://${host}:${port}/`);
    // Stands in for Cloud Scheduler on a local run. The queue itself is in the store.
    if (process.env.NODE_ENV !== "production" && process.env.LOCAL_SCHEDULER === "true") {
      setInterval(() => {
        runAutomation()
          .then(result => result && (result.sent || result.prepared) && console.log("[automation] run", result))
          .catch(error => console.warn("[automation] run failed:", error));
      }, 60_000);
    }
    // Local runs start with an empty store, so pull real listings once.
    if (process.env.NODE_ENV !== "production" && process.env.JOBS_INGEST_ON_START === "true") {
      runIngestion({ boardsOnly: true })
        .then(result => console.log("[jobs] loaded", result))
        .catch(error => console.warn("[jobs] load failed:", error));
    }
  });
}

startServer().catch(console.error);
