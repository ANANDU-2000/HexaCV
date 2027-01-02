/** Runs inside the employer's form page, in the cloud browser and in the extension. Plain script: the cloud sends it as text. */
(() => {
  const clean = text => (text || "").replace(/[*✱]/g, "").replace(/\s+/g, " ").trim().slice(0, 140);
  const key = label => label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 80);
  const CONTAINER = ".application-question, .application-additional, fieldset, [class*=fieldEntry], .field, .select, .text-input-wrapper, li";
  const QUESTION = ".application-question, .application-additional, fieldset, [class*=fieldEntry]";
  const single = el => ["radio", "checkbox"].includes(el.type);
  // A choice is often wrapped in its own list item; its question is further out.
  const boxOf = el => (single(el) && el.closest(QUESTION)) || el.closest(CONTAINER) || el.parentElement;
  const heading = el => boxOf(el)?.querySelector("legend, .application-label, label");
  const textOf = node => {
    if (!node) return "";
    const copy = node.cloneNode(true);
    copy.querySelectorAll("select, option, textarea, ul, .application-field").forEach(x => x.remove());
    return copy.textContent || "";
  };
  const byIds = el => (el.getAttribute("aria-labelledby") || "").split(/\s+/).map(id => id && document.getElementById(id)?.textContent).filter(Boolean).join(" ");
  const rawLabel = el =>
    single(el)
      ? textOf(heading(el)) || textOf(el.labels?.[0])
      : textOf(el.labels?.[0]) || byIds(el) || textOf(heading(el)) || el.getAttribute("aria-label") || el.placeholder || "";
  const optionLabel = el => clean(textOf(el.labels?.[0]) || el.value);
  // Some forms draw the star with styling alone, so it is nowhere in the label's text.
  const starred = node => !!node && (/(^|\s)_?required(_|\s|$)/i.test(node.getAttribute("class") || "") || /[*✱]/.test(getComputedStyle(node, "::after").content));
  const required = el =>
    el.required || el.getAttribute("aria-required") === "true" || /[*✱]/.test(rawLabel(el)) || starred(heading(el)) || (!single(el) && starred(el.labels?.[0]));
  /** Yes and No drawn as two buttons over a hidden box, which stays unticked for No. */
  const pair = el => {
    const buttons = el.type === "checkbox" ? [...(el.closest("[role=group]")?.querySelectorAll("button[aria-pressed]") || [])] : [];
    return buttons.length > 1 ? buttons : null;
  };
  const pressed = el => pair(el)?.find(b => b.getAttribute("aria-pressed") === "true");
  const shown = el => [el, ...(el.labels || []), boxOf(el)].some(n => n && n.getBoundingClientRect().height > 2 && getComputedStyle(n).visibility !== "hidden");
  const isCombo = el => el.getAttribute("role") === "combobox" || (el.name === "location" && /lever\.co$/.test(location.hostname));
  const isDate = el => el.type === "date" || (el.type === "text" && (/input-date\b/.test(el.className) || /^(pick|select|choose) (a )?date/i.test(el.placeholder)));
  /** The saved day as this box takes it. Words like "15 days" turn into a wrong day, and a day that has passed is asked again. */
  const day = (el, value) => {
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
    if (!/^\d{4}-\d\d-\d\d$/.test(value) || value < today) return null;
    const [year, month, date] = value.split("-");
    return el.type === "date" ? value : `${month}/${date}/${year}`;
  };
  const comboDone = el =>
    !!el.closest("[class*=control]")?.querySelector("[class*=single-value], [class*=multi-value]") ||
    (!!el.value.trim() && (el.name !== "location" || !!document.querySelector("input[name=selectedLocation]")?.value));
  const fields = () =>
    [...document.querySelectorAll("input, textarea, select")].filter(
      el =>
        !["hidden", "submit", "button", "reset", "image", "file", "password", "search"].includes(el.type) &&
        !el.disabled && !el.readOnly && el.getAttribute("aria-hidden") !== "true" && !/captcha/i.test(el.name + el.id) && shown(el)
    );
  const group = el => (el.name ? fields().filter(x => x.type === el.type && x.name === el.name) : [el]);
  const filled = el => (pair(el) ? !!pressed(el) : single(el) ? group(el).some(x => x.checked) : isCombo(el) ? comboDone(el) : !!(el.value || "").trim());

  const set = (el, value) => {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    ["input", "change", "blur"].forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
  };
  const NEGATIVE = /\b(not|don.?t|decline|disagree|no)\b/i;
  /** "1-3 years", "5+", "less than 1". */
  const inRange = (text, n) => {
    const [a, b] = (text.match(/\d+(\.\d+)?/g) || []).map(Number);
    if (a === undefined) return false;
    if (/less than|under|below|up to|</i.test(text)) return n < a;
    if (b !== undefined) return n >= a && n <= b;
    return /\+|more than|over|above|or more|>/i.test(text) ? n >= a : n === a;
  };
  // The same words first; else the one option that starts with or holds them.
  const match = (list, text, value) => {
    const whole = value.startsWith("=");
    const want = key(value);
    const exact = list.find(x => key(text(x)) === want);
    if (exact || whole) return exact;
    if (/^\d+(\.\d+)?$/.test(value)) {
      const fits = list.filter(x => inRange(text(x), Number(value)));
      return fits.length === 1 ? fits[0] : undefined;
    }
    const near = list.filter(x =>
      /^(yes|no)$/.test(want)
        ? new RegExp(`^${want}\\b`, "i").test(text(x).trim())
        : want.length > 2 && key(text(x)).includes(want) && (NEGATIVE.test(value) || !NEGATIVE.test(text(x)))
    );
    if (near.length === 1) return near[0];
    // "India +91", not "British Indian Ocean Territory +246".
    const starts = /^(yes|no)$/.test(want) ? [] : near.filter(x => new RegExp(`^${want}(?![a-z])`).test(key(text(x))));
    return starts.length === 1 ? starts[0] : undefined;
  };
  /** The first wording the form offers. A lone choice that isn't a refusal is what "yes" means. */
  const choose = (list, text, values) => {
    for (const value of values) {
      const found = match(list, text, value);
      if (found) return found;
    }
    return /^yes$/i.test(values[0]) && list.length === 1 && !NEGATIVE.test(text(list[0])) ? list[0] : undefined;
  };
  const visible = el => { const b = el.getBoundingClientRect(); return b.width > 60 && b.height > 40 && getComputedStyle(el).visibility !== "hidden"; };

  window.__hexacvCloud = {
    /** The job was taken down: no upload field, and the page says so. */
    closed() {
      if (document.querySelector("input[type=file]")) return false;
      return /[?&]error=true/.test(location.search) || /no longer (open|available|accepting)|job (is |has been )?(closed|not found)|page not found|couldn.t find anything here|\b404\b/i.test(document.body.innerText.slice(0, 2000));
    },
    /** A page to sign in or make an account, not the application. */
    signIn() {
      return !document.querySelector("input[type=file]") && [...document.querySelectorAll("input[type=password]")].some(el => el.getBoundingClientRect().height > 2);
    },
    /** Puts the CV on the resume upload field. */
    attach(base64, name) {
      const inputs = [...document.querySelectorAll("input[type=file]")];
      const about = el => `${el.id} ${el.name} ${textOf(boxOf(el))} ${textOf(boxOf(el)?.parentElement)}`.toLowerCase();
      const input = inputs.find(el => /resume|\bcv\b/.test(about(el))) || inputs.find(el => !/cover/.test(about(el)));
      if (!input) return false;
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type: "application/pdf" }));
      input.files = transfer.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    /** Uses saved answers. Returns the drop-downs that have to be typed into. */
    answer(answers, details = []) {
      const known = new Map(answers.map(a => [key(a.label), a.value]));
      const patterns = details.map(d => ({ ...d, match: new RegExp(d.match) }));
      const combos = [];
      let n = 0;
      for (const el of fields()) {
        const label = clean(rawLabel(el));
        const said = known.get(key(label));
        const detail = said ? { value: said } : patterns.find(d => d.match.test(label.toLowerCase()));
        if (!detail?.value || filled(el)) continue;
        if (isDate(el)) {
          const value = day(el, detail.value);
          if (value) set(el, value);
          continue;
        }
        const values = [detail.value, ...(detail.or || [])];
        if (pair(el)) choose(pair(el), b => b.textContent || "", values)?.click();
        else if (single(el)) {
          const pick = choose(group(el), optionLabel, values) || (said && el.type === "checkbox" && group(el).length === 1 && /^yes$/i.test(said) ? el : null);
          if (pick && !pick.checked) pick.click();
        } else if (el.tagName === "SELECT") {
          const option = choose([...el.options].filter(o => o.value), o => o.textContent, values);
          if (option) set(el, option.value);
        } else if (isCombo(el)) {
          el.setAttribute("data-hexacv", String(n));
          // A react-select list already points at its first match; the others need one step down.
          combos.push({ ref: n++, values, choice: !!detail.choice, down: !el.closest("[class*=control]") });
        } else if (!detail.choice) set(el, detail.value);
      }
      return combos;
    },
    /** Marks the open drop-down's choice that says one of these. */
    option(values, lone) {
      document.querySelectorAll("[data-hexacv-option]").forEach(x => x.removeAttribute("data-hexacv-option"));
      const open = [...document.querySelectorAll('[role=option], [class*="select__option"], .dropdown-location')].filter(x => x.getBoundingClientRect().height > 2);
      const list = open.filter(x => !open.some(y => y !== x && x.contains(y)));
      // Lever lists one Indian city a few ways, best first.
      const place = list.find(x => x.matches(".dropdown-location") && key(x.textContent).startsWith(key(values[0])) && /\b(IND|India)\b/.test(x.textContent));
      const pick = place ?? (lone || list.length > 1 ? choose(list, x => x.textContent || "", values) : match(list, x => x.textContent || "", values[0]));
      pick?.setAttribute("data-hexacv-option", "1");
      return !!pick;
    },
    /** How many of the form's questions have an answer now. */
    count() {
      const asked = new Map();
      for (const el of fields()) {
        const name = key(clean(rawLabel(el)));
        if (name && !asked.get(name)) asked.set(name, filled(el));
      }
      return { done: [...asked.values()].filter(Boolean).length, total: asked.size };
    },
    /** Where the form begins, below the job's own text. */
    formTop() {
      const tops = [...fields(), ...document.querySelectorAll("input[type=file]")]
        .filter(el => !el.closest("[role=search], header, footer, nav"))
        .map(el => (boxOf(el) || el).getBoundingClientRect())
        .filter(b => b.height > 2)
        .map(b => b.top + scrollY);
      return tops.length ? Math.max(0, Math.round(Math.min(...tops) - 110)) : 0;
    },
    /** Required and still empty: the person has to answer these. */
    missing() {
      const seen = new Map();
      for (const el of fields()) {
        if (!required(el) || filled(el)) continue;
        const label = clean(rawLabel(el)) || "A question we couldn't read";
        if (seen.has(key(label))) continue;
        const type = pair(el) ? "radio" : single(el) ? el.type : el.tagName === "SELECT" ? "select" : isCombo(el) ? "combo" : isDate(el) ? "date" : "text";
        const options = pair(el)
          ? pair(el).map(b => clean(b.textContent))
          : single(el)
          ? group(el).map(optionLabel)
          : el.tagName === "SELECT" ? [...el.options].filter(o => o.value).map(o => clean(o.textContent)) : [];
        seen.set(key(label), { label, type, options: type === "checkbox" && options.length === 1 ? ["Yes"] : options.slice(0, 60) });
      }
      return [...seen.values()].slice(0, 30);
    },
    /** An application form: a place for a file, or a name and an email. */
    isForm() {
      if (document.querySelector("input[type=file]")) return true;
      const labels = fields().filter(el => !el.closest("[role=search], header, footer, nav")).map(el => `${rawLabel(el)} ${el.name}`.toLowerCase());
      return labels.some(l => /\bname\b|firstname|fullname/.test(l)) && labels.some(l => /e-?mail/.test(l));
    },
    /** Every box to type in is empty. */
    blank() {
      const typed = fields().filter(el => !single(el) && el.tagName !== "SELECT" && !isCombo(el));
      return typed.length > 2 && typed.every(el => !el.value.trim());
    },
    /** Changes when the page shows another set of questions. */
    shape: () => fields().map(el => `${el.type}:${el.name || el.id}`).join("|") + `#${document.querySelectorAll("input[type=file]").length}`,
    /** What these questions say now. */
    read(labels) {
      const wanted = new Set(labels.map(key));
      const found = new Map();
      for (const el of fields()) {
        const label = clean(rawLabel(el));
        // A long text is written for one company.
        if (!wanted.has(key(label)) || found.has(key(label)) || el.tagName === "TEXTAREA" || !filled(el)) continue;
        const value = pair(el)
          ? clean(pressed(el).textContent)
          : single(el)
          ? optionLabel(group(el).find(x => x.checked))
          : el.tagName === "SELECT"
            ? clean(el.selectedOptions[0]?.textContent)
            : isCombo(el)
              ? clean(el.closest("[class*=control]")?.querySelector("[class*=single-value]")?.textContent) || el.value.trim()
              : el.value.trim();
        if (value) found.set(key(label), { label, value: value.slice(0, 300) });
      }
      return [...found.values()];
    },
    /** Rings the required questions that are still empty. */
    ring() {
      for (const el of fields()) {
        const box = single(el) ? boxOf(el) : el.closest("[class*=control]") || el;
        if (box.dataset.hexacvRing && filled(el)) {
          box.style.outline = "";
          delete box.dataset.hexacvRing;
        } else if (required(el) && !filled(el)) {
          box.style.outline = "3px solid #FFC53D";
          box.style.outlineOffset = "2px";
          box.dataset.hexacvRing = "1";
        }
      }
    },
    /** Puts text in a search box that opens choices, without leaving it. */
    search(el, text) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, text);
      const typed = type => el.dispatchEvent(new KeyboardEvent(type, { key: text.slice(-1), bubbles: true }));
      typed("keydown");
      el.dispatchEvent(new Event("input", { bubbles: true }));
      typed("keyup");
    },
    /** A page that wants an account first: a password box and nowhere to put a CV. */
    signIn: () => [...document.querySelectorAll("input[type=password]")].some(shown) && !document.querySelector("input[type=file]"),
    /** A CAPTCHA box a person would have to solve. It is never solved here. */
    challenge() {
      return (
        [...document.querySelectorAll('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], iframe[src*="challenges.cloudflare"]')]
          .some(frame => visible(frame) && !frame.closest(".grecaptcha-badge")) ||
        /verify you are (a )?human|are you a robot/i.test(document.body.innerText.slice(0, 1500))
      );
    },
    markSubmit() {
      const buttons = [...document.querySelectorAll("button, input[type=submit]")].filter(
        b => !b.disabled && b.getBoundingClientRect().height > 2 && /submit|send application|^\s*apply\s*$/i.test(b.innerText || b.value || "")
      );
      const button = buttons.find(b => /submit/i.test(b.innerText || b.value || "")) || buttons.at(-1);
      button?.setAttribute("data-hexacv-submit", "1");
      return !!button;
    },
    result() {
      const confirmed =
        /thank you for (applying|your application|your interest)|thanks for applying|application (has been |was )?(successfully )?(submitted|received|sent)/i.test(document.body.innerText) ||
        /\/(confirmation|thanks)\b/.test(location.pathname);
      const refused =
        !!document.querySelector('[aria-invalid="true"], form input:invalid, form select:invalid, form textarea:invalid') ||
        [...document.querySelectorAll('[class*=error i], [role=alert]')].some(n => n.getBoundingClientRect().height > 2 && /required|please|invalid|missing/i.test(n.textContent || ""));
      // A code it emailed, asked for before the application counts.
      const code = [...document.querySelectorAll("input")].some(
        el => shown(el) && (el.autocomplete === "one-time-code" || /\b(security|verification|confirmation|one[- ]time) code\b/i.test(rawLabel(el)))
      );
      return { confirmed, refused, code, challenge: this.challenge() };
    },
  };
})();
