/** Runs inside the employer's form page. Plain script: it is sent to the browser as text. */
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
  const required = el => el.required || el.getAttribute("aria-required") === "true" || /[*✱]/.test(rawLabel(el));
  const shown = el => [el, ...(el.labels || []), boxOf(el)].some(n => n && n.getBoundingClientRect().height > 2 && getComputedStyle(n).visibility !== "hidden");
  const isCombo = el => el.getAttribute("role") === "combobox" || (el.name === "location" && /lever\.co$/.test(location.hostname));
  const comboDone = el =>
    !!el.closest("[class*=control]")?.querySelector("[class*=single-value], [class*=multi-value]") ||
    (el.name === "location" ? !!document.querySelector("input[name=selectedLocation]")?.value : !!el.value.trim());
  const fields = () =>
    [...document.querySelectorAll("input, textarea, select")].filter(
      el =>
        !["hidden", "submit", "button", "reset", "image", "file", "password", "search"].includes(el.type) &&
        !el.disabled && !el.readOnly && el.getAttribute("aria-hidden") !== "true" && !/captcha/i.test(el.name + el.id) && shown(el)
    );
  const group = el => (el.name ? fields().filter(x => x.type === el.type && x.name === el.name) : [el]);
  const filled = el => (single(el) ? group(el).some(x => x.checked) : isCombo(el) ? comboDone(el) : !!(el.value || "").trim());

  const set = (el, value) => {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    ["input", "change", "blur"].forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
  };
  const visible = el => { const b = el.getBoundingClientRect(); return b.width > 60 && b.height > 40 && getComputedStyle(el).visibility !== "hidden"; };

  window.__hexacvCloud = {
    /** The job was taken down: no upload field, and the page says so. */
    closed() {
      if (document.querySelector("input[type=file]")) return false;
      return /[?&]error=true/.test(location.search) || /no longer (open|available|accepting)|job (is |has been )?(closed|not found)|page not found|couldn.t find anything here|\b404\b/i.test(document.body.innerText.slice(0, 2000));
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
      const patterns = details.map(d => [new RegExp(d.match), d.value]);
      // The same words first; else the one option that starts with or holds them.
      const choose = (list, text, value) => {
        const want = key(value);
        const exact = list.find(x => key(text(x)) === want);
        if (exact) return exact;
        const near = list.filter(x => /^(yes|no)$/.test(want) ? new RegExp(`^${want}\\b`, "i").test(text(x).trim()) : want.length > 2 && key(text(x)).includes(want));
        return near.length === 1 ? near[0] : undefined;
      };
      const combos = [];
      let n = 0;
      for (const el of fields()) {
        const label = clean(rawLabel(el));
        const value = known.get(key(label)) ?? patterns.find(([pattern]) => pattern.test(label.toLowerCase()))?.[1];
        if (!value || filled(el)) continue;
        if (single(el)) {
          const pick = choose(group(el), optionLabel, value) || (el.type === "checkbox" && group(el).length === 1 && /^yes$/i.test(value) ? el : null);
          if (pick && !pick.checked) pick.click();
        } else if (el.tagName === "SELECT") {
          const option = choose([...el.options].filter(o => o.value), o => o.textContent, value);
          if (option) set(el, option.value);
        } else if (isCombo(el)) {
          el.setAttribute("data-hexacv", String(n));
          // A react-select list already points at its first match; the others need one step down.
          combos.push({ ref: n++, value, down: !el.closest("[class*=control]") });
        } else set(el, value);
      }
      return combos;
    },
    /** Required and still empty: the person has to answer these. */
    missing() {
      const seen = new Map();
      for (const el of fields()) {
        if (!required(el) || filled(el)) continue;
        const label = clean(rawLabel(el)) || "A question we couldn't read";
        if (seen.has(key(label))) continue;
        const type = single(el) ? el.type : el.tagName === "SELECT" ? "select" : isCombo(el) ? "combo" : "text";
        const options = single(el)
          ? group(el).map(optionLabel)
          : el.tagName === "SELECT" ? [...el.options].filter(o => o.value).map(o => clean(o.textContent)) : [];
        seen.set(key(label), { label, type, options: type === "checkbox" && options.length === 1 ? ["Yes"] : options.slice(0, 60) });
      }
      return [...seen.values()].slice(0, 30);
    },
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
      return { confirmed, refused, challenge: this.challenge() };
    },
  };
})();
