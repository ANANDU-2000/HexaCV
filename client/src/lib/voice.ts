/** Records one short answer and turns it into the small sound file the server takes. */
import { arrayBufferToBase64Async } from "@/lib/base64";
import { VOICE_RATE, VOICE_SECONDS } from "@shared/voice";

export const canRecord = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && "MediaRecorder" in window && "OfflineAudioContext" in window;

/** 16-bit, one channel. */
export function wavOf(samples: Float32Array, rate = VOICE_RATE): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => Array.from(value).forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  out.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  text(36, "data");
  out.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return out.buffer as ArrayBuffer;
}

async function shrink(recorded: Blob): Promise<string> {
  const context = new AudioContext();
  try {
    const sound = await context.decodeAudioData(await recorded.arrayBuffer());
    const seconds = Math.min(VOICE_SECONDS, sound.duration);
    const offline = new OfflineAudioContext(1, Math.max(1, Math.floor(seconds * VOICE_RATE)), VOICE_RATE);
    const source = offline.createBufferSource();
    source.buffer = sound;
    source.connect(offline.destination);
    source.start();
    return await arrayBufferToBase64Async(wavOf((await offline.startRendering()).getChannelData(0)));
  } finally {
    void context.close();
  }
}

export type Recording = { stop: () => void; cancel: () => void; done: Promise<string | null> };

/** Starts listening. `done` gives the sound once stopped, or null when it was cancelled. */
export async function record(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const recorder = new MediaRecorder(stream);
  const parts: Blob[] = [];
  let cancelled = false;
  const timer = window.setTimeout(() => stop(), VOICE_SECONDS * 1000);
  const stop = () => {
    window.clearTimeout(timer);
    if (recorder.state !== "inactive") recorder.stop();
    // The browser's recording light goes off at once.
    stream.getTracks().forEach(track => track.stop());
  };
  const done = new Promise<string | null>((resolve, reject) => {
    recorder.ondataavailable = event => event.data.size && parts.push(event.data);
    recorder.onerror = () => reject(new Error("Recording failed"));
    recorder.onstop = () => (cancelled ? resolve(null) : shrink(new Blob(parts, { type: recorder.mimeType })).then(resolve, reject));
  });
  recorder.start();
  return {
    stop,
    cancel: () => {
      cancelled = true;
      stop();
    },
    done,
  };
}
