# Product video

Makes `client/public/video/hexacv-tour.mp4` and the ad versions. The person and companies are made up.

1. Build and serve the site on `127.0.0.1:4878`.
2. `node shoot.mjs <playwright-core> <chrome-headless-shell.exe> <superjson/dist/index.js> <out folder>` photographs the real screens as PNG.
3. Turn `home.png` and `app.png` into JPGs 2560px wide, next to `scene.html` (crop `app.png` to its top 6900px first).
4. The words are in `script.json`, in English and Hindi. `python voice.py <model.onnx> <voices.bin> <out> en|hi` speaks them over a quiet tune it makes itself, and writes `<lang>.json` with the time each scene starts. The voice is Kokoro (Apache 2.0): `kokoro-v1.0.fp16.onnx` and `voices-v1.0.bin` from the kokoro-onnx releases, with `pip install kokoro-onnx soundfile`.
5. Write `words.js` next to `scene.html`: `window.WORDS=<script.json>;window.TIMES={en:<en.json>,hi:<hi.json>};`
6. `node render.mjs <playwright-core> <chrome> wide|tall en|hi video <from frame> <to frame> <out.mp4>` at 30 frames a second. Render parts side by side, then join them and add `<lang>.wav` with ffmpeg (`-af loudnorm=I=-16:TP=-1.5:LRA=11`). `stills 3,10,22` makes pictures to check first.

If the English lines change, change `SPOKEN` and `CHAPTERS` in `client/src/components/landing/ProductVideo.tsx` too.
