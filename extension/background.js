// Minimal MV3 service worker — keeps no background polling or tracking.
chrome.runtime.onInstalled.addListener(() => {
  // No-op: profile stays strictly in chrome.storage.local under user control.
});
