/** Refresh tokens are stored only encrypted (AES-256-GCM). */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** "new,old" while a key is being replaced: the first seals, any of them opens. */
function keys(): Buffer[] {
  return (process.env.TOKEN_ENCRYPTION_KEY ?? "")
    .split(",")
    .map(part => Buffer.from(part.trim(), "base64"))
    .filter(key => key.length === 32);
}

export function encryptionKey(): Buffer | null {
  return keys()[0] ?? null;
}

function requireKey(): Buffer {
  const key = encryptionKey();
  if (!key) throw new Error("TOKEN_ENCRYPTION_KEY must be 32 random bytes in base64.");
  return key;
}

/** `owner` is bound in, so one person's stored token can't be moved to another. */
export function seal(plain: string, owner: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireKey(), iv);
  cipher.setAAD(Buffer.from(owner));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function open(sealed: string, owner: string): string {
  requireKey();
  const bytes = Buffer.from(sealed, "base64");
  let failure: unknown;
  for (const key of keys()) {
    try {
      return openWith(key, bytes, owner);
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

function openWith(key: Buffer, bytes: Buffer, owner: string): string {
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
}
