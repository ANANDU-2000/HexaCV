/**
 * Fills the form of the job Fast Apply opened and shows the bar. Runs in the
 * page and its frames, apart from the page's own scripts. Never presses Submit,
 * Apply or Next.
 */
(async () => {
  if (window.__hexacvFast) return;
  window.__hexacvFast = true;
  const top = window === window.top;
  const send = message => chrome.runtime.sendMessage(message).catch(() => null);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let kit = await send({ type: "kit" });
  if (!kit) return;
  const page = window.__hexacvCloud;
  const asked = new Set();
  let attached = false;
  let filled = 0;
  let busy = false;
  /** A new page that reads like a confirmation. The person says if it is one. */
  let sentLook = false;

  /** A search box with choices. Only a choice that says what they said is taken. */
  async function choose({ ref, values, choice }) {
    const el = document.querySelector(`[data-hexacv="${ref}"]`);
    if (!el) return false;
    const open = () => {
      el.focus();
      for (const type of ["mousedown", "mouseup", "click"]) (el.closest("[class*=control]") || el).dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
    };
    const take = () => {
      if (!page.option(values, choice)) return false;
      const pick = document.querySelector('[data-hexacv-option="1"]');
      for (const type of ["mousedown", "mouseup", "click"]) pick?.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
      return !!pick;
    };
    open();
    await wait(300);
    if (take()) return true;
    if (!choice && !/^(yes|no)$/i.test(values[0])) {
      page.search(el, values[0]);
      // The list comes from the site's server, quickly or not.
      for (let i = 0; i < 8; i++) {
        await wait(500);
        if (take()) return true;
      }
      // A word that matches nothing would look like an answer.
      page.search(el, "");
    }
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    el.blur();
    return false;
  }

  async function fill() {
    if (busy || !kit.fill || page.signIn() || !(page.isForm() || filled || kit.before)) return;
    busy = true;
    try {
      if (!attached && kit.cv && document.querySelector("input[type=file]")) {
        attached = page.attach(kit.cv.base64, kit.cv.name);
        // Some sites read the CV and fill fields themselves; ours go in after that.
        if (attached) await wait(3500);
      }
      const before = new Set(page.missing().map(q => q.label));
      const done = window.__hexacvRunFill(kit.profile);
      const combos = page.answer(kit.saved, kit.answers);
      let picked = 0;
      for (const combo of combos.slice(0, 20)) if (await choose(combo)) picked += 1;
      await wait(300);
      const left = page.missing();
      left.forEach(q => asked.add(q.label));
      filled += Math.max(done.fieldCount + picked, before.size - left.length);
    } finally {
      busy = false;
    }
  }

  const report = () => {
    // Making an account can end in a thank you too, so it never counts as the form.
    const signIn = page.signIn();
    const form = !signIn && (filled > 0 || page.isForm());
    const left = form ? page.missing().map(q => q.label) : [];
    if (form) page.ring();
    void send({ type: "filled", filled, attached, left, answers: page.read([...asked]), form, signIn, sentLook, challenge: page.challenge() });
  };

  /* The bar, in the main page only. */
  let show = () => {};
  if (top) {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = `
      :host{all:initial;position:fixed;z-index:2147483647;left:50%;bottom:16px;transform:translateX(-50%);width:min(44rem,calc(100vw - 24px))}
      section{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;box-sizing:border-box;padding:12px 14px;border-radius:18px;background:#0B7F50;color:#fff;font:500 15px/1.35 system-ui,sans-serif;box-shadow:0 10px 30px rgb(0 0 0/.28)}
      div{flex:1 1 14rem;min-width:0}p{margin:0}b{display:block;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      button{min-height:44px;padding:0 18px;border:0;border-radius:99px;font:700 15px system-ui,sans-serif;cursor:pointer;background:#FFC53D;color:#10201A}
      button.quiet{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px rgb(255 255 255/.6)}
      button:focus-visible{outline:3px solid #fff;outline-offset:2px}button[hidden]{display:none}`;
    const box = document.createElement("section");
    box.setAttribute("role", "status");
    const text = document.createElement("div");
    const name = document.createElement("b");
    const note = document.createElement("p");
    text.append(name, note);
    const button = (label, quiet, work) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (quiet) b.className = "quiet";
      // Only a real press by the person counts, never one made by the page.
      b.addEventListener("click", event => event.isTrusted && work(b));
      return b;
    };
    const frames = new Map();
    const answers = () => [...frames.values()].flatMap(f => f.answers ?? []);
    let moving = false;
    const next = async sent => {
      if (moving) return;
      moving = true;
      note.textContent = "Opening the next job.";
      await send({ type: "next", at: kit.at, sent, answers: answers() });
    };
    const allow = button("Fill this page", false, async () => {
      kit = (await send({ type: "allow" })) ?? kit;
      await fill();
      report();
    });
    const skip = button("Skip", true, () => next(false));
    const sent = button("I applied, next", false, () => next(true));
    box.append(text, allow, skip, sent);
    root.append(style, box);
    document.documentElement.append(host);
    name.textContent = `${kit.at + 1} of ${kit.count}: ${kit.title}, ${kit.company}`;

    show = () => {
      // Some pages rebuild themselves and drop what they did not make.
      if (!host.isConnected) document.documentElement.append(host);
      if (moving) return;
      const all = [...frames.values()];
      const left = [...new Set(all.flatMap(f => f.left ?? []))];
      const count = all.reduce((n, f) => n + (f.filled ?? 0), 0);
      allow.hidden = kit.fill;
      note.textContent = !kit.fill
        ? `This opened on ${kit.host}. Fill it only if this is the company's page.`
        : all.some(f => f.sentLook)
          ? "It looks submitted. If it is, press \u201cI applied, next\u201d."
        : /access (is |to this page )?(temporarily |has been )?(restricted|denied|blocked)|unusual (activity|traffic)/i.test(document.body.innerText.slice(0, 1500))
          ? "This site is blocking the page right now. Skip it, or try again later."
        : window.__hexacvCloud.closed()
          ? "This job looks closed. Skip it."
          : all.some(f => f.signIn)
            ? "Sign in or create your account here yourself. The form is filled after that."
          : !all.some(f => f.form) || (!count && !left.length)
            ? "Press Apply on this page. The form is filled when it opens."
            : [
                `${count} filled${all.some(f => f.attached) ? ", CV added" : ""}.`,
                left.length ? `${left.length} for you: ${left.slice(0, 3).join(", ")}${left.length > 3 ? " and more." : /[.?!]$/.test(left.at(-1)) ? "" : "."}` : "Check it, then press Submit.",
                all.some(f => f.challenge) ? "There is a check only you can do." : "",
              ].join(" ");
    };
    chrome.runtime.onMessage.addListener(message => {
      if (message.type === "filled") {
        frames.set(message.frame, message);
        show();
      }
      if (message.type === "confirmed" && !moving) {
        note.textContent = "Submitted.";
        setTimeout(() => next(true), 1500);
      }
    });
    show();
  }

  /* Forms open late or come in steps, so each new set of questions is filled once. */
  let shape = "";
  let firstFill = 0;
  let said = false;
  // A job description can thank people for their interest too, so only a change counts.
  const thankedFirst = page.result().confirmed;
  let frameCount = document.querySelectorAll("iframe").length;
  const look = async () => {
    // Some companies open the form in a frame after the page has loaded.
    const frames = top ? document.querySelectorAll("iframe").length : 0;
    if (frames !== frameCount && top) {
      frameCount = frames;
      await send({ type: "frames" });
    }
    const thanked = page.result().confirmed;
    sentLook = thanked && kit.before && !document.querySelector("input[type=file]") && !page.missing().length;
    if (!said && filled + asked.size > 0 && thanked && !thankedFirst) {
      said = true;
      await send({ type: "confirmed" });
      return;
    }
    // Some pages start over just after opening and lose what was filled.
    if (filled > 2 && page.blank() && Date.now() - firstFill < 20000) {
      filled = 0;
      attached = false;
      shape = "";
    }
    const now = page.shape();
    if (kit.fill && now !== shape) {
      shape = now;
      await fill();
      if (filled) firstFill ||= Date.now();
      shape = page.shape();
    }
    report();
  };
  for (;;) {
    if (!chrome.runtime?.id) return;
    await look().catch(() => {});
    await wait(1500);
  }
})();
