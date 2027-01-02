/**
 * Bounds on what reading an uploaded file may cost. The upload cap limits the
 * file, not what it unpacks to or how long it takes.
 */
import { inflateRawSync } from "node:zlib";

export const MAX_UNZIPPED_BYTES = 40 * 1024 * 1024;
export const MAX_PDF_PAGES = 30;
export const PARSE_TIMEOUT_MS = 20_000;

const UNREADABLE = "This file couldn't be read. Save it again as .docx or PDF and upload it.";
const TOO_LARGE = "This file is too large once unpacked. Remove large images and upload it again.";

/** Unpacks each entry against a shared budget, so a size written in the file can't lie. */
export function assertDocxSize(file: Buffer): void {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > file.length) throw new Error(UNREADABLE);
  const entries = file.readUInt16LE(end + 10);
  let at = file.readUInt32LE(end + 16);
  let left = MAX_UNZIPPED_BYTES;
  for (let i = 0; i < entries; i++) {
    if (at + 46 > file.length || file.readUInt32LE(at) !== 0x02014b50) throw new Error(UNREADABLE);
    const method = file.readUInt16LE(at + 10);
    const packed = file.readUInt32LE(at + 20);
    const local = file.readUInt32LE(at + 42);
    at += 46 + file.readUInt16LE(at + 28) + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
    if (local + 30 > file.length) throw new Error(UNREADABLE);
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const data = file.subarray(start, start + packed);
    let size = data.length;
    if (method === 8) {
      try {
        size = inflateRawSync(data, { maxOutputLength: Math.max(left, 1) }).length;
      } catch (error) {
        throw new Error((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE" ? TOO_LARGE : UNREADABLE);
      }
    }
    left -= size;
    if (left < 0) throw new Error(TOO_LARGE);
  }
}

/** Gives up waiting on a file that takes too long to read. */
export async function withinTime<T>(work: Promise<T>, ms = PARSE_TIMEOUT_MS): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Reading this file took too long. Try a simpler PDF or a .docx.")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
