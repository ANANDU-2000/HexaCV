/**
 * HexaCV Co-Pilot — deterministic, human-in-the-loop form autofill.
 * Runs ONLY when the user explicitly clicks "Fill this form" via activeTab + scripting.
 *
 * Hard safety guarantees:
 * - NEVER clicks Submit / Apply / Next buttons.
 * - NEVER fills password, OTP, credit card, CVV, SSN/Aadhaar, or CAPTCHA inputs.
 * - NEVER fills a field the page hides (often a trap for bots), and never changes one that has a value.
 * - NEVER scrapes pages in the background or reads cookies/passwords.
 */
(function () {
  function labelTextFor(el) {
    const parts = [];
    if (el.id) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) parts.push(lbl.innerText || lbl.textContent || "");
      } catch {
        // Ignore invalid CSS selectors
      }
    }
    const parentLabel = el.closest("label");
    if (parentLabel) parts.push(parentLabel.innerText || parentLabel.textContent || "");
    const aria = el.getAttribute("aria-label") || "";
    const ariaBy = el.getAttribute("aria-labelledby");
    if (ariaBy) {
      ariaBy.split(/\s+/).forEach(id => {
        const node = document.getElementById(id);
        if (node) parts.push(node.innerText || node.textContent || "");
      });
    }
    parts.push(aria, el.getAttribute("placeholder") || "", el.getAttribute("name") || "", el.id || "", el.getAttribute("autocomplete") || "");
    return parts.join(" ").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function isBlockedField(el, hint) {
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image", "file", "password", "checkbox", "radio"].includes(type)) {
      return true;
    }
    if (el.disabled || el.readOnly) return true;
    // A site's own search, newsletter or job alert is not the application.
    if (type === "search" || el.closest("[role=search], header, footer, nav") || /\b(search|keywords?|newsletter|subscribe|job ?alerts?)\b/.test(hint)) return true;
    if (SENSITIVE.test(hint)) {
      return true;
    }
    return false;
  }

  function pickValue(hint, label, profile) {
    const fullName = (profile.fullName || "").trim();
    const nameParts = fullName ? fullName.split(/\s+/) : [];
    const firstName = profile.firstName || nameParts[0] || "";
    const lastName = profile.lastName || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "");

    const rules = [
      { key: "email", match: /\b(e-?mail|mail address)\b/, value: profile.email },
      { key: "phone", match: /\b(phone|mobile|tel|contact number|whatsapp number)\b/, value: profile.phone },
      { key: "firstName", match: /\b(first ?name|given ?name|fname)\b/, value: firstName },
      { key: "lastName", match: /\b(last ?name|surname|family ?name|lname)\b/, value: lastName },
      { key: "fullName", match: /^name\b|\b(full ?name|your name|candidate name)\b/, value: fullName },
      { key: "linkedin", match: /\blinkedin\b/, value: profile.linkedin },
      { key: "github", match: /\bgithub\b/, value: profile.github },
      { key: "portfolio", match: /\b(portfolio|website|personal site|blog)\b/, value: profile.portfolio },
      // "Will you relocate to this location?" is a question, not a place to type a city.
      { key: "city", only: !/\baddress\b/.test(hint) && label.length <= 45, match: /\b(current city|location|city|where are you based|residing)\b/, value: profile.city },
      { key: "currentRole", match: /\b(current title|current role|job title|headline|designation)\b/, value: profile.currentRole },
      { key: "yearsExperience", match: /\b(years of experience|total experience|work experience.*year|exp in years)\b/, value: profile.yearsExperience },
      { key: "expectedCtc", only: !/\bcurrent\b/.test(label), match: /\b(expected salary|expected ctc|desired salary|compensation expectation|salary expectation)\b/, value: profile.expectedCtc },
      { key: "noticePeriod", match: /\b(notice period|when can you start|availability to join)\b/, value: /\b(in|number of|no of) days\b/.test(hint) ? noticeDays(profile.noticePeriod) : profile.noticePeriod },
      { key: "coverLetter", match: /\b(cover letter|why do you want|why are you a good fit|additional information|message to hiring)\b/, value: profile.coverLetter },
    ];

    for (const rule of rules) {
      if (rule.only !== false && rule.match.test(hint) && rule.value && String(rule.value).trim()) {
        return { key: rule.key, value: String(rule.value).trim() };
      }
    }
    return null;
  }

  function setNativeValue(el, value) {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  const SENSITIVE = /\b(password|passwd|otp|one[- ]time|captcha|recaptcha|turnstile|cvv|card number|iban|aadhaar|aadhar|pan number|ssn|social security|passport)\b/;

  /** "Immediately" is 0 and "2 months" is 60 where the form asks for days. */
  function noticeDays(text) {
    const said = (text || "").toLowerCase();
    const n = Number(/\d+/.exec(said)?.[0]);
    if (/immediate/.test(said)) return "0";
    if (!n) return text;
    return String(/month/.test(said) ? n * 30 : /week/.test(said) ? n * 7 : n);
  }

  function isVisible(el) {
    // Some forms keep helper boxes that only their own code should fill.
    if (el.closest('[aria-hidden="true"]')) return false;
    // A file or choice input is often hidden behind a styled label, so its label counts too.
    return [el, ...(el.labels || [])].some(node => {
      const box = node.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && box.right > 0 && box.bottom + window.scrollY > 0 && getComputedStyle(node).visibility !== "hidden";
    });
  }

  /** A short name for a field, to show the person. Never its value. */
  function readableLabel(el) {
    const group = el.type === "radio" ? el.closest("fieldset,[role=radiogroup]") : null;
    const by = (el.getAttribute("aria-labelledby") || "").split(/\s+/).map(id => id && document.getElementById(id)?.textContent).filter(Boolean).join(" ");
    const own = el.labels?.[0]?.cloneNode(true);
    own?.querySelectorAll("select,option,textarea").forEach(node => node.remove());
    const text = group?.querySelector("legend")?.textContent || own?.textContent || by || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || "Unnamed field";
    return text.replace(/\*/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  }

  /** What is still empty, and why it was left: the person has to do these. */
  function leftForYou() {
    const left = [];
    const groups = new Set();
    for (const el of document.querySelectorAll("input, textarea, select")) {
      const type = (el.type || "").toLowerCase();
      if (["hidden", "submit", "button", "reset", "image", "search"].includes(type) || el.disabled || el.readOnly || !isVisible(el)) continue;
      let why = "unknown";
      if (type === "radio") {
        const name = el.name || readableLabel(el);
        if (groups.has(name)) continue;
        groups.add(name);
        if (el.name && document.querySelector(`input[type=radio][name="${CSS.escape(el.name)}"]:checked`)) continue;
        why = "choose";
      } else if (type === "checkbox") {
        if (el.checked) continue;
        why = "choose";
      } else {
        if ((el.value || "").trim()) continue;
        if (type === "file") why = "file";
        else if (type === "password" || SENSITIVE.test(labelTextFor(el))) why = "private";
        else if (el.tagName === "SELECT") why = "choose";
      }
      left.push({ label: readableLabel(el), why });
    }
    return left.slice(0, 40);
  }

  function runFill(profile) {
    const nodes = Array.from(document.querySelectorAll("input, textarea"));
    const filled = [];
    const seen = new Set();
    let fieldCount = 0;

    for (const el of nodes) {
      const hint = labelTextFor(el);
      if (isBlockedField(el, hint) || !isVisible(el)) continue;
      if ((el.value || "").trim().length > 0) continue; // Never overwrite what the user typed
      const match = pickValue(hint, readableLabel(el), profile);
      if (!match) continue;
      if (el.tagName === "INPUT" && match.key === "coverLetter") continue;

      setNativeValue(el, match.value);
      fieldCount += 1;
      const prevBorder = el.style.outline;
      el.style.outline = "2px solid #0B7F50";
      el.style.outlineOffset = "1px";
      setTimeout(() => { el.style.outline = prevBorder; }, 3500);

      if (!seen.has(match.key)) {
        seen.add(match.key);
        filled.push(match.key);
      }
    }

    return {
      filledCount: filled.length,
      fieldCount,
      left: leftForYou(),
      filledFields: filled,
      pageTitle: document.title || "",
      pageUrl: location.href,
    };
  }

  window.__hexacvRunFill = runFill;
})();
