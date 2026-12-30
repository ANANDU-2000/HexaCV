const KEY = "hexacvProfile";
const DEFAULT_APP_URL = "https://hexacv.online";

const form = document.getElementById("profileForm");
const statusEl = document.getElementById("status");
const fillBtn = document.getElementById("fillBtn");
const saveJobBtn = document.getElementById("saveJobBtn");

const FIELDS = [
  "fullName",
  "email",
  "phone",
  "city",
  "yearsExperience",
  "expectedCtc",
  "noticePeriod",
  "currentRole",
  "linkedin",
  "portfolio",
  "coverLetter",
  "appUrl",
];

function setStatus(msg, tone = "") {
  statusEl.textContent = msg;
  statusEl.className = `status ${tone}`.trim();
}

function readForm() {
  const out = {};
  for (const name of FIELDS) {
    out[name] = (form.elements[name]?.value || "").trim();
  }
  return out;
}

async function loadProfile() {
  const data = await chrome.storage.local.get(KEY);
  const profile = data[KEY] || { appUrl: DEFAULT_APP_URL };
  for (const name of FIELDS) {
    if (form.elements[name] && profile[name]) form.elements[name].value = profile[name];
  }
  if (!form.elements.appUrl.value) form.elements.appUrl.value = DEFAULT_APP_URL;
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  const profile = readForm();
  await chrome.storage.local.set({ [KEY]: profile });
  setStatus("Saved locally on this device.", "ok");
});

fillBtn.addEventListener("click", async () => {
  const profile = readForm();
  await chrome.storage.local.set({ [KEY]: profile });
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || /^chrome:|^edge:|^about:/i.test(tab.url || "")) {
      setStatus("Open a job application page first.", "err");
      return;
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: prof => window.__hexacvRunFill?.(prof),
      args: [profile],
    });
    if (!result || !result.filledCount) {
      setStatus("No empty matching fields found on this page.", "");
      return;
    }
    setStatus(`Filled ${result.filledCount} field(s): ${result.filledFields.join(", ")}. Review before submitting.`, "ok");
  } catch (err) {
    setStatus(`Could not fill this page: ${err?.message || "blocked by browser"}`, "err");
  }
});

saveJobBtn.addEventListener("click", async () => {
  const profile = readForm();
  const appBase = (profile.appUrl || DEFAULT_APP_URL).replace(/\/$/, "");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const target = new URL(`${appBase}/apply/new`);
  if (tab?.url && /^https?:\/\//i.test(tab.url)) target.searchParams.set("url", tab.url);
  if (tab?.title) target.searchParams.set("title", tab.title.slice(0, 120));
  chrome.tabs.create({ url: target.toString() });
});

loadProfile();
