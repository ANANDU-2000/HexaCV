/**
 * HexaCV Co-Pilot — deterministic, human-in-the-loop form autofill.
 * Runs ONLY when the user explicitly clicks "Fill form on this page" via activeTab + scripting.
 *
 * Hard safety guarantees:
 * - NEVER clicks Submit / Apply / Next buttons.
 * - NEVER fills password, OTP, credit card, CVV, SSN/Aadhaar, or CAPTCHA inputs.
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
    if (/\b(password|passwd|otp|one[- ]time|captcha|recaptcha|turnstile|cvv|card number|iban|aadhaar|aadhar|pan number|ssn|social security|passport)\b/.test(hint)) {
      return true;
    }
    return false;
  }

  function pickValue(hint, profile) {
    const fullName = (profile.fullName || "").trim();
    const nameParts = fullName ? fullName.split(/\s+/) : [];
    const firstName = profile.firstName || nameParts[0] || "";
    const lastName = profile.lastName || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "");

    const rules = [
      { key: "email", match: /\b(e-?mail|mail address)\b/, value: profile.email },
      { key: "phone", match: /\b(phone|mobile|tel|contact number|whatsapp number)\b/, value: profile.phone },
      { key: "firstName", match: /\b(first ?name|given ?name|fname)\b/, value: firstName },
      { key: "lastName", match: /\b(last ?name|surname|family ?name|lname)\b/, value: lastName },
      { key: "fullName", match: /\b(full ?name|your name|candidate name)\b/, value: fullName },
      { key: "linkedin", match: /\blinkedin\b/, value: profile.linkedin },
      { key: "github", match: /\bgithub\b/, value: profile.github },
      { key: "portfolio", match: /\b(portfolio|website|personal site|blog)\b/, value: profile.portfolio },
      { key: "city", match: /\b(current city|location|city|where are you based|residing)\b/, value: profile.city },
      { key: "currentRole", match: /\b(current title|current role|job title|headline|designation)\b/, value: profile.currentRole },
      { key: "yearsExperience", match: /\b(years of experience|total experience|work experience.*year|exp in years)\b/, value: profile.yearsExperience },
      { key: "expectedCtc", match: /\b(expected salary|expected ctc|desired salary|compensation expectation|salary expectation)\b/, value: profile.expectedCtc },
      { key: "noticePeriod", match: /\b(notice period|when can you start|availability to join)\b/, value: profile.noticePeriod },
      { key: "coverLetter", match: /\b(cover letter|why do you want|why are you a good fit|additional information|message to hiring)\b/, value: profile.coverLetter },
    ];

    for (const rule of rules) {
      if (rule.match.test(hint) && rule.value && String(rule.value).trim()) {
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

  function runFill(profile) {
    const nodes = Array.from(document.querySelectorAll("input, textarea"));
    const filled = [];
    const seen = new Set();

    for (const el of nodes) {
      const hint = labelTextFor(el);
      if (isBlockedField(el, hint)) continue;
      if ((el.value || "").trim().length > 0) continue; // Never overwrite what the user typed
      const match = pickValue(hint, profile);
      if (!match) continue;
      if (el.tagName === "INPUT" && match.key === "coverLetter") continue;

      setNativeValue(el, match.value);
      const prevBorder = el.style.outline;
      el.style.outline = "2px solid #0066CC";
      el.style.outlineOffset = "1px";
      setTimeout(() => { el.style.outline = prevBorder; }, 3500);

      if (!seen.has(match.key)) {
        seen.add(match.key);
        filled.push(match.key);
      }
    }

    return {
      filledCount: filled.length,
      filledFields: filled,
      pageTitle: document.title || "",
      pageUrl: location.href,
    };
  }

  window.__hexacvRunFill = runFill;
})();
