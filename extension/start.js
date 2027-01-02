/** Asks once to work on company pages, and shows how the line ended. */
const $ = id => document.getElementById(id);
const jobs = n => `${n} ${n === 1 ? "job" : "jobs"}`;

(async () => {
  const state = await chrome.runtime.sendMessage({ type: "state" });
  if (state?.over) {
    $("title").textContent = state.done ? `${jobs(state.done)} applied.` : "That's the end of the list.";
    $("note").textContent = `You went through ${jobs(state.count)}. HexaCV keeps them under your applications.`;
    return;
  }
  if (!state?.waiting) {
    $("note").textContent = "Press Start on HexaCV to begin.";
    return;
  }
  $("title").textContent = `${jobs(state.count)} ready.`;
  $("note").textContent = "Your browser asks once if HexaCV may work on company pages.";
  $("points").hidden = false;
  $("go").hidden = false;
  $("go").addEventListener("click", async () => {
    const ok = await chrome.permissions.request({ origins: ["https://*/*"] });
    if (!ok) {
      $("note").textContent = "HexaCV can't fill the forms without this. Nothing was opened.";
      return;
    }
    await chrome.runtime.sendMessage({ type: "begin" });
    window.close();
  });
})();
