/** Refresh job listings now: `pnpm jobs:ingest` (writes to the configured Firestore). */
import "dotenv/config";
import { runIngestion } from "../server/jobs/ingest";

const result = await runIngestion({ force: true });
console.log(result ?? "A refresh is already running.");
process.exit(result && !result.failed ? 0 : 1);
