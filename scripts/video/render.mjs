// node render.mjs PW EXE tall|wide en|hi stills t1,t2..  |  video from to outfile
import { createRequire } from "module";import http from "http";import fs from "fs";import { spawn } from "child_process";
const [,, PW, EXE, shape, lang, mode, a, b, out] = process.argv;
const { chromium } = createRequire(import.meta.url)(PW);
const srv = http.createServer((q, r) => { const f = q.url.split("?")[0].slice(1); r.setHeader("content-type", f.endsWith("html") ? "text/html; charset=utf-8" : f.endsWith("js") ? "text/javascript" : "image/jpeg"); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1");
await new Promise(r => srv.on("listening", r));
const tall = shape === "tall", vp = tall ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
const br = await chromium.launch({ executablePath: EXE });
const pg = await br.newPage({ viewport: vp, deviceScaleFactor: mode === "stills" ? 0.75 : 1.5 });
pg.on("pageerror", e => console.log("ERR", e.message));
await pg.goto(`http://127.0.0.1:${srv.address().port}/scene.html?lang=${lang}${tall ? "&tall" : ""}`); await pg.evaluate(() => window.ready);
if (mode === "stills") { for (const t of a.split(",")) { await pg.evaluate(t => draw(t), +t); await pg.screenshot({ path: `still-${shape}-${lang}-${t}.png` }); } }
else {
  const ff = spawn("ffmpeg", ["-v","error","-y","-f","image2pipe","-framerate","30","-c:v","mjpeg","-i","-","-c:v","libx264","-crf","12","-preset","veryfast","-pix_fmt","yuv420p",out], { stdio: ["pipe","inherit","inherit"] });
  const s = Date.now();
  for (let f = +a; f < +b; f++) { await pg.evaluate(t => draw(t), f / 30); const j = await pg.screenshot({ type: "jpeg", quality: 96 }); if (!ff.stdin.write(j)) await new Promise(r => ff.stdin.once("drain", r)); }
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); console.log(shape, lang, a, b, Date.now() - s, "ms");
}
await br.close(); srv.close();
