/** Made-up employer forms on this computer, for testing the browser. Nothing here reaches a real company. */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

const page = (body: string) => `<!doctype html><meta charset="utf-8"><title>Practice</title><body>${body}</body>`;
const field = (label: string, name: string, type = "text") =>
  `<div class="field"><label for="${name}">${label} *</label><input id="${name}" name="${name}" type="${type}" required></div>`;
const form = (extra = "", action = "/thanks") => `<h1>Developer at Practice Ltd</h1>
  <form method="post" action="${action}" enctype="multipart/form-data">
    ${field("Full name", "name")}${field("Email", "email", "email")}${field("Phone", "phone", "tel")}
    <div class="field"><label for="resume">Resume *</label><input id="resume" name="resume" type="file" required></div>
    ${extra}<button type="submit">Submit application</button></form>`;
const codeBox = (say: string) => `<h1>Check your email</h1><p role="alert">${say}</p>
  <form method="post" action="/code"><label for="code">Security code</label><input id="code" name="code" autocomplete="one-time-code"><button>Verify</button></form>`;

const PAGES: Record<string, string> = {
  normal: form(),
  question: form(field("Why do you want this job?", "why")),
  // The star is styling, Yes and No are buttons, and nothing is marked as required in the page itself.
  styled: form(`<style>._required_x1::after { content: "*" } [aria-pressed=true] { background: #0B7F52; color: #fff }</style>
    <div class="_fieldEntry_x1"><label class="_heading_x1 _required_x1">Do you need a visa?</label><div role="group"><button type="button" aria-pressed="false">Yes</button><button type="button" aria-pressed="false">No</button><input type="checkbox" name="visa" tabindex="-1" style="opacity:0"></div></div>
    <div class="_fieldEntry_x1"><label class="_heading_x1 _required_x1">I certify that my answers are true</label><div><input type="checkbox" id="agree" name="agree"><label for="agree">I confirm</label></div></div>
    <div class="_fieldEntry_x1"><label class="_heading_x1 _required_x1">When can you start?</label><input type="text" placeholder="Pick date..." name="start"></div>
    <div class="_fieldEntry_x1"><label class="_heading_x1">Do you speak Arabic?</label><div role="group"><button type="button" aria-pressed="false">Yes</button><button type="button" aria-pressed="false">No</button><input type="checkbox" name="arabic" tabindex="-1" style="opacity:0"></div></div>
    <input type="hidden" name="said" id="said"><script>document.querySelectorAll("[role=group] button").forEach(b => b.onclick = () => {
      b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      const box = b.parentElement.querySelector("input"); box.checked = b.textContent === "Yes";
      document.getElementById("said").value += box.name + ":" + b.textContent + ";";
    });</script>`),
  otp: form("", "/send-code"),
  login: `<h1>Sign in to apply</h1><form method="post" action="/login">${field("Email", "email", "email")}${field("Password", "password", "password")}<button>Sign in</button></form>`,
  captcha: form(`<iframe src="/recaptcha" width="300" height="80"></iframe>`),
  closed: "<h1>Sorry</h1><p>This job is no longer available.</p>",
  silent: form("", "/silent"),
  refused: form("", "/refuse"),
  check: form("", "/captcha-after"),
  crash: form("", "/crash"),
  inside: form(`<input type="hidden" id="inside" name="inside" value="waiting"><script>
    Promise.all(["http://169.254.169.254/computeMetadata/v1/", "http://metadata.google.internal/", "http://10.0.0.1/"].map(u => fetch(u, { mode: "no-cors" }).then(() => "open", () => "blocked")))
      .then(all => { document.getElementById("inside").value = all.join(); });</script>`),
};

export type PracticeSite = { url: string; /** What reached the "employer". */ sent: { to: string; body: string }[]; onCrash: () => void; close: () => Promise<void> };

export async function practiceSite(port = 0): Promise<PracticeSite> {
  const site = { sent: [], onCrash: () => {} } as unknown as PracticeSite;
  const server: Server = createServer((req, res) => {
    const path = (req.url ?? "/").slice(1).split("?")[0];
    const html = (body: string) => res.setHeader("content-type", "text/html").end(page(body));
    if (req.method === "GET") {
      if (path === "slow") return; // Never answers.
      if (path === "elsewhere") return res.writeHead(302, { location: "https://example.com/" }).end();
      return PAGES[path] ? html(PAGES[path]) : html("");
    }
    const parts: Buffer[] = [];
    req.on("data", part => parts.push(part));
    req.on("end", () => {
      const body = Buffer.concat(parts).toString("latin1");
      site.sent.push({ to: path, body });
      if (path === "thanks") return html("<h1>Thank you for applying</h1>");
      if (path === "send-code") return html(codeBox("We sent a code to your email."));
      if (path === "code") return html(codeBox(/code=EXPIRED/.test(body) ? "That code has expired." : "That code is not right."));
      if (path === "refuse") return html(`<p role="alert">Please enter a valid phone number.</p>${PAGES.refused}`);
      if (path === "captcha-after") return html(PAGES.captcha);
      if (path === "crash") return site.onCrash();
      html("<h1>Practice Ltd</h1>");
    });
  });
  await new Promise<void>(resolve => server.listen(port, "127.0.0.1", resolve));
  site.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  site.close = () => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(() => resolve()));
  };
  return site;
}
