/** A link that opens the person's own email app with the email written. It can't attach a file. */
export const mailtoOf = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject.replace(/[\r\n]+/g, " "))}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
