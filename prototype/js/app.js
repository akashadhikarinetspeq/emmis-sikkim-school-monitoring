/* ============================================================================
   EMMIS SMM Prototype v2 — Online-Only Phase 1
   • Real-viewport PC / Tablet / Mobile × Portrait / Landscape iframe switcher
   • Cluster-Only Visit Schedule Maker
   • Academic Year-Wise Viewing (2026-27 Current, 2025-26 & 2024-25 Read-Only Archive)
   • No offline mode in this phase
   ============================================================================ */

(function () {
  "use strict";

  const DATA = window.EMMIS_DATA;
  const STORAGE_KEY = "emmis_smm_prototype_v2";
  const URL_PARAMS = new URLSearchParams(window.location.search);
  const IS_EMBEDDED = URL_PARAMS.get("embedded") === "1";

  const DEVICE_DIMS = {
    tablet: { portrait: { w: 768, h: 1024 }, landscape: { w: 1024, h: 768 } },
    mobile: { portrait: { w: 390, h: 844 }, landscape: { w: 844, h: 390 } }
  };

  // --------------------------------------------------------------------------
  // Helpers
  // --------------------------------------------------------------------------
  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const byId = (id) => document.getElementById(id);

  function defaultState() {
    return {
      session: null,
      selectedYear: "2026-27",
      previewDevice: "pc",       // pc | tablet | mobile
      previewOrientation: "portrait", // portrait | landscape
      activeView: "dashboard",
      activeVisitId: "VIS-2627-0101",
      activeWizardStep: 0,
      config: {
        academicSession: "2026-27",
        minVisitsPerSchool: 3,
        startDate: "2026-03-01",
        endDate: "2027-02-28",
        gpsRadiusM: 200,
        academicWeeks: 40
      },
      schools: structuredClone(DATA.SCHOOLS),
      visits: structuredClone(DATA.INITIAL_VISITS),
      atts: structuredClone(DATA.INITIAL_ATTS),
      dynamicFields: structuredClone(DATA.INITIAL_DYNAMIC_FIELDS),
      permissions: structuredClone(DATA.INITIAL_PERMISSIONS),
      srsNotes: structuredClone(DATA.SRS_QUESTIONS),
      auditLog: [
        { time: "2026-12-21 10:12 AM", actor: "Shri R. Subba (CRCC)", action: "Checked in at GPS Dentam Bazar (22m from registered GIS pin)" },
        { time: "2026-12-14 04:20 PM", actor: "Smt. T. Wangchuk (CRCC)", action: "Submitted visit for JHS Sichey (Status: RED)" },
        { time: "2026-12-08 03:40 PM", actor: "Smt. T. Wangchuk (CRCC)", action: "Submitted visit for PM SHRI Sir Tashi Namgyal GSSS (Status: GREEN)" }
      ],
      selectedLoginRole: "hq",
      selectedAtrId: null,
      schoolFilter: { mgmt: "all", category: "all", search: "", traffic: "all" },
      visitFilter: { status: "all", search: "" },
      attFilter: { status: "all", type: "all" }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.selectedYear) parsed.selectedYear = "2026-27";
        if (!parsed.previewDevice) parsed.previewDevice = "pc";
        if (!parsed.previewOrientation) parsed.previewOrientation = "portrait";
        return parsed;
      }
    } catch (_) {}
    return defaultState();
  }

  let state = loadState();
  let charts = [];

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function nowLabel() {
    return new Date().toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: true
    });
  }

  function showToast(msg, variant = "primary") {
    const stack = byId("toastStack");
    const el = document.createElement("div");
    el.className = `toast align-items-center text-bg-${variant} border-0 show mb-2`;
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="d-flex"><div class="toast-body small">${esc(msg)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Close"></button></div>`;
    el.querySelector("button").onclick = () => el.remove();
    stack.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function destroyCharts() {
    charts.forEach((c) => { try { c.destroy(); } catch (_) {} });
    charts = [];
  }

  // Academic Year helpers
  function getCurrentYearObj() {
    return DATA.ACADEMIC_YEARS.find((y) => y.id === state.selectedYear) || DATA.ACADEMIC_YEARS[0];
  }
  function isArchiveYear() {
    return !getCurrentYearObj().isCurrent;
  }

  // Master lookup helpers
  const getDistrict = (id) => DATA.DISTRICTS.find((d) => d.id === Number(id));
  const getBlock = (id) => DATA.BLOCKS.find((b) => b.id === Number(id));
  const getCRC = (code) => DATA.CRCS.find((c) => c.code === code);
  const getSchool = (code) => state.schools.find((s) => s.code === code);
  const getVisit = (id) => state.visits.find((v) => v.id === id);

  // Per-year derived school stats (so switching academic year genuinely changes everything!)
  function schoolStatsForYear(schoolCode, yearId = state.selectedYear) {
    const vs = state.visits.filter((v) => v.schoolCode === schoolCode && v.session === yearId);
    const submitted = vs.filter((v) => v.status === "Submitted");
    const latestWithTL = [...vs].filter((v) => v.trafficLight).sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)))[0];
    return {
      visitsCount: vs.length,
      submittedCount: submitted.length,
      trafficLight: latestWithTL ? latestWithTL.trafficLight : null,
      lastVisitDate: latestWithTL ? latestWithTL.scheduledDate : null
    };
  }

  // Live Permission Matrix check
  function can(moduleKey, action = "view") {
    if (!state.session) return false;
    const rolePerms = state.permissions[state.session.role] || {};
    const list = rolePerms[moduleKey] || [];
    if (action === "view") return list.length > 0;
    return list.includes(action);
  }

  // Scope filtering — every stakeholder sees ONLY their authorized jurisdiction & selected Academic Year!
  function scopedSchools() {
    const s = state.session;
    if (!s) return [];
    if (s.role === "hq" || s.role === "admin") return state.schools;
    if (s.role === "district") return state.schools.filter((x) => x.districtId === Number(s.districtId));
    if (s.role === "block") return state.schools.filter((x) => x.blockId === Number(s.blockId));
    if (s.role === "crc") return state.schools.filter((x) => x.crcCode === s.crcCode);
    if (s.role === "hoi" || s.role === "teacher") return state.schools.filter((x) => x.code === s.schoolCode);
    return [];
  }

  function scopedVisits(yearId = state.selectedYear) {
    const allowedCodes = new Set(scopedSchools().map((x) => x.code));
    return state.visits.filter((v) => v.session === yearId && allowedCodes.has(v.schoolCode));
  }

  function scopedATTs(yearId = state.selectedYear) {
    const allowedCodes = new Set(scopedSchools().map((x) => x.code));
    return state.atts.filter((a) => a.session === yearId && allowedCodes.has(a.schoolCode));
  }

  // Badges
  function trafficBadge(level) {
    if (level === "green") return `<span class="tl-badge tl-green"><span class="tl-dot"></span>Green</span>`;
    if (level === "yellow") return `<span class="tl-badge tl-yellow"><span class="tl-dot"></span>Yellow</span>`;
    if (level === "red") return `<span class="tl-badge tl-red"><span class="tl-dot"></span>Red</span>`;
    return `<span class="tl-badge tl-neutral"><span class="tl-dot"></span>Not Visited</span>`;
  }

  function visitStatusBadge(status) {
    if (status === "Submitted") return `<span class="badge text-bg-success"><i class="bi bi-check-circle me-1"></i>Submitted</span>`;
    if (status.startsWith("Draft")) return `<span class="badge text-bg-info"><i class="bi bi-pencil-square me-1"></i>${esc(status)}</span>`;
    if (status === "Overdue") return `<span class="badge text-bg-danger"><i class="bi bi-exclamation-octagon me-1"></i>Overdue</span>`;
    return `<span class="badge text-bg-secondary"><i class="bi bi-calendar-event me-1"></i>${esc(status)}</span>`;
  }

  function computeTrafficLight(visit, school) {
    if (!visit || !school) return { level: "yellow", reasons: [] };
    const a = visit.answers || {};
    const reasons = [];
    let red = false, yellow = false;

    if (a.drinkingWaterActual === "No") { red = true; reasons.push("Safe drinking water unavailable"); }
    if (a.mealQuality === "Poor") { red = true; reasons.push("PM POSHAN meal quality rated Poor"); }
    if (a.teachersActual !== undefined && a.teachersActual !== "" && school.emmis.teachers > 0 && Number(a.teachersActual) / school.emmis.teachers < 0.75) {
      red = true; reasons.push("Severe teacher shortage (>25% gap vs EMMIS)");
    }
    if (a.cwsnToiletActual === "No") { yellow = true; reasons.push("CWSN-friendly toilet missing"); }
    if (a.fireDrillDone === "No" || a.wallEmergencyPlan === "No") { yellow = true; reasons.push("Safety plan / fire drill pending"); }
    if (a.fireExtinguishersActual !== undefined && a.fireExtinguishersActual !== "" && Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers) {
      yellow = true; reasons.push(`Fire extinguishers: ${a.fireExtinguishersActual} functional vs ${school.emmis.fireExtinguishers} in EMMIS`);
    }
    if (a.teachersActual !== undefined && a.teachersActual !== "" && Number(a.teachersActual) !== school.emmis.teachers) {
      yellow = true; reasons.push(`Teaching staff: ${a.teachersActual} actual vs ${school.emmis.teachers} in EMMIS`);
    }
    if (a.emmisAttTally === "No") { yellow = true; reasons.push("Attendance does not tally with EMMIS logs"); }
    if (a.sdpPrepared === "No") { yellow = true; reasons.push("School Development Plan (SDP) not prepared"); }
    if (a.loAligned === "No") { yellow = true; reasons.push("Lesson plan not aligned with Learning Outcomes"); }

    if (red) return { level: "red", reasons };
    if (yellow) return { level: "yellow", reasons };
    return { level: "green", reasons: ["No critical gaps detected — Good Practice"] };
  }

  function logAudit(action) {
    state.auditLog.unshift({
      time: nowLabel(),
      actor: state.session ? state.session.displayName : "System",
      action
    });
    if (state.auditLog.length > 30) state.auditLog.pop();
  }

  // --------------------------------------------------------------------------
  // REAL-VIEWPORT DEVICE PREVIEW CONTROLLER (PC / Tablet / Mobile × Portrait / Landscape)
  // --------------------------------------------------------------------------
  function applyHostPreview() {
    if (IS_EMBEDDED) return;
    const dev = state.previewDevice;
    const ori = state.previewOrientation;
    const host = byId("previewHost");
    const loginView = byId("loginView");
    const appShell = byId("appShell");

    if (dev === "pc") {
      document.body.classList.remove("device-preview-host");
      host.classList.add("d-none");
      byId("deviceIframe").src = "about:blank";
      if (state.session) {
        loginView.classList.add("d-none");
        appShell.classList.remove("d-none");
        updateHeader();
        renderNav();
        renderView();
      } else {
        appShell.classList.add("d-none");
        loginView.classList.remove("d-none");
      }
      return;
    }

    // Activate real-viewport iframe frame!
    saveState();
    document.body.classList.add("device-preview-host");
    loginView.classList.add("d-none");
    appShell.classList.add("d-none");
    host.classList.remove("d-none");

    // Highlight active buttons
    host.querySelectorAll("[data-host-device]").forEach((b) => {
      b.classList.toggle("active", b.dataset.hostDevice === dev);
    });
    host.querySelectorAll("[data-host-orient]").forEach((b) => {
      b.classList.toggle("active", b.dataset.hostOrient === ori);
    });

    const dims = DEVICE_DIMS[dev][ori];
    const bezel = byId("deviceBezel");
    const iframe = byId("deviceIframe");
    bezel.classList.toggle("tablet-bezel", dev === "tablet");
    iframe.style.width = `${dims.w}px`;
    iframe.style.height = `${dims.h}px`;
    byId("previewDimsBadge").textContent = `${dims.w} × ${dims.h} (${ori})`;

    // Scale to fit nicely inside the browser window
    fitPreviewFrame();

    // Point iframe to embedded copy of same page (if not already loaded)
    const targetSrc = `index.html?embedded=1`;
    if (!iframe.getAttribute("src") || iframe.getAttribute("src") === "about:blank") {
      iframe.setAttribute("src", targetSrc);
    }
  }

  function fitPreviewFrame() {
    if (state.previewDevice === "pc" || IS_EMBEDDED) return;
    const dims = DEVICE_DIMS[state.previewDevice][state.previewOrientation];
    const stage = byId("previewStage");
    const pad = 48;
    const availW = Math.max(300, stage.clientWidth - pad);
    const availH = Math.max(300, stage.clientHeight - pad);
    const frameW = dims.w + 32;
    const frameH = dims.h + 32;
    const scale = Math.min(1, availW / frameW, availH / frameH);
    byId("deviceBezel").style.transform = `scale(${scale.toFixed(3)})`;
  }

  function switchPreview(device, orientation = state.previewOrientation) {
    state.previewDevice = device;
    state.previewOrientation = orientation;
    saveState();
    if (IS_EMBEDDED) {
      window.parent.postMessage({ type: "EMMIS_SET_PREVIEW", device, orientation }, "*");
    } else {
      applyHostPreview();
    }
  }

  // --------------------------------------------------------------------------
  // 1. SIMULATED SSO LOGIN SCREEN
  // --------------------------------------------------------------------------
  const ROLE_CARDS = [
    { role: "hq", icon: "bi-building-fill", color: "#346cb0", bg: "#e8f1fb", title: "State / HQ (PME & VSK)", desc: "All 6 districts, real-time Traffic-Light dashboard & year-wise trends" },
    { role: "admin", icon: "bi-sliders", color: "#5f4b8b", bg: "#f1eef7", title: "IT Cell / Admin", desc: "Global config, Dynamic Form Builder, Permission Matrix" },
    { role: "district", icon: "bi-geo-alt-fill", color: "#0179a8", bg: "#e6f5fa", title: "District (CEO / DIET)", desc: "Pick a District — reviews, escalations & district analytics" },
    { role: "block", icon: "bi-diagram-3-fill", color: "#00a28a", bg: "#e5f6f3", title: "Block (AD / DD / JD / BRC)", desc: "Pick a Block — monitor cluster schedules & action closures" },
    { role: "crc", icon: "bi-person-check-fill", color: "#d99b1a", bg: "#fff6e0", title: "Cluster (CRCC / BRCC / AEO)", desc: "Pick a Cluster — ONLY role that creates visit schedules & surveys" },
    { role: "hoi", icon: "bi-mortarboard-fill", color: "#ea6759", bg: "#fdeceb", title: "School Head (HoI)", desc: "Pick a School — view findings, mismatch alerts & submit ATR" },
    { role: "teacher", icon: "bi-easel-fill", color: "#4b5565", bg: "#eef1f6", title: "Subject Teacher", desc: "Read-only mentoring feedback from Classroom Observations" }
  ];

  function populateYearDropdowns() {
    const opts = DATA.ACADEMIC_YEARS.map((y) => `<option value="${y.id}" ${y.id === state.selectedYear ? "selected" : ""}>${esc(y.label)}</option>`).join("");
    const lSel = byId("loginAcademicYear");
    const gSel = byId("globalAcademicYear");
    if (lSel) lSel.innerHTML = opts;
    if (gSel) gSel.innerHTML = opts;
  }

  function renderLoginRoleCards() {
    const grid = byId("loginRoleGrid");
    grid.innerHTML = ROLE_CARDS.map((c) => `
      <div class="col-12 col-sm-6">
        <button type="button" class="persona-card ${state.selectedLoginRole === c.role ? "active" : ""}" data-role="${c.role}" role="radio" aria-checked="${state.selectedLoginRole === c.role}">
          <div class="d-flex align-items-start gap-2">
            <span class="persona-icon" style="background:${c.bg};color:${c.color};"><i class="bi ${c.icon}"></i></span>
            <div class="min-w-0">
              <div class="fw-semibold small text-dark">${esc(c.title)}</div>
              <div class="text-muted" style="font-size:.75rem;line-height:1.3;">${esc(c.desc)}</div>
            </div>
          </div>
        </button>
      </div>
    `).join("");

    grid.querySelectorAll("[data-role]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedLoginRole = btn.dataset.role;
        renderLoginRoleCards();
        renderLoginScopeFields();
      });
    });
  }

  function renderLoginScopeFields() {
    const role = state.selectedLoginRole;
    const box = byId("loginScopeFields");

    if (role === "hq" || role === "admin") {
      box.innerHTML = `
        <div class="col-12">
          <div class="d-flex align-items-center gap-2 small">
            <i class="bi bi-globe2 text-primary fs-5"></i>
            <div>
              <div class="fw-semibold text-dark">Jurisdiction: All Sikkim (6 Districts · 7 Sample BACs)</div>
              <div class="text-muted">Full statewide visibility as per ${esc(DATA.ROLE_LABELS[role])} permissions.</div>
            </div>
          </div>
        </div>`;
      return;
    }

    if (role === "district") {
      box.innerHTML = `
        <div class="col-12">
          <label for="loginDistrict" class="form-label small">Select District (CEO Office / DIET)</label>
          <select id="loginDistrict" class="form-select">
            ${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 2 ? "selected" : ""}>${esc(d.name)} — ${esc(d.ceo)}</option>`).join("")}
          </select>
        </div>`;
      return;
    }

    if (role === "block") {
      box.innerHTML = `
        <div class="col-sm-6">
          <label for="loginDistrict" class="form-label small">District</label>
          <select id="loginDistrict" class="form-select">
            ${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 2 ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
          </select>
        </div>
        <div class="col-sm-6">
          <label for="loginBlock" class="form-label small">Block (BAC)</label>
          <select id="loginBlock" class="form-select"></select>
        </div>`;
      const fillBlocks = () => {
        const dId = Number(byId("loginDistrict").value);
        byId("loginBlock").innerHTML = DATA.BLOCKS.filter((b) => b.districtId === dId).map((b) => `<option value="${b.id}">${esc(b.name)} — ${esc(b.officer)}</option>`).join("");
      };
      byId("loginDistrict").addEventListener("change", fillBlocks);
      fillBlocks();
      return;
    }

    if (role === "crc") {
      box.innerHTML = `
        <div class="col-sm-5">
          <label for="loginDistrict" class="form-label small">District</label>
          <select id="loginDistrict" class="form-select">
            ${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 2 ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
          </select>
        </div>
        <div class="col-sm-7">
          <label for="loginCRC" class="form-label small">Cluster (CRC)</label>
          <select id="loginCRC" class="form-select"></select>
        </div>`;
      const fillCRCs = () => {
        const dId = Number(byId("loginDistrict").value);
        byId("loginCRC").innerHTML = DATA.CRCS.filter((c) => c.districtId === dId).map((c) => `<option value="${c.code}">${esc(c.name)} (${c.deptEdnCount} Dept / ${c.totalCount} total)</option>`).join("");
      };
      byId("loginDistrict").addEventListener("change", fillCRCs);
      fillCRCs();
      return;
    }

    if (role === "hoi" || role === "teacher") {
      box.innerHTML = `
        <div class="col-12">
          <label for="loginSchool" class="form-label small">Select School (${role === "hoi" ? "Head of Institution" : "Subject Teacher"})</label>
          <select id="loginSchool" class="form-select">
            ${state.schools.map((s) => `<option value="${s.code}" ${s.code === "ES21A0000060" ? "selected" : ""}>${esc(s.name)} (${esc(s.category)} · ${esc(getBlock(s.blockId)?.name || "")})</option>`).join("")}
          </select>
        </div>`;
    }
  }

  function performSimulatedLogin() {
    const role = state.selectedLoginRole;
    state.selectedYear = byId("loginAcademicYear").value || "2026-27";

    let session = { role, districtId: null, blockId: null, crcCode: null, schoolCode: null, displayName: "", scopeLabel: "", avatar: role.toUpperCase().slice(0, 2) };
    if (role === "hq") {
      session.displayName = "Dr. S. Tamang (PME / VSK)";
      session.scopeLabel = "All Sikkim · 6 Districts";
      session.avatar = "HQ";
    } else if (role === "admin") {
      session.displayName = "IT Cell Administrator";
      session.scopeLabel = "System Config · All Sikkim";
      session.avatar = "IT";
    } else if (role === "district") {
      const d = getDistrict(byId("loginDistrict").value);
      session.districtId = d.id; session.displayName = d.ceo; session.scopeLabel = `${d.name} District`; session.avatar = d.name.slice(0, 2).toUpperCase();
    } else if (role === "block") {
      const b = getBlock(byId("loginBlock").value);
      const d = getDistrict(b.districtId);
      session.districtId = d.id; session.blockId = b.id; session.displayName = b.officer; session.scopeLabel = `${b.name} (${d.name})`; session.avatar = "BL";
    } else if (role === "crc") {
      const c = getCRC(byId("loginCRC").value);
      const b = getBlock(c.blockId);
      session.districtId = c.districtId; session.blockId = c.blockId; session.crcCode = c.code; session.displayName = c.crcc; session.scopeLabel = `${c.name} (${b?.name || ""})`; session.avatar = "CR";
    } else if (role === "hoi") {
      const sc = getSchool(byId("loginSchool").value);
      session.districtId = sc.districtId; session.blockId = sc.blockId; session.schoolCode = sc.code; session.displayName = `${sc.hoi} (HoI)`; session.scopeLabel = sc.name; session.avatar = "HI";
    } else if (role === "teacher") {
      const sc = getSchool(byId("loginSchool").value);
      session.districtId = sc.districtId; session.blockId = sc.blockId; session.schoolCode = sc.code; session.displayName = "Smt. Sunita Rai (Teacher)"; session.scopeLabel = sc.name; session.avatar = "TR";
    }

    state.session = session;
    state.activeView = "dashboard";

    const firstV = scopedVisits()[0];
    if (firstV) state.activeVisitId = firstV.id;

    // Handle initial launch preview mode (only on outer host)
    if (!IS_EMBEDDED) {
      const modeVal = byId("loginDeviceMode").value || "pc";
      if (modeVal === "pc") {
        state.previewDevice = "pc";
        state.previewOrientation = "portrait";
      } else {
        const [dev, ori] = modeVal.split("-");
        state.previewDevice = dev;
        state.previewOrientation = ori;
      }
    }
    saveState();

    if (!IS_EMBEDDED && state.previewDevice !== "pc") {
      applyHostPreview();
    } else {
      enterAppShell();
      showToast(`SSO login simulated as ${session.displayName}`, "success");
    }
  }

  // --------------------------------------------------------------------------
  // 2. APP SHELL & NAVIGATION
  // --------------------------------------------------------------------------
  const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard", icon: "bi-speedometer2", perm: "dashboard", group: "Monitoring" },
    { id: "visits", label: "Visits & Schedule", icon: "bi-calendar2-week", perm: "visits", group: "Monitoring" },
    { id: "survey", label: "Conduct Survey", icon: "bi-clipboard2-pulse", perm: "visits", group: "Monitoring" },
    { id: "schools", label: "Schools & GIS Map", icon: "bi-buildings", perm: "schools", group: "Monitoring" },
    { id: "att", label: "ATT / ATR / ANTR", icon: "bi-list-check", perm: "att", group: "Follow-Up & Reports" },
    { id: "reports", label: "Analytics & Year Trends", icon: "bi-bar-chart-line", perm: "reports", group: "Follow-Up & Reports" },
    { id: "architecture", label: "Flow & SSO Blueprint", icon: "bi-diagram-2", perm: "dashboard", group: "Follow-Up & Reports" },
    { id: "config", label: "Global Settings", icon: "bi-gear", perm: "config", group: "Administration" },
    { id: "formBuilder", label: "Dynamic Form Builder", icon: "bi-ui-checks-grid", perm: "formBuilder", group: "Administration" },
    { id: "permissions", label: "Permission Matrix", icon: "bi-shield-lock", perm: "permissions", group: "Administration" }
  ];

  function getVisibleNavItems() {
    return NAV_ITEMS.filter((item) => {
      if (item.id === "survey" && (!can("visits", "create") && !can("visits", "edit"))) return false;
      if (item.id === "visits" && !can("visits", "view") && !can("schedule", "view")) return false;
      return can(item.perm, "view");
    });
  }

  function renderNav() {
    const items = getVisibleNavItems();
    const buildHtml = () => {
      let lastGroup = "";
      return items.map((it) => {
        const hdr = it.group !== lastGroup ? `<div class="sidebar-section-label">${esc(it.group)}</div>` : "";
        lastGroup = it.group;
        const badge = it.id === "att" ? (() => {
          const overdue = scopedATTs().filter((a) => a.status === "Overdue (ANTR)").length;
          return overdue > 0 ? `<span class="badge rounded-pill text-bg-danger ms-auto">${overdue}</span>` : "";
        })() : "";
        return `${hdr}<a href="#${it.id}" class="nav-link ${state.activeView === it.id ? "active" : ""}" data-nav="${it.id}">
          <i class="bi ${it.icon}"></i><span>${esc(it.label)}</span>${badge}
        </a>`;
      }).join("");
    };
    byId("desktopNavList").innerHTML = buildHtml();
    byId("mobileNavList").innerHTML = buildHtml();

    const quickIds = ["dashboard", "visits", "survey", "att", "reports"];
    const bottomItems = quickIds.map((id) => items.find((x) => x.id === id)).filter(Boolean).slice(0, 5);
    byId("mobileBottomNav").innerHTML = bottomItems.map((it) => `
      <button type="button" class="${state.activeView === it.id ? "active" : ""}" data-nav="${it.id}">
        <i class="bi ${it.icon}"></i><span>${esc(it.label.split(" ")[0])}</span>
      </button>
    `).join("");

    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.dataset.nav);
        const off = bootstrap.Offcanvas.getInstance(byId("mobileSidebar"));
        if (off) off.hide();
      });
    });
  }

  function updateHeader() {
    const s = state.session;
    populateYearDropdowns();
    byId("topAvatar").textContent = s.avatar;
    byId("topUserName").textContent = s.displayName;
    byId("topUserScope").textContent = s.scopeLabel;
    byId("ddUserRole").textContent = DATA.ROLE_LABELS[s.role];
    byId("ddUserScope").textContent = s.scopeLabel;
    byId("sideRoleBadge").textContent = DATA.ROLE_LABELS[s.role].split(" ")[0];
    byId("sideYearBadge").textContent = state.selectedYear;
    byId("sideScopeTitle").textContent = s.scopeLabel;
    byId("sideScopeSub").textContent = `${scopedSchools().length} schools · ${scopedVisits().length} visits`;
    byId("mobSideRole").textContent = `${DATA.ROLE_LABELS[s.role]} · ${state.selectedYear}`;
    byId("mobSideScope").textContent = s.scopeLabel;
    byId("ssoBannerUser").textContent = `${s.displayName} (${DATA.ROLE_LABELS[s.role]})`;
    byId("ssoBannerScope").textContent = `${s.scopeLabel} · AY ${state.selectedYear}`;

    const arch = byId("archiveBanner");
    if (isArchiveYear()) {
      arch.classList.remove("d-none");
      arch.classList.add("d-flex");
      byId("archiveYearText").textContent = state.selectedYear;
    } else {
      arch.classList.add("d-none");
      arch.classList.remove("d-flex");
    }

    document.querySelectorAll("[data-vp]").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.vp === state.previewDevice);
      b.classList.toggle("btn-outline-secondary", b.dataset.vp !== state.previewDevice);
    });
  }

  function enterAppShell() {
    byId("loginView").classList.add("d-none");
    byId("appShell").classList.remove("d-none");
    updateHeader();
    renderNav();
    renderView();
  }

  function navigate(viewId) {
    state.activeView = viewId;
    saveState();
    renderNav();
    renderView();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // --------------------------------------------------------------------------
  // 3. VIEW ROUTER
  // --------------------------------------------------------------------------
  function renderView() {
    destroyCharts();
    const root = byId("viewRoot");
    switch (state.activeView) {
      case "dashboard": renderDashboard(root); break;
      case "visits": renderVisits(root); break;
      case "survey": renderSurvey(root); break;
      case "schools": renderSchools(root); break;
      case "att": renderATTs(root); break;
      case "reports": renderReports(root); break;
      case "architecture": renderArchitecture(root); break;
      case "config": renderConfig(root); break;
      case "formBuilder": renderFormBuilder(root); break;
      case "permissions": renderPermissions(root); break;
      default: renderDashboard(root);
    }
  }

  // --------------------------------------------------------------------------
  // VIEW A: ROLE & ACADEMIC-YEAR-SCOPED DASHBOARD
  // --------------------------------------------------------------------------
  function renderDashboard(root) {
    const schools = scopedSchools();
    const visits = scopedVisits();
    const atts = scopedATTs();
    const role = state.session.role;
    const statsList = schools.map((s) => schoolStatsForYear(s.code));

    const green = statsList.filter((x) => x.trafficLight === "green").length;
    const yellow = statsList.filter((x) => x.trafficLight === "yellow").length;
    const red = statsList.filter((x) => x.trafficLight === "red").length;
    const submitted = visits.filter((v) => v.status === "Submitted").length;
    const draft = visits.filter((v) => v.status.startsWith("Draft")).length;
    const overdueVisits = visits.filter((v) => v.status === "Overdue").length;
    const overdueATTs = atts.filter((a) => a.status === "Overdue (ANTR)").length;
    const mismatches = atts.filter((a) => a.isMismatch && a.status !== "Closed").length;
    const missingGIS = schools.filter((s) => !s.hasGIS).length;

    if (role === "teacher") {
      const mySchool = schools[0];
      const myStat = schoolStatsForYear(mySchool.code);
      const obsVisit = visits.find((v) => v.answers?.obsStrength) || visits[0];
      root.innerHTML = `
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h1 class="h4 fw-bold mb-0">My Classroom Mentoring Feedback (${esc(state.selectedYear)})</h1>
            <div class="text-muted small">${esc(mySchool?.name || "")} · Read-only teacher view</div>
          </div>
          ${trafficBadge(myStat.trafficLight)}
        </div>
        <div class="emmis-card p-3 p-md-4 mb-3">
          ${obsVisit ? `
            <span class="badge text-bg-primary mb-1">Classroom Observation Tool</span>
            <h2 class="h5 fw-bold mb-0">${esc(obsVisit.answers?.subject || "Mathematics")} — ${esc(obsVisit.answers?.obsClass || "Class IV")}</h2>
            <div class="small text-muted mb-3">Observed by ${esc(obsVisit.officerName)} on ${esc(obsVisit.scheduledDate)}</div>
            <div class="row g-3">
              <div class="col-md-6">
                <div class="p-3 rounded-3 h-100" style="background:var(--tl-green-bg); border:1px solid var(--tl-green-border);">
                  <div class="fw-semibold text-success mb-1"><i class="bi bi-star-fill me-1"></i>Observed Strengths</div>
                  <p class="small mb-0">${esc(obsVisit.answers?.obsStrength || "Good classroom rapport and active oral participation.")}</p>
                </div>
              </div>
              <div class="col-md-6">
                <div class="p-3 rounded-3 h-100" style="background:var(--tl-yellow-bg); border:1px solid var(--tl-yellow-border);">
                  <div class="fw-semibold mb-1" style="color:var(--tl-yellow);"><i class="bi bi-lightbulb-fill me-1"></i>Mentoring Suggestions</div>
                  <p class="small mb-0">${esc(obsVisit.answers?.obsSuggestions || "Incorporate more open-ended higher-order questioning and teaching aids (TLM/ICT).")}</p>
                </div>
              </div>
            </div>` : `<div class="text-muted small py-3">No observation records recorded for Academic Year ${esc(state.selectedYear)}.</div>`}
        </div>`;
      return;
    }

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">
            ${role === "hq" ? "State Vidya Samiksha Kendra (VSK) Dashboard" :
              role === "district" ? `${esc(getDistrict(state.session.districtId)?.name)} District CEO Dashboard` :
              role === "block" ? `${esc(getBlock(state.session.blockId)?.name)} Block Monitoring Dashboard` :
              role === "crc" ? "My Cluster Visit & Schedule Hub" :
              role === "hoi" ? "School Quality & Action Dashboard" : "Admin & Monitoring Control Center"}
          </h1>
          <div class="text-muted small">
            AY <strong>${esc(state.selectedYear)}</strong> ${isArchiveYear() ? "(Read-Only Archive)" : "(Current)"} · Scope: <strong>${esc(state.session.scopeLabel)}</strong> · Target: ${state.config.minVisitsPerSchool} visits/school/yr
          </div>
        </div>
        <div class="d-flex flex-wrap gap-2 no-print">
          ${can("schedule", "create") && !isArchiveYear() ? `<button class="btn btn-outline-primary btn-sm" id="dashCreateSched"><i class="bi bi-calendar-plus me-1"></i> Schedule Visit</button>` : ""}
          ${can("visits", "create") && !isArchiveYear() ? `<button class="btn btn-primary btn-sm" id="dashStartVisit"><i class="bi bi-clipboard2-pulse me-1"></i> Active Survey</button>` : ""}
          ${can("reports", "export") ? `<button class="btn btn-outline-secondary btn-sm" onclick="window.print()"><i class="bi bi-printer me-1"></i> Print</button>` : ""}
        </div>
      </div>

      ${(missingGIS > 0 || mismatches > 0) ? `
      <div class="row g-2 mb-3">
        ${mismatches > 0 ? `<div class="col-md-6"><div class="alert alert-warning d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-0 small">
          <span><i class="bi bi-exclamation-diamond-fill me-1"></i><strong>${mismatches} EMMIS Mismatch Alert(s)</strong> in ${esc(state.selectedYear)} — NOT overwritten automatically.</span>
          <button class="btn btn-sm btn-warning py-0 px-2" data-go="att" style="min-block-size:28px;">Review</button>
        </div></div>` : ""}
        ${missingGIS > 0 ? `<div class="col-md-6"><div class="alert alert-info d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-0 small">
          <span><i class="bi bi-geo-alt-fill me-1"></i><strong>${missingGIS} school(s) missing GIS Lat/Lon</strong> — fallback pin capture needed.</span>
          <button class="btn btn-sm btn-outline-primary py-0 px-2" data-go="schools" style="min-block-size:28px;">Inspect</button>
        </div></div>` : ""}
      </div>` : ""}

      <div class="row g-3 mb-3">
        <div class="col-6 col-xl-3">
          <div class="kpi-tile">
            <div>
              <div class="kpi-label">Schools in Scope</div>
              <div class="kpi-value">${schools.length}</div>
              <div class="kpi-sub">${schools.filter((s) => s.mgmtType === "Government").length} Govt · ${schools.filter((s) => s.mgmtType !== "Government").length} Other</div>
            </div>
            <span class="kpi-icon" style="background:#e8f1fb;color:var(--emmis-primary);"><i class="bi bi-buildings"></i></span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="kpi-tile kpi-green">
            <div>
              <div class="kpi-label">Submitted (${esc(state.selectedYear)})</div>
              <div class="kpi-value">${submitted}</div>
              <div class="kpi-sub">${draft} draft · ${overdueVisits} overdue · ${visits.length} total</div>
            </div>
            <span class="kpi-icon" style="background:var(--tl-green-bg);color:var(--tl-green);"><i class="bi bi-check2-all"></i></span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="kpi-tile kpi-red">
            <div>
              <div class="kpi-label">Critical (Red) Schools</div>
              <div class="kpi-value">${red}</div>
              <div class="kpi-sub">${yellow} Yellow · ${green} Green</div>
            </div>
            <span class="kpi-icon" style="background:var(--tl-red-bg);color:var(--tl-red);"><i class="bi bi-stoplights"></i></span>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="kpi-tile kpi-yellow">
            <div>
              <div class="kpi-label">Overdue Actions (ANTR)</div>
              <div class="kpi-value">${overdueATTs}</div>
              <div class="kpi-sub">${atts.filter((a) => a.status !== "Closed").length} open · ${atts.filter((a) => a.status === "Closed").length} closed</div>
            </div>
            <span class="kpi-icon" style="background:var(--tl-yellow-bg);color:var(--tl-yellow);"><i class="bi bi-bell-fill"></i></span>
          </div>
        </div>
      </div>

      ${role === "crc" ? `
      <div class="emmis-card p-3 mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div>
            <div class="fw-semibold"><i class="bi bi-calendar2-check me-1 text-primary"></i>Cluster Weekly Visit Target (Min 2 visits / week across different schools)</div>
            <div class="small text-muted">Only <strong>Cluster (CRCC)</strong> users create &amp; adjust their visit schedule.</div>
          </div>
          <span class="badge text-bg-primary">${submitted} Submitted in ${esc(state.selectedYear)}</span>
        </div>
      </div>` : ""}

      <div class="row g-3 mb-3">
        <div class="col-lg-5">
          <div class="emmis-card h-100">
            <div class="emmis-card-header">
              <h2 class="h6 fw-bold mb-0"><i class="bi bi-stoplights me-1 text-primary"></i>Traffic-Light (${esc(state.selectedYear)})</h2>
              <span class="small text-muted">Gazette Status</span>
            </div>
            <div class="p-3">
              <div class="chart-box"><canvas id="chartTraffic"></canvas></div>
              <div class="d-flex flex-wrap justify-content-center gap-2 mt-2 small">
                <span class="tl-badge tl-green"><span class="tl-dot"></span>Green (${green})</span>
                <span class="tl-badge tl-yellow"><span class="tl-dot"></span>Yellow (${yellow})</span>
                <span class="tl-badge tl-red"><span class="tl-dot"></span>Red (${red})</span>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-7">
          <div class="emmis-card h-100">
            <div class="emmis-card-header">
              <h2 class="h6 fw-bold mb-0"><i class="bi bi-bar-chart-fill me-1 text-primary"></i>${role === "hq" || role === "admin" ? "District-Wise" : "School-Wise"} Visits (${esc(state.selectedYear)})</h2>
              <span class="small text-muted">Submitted vs Remaining</span>
            </div>
            <div class="p-3">
              <div class="chart-box"><canvas id="chartProgress"></canvas></div>
            </div>
          </div>
        </div>
      </div>

      <div class="emmis-card">
        <div class="emmis-card-header">
          <h2 class="h6 fw-bold mb-0"><i class="bi bi-clock-history me-1 text-primary"></i>Visits in AY ${esc(state.selectedYear)}</h2>
          <button class="btn btn-sm btn-outline-primary" data-go="visits">View All</button>
        </div>
        <div tabindex="0" role="region" aria-label="Visits list" class="table-wrapper stack-on-mobile">
          <table>
            <thead>
              <tr>
                <th>School</th>
                <th>Block</th>
                <th>Visit #</th>
                <th>Date</th>
                <th>Status</th>
                <th>Traffic Light</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${visits.slice(0, 6).map((v) => {
                const sc = getSchool(v.schoolCode);
                const blk = getBlock(sc?.blockId);
                return `<tr>
                  <th><div>${esc(sc?.name || v.schoolCode)}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(v.id)}</div></th>
                  <td data-label="Block">${esc(blk?.name || "-")}</td>
                  <td data-label="Visit #">#${v.visitNo} / ${state.config.minVisitsPerSchool}</td>
                  <td data-label="Date">${esc(v.scheduledDate)}</td>
                  <td data-label="Status">${visitStatusBadge(v.status)}</td>
                  <td data-label="Health">${trafficBadge(v.trafficLight)}</td>
                  <td data-label="Action"><button class="btn btn-sm btn-outline-primary" data-open-visit="${v.id}">${v.status.startsWith("Draft") && !isArchiveYear() ? "Resume" : "View"}</button></td>
                </tr>`;
              }).join("") || `<tr><td colspan="7" class="text-center text-muted py-4">No visits recorded for AY ${esc(state.selectedYear)}.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    root.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => navigate(b.dataset.go));
    root.querySelectorAll("[data-open-visit]").forEach((b) => b.onclick = () => {
      state.activeVisitId = b.dataset.openVisit;
      navigate(can("visits", "edit") && !isArchiveYear() ? "survey" : "visits");
    });
    const sv = byId("dashStartVisit"); if (sv) sv.onclick = () => navigate("survey");
    const cs = byId("dashCreateSched"); if (cs) cs.onclick = openClusterScheduleModal;

    if (window.Chart) {
      charts.push(new Chart(byId("chartTraffic"), {
        type: "doughnut",
        data: {
          labels: ["Green", "Yellow", "Red"],
          datasets: [{ data: [green, yellow, red], backgroundColor: ["#16a34a", "#f5b82e", "#dc2626"], borderWidth: 2, borderColor: "#fff" }]
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: "64%", plugins: { legend: { display: false } } }
      }));

      let labels = [], subArr = [], pendArr = [];
      if (role === "hq" || role === "admin") {
        labels = DATA.DISTRICTS.map((d) => d.name);
        subArr = DATA.DISTRICTS.map((d) => visits.filter((v) => getSchool(v.schoolCode)?.districtId === d.id && v.status === "Submitted").length);
        pendArr = DATA.DISTRICTS.map((d) => visits.filter((v) => getSchool(v.schoolCode)?.districtId === d.id && v.status !== "Submitted").length);
      } else {
        const subset = schools.slice(0, 6);
        labels = subset.map((s) => s.name.length > 18 ? s.name.slice(0, 18) + "…" : s.name);
        subArr = subset.map((s) => schoolStatsForYear(s.code).submittedCount);
        pendArr = subset.map((s) => Math.max(0, state.config.minVisitsPerSchool - schoolStatsForYear(s.code).submittedCount));
      }
      charts.push(new Chart(byId("chartProgress"), {
        type: "bar",
        data: {
          labels,
          datasets: [
            { label: "Submitted", data: subArr, backgroundColor: "#00a28a", borderRadius: 6 },
            { label: "Pending / Remaining", data: pendArr, backgroundColor: "#f7c46c", borderRadius: 6 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }, plugins: { legend: { position: "bottom" } } }
      }));
    }
  }

  // --------------------------------------------------------------------------
  // VIEW B: VISITS & CLUSTER-ONLY SCHEDULE MAKER
  // --------------------------------------------------------------------------
  function renderVisits(root) {
    const canSched = can("schedule", "create") && !isArchiveYear();
    const visits = scopedVisits().filter((v) => {
      const sc = getSchool(v.schoolCode);
      const q = state.visitFilter.search.toLowerCase();
      if (state.visitFilter.status !== "all") {
        if (state.visitFilter.status === "Draft" && !v.status.startsWith("Draft")) return false;
        if (state.visitFilter.status !== "Draft" && v.status !== state.visitFilter.status) return false;
      }
      if (q && !(sc?.name.toLowerCase().includes(q) || v.id.toLowerCase().includes(q) || v.officerName.toLowerCase().includes(q))) return false;
      return true;
    });

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Visits &amp; Cluster Schedule — AY ${esc(state.selectedYear)}</h1>
          <div class="text-muted small">
            ${canSched
              ? "As a <strong>Cluster (CRCC)</strong> user, you can create &amp; auto-generate visit schedules for your cluster's schools."
              : "Read-only schedule overview — <strong>only Cluster (CRCC) users</strong> create visit schedules."}
          </div>
        </div>
        <div class="d-flex flex-wrap gap-2">
          ${canSched ? `
            <button class="btn btn-primary btn-sm" id="btnOpenClusterSched"><i class="bi bi-calendar-plus me-1"></i> + Create Visit Schedule</button>
            <button class="btn btn-success btn-sm" id="btnAutoClusterPlan"><i class="bi bi-magic me-1"></i> Auto-Fill Cluster Plan</button>`
          : `<span class="badge text-bg-light border text-dark py-2 px-3"><i class="bi bi-lock me-1"></i>Schedule Creation: Cluster Only</span>`}
        </div>
      </div>

      <search class="emmis-card p-3 mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-md-5"><label for="vfSearch" class="form-label small mb-1">Search school, visit ID, or officer</label><input type="search" id="vfSearch" class="form-control" value="${esc(state.visitFilter.search)}" placeholder="e.g., Dentam, VIS-2627..."></div>
          <div class="col-md-4"><label for="vfStatus" class="form-label small mb-1">Status</label>
            <select id="vfStatus" class="form-select">
              <option value="all">All Statuses</option>
              <option value="Scheduled" ${state.visitFilter.status === "Scheduled" ? "selected" : ""}>Scheduled</option>
              <option value="Draft" ${state.visitFilter.status === "Draft" ? "selected" : ""}>Draft (Checked-In)</option>
              <option value="Submitted" ${state.visitFilter.status === "Submitted" ? "selected" : ""}>Submitted</option>
              <option value="Overdue" ${state.visitFilter.status === "Overdue" ? "selected" : ""}>Overdue</option>
            </select>
          </div>
          <div class="col-md-3 d-grid"><button type="button" class="btn btn-outline-secondary" id="vfReset">Clear Filters</button></div>
        </div>
      </search>

      <div class="emmis-card">
        <div tabindex="0" role="region" aria-label="Visits and schedules table" class="table-wrapper stack-on-mobile">
          <table>
            <thead>
              <tr>
                <th>School &amp; Visit ID</th>
                <th>Cluster / Officer</th>
                <th>Planned Date</th>
                <th>Campus GPS</th>
                <th>Photos</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${visits.map((v) => {
                const sc = getSchool(v.schoolCode);
                return `<tr>
                  <th><div>${esc(sc?.name || v.schoolCode)}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(v.id)} · Visit #${v.visitNo} · ${esc(sc?.category || "")}</div></th>
                  <td data-label="Officer"><div>${esc(v.officerName)}</div><div class="text-muted" style="font-size:.72rem;">${esc(getCRC(sc?.crcCode)?.name || "")}</div></td>
                  <td data-label="Date">${esc(v.scheduledDate)}</td>
                  <td data-label="GPS">
                    ${v.checkedIn
                      ? `<span class="badge text-bg-success"><i class="bi bi-geo-alt-fill me-1"></i>${v.checkInDistanceM}m Verified</span>`
                      : `<span class="badge text-bg-light text-dark border">Not Checked-In</span>`}
                  </td>
                  <td data-label="Photos"><i class="bi bi-camera me-1"></i>${(v.photos || []).length}</td>
                  <td data-label="Status">${visitStatusBadge(v.status)} ${trafficBadge(v.trafficLight)}</td>
                  <td data-label="Actions">
                    <div class="d-flex gap-1 justify-content-end flex-wrap">
                      ${!v.checkedIn && can("visits", "create") && !isArchiveYear() ? `<button class="btn btn-sm btn-primary" data-checkin="${v.id}"><i class="bi bi-geo-alt"></i> Check-In</button>` : ""}
                      <button class="btn btn-sm btn-outline-primary" data-open="${v.id}">${v.status === "Submitted" || isArchiveYear() ? "View" : "Open Survey"}</button>
                      ${v.status === "Scheduled" && canSched ? `<button class="btn btn-sm btn-outline-danger" data-del-visit="${v.id}" title="Delete scheduled visit"><i class="bi bi-trash"></i></button>` : ""}
                    </div>
                  </td>
                </tr>`;
              }).join("") || `<tr><td colspan="7" class="text-center text-muted py-4">No visits found for AY ${esc(state.selectedYear)}.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    byId("vfSearch").oninput = (e) => { const pos = e.target.selectionStart; state.visitFilter.search = e.target.value; renderVisits(root); const inp = byId("vfSearch"); inp.focus(); inp.setSelectionRange(pos, pos); };
    byId("vfStatus").onchange = (e) => { state.visitFilter.status = e.target.value; renderVisits(root); };
    byId("vfReset").onclick = () => { state.visitFilter = { status: "all", search: "" }; renderVisits(root); };

    const btnCS = byId("btnOpenClusterSched");
    if (btnCS) btnCS.onclick = openClusterScheduleModal;

    const btnAuto = byId("btnAutoClusterPlan");
    if (btnAuto) btnAuto.onclick = () => {
      let added = 0;
      const mySchools = scopedSchools().filter((s) => s.mgmtType === "Government");
      let dayOffset = 7;
      mySchools.forEach((s) => {
        const existing = state.visits.filter((v) => v.session === state.selectedYear && v.schoolCode === s.code).length;
        for (let vn = existing + 1; vn <= state.config.minVisitsPerSchool; vn++) {
          const d = new Date("2027-01-05");
          d.setDate(d.getDate() + dayOffset);
          dayOffset += 4; // Spaced across weeks (~2 visits/week!)
          state.visits.push({
            id: `VIS-2627-C${Math.floor(100 + Math.random() * 899)}`,
            schoolCode: s.code, visitNo: vn, session: state.selectedYear,
            scheduledDate: d.toISOString().slice(0, 10),
            officerName: state.session.displayName, officerRole: "crc",
            status: "Scheduled", visitType: "Regular Monitoring",
            checkedIn: false, photos: [], answers: {}, customAnswers: {}
          });
          added++;
        }
      });
      logAudit(`Auto-filled ${added} cluster visit schedule(s) for AY ${state.selectedYear}`);
      saveState();
      showToast(added ? `Added ${added} evenly spaced visit(s) (~2/week) for your cluster!` : "All Govt schools in your cluster already meet the minimum target!", added ? "success" : "info");
      renderVisits(root);
    };

    root.querySelectorAll("[data-checkin]").forEach((b) => b.onclick = () => openCheckInModal(b.dataset.checkin));
    root.querySelectorAll("[data-open]").forEach((b) => b.onclick = () => { state.activeVisitId = b.dataset.open; state.activeWizardStep = 0; navigate("survey"); });
    root.querySelectorAll("[data-del-visit]").forEach((b) => b.onclick = () => {
      state.visits = state.visits.filter((x) => x.id !== b.dataset.delVisit);
      saveState();
      showToast("Scheduled visit removed.", "info");
      renderVisits(root);
    });
  }

  function openClusterScheduleModal() {
    if (!can("schedule", "create") || isArchiveYear()) return;
    const mySchools = scopedSchools();
    const crc = getCRC(state.session.crcCode);
    byId("csCrcLabel").textContent = crc ? crc.name : state.session.scopeLabel;
    byId("csSchool").innerHTML = mySchools.map((s) => {
      const st = schoolStatsForYear(s.code);
      return `<option value="${s.code}">${esc(s.name)} (${esc(s.category)} — ${st.visitsCount}/${state.config.minVisitsPerSchool} scheduled)</option>`;
    }).join("");
    byId("csCadenceHint").textContent = `Cluster target: min 2 visits/week across different schools. AY ${state.selectedYear} requires min ${state.config.minVisitsPerSchool} visits/school.`;
    new bootstrap.Modal(byId("clusterScheduleModal")).show();
  }

  // --------------------------------------------------------------------------
  // VIEW C: SURVEY WIZARD (ONLINE-ONLY, GEO CHECK-IN + LIVE PHOTOS + EMMIS MISMATCH)
  // --------------------------------------------------------------------------
  const WIZARD_STEPS = [
    { id: "prep", label: "1. Pre-Visit & Check-In" },
    { id: "obs", label: "2. Classroom Observation" },
    { id: "staff", label: "3. Staff & Enrolment (Sec 1–6)" },
    { id: "poshan", label: "4. PM POSHAN & EMMIS (Sec 7–8)" },
    { id: "infra", label: "5. Infra & Safety (Sec 9)" },
    { id: "policy", label: "6. Walls, Policy & Dynamic (Sec 10–20)" },
    { id: "summary", label: "7. Notes, Photos & Submit" }
  ];

  function renderSurvey(root) {
    const allowed = scopedVisits();
    let visit = getVisit(state.activeVisitId);
    if (!visit || !allowed.some((x) => x.id === visit.id)) {
      visit = allowed.find((v) => v.status.startsWith("Draft")) || allowed[0];
      if (visit) state.activeVisitId = visit.id;
    }
    if (!visit) {
      root.innerHTML = `<div class="emmis-card p-4 text-center text-muted">No visits available for AY ${esc(state.selectedYear)}.</div>`;
      return;
    }
    const school = getSchool(visit.schoolCode);
    const a = visit.answers || (visit.answers = {});
    const isSubmitted = visit.status === "Submitted";
    const readOnly = isSubmitted || isArchiveYear() || (!can("visits", "edit") && !can("visits", "create"));
    const tlLive = computeTrafficLight(visit, school);
    const pendingItems = getSubmitBlockers(visit);

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div class="min-w-0">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
            <span class="badge text-bg-secondary">${esc(visit.id)} · AY ${esc(visit.session)}</span>
            ${visitStatusBadge(visit.status)}
            ${trafficBadge(tlLive.level)}
          </div>
          <h1 class="h4 fw-bold mb-0">${esc(school.name)}</h1>
          <div class="text-muted small">UDISE: ${esc(school.udise)} · ${esc(school.mgmtName)} · ${esc(school.category)} · HoI: ${esc(school.hoi)}</div>
        </div>
        <div class="d-flex flex-wrap gap-2 no-print">
          <select id="surveyVisitPicker" class="form-select form-select-sm" style="max-width:250px;" aria-label="Switch active visit">
            ${allowed.map((v) => `<option value="${v.id}" ${v.id === visit.id ? "selected" : ""}>${esc(v.id)} — ${esc(getSchool(v.schoolCode)?.name || "")}</option>`).join("")}
          </select>
          <button class="btn btn-sm btn-outline-secondary" onclick="window.print()"><i class="bi bi-file-earmark-pdf me-1"></i> PDF</button>
        </div>
      </div>

      <!-- Lifecycle Strip (Online-only Phase 1) -->
      <div class="emmis-card p-2 px-3 mb-3 no-print">
        <div class="flow-strip">
          <span class="flow-step ${visit.checkedIn ? "done" : "current"}"><i class="bi bi-geo-alt-fill me-1"></i>On-Campus Check-In</span>
          <i class="bi bi-chevron-right text-muted small"></i>
          <span class="flow-step ${(visit.photos || []).length > 0 ? "done" : (visit.checkedIn ? "current" : "")}"><i class="bi bi-camera-fill me-1"></i>Live Campus Photos (${(visit.photos || []).length})</span>
          <i class="bi bi-chevron-right text-muted small"></i>
          <span class="flow-step ${pendingItems.length === 0 ? "done" : "current"}"><i class="bi bi-pencil-square me-1"></i>Complete Fields (Mobile / Web)</span>
          <i class="bi bi-chevron-right text-muted small"></i>
          <span class="flow-step ${isSubmitted ? "done" : ""}">Submit Anywhere</span>
        </div>
      </div>

      <nav aria-label="Survey wizard steps" class="step-tracker mb-3 no-print">
        ${WIZARD_STEPS.map((st, idx) => `
          <button type="button" class="step-pill ${idx === state.activeWizardStep ? "active" : (idx < state.activeWizardStep ? "done" : "")}" data-step="${idx}" ${idx === state.activeWizardStep ? 'aria-current="step"' : ""}>
            <span>${esc(st.label)}</span>
          </button>
        `).join("")}
      </nav>

      <div class="emmis-card mb-3">
        <div class="p-3 p-md-4" id="wizardStepBody">
          ${renderWizardStepContent(state.activeWizardStep, visit, school, a, readOnly, tlLive, pendingItems)}
        </div>
        <div class="survey-sticky-footer d-flex flex-wrap justify-content-between align-items-center gap-2 no-print">
          <div class="small text-muted">
            <i class="bi bi-cloud-check text-success me-1"></i>${readOnly ? "Read-only view" : "Draft auto-saved (Online)"}
          </div>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnPrevStep" ${state.activeWizardStep === 0 ? "disabled" : ""}><i class="bi bi-arrow-left me-1"></i> Previous</button>
            ${!readOnly ? `<button type="button" class="btn btn-sm btn-outline-success" id="btnOpenCamFromWizard"><i class="bi bi-camera me-1"></i> Live Photo</button>` : ""}
            ${state.activeWizardStep < WIZARD_STEPS.length - 1
              ? `<button type="button" class="btn btn-sm btn-primary" id="btnNextStep">${readOnly ? "Next" : "Save &amp; Next"} <i class="bi bi-arrow-right ms-1"></i></button>`
              : (!readOnly ? `<button type="button" class="btn btn-sm btn-success" id="btnSubmitSurvey"><i class="bi bi-send-check me-1"></i> Final Submit</button>` : "")}
          </div>
        </div>
      </div>

      ${isSubmitted ? `
      <div class="emmis-card p-3 p-md-4">
        <h2 class="h6 fw-bold mb-3">Signatures &amp; Verification Record (Hard-Copy Print Ready)</h2>
        <div class="row g-3 text-center small">
          <div class="col-4"><div class="border-top pt-2 mt-4"><strong>Observer</strong><br>${esc(visit.officerName)}</div></div>
          <div class="col-4"><div class="border-top pt-2 mt-4"><strong>Subject Teacher</strong><br>${esc(a.teacherName || "-")}</div></div>
          <div class="col-4"><div class="border-top pt-2 mt-4"><strong>Head of Institution</strong><br>${esc(school.hoi)}</div></div>
        </div>
      </div>` : ""}`;

    byId("surveyVisitPicker").onchange = (e) => { state.activeVisitId = e.target.value; state.activeWizardStep = 0; renderSurvey(root); };
    root.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => { state.activeWizardStep = Number(b.dataset.step); renderSurvey(root); });
    byId("btnPrevStep").onclick = () => { if (state.activeWizardStep > 0) { state.activeWizardStep--; renderSurvey(root); } };
    const nextBtn = byId("btnNextStep"); if (nextBtn) nextBtn.onclick = () => { state.activeWizardStep++; saveState(); renderSurvey(root); };
    const camBtn = byId("btnOpenCamFromWizard"); if (camBtn) camBtn.onclick = () => openCameraModal(visit);
    const subBtn = byId("btnSubmitSurvey"); if (subBtn) subBtn.onclick = () => handleSurveySubmit(visit, school, tlLive, pendingItems);
    const ciBtn = byId("btnTriggerCheckIn"); if (ciBtn) ciBtn.onclick = () => openCheckInModal(visit.id);

    root.querySelectorAll("[data-field]").forEach((el) => {
      const handler = () => {
        const val = el.type === "number" && el.value !== "" ? Number(el.value) : el.value;
        visit.answers[el.dataset.field] = val;
        if (!visit.status.startsWith("Draft") && !isSubmitted) visit.status = "Draft (In Progress)";
        visit.trafficLight = computeTrafficLight(visit, school).level;
        saveState();
        if (el.dataset.liveRefresh === "1") renderSurvey(root);
      };
      el.addEventListener("change", handler);
      if (el.tagName === "TEXTAREA" || el.type === "text") el.addEventListener("blur", handler);
    });

    root.querySelectorAll("[data-cfield]").forEach((el) => {
      el.addEventListener("change", () => {
        visit.customAnswers = visit.customAnswers || {};
        visit.customAnswers[el.dataset.cfield] = el.value;
        saveState();
      });
    });

    root.querySelectorAll("[data-del-photo]").forEach((b) => {
      b.onclick = () => { visit.photos = visit.photos.filter((p) => p.id !== b.dataset.delPhoto); saveState(); renderSurvey(root); };
    });
  }

  function renderWizardStepContent(stepIdx, visit, school, a, readOnly, tlLive, pendingItems) {
    const dis = readOnly ? "disabled" : "";
    const previousOpenATTs = state.atts.filter((x) => x.schoolCode === school.code && x.status !== "Closed");

    if (stepIdx === 0) {
      return `
        <h2 class="h5 fw-bold mb-1">Pre-Visit Snapshot &amp; On-Campus Geo-Fenced Check-In</h2>
        <p class="small text-muted mb-3">Review EMMIS pre-filled data &amp; previous open issues before visiting. Marking "Visited" requires GPS check-in inside campus radius (${state.config.gpsRadiusM}m).</p>
        <div class="row g-3 mb-3">
          <div class="col-md-6">
            <div class="p-3 rounded-3 h-100 border ${visit.checkedIn ? "bg-success bg-opacity-10 border-success" : "bg-light"}">
              <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div class="fw-semibold"><i class="bi bi-geo-alt-fill me-1 ${visit.checkedIn ? "text-success" : "text-primary"}"></i>Check-In Gate (Mobile Only)</div>
                ${visit.checkedIn ? `<span class="badge text-bg-success">Verified</span>` : `<span class="badge text-bg-warning">Required</span>`}
              </div>
              ${visit.checkedIn ? `
                <div class="small">
                  <div><strong>Time:</strong> ${esc(visit.checkInTime)}</div>
                  <div><strong>Coords:</strong> ${visit.checkInLat}, ${visit.checkInLng}</div>
                  <div><strong>Distance:</strong> <span class="text-success fw-semibold">${visit.checkInDistanceM} m</span> (limit: ${state.config.gpsRadiusM} m)</div>
                </div>` : `
                <p class="small text-muted mb-2">${school.hasGIS ? `Registered Pin: <code>${school.lat}, ${school.lng}</code>.` : `<span class="text-danger fw-semibold">Missing GIS coordinates!</span> Fallback pin capture available.`}</p>
                ${!readOnly ? `<button type="button" class="btn btn-primary btn-sm" id="btnTriggerCheckIn"><i class="bi bi-geo-alt me-1"></i> Simulate Geo-Fenced Check-In</button>` : ""}`}
            </div>
          </div>
          <div class="col-md-6">
            <div class="p-3 rounded-3 h-100 prefill-box">
              <div class="fw-semibold text-primary mb-2"><i class="bi bi-database-check me-1"></i>Auto-Pulled from EMMIS (Snapshot)</div>
              <div class="row g-2 small">
                <div class="col-6">Teaching Staff: <strong>${school.emmis.teachers}</strong></div>
                <div class="col-6">Enrolment: <strong>${school.emmis.enrollment}</strong></div>
                <div class="col-6">Fire Extinguishers: <strong>${school.emmis.fireExtinguishers}</strong></div>
                <div class="col-6">Drinking Water: <strong>${school.emmis.drinkingWater ? "Yes" : "No"}</strong></div>
                <div class="col-6">Boys/Girls Toilets: <strong>${school.emmis.boysToilet} / ${school.emmis.girlsToilet}</strong></div>
                <div class="col-6">CWSN Toilet: <strong>${school.emmis.cwsnToilet ? "Yes" : "No"}</strong></div>
              </div>
              <div class="text-muted mt-2" style="font-size:.73rem;">Differences create a <strong>Mismatch Alert + ATT</strong> (never overwrite EMMIS directly).</div>
            </div>
          </div>
        </div>
        <h3 class="h6 fw-bold mb-2">Open Action Points to Re-Check (${previousOpenATTs.length})</h3>
        ${previousOpenATTs.length ? `<ul class="list-group">${previousOpenATTs.map((x) => `<li class="list-group-item d-flex flex-wrap justify-content-between gap-2 small"><div><span class="badge ${x.isMismatch ? "text-bg-warning" : "text-bg-danger"} me-1">${esc(x.session)} · ${esc(x.type)}</span>${esc(x.issue)}</div><span class="text-muted">Due: ${esc(x.dueDate)}</span></li>`).join("")}</ul>` : `<div class="small text-success"><i class="bi bi-check-circle me-1"></i>No pending issues!</div>`}`;
    }

    if (stepIdx === 1) {
      const pedFields = [
        { k: "intro", label: "a) Lesson Introduction", opts: ["Engaging and connects prior knowledge", "Clear", "Basic"] },
        { k: "clarity", label: "b) Clarity of Explanation", opts: ["Clear and Accurate", "Sometimes Clear", "Difficult to understand"] },
        { k: "questioning", label: "d) Art of Questioning", opts: ["Higher order and probing questions", "Uses mostly recall questions", "Very limited questioning"] },
        { k: "interaction", label: "e) Classroom Interaction", opts: ["Regular interaction (two-way)", "Some interaction", "Predominantly one-way"] },
        { k: "participation", label: "f) Student Participation", opts: ["Majority participation", "Limited participation", "Passive Classroom"] },
        { k: "teachingAid", label: "g) Use of Teaching Aids / ICT", opts: ["Appropriate Use", "Limited Use", "No use / Ineffective"] },
        { k: "timeMgmt", label: "h) Classroom & Time Management", opts: ["Well managed", "Occasional disruption", "Poor Management"] },
        { k: "assessment", label: "k) Continuous Assessment", opts: ["Regular with in classroom teaching", "At the end of class", "Only has home-work"] }
      ];
      return `
        <h2 class="h5 fw-bold mb-1">Classroom Observation Tool (Sections A–D)</h2>
        <p class="small text-muted mb-3">Quick ratings on site; long text notes can be finished later on computer/Web before final submission.</p>
        <div class="row g-3 mb-3">
          <div class="col-md-4"><label class="form-label small">Subject Teacher Name <span class="text-danger">*</span></label><input class="form-control" data-field="teacherName" value="${esc(a.teacherName || "")}" ${dis} placeholder="e.g., Smt. Sunita Rai"></div>
          <div class="col-md-4"><label class="form-label small">Subject <span class="text-danger">*</span></label><input class="form-control" data-field="subject" value="${esc(a.subject || "")}" ${dis} placeholder="e.g., Mathematics"></div>
          <div class="col-md-2"><label class="form-label small">Class</label><input class="form-control" data-field="obsClass" value="${esc(a.obsClass || "")}" ${dis}></div>
          <div class="col-md-2"><label class="form-label small">Duration</label><input class="form-control" data-field="obsDuration" value="${esc(a.obsDuration || "40 mins")}" ${dis}></div>
          <div class="col-md-6"><label class="form-label small">Topic Observed</label><input class="form-control" data-field="topic" value="${esc(a.topic || "")}" ${dis}></div>
          <div class="col-md-3"><label class="form-label small">Lesson Plan</label><select class="form-select" data-field="lessonPlan" ${dis}>${["","Adequate","Some gaps in sequencing","Inadequate"].map((o) => `<option ${a.lessonPlan === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-3"><label class="form-label small">Aligned w/ LO?</label><select class="form-select" data-field="loAligned" data-live-refresh="1" ${dis}>${["","Yes","Partially aligned","No"].map((o) => `<option ${a.loAligned === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
        </div>
        <div class="row g-3 mb-3">
          ${pedFields.map((pf) => `<div class="col-12"><fieldset><legend class="form-label small mb-1">${esc(pf.label)}</legend><div class="rating-group">${pf.opts.map((opt) => `<label class="rating-option"><input type="radio" name="ped_${pf.k}" value="${esc(opt)}" data-field="${pf.k}" ${a[pf.k] === opt ? "checked" : ""} ${dis}><span>${esc(opt)}</span></label>`).join("")}</div></fieldset></div>`).join("")}
        </div>
        <div class="border-top pt-3">
          <div class="badge text-bg-info mb-2"><i class="bi bi-laptop me-1"></i>Long Text — Finish at Home / Office Web OK</div>
          <div class="row g-3">
            <div class="col-md-4"><label class="form-label small">D.a) Strength</label><textarea class="form-control" rows="3" data-field="obsStrength" ${dis}>${esc(a.obsStrength || "")}</textarea></div>
            <div class="col-md-4"><label class="form-label small">D.b) Weakness / Gap</label><textarea class="form-control" rows="3" data-field="obsWeakness" ${dis}>${esc(a.obsWeakness || "")}</textarea></div>
            <div class="col-md-4"><label class="form-label small">D.c) Mentoring Suggestions</label><textarea class="form-control" rows="3" data-field="obsSuggestions" ${dis}>${esc(a.obsSuggestions || "")}</textarea></div>
          </div>
        </div>`;
    }

    if (stepIdx === 2) {
      const tMismatch = a.teachersActual !== undefined && a.teachersActual !== "" && Number(a.teachersActual) !== school.emmis.teachers;
      return `
        <h2 class="h5 fw-bold mb-1">Manpower, Enrolment, Dropouts &amp; SMC/SMDC (Sections 1–6)</h2>
        <div class="row g-3 mt-1">
          <div class="col-md-6">
            <label class="form-label small">Teaching Staff (Actual on Ground) <span class="text-danger">*</span></label>
            <div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.teachers}</strong></span><input type="number" class="form-control" data-field="teachersActual" data-live-refresh="1" value="${esc(a.teachersActual ?? "")}" ${dis}></div>
            ${tMismatch ? `<div class="mismatch-alert"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>EMMIS Mismatch:</strong> Portal shows <strong>${school.emmis.teachers}</strong>, ground found <strong>${a.teachersActual}</strong>. Auto-creates an <strong>ATT alert</strong> — does NOT overwrite EMMIS.</div>` : ""}
          </div>
          <div class="col-md-6"><label class="form-label small">Non-Teaching Staff (Actual)</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.nonTeaching}</strong></span><input type="number" class="form-control" data-field="nonTeachingActual" value="${esc(a.nonTeachingActual ?? "")}" ${dis}></div></div>
          <div class="col-md-6"><label class="form-label small">Student Enrolment (Actual)</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.enrollment}</strong></span><input type="number" class="form-control" data-field="enrollmentActual" value="${esc(a.enrollmentActual ?? "")}" ${dis}></div></div>
          <div class="col-md-6"><label class="form-label small">Students Present Today</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.attendanceToday}</strong></span><input type="number" class="form-control" data-field="attendanceActual" value="${esc(a.attendanceActual ?? "")}" ${dis}></div></div>
          <div class="col-md-6"><label class="form-label small">Teacher-Guardian System?</label><select class="form-select" data-field="teacherGuardian" ${dis}>${["","Yes","Partially","No"].map((o) => `<option ${a.teacherGuardian === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-6"><label class="form-label small">SMC / SMDC as per RTE?</label><select class="form-select" data-field="smcRte" ${dis}>${["","Yes","No"].map((o) => `<option ${a.smcRte === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
        </div>`;
    }

    if (stepIdx === 3) {
      return `
        <h2 class="h5 fw-bold mb-1">PM POSHAN Review &amp; EMMIS Data Verification (Sections 7–8)</h2>
        <div class="row g-3 mt-1">
          <div class="col-md-4"><label class="form-label small">Kitchen Shed Available?</label><select class="form-select" data-field="kitchenShed" ${dis}>${["","Yes","No"].map((o) => `<option ${a.kitchenShed === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Meal as per Menu?</label><select class="form-select" data-field="mealAsMenu" ${dis}>${["","Yes","No"].map((o) => `<option ${a.mealAsMenu === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Food Quality &amp; Hygiene</label><select class="form-select" data-field="mealQuality" data-live-refresh="1" ${dis}>${["","Good","Average","Poor"].map((o) => `<option ${a.mealQuality === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Tithi Bhoj Provided</label><input type="number" class="form-control" data-field="tithiBhojCount" value="${esc(a.tithiBhojCount ?? "")}" ${dis}></div>
          <div class="col-md-4"><label class="form-label small">Attendance Tally w/ EMMIS?</label><select class="form-select" data-field="emmisAttTally" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisAttTally === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Staff/Student Profiles Upgraded?</label><select class="form-select" data-field="emmisStaffUpgraded" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisStaffUpgraded === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
        </div>`;
    }

    if (stepIdx === 4) {
      const fMismatch = a.fireExtinguishersActual !== undefined && a.fireExtinguishersActual !== "" && Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers;
      return `
        <h2 class="h5 fw-bold mb-1">Physical Infrastructure &amp; Safety Audit (Section 9)</h2>
        <div class="row g-3 mt-1">
          <div class="col-md-6">
            <label class="form-label small">No. of <strong>Functional</strong> Fire Extinguishers <span class="text-danger">*</span></label>
            <div class="input-group"><span class="input-group-text small bg-light">EMMIS Owned: <strong>${school.emmis.fireExtinguishers}</strong></span><input type="number" class="form-control" data-field="fireExtinguishersActual" data-live-refresh="1" value="${esc(a.fireExtinguishersActual ?? "")}" ${dis}></div>
            ${fMismatch ? `<div class="mismatch-alert"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Mismatch Alert:</strong> EMMIS shows <strong>${school.emmis.fireExtinguishers}</strong> owned, only <strong>${a.fireExtinguishersActual}</strong> functional. Auto-creates <strong>ATT for HoI</strong> — does <u>NOT</u> overwrite EMMIS!</div>` : ""}
          </div>
          <div class="col-md-3"><label class="form-label small">Safe Drinking Water? <span class="text-danger">*</span></label><select class="form-select" data-field="drinkingWaterActual" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.drinkingWaterActual === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-3"><label class="form-label small">CWSN Toilet?</label><select class="form-select" data-field="cwsnToiletActual" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.cwsnToiletActual === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Functional Computers</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: ${school.emmis.computers}</span><input type="number" class="form-control" data-field="computersActual" value="${esc(a.computersActual ?? school.emmis.computers)}" ${dis}></div></div>
          <div class="col-md-4"><label class="form-label small">Sanitary Vending &amp; Incinerator?</label><select class="form-select" data-field="sanitaryMachine" ${dis}>${["","Yes","No","N/A"].map((o) => `<option ${a.sanitaryMachine === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Sick Room / First Aid?</label><select class="form-select" data-field="firstAid" ${dis}>${["","Yes","No"].map((o) => `<option ${a.firstAid === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
        </div>`;
    }

    if (stepIdx === 5) {
      const activeCustom = state.dynamicFields.filter((f) => f.active);
      return `
        <h2 class="h5 fw-bold mb-1">Wall Displays, Policy Compliance &amp; Dynamic Fields (Sections 10–20)</h2>
        <div class="row g-3 mb-3 mt-1">
          <div class="col-md-4"><label class="form-label small">LO Chart on Wall?</label><select class="form-select" data-field="wallLOChart" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallLOChart === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Emergency Evacuation Plan?</label><select class="form-select" data-field="wallEmergencyPlan" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallEmergencyPlan === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Mano-Darpan &amp; Tele-Manas?</label><select class="form-select" data-field="wallManoDarpan" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallManoDarpan === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">ToFEI Guidelines?</label><select class="form-select" data-field="tofeiFollowed" ${dis}>${["","Yes","No"].map((o) => `<option ${a.tofeiFollowed === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">POCSO &amp; COTPA Awareness?</label><select class="form-select" data-field="pocsoAwareness" ${dis}>${["","Yes","No"].map((o) => `<option ${a.pocsoAwareness === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Disaster / Fire Drill?</label><select class="form-select" data-field="fireDrillDone" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.fireDrillDone === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">50-Hr CPD (NEP 2020)</label><input class="form-control" data-field="cpd50Hours" value="${esc(a.cpd50Hours || "")}" ${dis}></div>
          <div class="col-md-4"><label class="form-label small">SDP Prepared?</label><select class="form-select" data-field="sdpPrepared" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.sdpPrepared === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          <div class="col-md-4"><label class="form-label small">Vidyanjali Uploaded?</label><select class="form-select" data-field="vidyanjaliUploaded" ${dis}>${["","Yes","No"].map((o) => `<option ${a.vidyanjaliUploaded === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
        </div>
        <div class="border-top pt-3">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h3 class="h6 fw-bold mb-0"><i class="bi bi-ui-checks-grid text-primary me-1"></i>Dynamic SCERT / Programme Fields</h3>
            <span class="badge text-bg-light border">${activeCustom.length} active</span>
          </div>
          <div class="row g-3">
            ${activeCustom.map((f) => `
              <div class="col-md-6">
                <label class="form-label small">${esc(f.label)} ${f.photoRequired ? '<span class="badge text-bg-info ms-1">Photo Req</span>' : ""}</label>
                ${f.type === "select" ? `<select class="form-select" data-cfield="${f.id}" ${dis}><option value="">Select...</option>${(f.options || ["Yes","No"]).map((o) => `<option ${(visit.customAnswers?.[f.id] || "") === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
                  : f.type === "textarea" ? `<textarea class="form-control" rows="2" data-cfield="${f.id}" ${dis}>${esc(visit.customAnswers?.[f.id] || "")}</textarea>`
                  : `<input type="${f.type}" class="form-control" data-cfield="${f.id}" value="${esc(visit.customAnswers?.[f.id] || "")}" ${dis}>`}
              </div>`).join("")}
          </div>
        </div>`;
    }

    return `
      <h2 class="h5 fw-bold mb-1">HoI Report, Live Evidence Photos &amp; Final Submit Gate</h2>
      <div class="mb-3 mt-2">
        <label class="form-label small">Section 22 · Report / Feedback by HoI &amp; BRC/CRC (Complete on Web or Mobile)</label>
        <textarea class="form-control" rows="3" data-field="hoiRemarks" ${dis} placeholder="Summarize academic, manpower, teacher, student & infrastructure feedback...">${esc(a.hoiRemarks || "")}</textarea>
      </div>
      <div class="mb-3">
        <h3 class="h6 fw-bold mb-2"><i class="bi bi-images text-primary me-1"></i>Captured Live Geo-Tagged Photos (${(visit.photos || []).length})</h3>
        <div class="row g-2">
          ${(visit.photos || []).map((p) => `
            <div class="col-6 col-md-4"><div class="photo-thumb-card">
              <div style="height:100px;background:${p.color};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:.5rem;text-align:center;"><i class="bi bi-camera-fill fs-3 opacity-75"></i><span style="font-size:.7rem;" class="fw-semibold">${esc(p.section)}</span></div>
              <div class="photo-thumb-meta">
                <div class="fw-semibold text-truncate">${esc(p.caption)}</div>
                <div class="text-muted"><i class="bi bi-geo-alt-fill text-success"></i> ${p.lat}, ${p.lng} (±${esc(p.acc)})</div>
                <div class="d-flex justify-content-between align-items-center mt-1"><span class="text-muted">${esc(p.time)}</span>${!readOnly ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" data-del-photo="${p.id}" style="min-block-size:24px;"><i class="bi bi-trash"></i></button>` : ""}</div>
              </div>
            </div></div>`).join("") || `<div class="col-12"><div class="alert alert-light border small text-muted mb-0">No photos captured yet. Click <strong>Live Photo</strong> below.</div></div>`}
        </div>
      </div>
      <div class="p-3 rounded-3 mb-3 border ${tlLive.level === "red" ? "bg-danger bg-opacity-10 border-danger" : tlLive.level === "yellow" ? "bg-warning bg-opacity-10 border-warning" : "bg-success bg-opacity-10 border-success"}">
        <div class="d-flex justify-content-between align-items-center mb-1"><span class="fw-bold small">Auto-Calculated Traffic-Light Status</span>${trafficBadge(tlLive.level)}</div>
        <ul class="small mb-0 ps-3">${tlLive.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      </div>
      <div class="p-3 rounded-3 bg-light border">
        <div class="fw-semibold small mb-2"><i class="bi bi-shield-check me-1 text-primary"></i>Submission Readiness Gate</div>
        ${pendingItems.length === 0 ? `<div class="small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>All checks passed! Ready to submit.</div>` : `<ul class="small text-danger mb-0 ps-3">${pendingItems.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>`}
      </div>`;
  }

  function getSubmitBlockers(visit) {
    const a = visit.answers || {};
    const errs = [];
    if (!visit.checkedIn) errs.push("On-campus Geo-Fenced Check-In is required (Step 1).");
    if ((visit.photos || []).length === 0) errs.push("Capture at least 1 live geo-tagged campus photo.");
    if (!a.teacherName) errs.push("Subject Teacher Name is required (Step 2).");
    if (!a.subject) errs.push("Observed Subject is required (Step 2).");
    if (a.teachersActual === undefined || a.teachersActual === "") errs.push("Actual Teaching Staff count is required (Step 3).");
    if (a.fireExtinguishersActual === undefined || a.fireExtinguishersActual === "") errs.push("Functional Fire Extinguishers count is required (Step 5).");
    if (!a.drinkingWaterActual) errs.push("Safe Drinking Water status is required (Step 5).");
    return errs;
  }

  function handleSurveySubmit(visit, school, tlLive, blockers) {
    if (blockers.length > 0) { showToast(`Cannot submit yet: ${blockers[0]}`, "danger"); return; }
    visit.status = "Submitted";
    visit.trafficLight = tlLive.level;
    const a = visit.answers || {};
    let autoCreated = 0;

    if (Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers && !state.atts.some((x) => x.visitId === visit.id && x.mismatchField === "NoOfFireExtinguishers")) {
      state.atts.unshift({
        id: "ATT-2627-" + Math.floor(200 + Math.random() * 799), session: visit.session,
        visitId: visit.id, schoolCode: school.code, category: "EMMIS Data Mismatch",
        severity: "Yellow", type: "EMMIS Mismatch Alert", isMismatch: true,
        mismatchField: "NoOfFireExtinguishers", emmisVal: school.emmis.fireExtinguishers, groundVal: Number(a.fireExtinguishersActual),
        issue: `Fire extinguishers: EMMIS shows ${school.emmis.fireExtinguishers} owned, ground verified ${a.fireExtinguishersActual} functional.`,
        recommendedAction: "Refill/replace expired extinguishers (do NOT overwrite EMMIS asset count).",
        owner: `HoI (${school.hoi})`, dueDate: "2027-01-15", status: "Pending", atrRemarks: "", escalated: false
      });
      autoCreated++;
    }
    if (Number(a.teachersActual) !== school.emmis.teachers && !state.atts.some((x) => x.visitId === visit.id && x.mismatchField === "TeachingStaff")) {
      state.atts.unshift({
        id: "ATT-2627-" + Math.floor(200 + Math.random() * 799), session: visit.session,
        visitId: visit.id, schoolCode: school.code, category: "EMMIS Data Mismatch",
        severity: "Yellow", type: "EMMIS Mismatch Alert", isMismatch: true,
        mismatchField: "TeachingStaff", emmisVal: school.emmis.teachers, groundVal: Number(a.teachersActual),
        issue: `Teaching staff mismatch: EMMIS shows ${school.emmis.teachers}, ground found ${a.teachersActual}.`,
        recommendedAction: "Update employee posting/transfer records in EMMIS Employee Module.",
        owner: "EMMIS Data In-Charge / Block Admin", dueDate: "2027-01-12", status: "Pending", atrRemarks: "", escalated: false
      });
      autoCreated++;
    }

    logAudit(`Submitted ${visit.id} for ${school.name} (${tlLive.level.toUpperCase()})`);
    saveState();
    showToast(`Submitted (${tlLive.level.toUpperCase()})! ${autoCreated ? autoCreated + " Mismatch ATT(s) created." : ""}`, "success");
    renderNav();
    renderSurvey(byId("viewRoot"));
  }

  // --------------------------------------------------------------------------
  // VIEW D: SCHOOLS & GIS READINESS (Year-Wise Status!)
  // --------------------------------------------------------------------------
  function renderSchools(root) {
    const filtered = scopedSchools().filter((s) => {
      const f = state.schoolFilter;
      const st = schoolStatsForYear(s.code);
      if (f.mgmt !== "all" && s.mgmtType !== f.mgmt) return false;
      if (f.category !== "all" && s.category !== f.category) return false;
      if (f.traffic !== "all" && (st.trafficLight || "none") !== f.traffic) return false;
      if (f.search && !(s.name.toLowerCase().includes(f.search.toLowerCase()) || s.udise.includes(f.search) || s.code.toLowerCase().includes(f.search.toLowerCase()))) return false;
      return true;
    });

    root.innerHTML = `
      <div class="mb-3">
        <h1 class="h4 fw-bold mb-0">Schools Directory, CRC Mapping &amp; GIS — AY ${esc(state.selectedYear)}</h1>
        <div class="text-muted small">Visit counts &amp; traffic-light badges reflect selected Academic Year (${esc(state.selectedYear)})</div>
      </div>
      <search class="emmis-card p-3 mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-md-4"><label class="form-label small mb-1" for="sfSearch">Search School / UDISE / Code</label><input id="sfSearch" type="search" class="form-control" value="${esc(state.schoolFilter.search)}" placeholder="Search..."></div>
          <div class="col-6 col-md-2"><label class="form-label small mb-1" for="sfCat">Category</label><select id="sfCat" class="form-select"><option value="all">All</option>${["PS","JHS","SS","SSS"].map((c) => `<option ${state.schoolFilter.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
          <div class="col-6 col-md-3"><label class="form-label small mb-1" for="sfMgmt">Management</label><select id="sfMgmt" class="form-select"><option value="all">All</option><option ${state.schoolFilter.mgmt === "Government" ? "selected" : ""}>Government</option><option ${state.schoolFilter.mgmt === "Private Unaided" ? "selected" : ""}>Private Unaided</option></select></div>
          <div class="col-md-3"><label class="form-label small mb-1" for="sfTL">Traffic Light</label><select id="sfTL" class="form-select"><option value="all">All</option><option value="green" ${state.schoolFilter.traffic === "green" ? "selected" : ""}>Green</option><option value="yellow" ${state.schoolFilter.traffic === "yellow" ? "selected" : ""}>Yellow</option><option value="red" ${state.schoolFilter.traffic === "red" ? "selected" : ""}>Red</option><option value="none" ${state.schoolFilter.traffic === "none" ? "selected" : ""}>Not Visited</option></select></div>
        </div>
      </search>
      <div class="emmis-card">
        <div tabindex="0" role="region" aria-label="Schools directory" class="table-wrapper stack-on-mobile">
          <table>
            <thead><tr><th>School &amp; UDISE</th><th>District / Block</th><th>Cluster (CRC)</th><th>Mgmt / Category</th><th>GIS Pin</th><th>Visits (${esc(state.selectedYear)})</th><th>Health</th></tr></thead>
            <tbody>
              ${filtered.map((s) => {
                const st = schoolStatsForYear(s.code);
                return `<tr>
                  <th><div>${esc(s.name)}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(s.code)} · UDISE ${esc(s.udise)}</div></th>
                  <td data-label="District / Block">${esc(getDistrict(s.districtId)?.name)} / ${esc(getBlock(s.blockId)?.name)}</td>
                  <td data-label="CRC">${esc(getCRC(s.crcCode)?.name || s.crcCode)}</td>
                  <td data-label="Mgmt / Cat"><span class="badge text-bg-light border text-dark">${esc(s.category)}</span><div class="text-muted" style="font-size:.72rem;">${esc(s.mgmtName)}</div></td>
                  <td data-label="GIS Pin">${s.hasGIS ? `<span class="badge text-bg-success"><i class="bi bi-geo-alt-fill me-1"></i>${s.lat.toFixed(3)}, ${s.lng.toFixed(3)}</span>` : `<span class="badge text-bg-danger"><i class="bi bi-exclamation-triangle me-1"></i>Missing Pin</span>`}</td>
                  <td data-label="Visits">${st.submittedCount} done / ${st.visitsCount} planned</td>
                  <td data-label="Health">${trafficBadge(st.trafficLight)}</td>
                </tr>`;
              }).join("") || `<tr><td colspan="7" class="text-center text-muted py-4">No matching schools.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    byId("sfSearch").oninput = (e) => { const pos = e.target.selectionStart; state.schoolFilter.search = e.target.value; renderSchools(root); const inp = byId("sfSearch"); inp.focus(); inp.setSelectionRange(pos, pos); };
    byId("sfCat").onchange = (e) => { state.schoolFilter.category = e.target.value; renderSchools(root); };
    byId("sfMgmt").onchange = (e) => { state.schoolFilter.mgmt = e.target.value; renderSchools(root); };
    byId("sfTL").onchange = (e) => { state.schoolFilter.traffic = e.target.value; renderSchools(root); };
  }

  // --------------------------------------------------------------------------
  // VIEW E: ATT / ATR / ANTR (YEAR-SCOPED)
  // --------------------------------------------------------------------------
  function renderATTs(root) {
    const allYear = scopedATTs();
    const list = allYear.filter((a) => {
      if (state.attFilter.status !== "all" && a.status !== state.attFilter.status) return false;
      if (state.attFilter.type === "mismatch" && !a.isMismatch) return false;
      if (state.attFilter.type === "ground" && a.isMismatch) return false;
      return true;
    });

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">ATT / ATR / ANTR — AY ${esc(state.selectedYear)}</h1>
          <div class="text-muted small">Corrective actions &amp; EMMIS Mismatch Alerts ${isArchiveYear() ? "(Read-Only Archive)" : ""}</div>
        </div>
        ${can("att", "create") && !isArchiveYear() ? `<button class="btn btn-primary btn-sm" id="btnNewAtt"><i class="bi bi-plus-circle me-1"></i> Assign New ATT</button>` : ""}
      </div>
      <div class="row g-2 mb-3">
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-red py-2 px-3"><div><div class="kpi-label">Overdue (ANTR)</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Overdue (ANTR)").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-yellow py-2 px-3"><div><div class="kpi-label">EMMIS Mismatches</div><div class="kpi-value fs-4">${allYear.filter((a) => a.isMismatch && a.status !== "Closed").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-info py-2 px-3"><div><div class="kpi-label">Pending / In Progress</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Pending" || a.status === "In Progress").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-green py-2 px-3"><div><div class="kpi-label">Closed (ATR Done)</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Closed").length}</div></div></div></div>
      </div>
      <div class="emmis-card p-3 mb-3">
        <div class="row g-2">
          <div class="col-sm-6 col-md-4"><label class="form-label small mb-1" for="afStatus">Status</label><select id="afStatus" class="form-select"><option value="all">All Statuses</option>${["Overdue (ANTR)","Pending","In Progress","Closed"].map((x) => `<option ${state.attFilter.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
          <div class="col-sm-6 col-md-4"><label class="form-label small mb-1" for="afType">Alert Source</label><select id="afType" class="form-select"><option value="all">All Sources</option><option value="mismatch" ${state.attFilter.type === "mismatch" ? "selected" : ""}>EMMIS Mismatch Alerts</option><option value="ground" ${state.attFilter.type === "ground" ? "selected" : ""}>Ground Findings</option></select></div>
        </div>
      </div>
      <div class="emmis-card">
        <div tabindex="0" role="region" aria-label="Action points table" class="table-wrapper stack-on-mobile">
          <table>
            <thead><tr><th>ID &amp; School</th><th>Issue &amp; Recommended Action</th><th>Owner &amp; Due</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.map((a) => {
                const sc = getSchool(a.schoolCode);
                return `<tr>
                  <th><div>${esc(a.id)} ${a.isMismatch ? `<span class="badge text-bg-warning">Mismatch</span>` : ""}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(sc?.name || a.schoolCode)}</div></th>
                  <td data-label="Issue"><div class="small fw-semibold">${esc(a.issue)}</div><div class="text-muted" style="font-size:.73rem;">Action: ${esc(a.recommendedAction)}</div>${a.atrRemarks ? `<div class="text-success mt-1" style="font-size:.73rem;"><i class="bi bi-chat-left-text me-1"></i>ATR: ${esc(a.atrRemarks)}</div>` : ""}</td>
                  <td data-label="Owner / Due"><div class="small">${esc(a.owner)}</div><div class="text-muted" style="font-size:.72rem;">Due: ${esc(a.dueDate)}</div></td>
                  <td data-label="Status"><span class="badge ${a.status === "Closed" ? "text-bg-success" : a.status === "Overdue (ANTR)" ? "text-bg-danger" : a.status === "In Progress" ? "text-bg-info" : "text-bg-warning"}">${esc(a.status)}</span>${a.escalated ? `<div class="text-danger mt-1" style="font-size:.7rem;"><i class="bi bi-arrow-up-circle-fill"></i> Escalated</div>` : ""}</td>
                  <td data-label="Actions"><div class="d-flex flex-wrap gap-1 justify-content-end">
                    ${!isArchiveYear() && (can("att", "updateATR") || can("att", "close")) ? `<button class="btn btn-sm btn-outline-primary" data-atr="${a.id}">Update ATR</button>` : ""}
                    ${!isArchiveYear() && a.isMismatch && a.status !== "Closed" ? `<button class="btn btn-sm btn-outline-success" data-recheck="${a.id}"><i class="bi bi-arrow-repeat"></i> Re-Check</button>` : ""}
                    ${!isArchiveYear() && can("att", "escalate") && !a.escalated && a.status !== "Closed" ? `<button class="btn btn-sm btn-outline-danger" data-esc="${a.id}">Escalate</button>` : ""}
                    ${isArchiveYear() ? `<span class="text-muted small">Archived</span>` : ""}
                  </div></td>
                </tr>`;
              }).join("") || `<tr><td colspan="5" class="text-center text-muted py-4">No action points for AY ${esc(state.selectedYear)}.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    byId("afStatus").onchange = (e) => { state.attFilter.status = e.target.value; renderATTs(root); };
    byId("afType").onchange = (e) => { state.attFilter.type = e.target.value; renderATTs(root); };
    const newBtn = byId("btnNewAtt"); if (newBtn) newBtn.onclick = openAddAttModal;
    root.querySelectorAll("[data-atr]").forEach((b) => b.onclick = () => openAtrModal(b.dataset.atr));
    root.querySelectorAll("[data-recheck]").forEach((b) => b.onclick = () => {
      const item = state.atts.find((x) => x.id === b.dataset.recheck);
      showToast(`Live EMMIS check: ${item.mismatchField} shows ${item.emmisVal} vs ground ${item.groundVal}. Update EMMIS module first!`, "info");
    });
    root.querySelectorAll("[data-esc]").forEach((b) => b.onclick = () => {
      const item = state.atts.find((x) => x.id === b.dataset.esc);
      item.escalated = true;
      logAudit(`Escalated ${item.id} (${state.selectedYear})`);
      saveState();
      showToast(`${item.id} escalated to higher authority.`, "warning");
      renderATTs(root);
    });
  }

  // --------------------------------------------------------------------------
  // VIEW F: ANALYTICS, YEAR-OVER-YEAR TRENDS & CLUSTER FEASIBILITY
  // --------------------------------------------------------------------------
  function renderReports(root) {
    const weeks = state.config.academicWeeks;
    const minV = state.config.minVisitsPerSchool;
    const cap = weeks * 2;
    const yearsAsc = [...DATA.ACADEMIC_YEARS].reverse();

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Analytics, Year-over-Year Trends &amp; Cluster Feasibility</h1>
          <div class="text-muted small">Compare 2024-25 → 2025-26 → 2026-27 side by side + actual Sikkim cluster capacity</div>
        </div>
        <div class="d-flex gap-2 no-print">
          <button class="btn btn-sm btn-outline-primary" id="btnExportCsv"><i class="bi bi-filetype-csv me-1"></i> Export CSV</button>
          <button class="btn btn-sm btn-primary" onclick="window.print()"><i class="bi bi-printer me-1"></i> Print PDF</button>
        </div>
      </div>

      <!-- Year-over-Year Comparison Chart -->
      <div class="emmis-card mb-3">
        <div class="emmis-card-header">
          <h2 class="h6 fw-bold mb-0"><i class="bi bi-graph-up-arrow me-1 text-primary"></i>Academic Year-Wise Quality Comparison (Scoped)</h2>
          <span class="small text-muted">Green vs Yellow vs Red submitted visits</span>
        </div>
        <div class="p-3"><div class="chart-box"><canvas id="chartYoY"></canvas></div></div>
      </div>

      <div class="row g-3 mb-3">
        <div class="col-md-4"><div class="kpi-tile kpi-green"><div><div class="kpi-label">Annual Capacity / CRCC (2/wk)</div><div class="kpi-value">${cap}</div><div class="kpi-sub">${weeks} weeks × 2 → max ${Math.floor(cap / minV)} schools</div></div></div></div>
        <div class="col-md-4"><div class="kpi-tile kpi-info"><div><div class="kpi-label">MAX Dept of Edn Cluster</div><div class="kpi-value">12</div><div class="kpi-sub">Dentam BAC (36 visits/yr → 18 wks)</div></div></div></div>
        <div class="col-md-4"><div class="kpi-tile kpi-purple"><div><div class="kpi-label">MAX All-Managements Cluster</div><div class="kpi-value">19</div><div class="kpi-sub">Nandok BAC (57 visits/yr → 28.5 wks)</div></div></div></div>
      </div>

      <div class="emmis-card mb-3">
        <div class="emmis-card-header">
          <h2 class="h6 fw-bold mb-0"><i class="bi bi-calculator me-1 text-primary"></i>Cluster Workload Feasibility (Actual DB Numbers)</h2>
          <span class="badge text-bg-success">Achievable by 1 Officer @ 2/wk</span>
        </div>
        <div tabindex="0" role="region" aria-label="Cluster workload feasibility" class="table-wrapper stack-on-mobile">
          <table>
            <thead><tr><th>District / Block</th><th>Cluster (CRC)</th><th>Dept of Edn</th><th>Other</th><th>Total</th><th>Visits/Yr (×${minV})</th><th>Verdict / Note</th></tr></thead>
            <tbody>
              ${DATA.CLUSTER_WORKLOAD.map((c) => `<tr>
                <th>${esc(c.district)}<div class="fw-normal text-muted" style="font-size:.73rem;">${esc(c.block)}</div></th>
                <td data-label="CRC">${esc(c.crc)}<div class="text-muted" style="font-size:.71rem;">${esc(c.code)}</div></td>
                <td data-label="Dept of Edn"><strong>${c.deptEdn}</strong></td>
                <td data-label="Other">${c.other}</td>
                <td data-label="Total"><strong>${c.deptEdn + c.other}</strong></td>
                <td data-label="Visits/Yr">${c.deptEdn * minV} <span class="text-muted small">(all: ${(c.deptEdn + c.other) * minV})</span></td>
                <td data-label="Note">${c.deptEdn === 0 ? `<span class="tl-badge tl-yellow"><span class="tl-dot"></span>${esc(c.note)}</span>` : `<span class="tl-badge tl-green"><span class="tl-dot"></span>Achievable · ${esc(c.note)}</span>`}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="emmis-card">
        <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-journal-text me-1 text-primary"></i>Recent Activity Log</h2></div>
        <div class="p-3"><ul class="list-group list-group-flush small">${state.auditLog.slice(0, 8).map((l) => `<li class="list-group-item px-0 d-flex flex-wrap justify-content-between gap-2"><span><strong>${esc(l.actor)}</strong> — ${esc(l.action)}</span><span class="text-muted">${esc(l.time)}</span></li>`).join("")}</ul></div>
      </div>`;

    if (window.Chart) {
      charts.push(new Chart(byId("chartYoY"), {
        type: "bar",
        data: {
          labels: yearsAsc.map((y) => y.id),
          datasets: [
            { label: "Green", data: yearsAsc.map((y) => scopedVisits(y.id).filter((v) => v.trafficLight === "green").length), backgroundColor: "#16a34a", borderRadius: 5 },
            { label: "Yellow", data: yearsAsc.map((y) => scopedVisits(y.id).filter((v) => v.trafficLight === "yellow").length), backgroundColor: "#f5b82e", borderRadius: 5 },
            { label: "Red", data: yearsAsc.map((y) => scopedVisits(y.id).filter((v) => v.trafficLight === "red").length), backgroundColor: "#dc2626", borderRadius: 5 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }, plugins: { legend: { position: "bottom" } } }
      }));
    }

    byId("btnExportCsv").onclick = () => {
      const rows = [["District", "Block", "CRCCode", "CRCName", "DeptOfEdn", "OtherMgmt", "Note"]];
      DATA.CLUSTER_WORKLOAD.forEach((c) => rows.push([c.district, c.block, c.code, `"${c.crc}"`, c.deptEdn, c.other, `"${c.note}"`]));
      const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `EMMIS_Feasibility_${state.selectedYear}.csv`; a.click();
      showToast("CSV exported!", "success");
    };
  }

  // --------------------------------------------------------------------------
  // VIEW G: GLOBAL CONFIG (Admin Sets Policy — Schedules Are Cluster-Only!)
  // --------------------------------------------------------------------------
  function renderConfig(root) {
    const editable = can("config", "edit") && !isArchiveYear();
    root.innerHTML = `
      <div class="mb-3">
        <h1 class="h4 fw-bold mb-0">Global Monitoring Settings</h1>
        <div class="text-muted small">Admin configures statewide parameters. <strong>Note:</strong> Individual visit schedules are created by <strong>Cluster (CRCC) users only</strong>.</div>
      </div>
      <div class="row g-3">
        <div class="col-lg-6">
          <form class="emmis-card p-3 p-md-4 h-100" id="configForm">
            <h2 class="h6 fw-bold mb-3"><i class="bi bi-sliders text-primary me-1"></i>Academic Cycle Rules</h2>
            <div class="row g-3">
              <div class="col-6"><label class="form-label small" for="cfgSess">Current Academic Year</label><input id="cfgSess" class="form-control" value="${esc(state.config.academicSession)}" ${editable ? "" : "disabled"}></div>
              <div class="col-6"><label class="form-label small" for="cfgMin">Min Visits / School / Year</label><input id="cfgMin" type="number" min="1" max="12" class="form-control" value="${state.config.minVisitsPerSchool}" ${editable ? "" : "disabled"}></div>
              <div class="col-6"><label class="form-label small" for="cfgStart">Session Start Date</label><input id="cfgStart" type="date" class="form-control" value="${state.config.startDate}" ${editable ? "" : "disabled"}></div>
              <div class="col-6"><label class="form-label small" for="cfgEnd">Session End Date</label><input id="cfgEnd" type="date" class="form-control" value="${state.config.endDate}" ${editable ? "" : "disabled"}></div>
              <div class="col-6"><label class="form-label small" for="cfgRadius">Geo-Fence Radius (m)</label><input id="cfgRadius" type="number" min="50" max="1000" step="10" class="form-control" value="${state.config.gpsRadiusM}" ${editable ? "" : "disabled"}></div>
              <div class="col-6"><label class="form-label small" for="cfgWeeks">Working School Weeks</label><input id="cfgWeeks" type="number" min="20" max="52" class="form-control" value="${state.config.academicWeeks}" ${editable ? "" : "disabled"}></div>
            </div>
            ${editable ? `<div class="mt-4"><button type="submit" class="btn btn-primary"><i class="bi bi-save me-1"></i> Save Settings</button></div>` : `<div class="small text-muted mt-3">Read-only for your role / archived year.</div>`}
            <div class="alert alert-info small mt-3 mb-0">
              <i class="bi bi-info-circle me-1"></i> To create or auto-fill a visit schedule, switch role to <strong>Cluster (CRCC / BRCC / AEO)</strong> → <em>Visits &amp; Schedule</em>.
            </div>
          </form>
        </div>
        <div class="col-lg-6">
          <div class="emmis-card p-3 p-md-4 h-100">
            <h2 class="h6 fw-bold mb-3"><i class="bi bi-diagram-3 text-primary me-1"></i>CRC ↔ School Mapping Summary</h2>
            <p class="small text-muted">Reuses existing <code>utblEIISSchoolLocationDetails.CRCEstablishmentCode</code>:</p>
            <div class="list-group list-group-flush small">
              ${DATA.CRCS.slice(0, 6).map((c) => `
                <div class="list-group-item px-0 d-flex justify-content-between align-items-center gap-2">
                  <div><div class="fw-semibold">${esc(c.name)}</div><div class="text-muted" style="font-size:.73rem;">${esc(getDistrict(c.districtId)?.name)} · ${esc(getBlock(c.blockId)?.name)} · ${esc(c.crcc)}</div></div>
                  <span class="badge text-bg-light border text-dark">${c.deptEdnCount} Dept / ${c.totalCount} total</span>
                </div>`).join("")}
            </div>
          </div>
        </div>
      </div>`;

    if (editable) {
      byId("configForm").onsubmit = (e) => {
        e.preventDefault();
        state.config.academicSession = byId("cfgSess").value;
        state.config.minVisitsPerSchool = Number(byId("cfgMin").value) || 3;
        state.config.startDate = byId("cfgStart").value;
        state.config.endDate = byId("cfgEnd").value;
        state.config.gpsRadiusM = Number(byId("cfgRadius").value) || 200;
        state.config.academicWeeks = Number(byId("cfgWeeks").value) || 40;
        logAudit(`Updated global config (radius ${state.config.gpsRadiusM}m, ${state.config.minVisitsPerSchool} visits/yr)`);
        saveState();
        showToast("Global settings saved!", "success");
      };
    }
  }

  // --------------------------------------------------------------------------
  // VIEW H: DYNAMIC FORM BUILDER
  // --------------------------------------------------------------------------
  function renderFormBuilder(root) {
    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Dynamic Form Builder (JSON Schema Engine)</h1>
          <div class="text-muted small">Add or toggle questions — updates live inside Step 6 of the Survey Form (Web &amp; Mobile)!</div>
        </div>
        <button class="btn btn-primary btn-sm" data-bs-toggle="modal" data-bs-target="#addFieldModal"><i class="bi bi-plus-circle me-1"></i> Add Question</button>
      </div>
      <div class="row g-3">
        <div class="col-lg-7">
          <div class="emmis-card"><div class="emmis-card-header"><h2 class="h6 fw-bold mb-0">Configured Dynamic Questions</h2></div>
            <div class="p-3">${state.dynamicFields.map((f) => `
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-2 px-3 mb-2 border rounded-3 ${f.active ? "bg-white" : "bg-light opacity-75"}">
                <div class="min-w-0"><div class="small fw-semibold">${esc(f.label)}</div><div class="text-muted" style="font-size:.73rem;">${esc(f.section)} · Type: <code>${esc(f.type)}</code> ${f.required ? "· Required" : ""} ${f.photoRequired ? "· Photo Req" : ""}</div></div>
                <div class="form-check form-switch mb-0"><input class="form-check-input" type="checkbox" ${f.active ? "checked" : ""} data-toggle-df="${f.id}"></div>
              </div>`).join("")}</div>
          </div>
        </div>
        <div class="col-lg-5">
          <div class="emmis-card h-100"><div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-braces me-1 text-primary"></i>Live Schema JSON</h2></div>
            <div class="p-3"><pre class="bg-dark text-light p-3 rounded-3 small mb-0" style="max-height:360px;overflow:auto;"><code>${esc(JSON.stringify({ version: "2026.1", form: "SchoolMonitoringFormat", dynamicFields: state.dynamicFields }, null, 2))}</code></pre></div>
          </div>
        </div>
      </div>`;

    root.querySelectorAll("[data-toggle-df]").forEach((cb) => {
      cb.onchange = () => {
        const f = state.dynamicFields.find((x) => x.id === cb.dataset.toggleDf);
        f.active = cb.checked; saveState(); showToast(`Question ${f.active ? "enabled" : "disabled"}!`, "info"); renderFormBuilder(root);
      };
    });
  }

  // --------------------------------------------------------------------------
  // VIEW I: LIVE PERMISSION MATRIX
  // --------------------------------------------------------------------------
  function renderPermissions(root) {
    const roles = Object.keys(DATA.ROLE_LABELS);
    root.innerHTML = `
      <div class="mb-3">
        <h1 class="h4 fw-bold mb-0">Dynamic Role &amp; Permission Matrix</h1>
        <div class="text-muted small">Notice <strong>Create / Manage Visit Schedules</strong> is enabled for <strong>Cluster (CRC)</strong> only!</div>
      </div>
      <div class="emmis-card">
        <div tabindex="0" role="region" aria-label="Permission matrix" class="table-wrapper">
          <table class="perm-table">
            <thead><tr><th>Module</th>${roles.map((r) => `<th>${esc(DATA.ROLE_LABELS[r].split(" ")[0])}<div class="fw-normal text-muted" style="font-size:.66rem;">${esc(r.toUpperCase())}</div></th>`).join("")}</tr></thead>
            <tbody>
              ${DATA.PERMISSION_MODULES.map((m) => `<tr><th>${esc(m.label)}</th>${roles.map((r) => {
                const hasView = (state.permissions[r]?.[m.key] || []).length > 0;
                const lockAdmin = r === "admin" && m.key === "permissions";
                return `<td><input type="checkbox" class="form-check-input" ${hasView ? "checked" : ""} ${lockAdmin ? "disabled" : ""} data-perm-role="${r}" data-perm-mod="${m.key}"></td>`;
              }).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;

    root.querySelectorAll("[data-perm-role]").forEach((cb) => {
      cb.onchange = () => {
        const r = cb.dataset.permRole, mod = cb.dataset.permMod;
        state.permissions[r][mod] = cb.checked ? ["view", "create", "edit", "export", "escalate", "close", "updateATR"] : [];
        saveState(); renderNav(); showToast(`Updated "${mod}" for ${DATA.ROLE_LABELS[r]}`, "success");
      };
    });
  }

  // --------------------------------------------------------------------------
  // VIEW J: FLOW & SSO BLUEPRINT
  // --------------------------------------------------------------------------
  function renderArchitecture(root) {
    root.innerHTML = `
      <div class="mb-3"><h1 class="h4 fw-bold mb-0">End-to-End Flow &amp; SSO Blueprint (Phase 1 Prototype)</h1><div class="text-muted small">Online-only Phase 1, Cluster-only scheduling, Academic Year-wise archiving</div></div>
      <div class="row g-3">
        <div class="col-12"><div class="emmis-card p-3 p-md-4"><h2 class="h6 fw-bold mb-3"><i class="bi bi-arrow-repeat text-primary me-1"></i>8-Step Monitoring Lifecycle</h2>
          <div class="row g-2 small">${[
            ["1. Global Setup", "IT Cell sets academic year, min 3 visits/school/yr & GPS radius"],
            ["2. Cluster Schedule", "ONLY Cluster (CRCC) creates or auto-fills schedules for their CRC"],
            ["3. Pre-Visit Snapshot", "EMMIS counts & prior open ATTs auto-loaded for preparation"],
            ["4. Geo Check-In", "Mobile verifies GPS inside campus radius (mock-GPS blocked!)"],
            ["5. Live Photos", "Camera-only section evidence stamped w/ Lat/Lon & timestamp"],
            ["6. Finish Anywhere", "Complete long text notes later on Web or Mobile (online draft)"],
            ["7. Submit & Score", "Auto G/Y/R traffic light + Mismatch Alerts (no EMMIS overwrite!)"],
            ["8. Year Archive", "Past academic years stay read-only for YoY comparison & audit"]
          ].map(([t, d]) => `<div class="col-6 col-lg-3"><div class="p-2 px-3 rounded-3 border h-100 bg-light"><div class="fw-bold text-primary mb-1">${esc(t)}</div><div class="text-muted">${esc(d)}</div></div></div>`).join("")}</div>
        </div></div>
        <div class="col-lg-6"><div class="emmis-card p-3 p-md-4 h-100"><h2 class="h6 fw-bold mb-2"><i class="bi bi-shield-lock text-success me-1"></i>Separate Microservice SSO (.NET 10 LTS)</h2>
          <ol class="small mb-0 ps-3">
            <li class="mb-2">User logs in to existing <strong>EMMIS Portal</strong> via IdentityServer.</li>
            <li class="mb-2">Opening the Monitoring domain runs a silent OIDC redirect — zero second login!</li>
            <li class="mb-0">In <strong>Flutter WebView</strong>, native login calls <code>POST /api/auth/webview-ticket</code> for a 30–60s single-use cookie ticket (never put Bearer JWT in URL!).</li>
          </ol>
        </div></div>
        <div class="col-lg-6"><div class="emmis-card p-3 p-md-4 h-100"><h2 class="h6 fw-bold mb-2"><i class="bi bi-database-exclamation text-warning me-1"></i>EMMIS Data Protection Rule</h2>
          <ul class="small mb-0 ps-3">
            <li class="mb-2"><strong>Never silently overwrite EMMIS</strong> (e.g., <code>10 owned</code> vs <code>6 functional</code> fire extinguishers).</li>
            <li class="mb-2">Store <code>PortalValue</code>, <code>ObservedValue</code>, and <code>MismatchFlag</code> per visit snapshot.</li>
            <li class="mb-0">Auto-create an <strong>ATT Alert</strong> for HoI / EMMIS In-Charge &amp; verify with <strong>Re-Check</strong>.</li>
          </ul>
        </div></div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // 4. MODALS (Geo Check-In, Live Camera, ATR, Add ATT, Add Field, SRS Notes)
  // --------------------------------------------------------------------------
  function openCheckInModal(visitId) {
    const visit = getVisit(visitId);
    const school = getSchool(visit.schoolCode);
    const radius = state.config.gpsRadiusM;
    byId("checkInModalBody").innerHTML = `
      <div class="small mb-3"><div class="fw-semibold">${esc(school.name)}</div><div class="text-muted">${school.hasGIS ? `Registered Pin: <code>${school.lat}, ${school.lng}</code>` : `<span class="text-danger fw-semibold">Missing GIS coordinates in EMMIS!</span>`} · Allowed radius: <strong>${radius}m</strong></div></div>
      <div class="mb-3"><label for="ciDistSlider" class="form-label small d-flex justify-content-between"><span>Simulated Distance from Gate</span><strong id="ciDistVal">${school.hasGIS ? "45 m" : "No Pin"}</strong></label><input type="range" class="form-range" id="ciDistSlider" min="10" max="600" step="5" value="45" ${school.hasGIS ? "" : "disabled"}></div>
      <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="ciMockGps"><label class="form-check-label small" for="ciMockGps">Simulate <strong>Fake / Mock GPS App</strong> detected</label></div>
      <div id="ciStatusBox" class="alert alert-success py-2 px-3 small mb-0"></div>`;

    const updateStatus = () => {
      const box = byId("ciStatusBox");
      const mock = byId("ciMockGps").checked;
      const dist = Number(byId("ciDistSlider").value);
      byId("ciDistVal").textContent = school.hasGIS ? `${dist} m` : "Missing Pin";
      if (mock) { box.className = "alert alert-danger py-2 px-3 small mb-0"; box.innerHTML = `<i class="bi bi-shield-x me-1"></i><strong>Blocked:</strong> Mock/Fake GPS detected.`; }
      else if (!school.hasGIS) { box.className = "alert alert-warning py-2 px-3 small mb-0"; box.innerHTML = `<i class="bi bi-pin-map-fill me-1"></i><strong>Fallback Mode:</strong> Capture current pin &amp; send for Block approval.`; }
      else if (dist > radius) { box.className = "alert alert-danger py-2 px-3 small mb-0"; box.innerHTML = `<i class="bi bi-exclamation-octagon-fill me-1"></i><strong>Too Far (${dist}m &gt; ${radius}m).</strong>`; }
      else { box.className = "alert alert-success py-2 px-3 small mb-0"; box.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i>Inside campus radius (${dist}m ≤ ${radius}m). Ready!`; }
    };
    byId("ciDistSlider").oninput = updateStatus;
    byId("ciMockGps").onchange = updateStatus;
    updateStatus();

    byId("btnConfirmCheckIn").onclick = () => {
      const mock = byId("ciMockGps").checked, dist = Number(byId("ciDistSlider").value);
      if (mock) { showToast("Blocked: Mock GPS detected!", "danger"); return; }
      if (school.hasGIS && dist > radius) { showToast(`Too far (${dist}m > ${radius}m).`, "danger"); return; }
      visit.checkedIn = true; visit.checkInDistanceM = school.hasGIS ? dist : 0;
      visit.checkInLat = school.lat ? +(school.lat + 0.0001).toFixed(4) : 27.2741;
      visit.checkInLng = school.lng ? +(school.lng + 0.0001).toFixed(4) : 88.1492;
      visit.checkInTime = nowLabel(); visit.status = "Draft (Checked-In)";
      logAudit(`Geo check-in at ${school.name} (${visit.checkInDistanceM}m)`);
      saveState(); bootstrap.Modal.getInstance(byId("checkInModal")).hide();
      showToast(`Checked in at ${school.name}!`, "success"); state.activeVisitId = visit.id; renderView();
    };
    new bootstrap.Modal(byId("checkInModal")).show();
  }

  function openCameraModal(visit) {
    const school = getSchool(visit.schoolCode);
    if (!visit.checkedIn) { showToast("Complete Geo-Fenced Check-In first!", "warning"); openCheckInModal(visit.id); return; }
    byId("camCoordsText").textContent = `${visit.checkInLat}, ${visit.checkInLng} (±9m)`;
    byId("camTimeText").textContent = nowLabel();
    byId("camCaptionInput").value = "";
    byId("btnShutterCapture").onclick = () => {
      const section = byId("camSectionSelect").value;
      const caption = byId("camCaptionInput").value.trim() || `${section} live evidence`;
      const colors = ["#346cb0", "#00a28a", "#0179a8", "#5f4b8b", "#b42318"];
      visit.photos = visit.photos || [];
      visit.photos.push({ id: "PH-" + Date.now(), section, caption, lat: visit.checkInLat, lng: visit.checkInLng, acc: "9m", time: nowLabel(), color: colors[visit.photos.length % colors.length] });
      logAudit(`Captured live GPS photo for ${school.name} (${section})`);
      saveState(); bootstrap.Modal.getInstance(byId("cameraModal")).hide();
      showToast("Live GPS photo stamped & saved!", "success"); renderSurvey(byId("viewRoot"));
    };
    new bootstrap.Modal(byId("cameraModal")).show();
  }

  function openAtrModal(attId) {
    const item = state.atts.find((x) => x.id === attId);
    state.selectedAtrId = attId;
    byId("atrModalBody").innerHTML = `
      <div class="small mb-2 p-2 rounded-3 bg-light border"><strong>${esc(item.id)}</strong> — ${esc(item.issue)}</div>
      <div class="mb-3"><label for="atrStatusSel" class="form-label small">New Status</label><select id="atrStatusSel" class="form-select">${["Pending","In Progress","Overdue (ANTR)","Closed"].map((s) => `<option ${item.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
      <div class="mb-1"><label for="atrRemInput" class="form-label small">Action Taken Remarks (ATR)</label><textarea id="atrRemInput" class="form-control" rows="3" required>${esc(item.atrRemarks || "")}</textarea></div>`;
    new bootstrap.Modal(byId("atrModal")).show();
  }

  function openAddAttModal() {
    byId("attSchool").innerHTML = scopedSchools().map((s) => `<option value="${s.code}">${esc(s.name)}</option>`).join("");
    new bootstrap.Modal(byId("addAttModal")).show();
  }

  function renderSrsOffcanvas() {
    byId("srsOffcanvasBody").innerHTML = `
      <p class="small text-muted mb-3">Track final sign-off during client prototype walkthroughs.</p>
      ${state.srsNotes.map((item) => `
        <div class="p-2 px-3 mb-2 border rounded-3 bg-white">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
            <span class="small fw-bold">${item.id}. ${esc(item.topic)}</span>
            <select class="form-select form-select-sm w-auto py-0" data-srs-id="${item.id}" style="min-block-size:28px;font-size:.75rem;">
              ${["Open","Proposed","Recommended","Approved"].map((st) => `<option ${item.status === st ? "selected" : ""}>${st}</option>`).join("")}
            </select>
          </div>
          <div class="small text-muted mb-1">${esc(item.q)}</div>
          <div style="font-size:.72rem;" class="text-primary fw-medium">Owner: ${esc(item.owner)}</div>
        </div>`).join("")}`;
    byId("srsOffcanvasBody").querySelectorAll("[data-srs-id]").forEach((sel) => {
      sel.onchange = () => {
        const q = state.srsNotes.find((x) => x.id === Number(sel.dataset.srsId));
        q.status = sel.value; saveState(); showToast(`SRS #${q.id} → ${q.status}`, "success");
      };
    });
  }

  // --------------------------------------------------------------------------
  // 5. INIT & GLOBAL EVENTS
  // --------------------------------------------------------------------------
  function init() {
    if (IS_EMBEDDED) document.body.classList.add("is-embedded");

    populateYearDropdowns();
    renderLoginRoleCards();
    renderLoginScopeFields();

    byId("btnSimulateLogin").onclick = performSimulatedLogin;
    byId("btnResetDemo").onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState();
      populateYearDropdowns();
      renderLoginRoleCards();
      renderLoginScopeFields();
      showToast("Prototype reset to defaults.", "info");
    };

    const goSwitch = () => {
      state.session = null;
      saveState();
      if (IS_EMBEDDED) {
        byId("appShell").classList.add("d-none");
        byId("loginView").classList.remove("d-none");
        renderLoginRoleCards();
        renderLoginScopeFields();
      } else {
        state.previewDevice = "pc";
        saveState();
        applyHostPreview();
        renderLoginRoleCards();
        renderLoginScopeFields();
      }
    };
    byId("btnSwitchUser").onclick = goSwitch;
    byId("btnQuickSwitch").onclick = goSwitch;
    byId("btnLogout").onclick = () => { goSwitch(); showToast("Signed out (Single Sign-Out).", "info"); };

    // Global Academic Year switcher
    byId("globalAcademicYear").onchange = (e) => {
      state.selectedYear = e.target.value;
      const firstV = scopedVisits()[0];
      if (firstV) state.activeVisitId = firstV.id;
      saveState();
      updateHeader();
      renderNav();
      renderView();
      showToast(`Viewing Academic Year ${state.selectedYear}${isArchiveYear() ? " (Read-Only Archive)" : ""}`, "info");
    };
    byId("btnBackToCurrentYear").onclick = () => {
      state.selectedYear = "2026-27";
      saveState();
      updateHeader();
      renderNav();
      renderView();
    };

    // In-app PC / Tab / Mob switcher buttons
    document.querySelectorAll("[data-vp]").forEach((btn) => {
      btn.onclick = () => switchPreview(btn.dataset.vp, state.previewOrientation);
    });

    // Host preview toolbar buttons
    document.querySelectorAll("[data-host-device]").forEach((btn) => {
      btn.onclick = () => {
        // Reload freshest state from iframe before switching back to PC
        state = loadState();
        state.previewDevice = btn.dataset.hostDevice;
        saveState();
        applyHostPreview();
      };
    });
    document.querySelectorAll("[data-host-orient]").forEach((btn) => {
      btn.onclick = () => {
        state = loadState();
        state.previewOrientation = btn.dataset.hostOrient;
        saveState();
        applyHostPreview();
      };
    });

    window.addEventListener("resize", fitPreviewFrame);
    window.addEventListener("message", (e) => {
      if (!IS_EMBEDDED && e.data?.type === "EMMIS_SET_PREVIEW") {
        state = loadState();
        state.previewDevice = e.data.device;
        state.previewOrientation = e.data.orientation;
        saveState();
        applyHostPreview();
      }
    });

    // Cluster Schedule Form Submit
    byId("clusterScheduleForm").onsubmit = (e) => {
      e.preventDefault();
      const scCode = byId("csSchool").value;
      const sc = getSchool(scCode);
      const id = "VIS-2627-C" + Math.floor(100 + Math.random() * 899);
      state.visits.unshift({
        id, schoolCode: scCode, visitNo: Number(byId("csVisitNo").value),
        session: state.selectedYear, scheduledDate: byId("csDate").value,
        officerName: state.session.displayName, officerRole: "crc",
        status: "Scheduled", visitType: "Regular Monitoring",
        notes: byId("csNotes").value.trim(), checkedIn: false, photos: [], answers: {}, customAnswers: {}
      });
      logAudit(`Cluster scheduled ${id} for ${sc.name} on ${byId("csDate").value}`);
      saveState();
      e.target.reset();
      bootstrap.Modal.getInstance(byId("clusterScheduleModal")).hide();
      showToast(`Scheduled visit ${id} for ${sc.name}!`, "success");
      renderView();
    };

    // ATR Form
    byId("atrForm").onsubmit = (e) => {
      e.preventDefault();
      const item = state.atts.find((x) => x.id === state.selectedAtrId);
      item.status = byId("atrStatusSel").value;
      item.atrRemarks = byId("atrRemInput").value.trim();
      logAudit(`Updated ATR for ${item.id} → ${item.status}`);
      saveState();
      bootstrap.Modal.getInstance(byId("atrModal")).hide();
      showToast(`ATR updated for ${item.id}`, "success");
      renderNav(); renderATTs(byId("viewRoot"));
    };

    // Add ATT Form
    byId("addAttForm").onsubmit = (e) => {
      e.preventDefault();
      const id = "ATT-2627-" + Math.floor(300 + Math.random() * 699);
      state.atts.unshift({
        id, session: state.selectedYear, visitId: state.activeVisitId || "", schoolCode: byId("attSchool").value,
        category: "Administrative Follow-Up", severity: byId("attSeverity").value, type: "Ground Finding",
        issue: byId("attIssue").value.trim(), recommendedAction: byId("attAction").value.trim(),
        owner: byId("attOwner").value.trim(), dueDate: byId("attDueDate").value,
        status: "Pending", atrRemarks: "", escalated: false, isMismatch: false
      });
      logAudit(`Created action point ${id}`);
      saveState(); e.target.reset();
      bootstrap.Modal.getInstance(byId("addAttModal")).hide();
      showToast(`Action point ${id} assigned!`, "success");
      renderNav(); renderATTs(byId("viewRoot"));
    };

    // Add Dynamic Field Form
    byId("addFieldForm").onsubmit = (e) => {
      e.preventDefault();
      state.dynamicFields.push({
        id: "cf_" + Date.now(), form: "School Monitoring", section: byId("dfSection").value,
        label: byId("dfLabel").value.trim(), type: byId("dfType").value,
        options: ["Yes", "Partially", "No", "N/A"], required: byId("dfRequired").checked,
        photoRequired: byId("dfPhotoRequired").checked, active: true
      });
      saveState(); e.target.reset();
      bootstrap.Modal.getInstance(byId("addFieldModal")).hide();
      showToast("Question added! Open Survey → Step 6.", "success");
      renderFormBuilder(byId("viewRoot"));
    };

    byId("srsOffcanvas").addEventListener("show.bs.offcanvas", renderSrsOffcanvas);

    // Boot state (host vs embedded iframe)
    if (!IS_EMBEDDED && state.previewDevice !== "pc") {
      applyHostPreview();
    } else if (state.session) {
      enterAppShell();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
