"""Speaks script.json with Kokoro (Apache 2.0) over a quiet tune made here, and writes the times each scene needs.
Usage: python voice.py <kokoro model.onnx> <voices.bin> <out folder> <en|hi>
Writes <lang>.wav, <lang>.json (scene start times) and <lang>.vtt."""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

model, voices, out, only = sys.argv[1:5]
script = json.loads((Path(__file__).parent / "script.json").read_text(encoding="utf8"))
tts, RATE = Kokoro(model, voices), 24000
# The least each scene needs to play out, whatever the voice takes.
LEAST = [4.4, 4.6, 3.8, 2.9, 5.0, 4.0, 4.9, 5.4, 4.0, 3.2]
LEAD, REST = 0.25, 0.35

def trim(x, floor=0.01):
    loud = np.flatnonzero(np.abs(x) > floor)
    return x[max(0, loud[0] - 400): loud[-1] + 1800]

def pluck(freq, seconds, gain):
    t = np.arange(int(seconds * RATE)) / RATE
    wave = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(4 * np.pi * freq * t) * np.exp(-6 * t) + 0.12 * np.sin(8 * np.pi * freq * t) * np.exp(-14 * t)
    return gain * wave * np.exp(-3.2 * t) * np.minimum(1, t / 0.006)

def tune(total, turn):
    """Sparse and low until Hexa arrives at `turn`, then brighter."""
    bed = np.zeros(int((total + 2) * RATE))
    beat, low, high = 0.3, [[220, 261.6, 329.6], [174.6, 220, 261.6]], [[261.6, 329.6, 392, 523.3], [196, 293.7, 392, 493.9], [220, 329.6, 440, 523.3], [174.6, 261.6, 349.2, 440]]
    for i in range(int(total / beat)):
        at = i * beat
        if at < turn - 0.2:
            if i % 4: continue
            chord = low[(i // 16) % 2]; note = pluck(chord[(i // 4) % 3], 1.6, 0.5)
        else:
            chord = high[(i // 8) % 4]; note = pluck(chord[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] * (1 if i % 8 == 0 else 2), 0.9, 0.42)
        a = int(at * RATE); bed[a:a + len(note)] += note
    return bed[: int(total * RATE)]

def stamp(s): return f"{int(s // 3600):02}:{int(s % 3600 // 60):02}:{s % 60:06.3f}"

for name, one in [(only, script[only])]:
    starts, at, said, cues = [], 0.0, [], ["WEBVTT", ""]
    for line, least in zip(one["lines"], LEAST):
        sound, rate = tts.create(line["say"], voice=one["voice"], speed=one["speed"], lang=one["lang"])
        assert rate == RATE
        sound = trim(np.asarray(sound, dtype=np.float64)); long = len(sound) / RATE
        starts.append(round(at, 2)); said.append((at + LEAD, sound))
        cues += [f"{stamp(at + LEAD)} --> {stamp(at + LEAD + long)}", line["say"].replace("Hexa C V", "HexaCV"), ""]
        at += max(least, LEAD + long + REST)
        print(name, len(starts), f"{long:.2f}s", tts.tokenizer.phonemize(line["say"], one["lang"]) if one["lang"] == "en-us" or len(starts) in (2, 10) else "")
    total = round(at + 0.4, 2)
    voice = np.zeros(int(total * RATE))
    for start, sound in said:
        a = int(start * RATE); voice[a:a + len(sound)] += sound * (0.16 / np.sqrt(np.mean(sound ** 2)))
    # The tune drops while someone speaks.
    talk = np.convolve((np.abs(voice) > 0.01).astype(float), np.ones(6000) / 6000, "same")
    mix = voice + tune(total, starts[3]) * 0.16 * (1 - 0.6 * np.clip(talk * 2, 0, 1))
    mix[-int(0.5 * RATE):] *= np.linspace(1, 0, int(0.5 * RATE))
    sf.write(f"{out}/{name}.wav", np.clip(mix / max(1, np.abs(mix).max() / 0.95), -1, 1), RATE)
    Path(out, f"{name}.json").write_text(json.dumps({"starts": starts, "end": total}))
    Path(out, f"{name}.vtt").write_text("\n".join(cues), encoding="utf8")
    print(name, starts, total)
