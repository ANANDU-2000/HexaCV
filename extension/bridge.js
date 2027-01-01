/** Runs on HexaCV only. Takes the list of jobs from the page, and tells the page what was submitted. */
(() => {
  const say = message => window.postMessage({ from: "hexacv-extension", ...message }, location.origin);
  const ask = message => chrome.runtime.sendMessage(message).catch(() => null);
  const report = async () => {
    const state = await ask({ type: "state" });
    if (state) say({ type: "state", version: chrome.runtime.getManifest().version, ...state });
  };
  window.addEventListener("message", event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.from !== "hexacv") return;
    const { type, kit, id } = event.data;
    if (type === "hello") void report();
    if (type === "start") void ask({ type: "start", kit }).then(report);
    if (type === "recorded") void ask({ type: "recorded", id });
  });
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === "changed") void report();
  });
  void report();
})();
