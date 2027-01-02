/**
 * Builds browser-dist/: our own browser, deployed apart from the server.
 *   firebase deploy --config firebase.browser.json --only functions --project hexacv
 * With BROWSER_CHECK_AT="30 14 2 1 *" it also holds server/browserCheck.ts, run once at that minute in India.
 * It needs the identity "hexa-browser" in the Google project first, with no roles.
 */
import { build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";

const OUT = "browser-dist";
const checkAt = process.env.BROWSER_CHECK_AT;
const version = name => JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8")).version;

const { metafile } = await build({
  entryPoints: [checkAt ? "server/browserCheck.ts" : "server/browserWorker.ts"],
  outfile: `${OUT}/index.js`,
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  packages: "external",
  metafile: true,
  define: checkAt ? { "process.env.BROWSER_CHECK_AT": JSON.stringify(checkAt) } : {},
  logLevel: "warning",
});

// Nothing that reads the database, keys or settings may end up beside a page we don't control.
const ALLOWED = /^(server\/browser(Worker|Open|Check)\.ts|server\/practiceForms\.ts|scripts\/form-targets\.mjs|server\/cloudApply\/(own|form)\.ts|shared\/.+)$/;
const stray = Object.keys(metafile.inputs).filter(file => !ALLOWED.test(file));
if (stray.length) throw new Error(`The browser must not hold: ${stray.join(", ")}`);

const dependencies = {
  "firebase-admin": version("firebase-admin"),
  "firebase-functions": version("firebase-functions"),
  // Brings the Chrome that puppeteer-core was tested with.
  puppeteer: version("puppeteer-core"),
};
writeFileSync(
  `${OUT}/package.json`,
  JSON.stringify({ name: "hexacv-browser", private: true, type: "module", main: "index.js", engines: { node: "22" }, dependencies }, null, 2) + "\n"
);
// Chrome is kept with the code, or Google's build cache can leave it out.
writeFileSync(`${OUT}/.puppeteerrc.cjs`, `module.exports = { cacheDirectory: require("node:path").join(__dirname, "node_modules", ".puppeteer_cache") };\n`);
copyFileSync("extension/content.js", `${OUT}/content.js`);
copyFileSync("extension/inPage.js", `${OUT}/inPage.js`);
console.log(`Built ${OUT}/`);
