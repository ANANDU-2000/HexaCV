/** Checks your JSearch key with one search: `pnpm jobs:test-search`. Saves nothing. */
import "dotenv/config";
import { normalizeJob } from "../server/jobs/normalize";
import { PROVIDERS } from "../server/jobs/providers";

try {
  const { jobs, requests } = await PROVIDERS.jsearch.fetchJobs({
    type: "jsearch",
    token: "software developer fresher jobs in India",
    company: "",
  });
  const usable = jobs.map(job => normalizeJob("jsearch", "test", job)).filter(Boolean);
  console.log(`Requests used: ${requests}. Jobs returned: ${jobs.length}. Usable India jobs: ${usable.length}.`);
  for (const job of usable.slice(0, 3)) console.log(`- ${job!.title} | ${job!.company} | ${job!.location}`);
} catch (error) {
  console.error(`JSearch check failed: ${(error as Error).message}`);
  process.exitCode = 1;
}
