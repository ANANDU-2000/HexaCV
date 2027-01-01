/**
 * Builds functions-dist/: the bundled server and a package.json that lists only
 * what it imports, so Cloud Functions doesn't install the whole front end.
 */
import { build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { isBuiltin } from "node:module";

const OUT = "functions-dist";
const ENTRY = `${OUT}/index.js`;

const result = await build({
  entryPoints: ["server/functions.ts"],
  outfile: ENTRY,
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  packages: "external",
  metafile: true,
  logLevel: "warning",
});

const root = JSON.parse(readFileSync("package.json", "utf8"));
const names = result.metafile.outputs[ENTRY].imports
  .filter(i => i.external && !isBuiltin(i.path))
  .map(i => i.path.split("/").slice(0, i.path.startsWith("@") ? 2 : 1).join("/"));

const dependencies = {};
for (const name of [...new Set(names)].sort()) {
  if (!root.dependencies[name]) throw new Error(`${name} is imported by the server but is not in "dependencies"`);
  // The installed version, so a deploy gets what was tested.
  dependencies[name] = JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8")).version;
}

writeFileSync(
  `${OUT}/package.json`,
  JSON.stringify(
    { name: "hexacv-functions", private: true, type: "module", main: "index.js", engines: { node: "22" }, dependencies },
    null,
    2
  ) + "\n"
);
copyFileSync("functions.env", `${OUT}/.env`);
// Cloud apply sends these two scripts into the employer's form page.
copyFileSync("extension/content.js", `${OUT}/content.js`);
copyFileSync("server/cloudApply/inPage.js", `${OUT}/inPage.js`);
console.log(`Built ${ENTRY} with ${Object.keys(dependencies).length} dependencies: ${Object.keys(dependencies).join(", ")}`);
