/** One plain-text message with optional attachment, built the way Gmail expects. */
import { randomUUID } from "node:crypto";

export type Mail = {
  from: string;
  to: string;
  subject: string;
  body: string;
  attachment?: { name: string; mimeType: string; bytes: Buffer };
};

const ADDRESS = /^[^\s<>(),;:"\\]+@[^\s<>(),;:"\\]+\.[A-Za-z]{2,}$/;

/** A line break inside a header would add headers of the writer's choosing. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

const encodedWord = (value: string) =>
  /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;

const wrapped = (bytes: Buffer) => bytes.toString("base64").replace(/.{76}/g, "$&\r\n");

export function buildMime(mail: Mail): string {
  if (!ADDRESS.test(mail.to) || !ADDRESS.test(mail.from)) throw new Error("Not a valid email address.");
  const headers = [
    `From: ${mail.from}`,
    `To: ${mail.to}`,
    `Subject: ${encodedWord(oneLine(mail.subject))}`,
    "MIME-Version: 1.0",
  ];
  const encodedBody = wrapped(Buffer.from(mail.body.replace(/\r?\n/g, "\r\n"), "utf8"));

  if (!mail.attachment) {
    return [
      ...headers,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      encodedBody,
      "",
    ].join("\r\n");
  }

  const boundary = `hexacv-${randomUUID()}`;
  const fileName = oneLine(mail.attachment.name).replace(/[^A-Za-z0-9._-]/g, "-");
  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    encodedBody,
    `--${boundary}`,
    `Content-Type: ${mail.attachment.mimeType}; name="${fileName}"`,
    `Content-Disposition: attachment; filename="${fileName}"`,
    "Content-Transfer-Encoding: base64",
    "",
    wrapped(mail.attachment.bytes),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}
