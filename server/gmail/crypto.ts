/** Refresh tokens are stored only encrypted (AES-256-GCM). */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function encryptionKey(): Buffer | null {
  const key = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY ?? "", "base64");
  return key.length === 32 ? key : null;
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
  const bytes = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", requireKey(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
}
