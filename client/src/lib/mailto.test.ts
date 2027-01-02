import { expect, it } from "vitest";
import { mailtoOf } from "./mailto";

it("writes the email into the link and lets nothing add another address", () => {
  expect(mailtoOf("hr@acme.in", "Data & AI role", "Hi,\nAsha")).toBe("mailto:hr@acme.in?subject=Data%20%26%20AI%20role&body=Hi%2C%0D%0AAsha");
  const odd = mailtoOf("hr@acme.in?bcc=x@y.z", "Hi\r\nBcc: x@y.z", "a&cc=x@y.z");
  expect(odd).not.toMatch(/[?&]b?cc=/i);
  expect(odd).not.toContain("%0D%0ABcc");
});
