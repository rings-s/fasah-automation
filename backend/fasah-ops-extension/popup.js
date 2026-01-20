const rtlLangs = new Set(["ar", "he", "fa", "ur"]);
const uiLang = (chrome.i18n && chrome.i18n.getUILanguage) ? chrome.i18n.getUILanguage() : "en";
document.documentElement.lang = uiLang;
document.documentElement.dir = rtlLangs.has(uiLang.split("-")[0]) ? "rtl" : "ltr";

function t(key, substitutions) {
  const message = chrome.i18n ? chrome.i18n.getMessage(key, substitutions) : "";
  return message || key;
}

function applyI18n() {
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    const message = t(key);
    if (message) el.textContent = message;
  });
  document.querySelectorAll("[data-i18n-html]").forEach(el => {
    const key = el.getAttribute("data-i18n-html");
    const message = t(key);
    if (message) el.innerHTML = message;
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.getAttribute("data-i18n-placeholder");
    const message = t(key);
    if (message) el.setAttribute("placeholder", message);
  });
}

applyI18n();

const els = {
  baseUrl: document.getElementById("baseUrl"),
  apiKey: document.getElementById("apiKey"),
  rateMs: document.getElementById("rateMs"),
  continuous: document.getElementById("continuous"),
  save: document.getElementById("save"),
  ping: document.getElementById("ping"),
  run: document.getElementById("run"),
  stop: document.getElementById("stop"),
  out: document.getElementById("out"),
};

let running = false;

function show(obj) {
  els.out.textContent = JSON.stringify(obj, null, 2);
}

async function loadSettings() {
  const s = await chrome.storage.local.get(["baseUrl", "apiKey", "rateMs", "continuous"]);
  els.baseUrl.value = s.baseUrl || "http://127.0.0.1:8000";
  els.apiKey.value = s.apiKey || "";
  els.rateMs.value = String(s.rateMs ?? 1200);
  els.continuous.checked = Boolean(s.continuous);
}

async function saveSettings() {
  const baseUrl = els.baseUrl.value.trim().replace(/\/+$/, "");
  const apiKey = els.apiKey.value.trim();
  const rateMs = Math.max(200, parseInt(els.rateMs.value || "1200", 10));
  const continuous = Boolean(els.continuous.checked);
  await chrome.storage.local.set({ baseUrl, apiKey, rateMs, continuous });

  show({
    ok: true,
    saved: {
      baseUrl,
      apiKeyMasked: apiKey ? apiKey.slice(0, 6) + "…" + apiKey.slice(-6) : "",
      rateMs,
      continuous
    }
  });
}

async function apiGet(path) {
  const { baseUrl, apiKey } = await chrome.storage.local.get(["baseUrl", "apiKey"]);
  if (!baseUrl || !apiKey) throw new Error(t("errorMissingSettings"));

  const res = await fetch(`${baseUrl}${path}`, {
    method: "GET",
    credentials: "include",
    headers: { "X-APP-KEY": apiKey }
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function apiPost(path, bodyObj) {
  const { baseUrl, apiKey } = await chrome.storage.local.get(["baseUrl", "apiKey"]);
  if (!baseUrl || !apiKey) throw new Error(t("errorMissingSettings"));

  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "X-APP-KEY": apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(bodyObj || {})
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function getFasahTabId() {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const tab = tabs.find(t => (t.url || "").startsWith("https://oga.fasah.sa/"));
  if (!tab) throw new Error(t("errorOpenFasahTab"));
  return tab.id;
}

async function runOneOnFasah(tabId, appointment, rateMs) {
  const runnerNotLoadedMsg = t("errorRunnerNotLoaded");
  const injected = await chrome.scripting.executeScript({
    target: { tabId },
    func: async (appt, rate, notLoadedMsg) => {
      if (!window.__FASAH_RUNNER__) throw new Error(notLoadedMsg);
      return await window.__FASAH_RUNNER__.runOne(appt, { rateMs: rate });
    },
    args: [appointment, rateMs, runnerNotLoadedMsg]
  });

  return injected?.[0]?.result || { ok: false, error: t("errorNoResult") };
}

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function ping() {
  const data = await apiGet("/api/appointments/next/");
  show({ ok: true, ping: data.ok, hasAppointment: !!data.appointment });
}

async function runQueue() {
  running = true;
  show({ ok: true, status: t("statusRunning") });

  const tabId = await getFasahTabId();
  const { rateMs, continuous } = await chrome.storage.local.get(["rateMs", "continuous"]);
  const rate = Math.max(200, parseInt(rateMs ?? 1200, 10));
  const keepPolling = Boolean(continuous);

  while (running) {
    // 1) fetch next pending
    let next;
    try {
      next = await apiGet("/api/appointments/next/");
    } catch (e) {
      show({ ok: false, step: "fetch_next", error: e.message });
      await sleep(rate);
      continue;
    }

    if (!next.appointment) {
      if (keepPolling) {
        show({ ok: true, status: t("statusIdle"), message: t("messageNoPending") });
        await sleep(rate);
        continue;
      }

      show({ ok: true, status: t("statusDone"), message: t("messageNoPending") });
      running = false;
      break;
    }

    const appt = next.appointment;
    show({ ok: true, status: t("statusProcessing"), appointment: appt });

    // 2) run automation on Fasah
    let result;
    try {
      result = await runOneOnFasah(tabId, appt, rate);
    } catch (e) {
      result = { ok: false, error: t("errorScripting", [e.message]) };
    }

    // 3) report result back to Django
    try {
      if (result.ok) {
        await apiPost(`/api/appointments/${appt.id}/sent/`, {});
        show({ ok: true, status: t("statusSent"), appointmentId: appt.id, proof: result.proof || null });
      } else {
        await apiPost(`/api/appointments/${appt.id}/failed/`, { error: result.error || t("errorUnknownFailure") });
        show({ ok: false, status: t("statusFailed"), appointmentId: appt.id, error: result.error });
      }
    } catch (e) {
      show({ ok: false, step: "mark_status", appointmentId: appt.id, error: e.message });
    }

    // 4) rate limit
    await sleep(rate);
  }
}

els.save.addEventListener("click", () => saveSettings().catch(e => show({ ok: false, error: e.message })));
els.ping.addEventListener("click", () => ping().catch(e => show({ ok: false, error: e.message })));
els.run.addEventListener("click", () => runQueue().catch(e => show({ ok: false, error: e.message })));
els.stop.addEventListener("click", () => { running = false; show({ ok: true, status: t("statusStopped") }); });

loadSettings();
