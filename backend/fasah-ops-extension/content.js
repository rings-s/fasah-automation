(() => {
  if (!location.host.includes("fasah.sa")) return;

  // =========================================================
  // Utilities
  // =========================================================
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const norm = (s) =>
    (s || "")
      .toString()
      .replace(/\s+/g, " ")
      .replace(/\*/g, "")
      .trim()
      .toLowerCase();

  function isVisible(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const st = getComputedStyle(el);
    return st.visibility !== "hidden" && st.display !== "none" && st.opacity !== "0";
  }

  async function waitFor(fn, timeoutMs = 25000, step = "waitFor") {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const v = fn();
        if (v) return v;
      } catch (_) {}
      await sleep(300);
    }
    throw new Error(`${step}: timeout after ${timeoutMs}ms`);
  }

  // =========================================================
  // Overlay (UX feedback)
  // =========================================================
  const overlayId = "__fasah_runner_overlay__";
  function ensureOverlay() {
    let el = document.getElementById(overlayId);
    if (el) return el;

    el = document.createElement("div");
    el.id = overlayId;
    el.style.cssText = `
      position: fixed;
      bottom: 16px;
      left: 16px;
      z-index: 999999;
      width: 360px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial;
      border: 1px solid rgba(0,0,0,0.15);
      background: rgba(255,255,255,0.95);
      backdrop-filter: blur(8px);
      border-radius: 14px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.15);
      overflow: hidden;
    `;

    el.innerHTML = `
      <div style="padding:10px 12px; font-weight:700; font-size:13px; border-bottom:1px solid rgba(0,0,0,0.08); display:flex; align-items:center; justify-content:space-between;">
        <span>Fasah Runner</span>
        <button id="__fasah_runner_stop_btn__" style="border:0; background:#111; color:#fff; padding:6px 10px; border-radius:10px; cursor:pointer; font-size:12px;">Stop</button>
      </div>
      <div style="padding:10px 12px;">
        <div id="__fasah_runner_status__" style="font-size:12px; color:#111;">Ready</div>
        <div id="__fasah_runner_detail__" style="margin-top:6px; font-size:12px; color:#444;"></div>
        <div style="margin-top:10px; height:8px; background:rgba(0,0,0,0.06); border-radius:999px; overflow:hidden;">
          <div id="__fasah_runner_bar__" style="height:100%; width:0%; background:#111;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(el);

    el.querySelector("#__fasah_runner_stop_btn__").addEventListener("click", () => {
      window.__FASAH_RUNNER__?.stop();
    });

    return el;
  }

  function overlayUpdate({ status, detail, progress }) {
    const el = ensureOverlay();
    const s = el.querySelector("#__fasah_runner_status__");
    const d = el.querySelector("#__fasah_runner_detail__");
    const b = el.querySelector("#__fasah_runner_bar__");
    if (s) s.textContent = status ?? "";
    if (d) d.textContent = detail ?? "";
    if (b) b.style.width = `${Math.max(0, Math.min(100, progress ?? 0))}%`;
  }

  // =========================================================
  // Click helpers (English/Arabic tolerant)
  // =========================================================
  function findClickableByTexts(selectors, texts) {
    const wanted = texts.map(norm);
    const els = [...document.querySelectorAll(selectors)].filter(isVisible);

    return (
      els.find((e) => wanted.includes(norm(e.innerText))) ||
      els.find((e) => wanted.some((t) => norm(e.innerText).includes(t)))
    );
  }

  function clickByTexts(selectors, texts, stepName) {
    const el = findClickableByTexts(selectors, texts);
    if (!el) throw new Error(`${stepName}: button/link not found (${texts.join(" / ")})`);
    el.click();
    return el;
  }

  // =========================================================
  // Guard: ensure we are logged in
  // =========================================================
  function isLoginScreen() {
    const body = norm(document.body.innerText);
    return body.includes("تسجيل الدخول") || body.includes("login") || body.includes("اسم المستخدم");
  }

  // =========================================================
  // Navigation
  // =========================================================
  async function goToCreateAppointment(rateMs) {
    overlayUpdate({ status: "Navigate", detail: "Going to Create New Appointment…", progress: 5 });

    if (isLoginScreen()) throw new Error("Not logged in. Please login to Fasah first.");

    if (
      norm(document.body.innerText).includes(norm("Create New Appointment")) ||
      norm(document.body.innerText).includes(norm("حجز موعد شاحنة جديد"))
    ) {
      return true;
    }

    clickByTexts("a, button, div", ["Truck Appointments", "مواعيد الشاحنات"], "navigate.truck_appointments");
    await sleep(rateMs);

    clickByTexts("a, button, div, span", ["Land Ports", "المنافذ البرية"], "navigate.land_ports");
    await sleep(rateMs);

    clickByTexts("button, a, div", ["Create New Appointment", "حجز موعد شاحنة جديد"], "navigate.create_new_appointment");
    await sleep(rateMs);

    await waitFor(() => document.querySelector(".wizard") || document.querySelector(".wizard-tab-content-slot"), 25000, "navigate.wait_wizard");
    return true;
  }

  // =========================================================
  // Wizard / Tab detection
  // =========================================================
  function activeWizardStepText() {
    const step = document.querySelector(".wizard-step.active");
    return step ? norm(step.innerText) : "";
  }

  async function waitForTab(tabHints, rateMs, timeout = 25000) {
    return waitFor(() => {
      const t = activeWizardStepText();
      if (!t) return false;
      return tabHints.map(norm).some((h) => t.includes(h));
    }, timeout, `waitForTab(${tabHints.join(",")})`).then(async () => {
      await sleep(rateMs);
      return true;
    });
  }

  // =========================================================
  // Field helpers
  // =========================================================
  function setInputValue(el, value) {
    if (!el) throw new Error("setInputValue: input missing");
    el.focus();
    el.value = value ?? "";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function findDeclarationInput() {
    return document.querySelector('input[name="broker:create_appointment:decleration_number"]');
  }

  function toList(v) {
    if (Array.isArray(v)) return v.filter(Boolean);
    return v ? [v] : [];
  }

  function findDropdownTriggers() {
    return [...document.querySelectorAll('[role="combobox"], .v-select, .dropdown, .p-dropdown, .ng-select, .ant-select, select')]
      .filter(isVisible);
  }

  function findContainerByLabelHints(labelHints) {
    if (!labelHints.length) return null;

    const labelEls = [
      ...document.querySelectorAll("label, [aria-label], [title], [data-label], [data-title]")
    ]
      .filter(isVisible)
      .filter((el) => {
        const raw = el.tagName === "LABEL"
          ? el.innerText
          : (el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("data-label") || el.getAttribute("data-title") || "");
        const text = norm(raw);
        return labelHints.some((h) => text.includes(h));
      });

    for (const labelEl of labelEls) {
      const container =
        labelEl.closest("div, section, fieldset, .form-group, .form-field, .field") || labelEl.parentElement;
      if (!container) continue;
      if (container.querySelector('[role="combobox"], [role="listbox"], input, select, .dropdown, .v-select, .p-dropdown, .ng-select, .ant-select')) {
        return container;
      }
    }

    const candidates = [...document.querySelectorAll("div, section, fieldset, label")]
      .filter(isVisible)
      .filter((e) => labelHints.some((h) => norm(e.innerText).includes(h)))
      .slice(0, 10);

    return (
      candidates.find((c) => c.querySelector('[role="combobox"], [role="listbox"], input, select, .dropdown, .v-select, .p-dropdown, .ng-select, .ant-select')) ||
      candidates[0] ||
      null
    );
  }

  async function selectFromCustomDropdown({ labelText, optionText, rateMs, fieldIndex }) {
    const labelHints = toList(labelText).map(norm).filter(Boolean);
    const optN = norm(optionText);

    let container = findContainerByLabelHints(labelHints);

    if (!container && Number.isInteger(fieldIndex)) {
      const triggers = findDropdownTriggers();
      const fallback = triggers[fieldIndex];
      if (fallback) {
        container = fallback.closest("div, section, fieldset, .form-group, .form-field, .field") || fallback;
      }
    }

    if (!container) throw new Error(`dropdown: label container not found: ${labelText}`);

    const trigger =
      container.querySelector('[role="combobox"]') ||
      container.querySelector(".v-select") ||
      container.querySelector(".dropdown") ||
      container.querySelector(".p-dropdown") ||
      container.querySelector(".ng-select") ||
      container.querySelector(".ant-select") ||
      container.querySelector("select") ||
      container.querySelector("input") ||
      container;

    trigger.click();
    await sleep(rateMs);

    const panel = await waitFor(() => {
      const panels = [
        ...document.querySelectorAll('[role="listbox"]'),
        ...document.querySelectorAll(".dropdown-menu, .v-select-list, .p-dropdown-panel, .menu, .select-menu, .ng-dropdown-panel, .ant-select-dropdown")
      ].filter(isVisible);
      return panels[0] || null;
    }, 8000, `dropdown.wait_panel(${labelText})`);

    const optionEl = [...panel.querySelectorAll("[role='option'], li, div, span, button")]
      .filter(isVisible)
      .find((e) => norm(e.innerText) === optN || norm(e.innerText).includes(optN));

    if (!optionEl) {
      const globalOpt = [...document.querySelectorAll("[role='option'], li, div, span, button")]
        .filter(isVisible)
        .find((e) => norm(e.innerText) === optN || norm(e.innerText).includes(optN));
      if (!globalOpt) throw new Error(`dropdown: option not found "${optionText}" for "${labelText}"`);
      globalOpt.click();
      await sleep(rateMs);
      return true;
    }

    optionEl.click();
    await sleep(rateMs);
    return true;
  }

  // =========================================================
  // Success detection
  // =========================================================
  function detectReferenceNumber() {
    const t = document.body.innerText || "";
    const m = t.match(/\bTAS\d{10,}\b/);
    return m ? m[0] : null;
  }

  async function waitForSuccess({ rateMs }) {
    overlayUpdate({ status: "Verify", detail: "Waiting for success confirmation…", progress: 90 });

    const success = await waitFor(() => {
      const body = norm(document.body.innerText);

      const ref = detectReferenceNumber();
      if (ref) return { ok: true, proof: { type: "reference", ref } };

      const successWords = ["success", "successfully", "submitted", "تم", "تم بنجاح", "تم تقديم", "نجاح"].map(norm);
      if (successWords.some((w) => body.includes(w))) {
        return { ok: true, proof: { type: "message" } };
      }

      const wizard = document.querySelector(".wizard");
      if (!wizard || !isVisible(wizard)) {
        return { ok: true, proof: { type: "wizard_gone", url: location.href } };
      }

      return false;
    }, 25000, "successDetection");

    await sleep(rateMs);
    return success;
  }

  // =========================================================
  // Retry wrapper
  // =========================================================
  async function withRetries(fn, { retries = 2, rateMs = 1200, step = "step" }) {
    let lastErr = null;
    for (let i = 0; i <= retries; i++) {
      if (window.__FASAH_RUNNER__?.shouldStop) throw new Error("Stopped by user");
      try {
        return await fn(i);
      } catch (e) {
        lastErr = e;
        overlayUpdate({
          status: "Retry",
          detail: `${step} failed: ${e.message} (try ${i + 1}/${retries + 1})`,
          progress: 10
        });
        await sleep(rateMs + i * 700);
        window.scrollTo(0, 0);
      }
    }
    throw lastErr || new Error(`${step}: failed`);
  }

  // =========================================================
  // Steps (Tab 1 / Tab 2)
  // =========================================================
  async function fillTab1(appt, rateMs) {
    overlayUpdate({ status: "Fill", detail: "Tab 1: Port Information", progress: 25 });

    await waitForTab(["Appointment Datails", "Port Information", "تفاصيل الموعد", "معلومات المنفذ"], rateMs, 25000);

    if (appt.purpose_text) {
      await selectFromCustomDropdown({
        labelText: ["Purpose", "الغرض", "سبب الموعد", "نوع الغرض"],
        optionText: appt.purpose_text,
        rateMs,
        fieldIndex: 0
      });
    }

    if (appt.transit_type_text) {
      await selectFromCustomDropdown({
        labelText: ["Transit Appointment Type", "نوع موعد العبور", "نوع العبور", "نوع الموعد"],
        optionText: appt.transit_type_text,
        rateMs,
        fieldIndex: 1
      });
    }

    if (appt.arrival_port_text) {
      await selectFromCustomDropdown({
        labelText: ["Arrival Port", "ميناء الوصول", "منفذ الوصول", "المنفذ"],
        optionText: appt.arrival_port_text,
        rateMs,
        fieldIndex: 2
      });
    }

    const decl = await waitFor(() => findDeclarationInput(), 12000, "tab1.declarationInput");
    setInputValue(decl, appt.declaration_number || "");

    clickByTexts("button", ["Next", "التالي"], "tab1.next");
    await sleep(rateMs);
  }

  async function fillTab2(rateMs) {
    overlayUpdate({ status: "Fill", detail: "Tab 2: Carrier & Shipment", progress: 55 });

    await waitForTab(["Carrier", "Shipment", "Carrier and Shipment", "معلومات الناقل", "معلومات الشحنة"], rateMs, 25000);

    const textInputs = [...document.querySelectorAll("input.form-control")]
      .filter(isVisible)
      .filter((i) => (i.type || "").toLowerCase() === "text");

    if (textInputs.length >= 1) setInputValue(textInputs[0], "AUTO-CARRIER");
    await sleep(rateMs);

    if (textInputs.length >= 2) setInputValue(textInputs[1], "AUTO-SHIPMENT");
    await sleep(rateMs);

    const cb = [...document.querySelectorAll('input[type="checkbox"]')].find(isVisible);
    if (cb && !cb.checked) cb.click();
    await sleep(rateMs);

    // Add at least 1 item if the UI has an Add button
    const addBtn = findClickableByTexts("button, a, div", ["Add", "Add Item", "إضافة", "إضافة عنصر", "+"]);
    if (addBtn) {
      addBtn.click();
      await sleep(rateMs);
    }

    // If a native select appears, pick first valid option
    const nativeSelect = [...document.querySelectorAll("select.form-control, select")].filter(isVisible)[0];
    if (nativeSelect) {
      const options = [...nativeSelect.options].filter((o) => norm(o.value) !== "" && norm(o.text) !== "");
      if (options.length) {
        nativeSelect.value = options[0].value;
        nativeSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      await sleep(rateMs);
    }

    clickByTexts("button", ["Submit", "تقديم الطلب", "Finish", "إرسال"], "tab2.submit");
    await sleep(rateMs);
  }

  // =========================================================
  // Public runner
  // =========================================================
  window.__FASAH_RUNNER__ = {
    shouldStop: false,

    stop() {
      this.shouldStop = true;
      overlayUpdate({ status: "Stopped", detail: "Stopped by user.", progress: 0 });
    },

    async runOne(appointment, { rateMs = 1200 } = {}) {
      this.shouldStop = false;
      ensureOverlay();

      try {
        overlayUpdate({ status: "Start", detail: `Appointment #${appointment?.id ?? "?"}`, progress: 1 });

        if (isLoginScreen()) {
          throw new Error("Login screen detected. Please login to Fasah first.");
        }

        const result = await withRetries(async () => {
          await goToCreateAppointment(rateMs);

          await waitFor(() => document.querySelector(".wizard") || document.querySelector(".wizard-tab-content-slot"), 20000, "wizard.present");

          await fillTab1(appointment, rateMs);
          await fillTab2(rateMs);

          const ok = await waitForSuccess({ rateMs });
          return ok;
        }, { retries: 2, rateMs, step: "runOne" });

        overlayUpdate({ status: "Success", detail: "Appointment submitted successfully.", progress: 100 });
        return { ok: true, proof: result.proof || null };

      } catch (e) {
        overlayUpdate({ status: "Failed", detail: e.message, progress: 0 });
        return { ok: false, error: e.message };
      }
    }
  };
})();
