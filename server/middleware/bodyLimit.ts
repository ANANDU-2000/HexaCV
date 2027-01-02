/**
 * How large a request may be. Only the resume upload needs room for a file;
 * everything else is small JSON.
 */
import express, { type RequestHandler } from "express";
import { MAX_RESUME_UPLOAD_BYTES } from "../../shared/const";
import { trpcProcedures } from "./security";

export const JSON_BODY_LIMIT = 1_000_000;
/** A file at the upload cap, base64 encoded, plus its envelope. */
export const UPLOAD_BODY_LIMIT = Math.ceil((MAX_RESUME_UPLOAD_BYTES * 4) / 3) + 1_000_000;

/** Only an upload sent on its own: nothing else may ride along on the larger limit. */
const isUpload = (path: string) =>
  path.startsWith("/trpc/") && trpcProcedures(path.slice("/trpc".length)).join() === "resume.parse";

/** Mount at /api. */
export function jsonBody(): RequestHandler {
  const small = express.json({ limit: JSON_BODY_LIMIT });
  const large = express.json({ limit: UPLOAD_BODY_LIMIT });
  return (req, res, next) => {
    const upload = isUpload(req.path);
    // Cloud Functions reads the body before Express does, so check what it read.
    const raw = (req as { rawBody?: Buffer }).rawBody;
    if (raw && raw.length > (upload ? UPLOAD_BODY_LIMIT : JSON_BODY_LIMIT)) {
      res.status(413).json({ error: "That request is too large." });
      return;
    }
    (upload ? large : small)(req, res, next);
  };
}
