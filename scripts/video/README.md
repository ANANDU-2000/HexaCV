# Product video

Makes `client/public/video/hexacv-tour.mp4` and the ad versions. The person and companies are made up.

1. Build and serve the site on `127.0.0.1:4878`.
2. `node shoot.mjs <playwright-core> <chrome-headless-shell.exe> <superjson/dist/index.js> <out folder> [site]` photographs the real screens as PNG.
3. Turn `home`, `cv`, `email`, `sending` and `sent` into JPGs next to `scene.html`, and put `cast.js` there with `npx tsx cast.mts <out.js>`.
4. The words are in `script.json`, in English and Hindi. `python voice.py <model.onnx> <voices.bin> <out> en|hi` speaks them over a quiet tune it makes itself, and writes `<lang>.json` with the time each scene starts. The voice is Kokoro (Apache 2.0): `kokoro-v1.0.fp16.onnx` and `voices-v1.0.bin` from the kokoro-onnx releases, with `pip install kokoro-onnx soundfile`.
5. Write `words.js` next to `scene.html`: `window.WORDS=<script.json>;window.TIMES={en:<en.json>,hi:<hi.json>};`
6. `node render.mjs <playwright-core> <chrome> wide|tall en|hi video <from frame> <to frame> <out.mp4>` at 30 frames a second. Render parts side by side, then join them and add `<lang>.wav` with ffmpeg (`-af loudnorm=I=-16:TP=-1.5:LRA=11`, and `-vf "scale=1280:720:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,format=yuv420p"` with the bt709 colour tags, or the green comes out darker than the page). `stills 3,10,22` makes pictures to check first.

The line marked `quiet` in `script.json` is shown but not spoken in the published video: `splice.mjs` made room for it in the finished sound. Speaking everything again with `voice.py` gives it a voice.

If the English lines change, change `SPOKEN` and `CHAPTERS` in `client/src/components/landing/ProductVideo.tsx` too.
