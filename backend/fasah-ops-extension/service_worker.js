const API_BASE = "http://localhost:8000";

async function fetchPending() {
  const response = await fetch(`${API_BASE}/pending?limit=50`);
  if (!response.ok) {
    throw new Error(`Pending fetch failed: ${response.status}`);
  }
  return response.json();
}

async function sendToActiveTab(payload) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active tab found");
  }
  await chrome.tabs.sendMessage(tab.id, payload);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "START") {
    return;
  }

  (async () => {
    const records = await fetchPending();
    await sendToActiveTab({ type: "PROCESS_RECORDS", records });
    sendResponse({ ok: true, count: records.length });
  })().catch((error) => {
    sendResponse({ ok: false, error: error.message });
  });

  return true;
});
