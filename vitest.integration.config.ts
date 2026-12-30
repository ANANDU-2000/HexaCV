import { defineConfig } from "vitest/config";
import path from "path";

/** Tests against the Firebase emulators. Run with `npm run test:integration`. */
export default defineConfig({
  resolve: {
    alias: { "@shared": path.resolve(import.meta.dirname, "shared") },
  },
  test: {
    environment: "node",
    include: ["server/integration/**/*.itest.ts"],
    // The files share one emulator database and each starts by emptying it.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    env: {
      DATA_STORE: "",
      AI_PAUSED: "true",
      FIREBASE_PROJECT_ID: "demo-hexacv",
      GCLOUD_PROJECT: "demo-hexacv",
    },
  },
});
