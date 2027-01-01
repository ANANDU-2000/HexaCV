/**
 * Is the live site all right today? Run by .github/workflows/daily-check.yml;
 * a failure makes GitHub email the repository owner. Reads public addresses only.
 */
const SITE = "https://www.hexacv.online";
const WARN_DAYS = 30;

const failures = [];

// The domain registry lookup refuses requests that do not name themselves.
const headers = { "user-agent": "daily-site-check", accept: "application/rdap+json, text/html, */*" };
const get = url => fetch(url, { redirect: "follow", headers, signal: AbortSignal.timeout(30_000) });

async function check(name, run) {
  // A second try, so one dropped connection does not send an email.
  for (let attempt = 1; ; attempt++) {
    try {
      const detail = await run();
      console.log(`ok    ${name}${detail ? `: ${detail}` : ""}`);
      return;
    } catch (error) {
      if (attempt === 2) {
        failures.push(name);
        console.log(`FAIL  ${name}: ${error.message}`);
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 20_000));
    }
  }
}

async function expect(path, status, text) {
  const response = await get(SITE + path);
  if (response.status !== status) throw new Error(`answered ${response.status}, expected ${status}`);
  if (text && !(await response.text()).includes(text)) throw new Error(`"${text}" is missing`);
}

for (const [path, text] of [
  ["/", "HexaCV"],
  ["/pricing", "HexaCV"],
  ["/privacy", "Privacy"],
  ["/login", "HexaCV"],
  ["/llms.txt", "# HexaCV"],
  ["/sitemap.xml", "<urlset"],
  ["/api/health", '"ok":true'],
]) {
  await check(path, () => expect(path, 200, text));
}
await check("unknown address answers 404", () => expect("/daily-check-no-such-page", 404));

await check("domain renewal", async () => {
  const response = await get("https://rdap.org/domain/hexacv.online");
  if (!response.ok) throw new Error(`the domain registry answered ${response.status}`);
  const expiry = (await response.json()).events?.find(e => e.eventAction === "expiration")?.eventDate;
  const days = Math.floor((Date.parse(expiry) - Date.now()) / 86_400_000);
  if (!Number.isFinite(days)) throw new Error("the registry gave no expiry date");
  if (days < WARN_DAYS) throw new Error(`hexacv.online expires in ${days} days (${expiry.slice(0, 10)}). Renew it in Vercel, Domains.`);
  return `${days} days left`;
});

if (failures.length) {
  console.log(`\n${failures.length} failed: ${failures.join(", ")}`);
  process.exit(1);
}
