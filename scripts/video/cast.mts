/** Writes the characters out as SVG text, for scene.html. Usage: npx tsx scripts/video/cast.mts <out.js> */
import { writeFileSync } from "fs";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// The art file relies on the site's own JSX setting, which this script does not have.
(globalThis as Record<string, unknown>).React = React;
const cast = await import("../../client/src/components/landing/Characters");

const draw = (name: string, props = {}) => renderToStaticMarkup(createElement((cast as Record<string, any>)[name], props));
const out = {
  hexa: draw("Hexa"), hexaSending: draw("Hexa", { mood: "sending" }), hexaAsleep: draw("Hexa", { mood: "asleep" }),
  call: draw("AshaOnCall"), tired: draw("AshaTired"), five: draw("HighFive"), dev: draw("DevReading"), email: draw("EmailArt"), form: draw("FormArt"),
};
writeFileSync(process.argv[2], `window.CAST=${JSON.stringify(out)}`);
