/** A limit of our own, worded for the person who hit it. Only these messages are repeated to them. */
export class LimitError extends Error {}

export const publicReason = (error: unknown): string =>
  error instanceof LimitError ? error.message : "Please try again.";
