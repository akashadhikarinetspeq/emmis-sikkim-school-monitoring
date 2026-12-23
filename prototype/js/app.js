/* ============================================================================
   EMMIS — School Academic & Administrative Monitoring
   SMF-inspired Cluster Hub: Monthly Cadence (PS+JHS 2/wk, SS+SSS 1/wk),
   1 visit per school per month, Month/Week Calendar Views, Conduct/Resume flow.
   ============================================================================ */

(function () {
  "use strict";

  const DATA = window.EMMIS_DATA;
  const STORAGE_KEY = "emmis_smm_prototype_v12";
  const URL_PARAMS = new URLSearchParams(window.location.search);
  const IS_EMBEDDED = URL_PARAMS.get("embedded") === "1";
  const EMBEDDED_URL = "index.html?embedded=1&v=20261223s";
  const TODAY = DATA.TODAY_STR || "2026-12-22"; // Simulated "today" matching seed visits

  const DEVICE_DIMS = {
    tablet: { portrait: { w: 768, h: 1024 }, landscape: { w: 1024, h: 768 } },
    mobile: { portrait: { w: 390, h: 844 }, landscape: { w: 844, h: 390 } }
  };

  const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const byId = (id) => document.getElementById(id);

  const CSV_EXPORT_THRESHOLD = 1000; // > 1000 rows -> CSV, <= 1000 rows -> Excel (.xlsx)

  function defaultState() {
    return {
      session: null,
      selectedYear: "2026-27",
      scheduleViewMode: "month", // month | week | list
      selectedMonth: "2026-12",  // YYYY-MM
      selectedWeekStart: "2026-12-21", // Monday of current week
      previewDevice: "pc",
      previewOrientation: "portrait",
      activeView: "dashboard",
      activeVisitId: "VIS-2627-0101",
      activeWizardStep: 0,
      config: {
        academicSession: "2026-27",
        psJhsPerWeek: 2,
        ssSssPerWeek: 1,
        startDate: "2026-03-01",
        endDate: "2027-02-28",
        gpsRadiusM: 200
      },
      schools: structuredClone(DATA.SCHOOLS),
      visits: structuredClone(DATA.INITIAL_VISITS),
      atts: structuredClone(DATA.INITIAL_ATTS),
      blockValidations: structuredClone(DATA.INITIAL_BLOCK_VALIDATIONS || []),
      dynamicFields: structuredClone(DATA.INITIAL_DYNAMIC_FIELDS),
      permissions: structuredClone(DATA.INITIAL_PERMISSIONS),
      auditLog: [
        { time: "2026-12-22 10:05 AM", actor: "Smt. T. Wangchuk (CRCC)", action: "Checked in at JHS Sichey (Gangtok)" },
        { time: "2026-12-14 04:20 PM", actor: "Shri R. Subba (CRCC)", action: "Submitted visit for GPS Dentam Bazar (Red)" },
        { time: "2026-12-08 03:40 PM", actor: "Smt. T. Wangchuk (CRCC)", action: "Submitted visit for PM SHRI Sir Tashi Namgyal GSSS (Green)" }
      ],
      selectedLoginRole: "hq",
      selectedAtrId: null,
      schoolFilter: { mgmt: "all", category: "all", search: "", traffic: "all" },
      visitFilter: { status: "all", search: "", scope: "month" },
      attFilter: { status: "all", type: "all", ownerRole: "all" },
      crcReportFilter: { search: "", period: "year", fromDate: "", toDate: "", status: "all", category: "all", checkIn: "all", page: 1, pageSize: 5 }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.selectedYear) parsed.selectedYear = "2026-27";
        if (!parsed.selectedMonth) parsed.selectedMonth = "2026-12";
        if (!parsed.selectedWeekStart) parsed.selectedWeekStart = "2026-12-21";
        if (!parsed.scheduleViewMode) parsed.scheduleViewMode = "month";
        if (!parsed.previewDevice) parsed.previewDevice = "pc";
        if (!parsed.previewOrientation) parsed.previewOrientation = "portrait";
        if (parsed.session && !DATA.ROLE_LABELS[parsed.session.role]) parsed.session = null;
        if (!DATA.ROLE_LABELS[parsed.selectedLoginRole]) parsed.selectedLoginRole = "hq";
        if (!Array.isArray(parsed.blockValidations)) {
          parsed.blockValidations = structuredClone(DATA.INITIAL_BLOCK_VALIDATIONS || []);
        }
        if (parsed.permissions?.crc) {
          if (!parsed.permissions.crc.reports || parsed.permissions.crc.reports.length === 0) parsed.permissions.crc.reports = ["view", "export"];
          if (!parsed.permissions.crc.att?.includes("updateATR")) parsed.permissions.crc.att = ["view","create","updateATR","close","escalate"];
        }
        if (parsed.permissions?.block) {
          if (parsed.permissions.block.visits && !parsed.permissions.block.visits.includes("validate")) {
            parsed.permissions.block.visits.push("validate");
          }
          parsed.permissions.block.config = [];
        }
        if (parsed.permissions?.district) {
          parsed.permissions.district.config = [];
        }
        if (parsed.permissions?.hq) {
          parsed.permissions.hq.config = [];
          parsed.permissions.hq.formBuilder = [];
          parsed.permissions.hq.permissions = [];
        }
        if (parsed.permissions?.school?.att && !parsed.permissions.school.att.includes("close")) {
          parsed.permissions.school.att.push("close");
        }
        ["hq", "district", "block", "crc", "school"].forEach((rk) => {
          const list = parsed.permissions?.[rk]?.att;
          if (Array.isArray(list)) {
            if (!list.includes("create")) list.push("create");
            if (!list.includes("updateATR")) list.push("updateATR");
          }
        });
        if (!parsed.crcReportFilter) {
          parsed.crcReportFilter = { search: "", period: "year", fromDate: "", toDate: "", status: "all", category: "all", checkIn: "all", page: 1, pageSize: 5 };
        }
        return parsed;
      }
    } catch (_) {}
    return defaultState();
  }

  let state = loadState();
  let charts = [];

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const s = String(iso).slice(0, 10);
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso);
  }

  function nowLabel() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    return `${dd}/${mm}/${yyyy} ${time}`;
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

  function confirmDelete({ title = "Confirm Delete", message = "Are you sure you want to delete this item?", itemLabel = "", onConfirm }) {
    const modalEl = byId("confirmDeleteModal");
    byId("confirmDeleteModalLabel").innerHTML = `<i class="bi bi-exclamation-triangle-fill me-1"></i> ${esc(title)}`;
    byId("confirmDeleteMessage").textContent = message;
    const itemBox = byId("confirmDeleteItem");
    if (itemLabel) {
      itemBox.textContent = itemLabel;
      itemBox.classList.remove("d-none");
    } else {
      itemBox.classList.add("d-none");
      itemBox.textContent = "";
    }
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    const okBtn = byId("btnConfirmDeleteOk");
    okBtn.onclick = () => {
      modal.hide();
      if (typeof onConfirm === "function") onConfirm();
    };
    modal.show();
  }

  function emmisBreadcrumb(pageLabel) {
    return `<div class="emmis-breadcrumb"><i class="bi bi-house-door-fill"></i> / Home / School Monitoring / <span class="bc-active">${esc(pageLabel)}</span></div>`;
  }

  function initPopovers(container) {
    if (!window.bootstrap || !bootstrap.Popover) return;
    container.querySelectorAll('[data-bs-toggle="popover"]').forEach((el) => {
      new bootstrap.Popover(el, { html: true, sanitize: false, trigger: "focus", container: "body" });
    });
  }

  function destroyCharts() {
    charts.forEach((c) => { try { c.destroy(); } catch (_) {} });
    charts = [];
    document.querySelectorAll(".popover").forEach((p) => p.remove());
  }

  function defaultMonthForYear(yearId) {
    if (yearId === "2026-27") return "2026-12";
    if (yearId === "2025-26") return "2026-01";
    return "2024-11";
  }

  function formatMonthLabel(ym) {
    const [y, m] = ym.split("-").map(Number);
    return `${MONTH_NAMES[m - 1]} ${y}`;
  }

  function getMonthsForYear(yearId) {
    const startYear = Number(yearId.split("-")[0]);
    const list = [];
    // March of startYear -> February of startYear+1
    for (let i = 0; i < 12; i++) {
      const m = ((2 + i) % 12) + 1;
      const y = m >= 3 ? startYear : startYear + 1;
      list.push(`${y}-${String(m).padStart(2, "0")}`);
    }
    return list;
  }

  function getMonday(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    const day = d.getDay(); // 0=Sun..6=Sat
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
  }

  function addDays(dateStr, n) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }

  const getCurrentYearObj = () => DATA.ACADEMIC_YEARS.find((y) => y.id === state.selectedYear) || DATA.ACADEMIC_YEARS[0];
  const isArchiveYear = () => !getCurrentYearObj().isCurrent;
  const getDistrict = (id) => DATA.DISTRICTS.find((d) => d.id === Number(id));
  const getBlock = (id) => DATA.BLOCKS.find((b) => b.id === Number(id));
  const getCRC = (code) => DATA.CRCS.find((c) => c.code === code);
  const getSchool = (code) => state.schools.find((s) => s.code === code);
  const getVisit = (id) => state.visits.find((v) => v.id === id);
  const isClusterHead = (school) => school && school.code === school.crcCode;
  const isPsJhs = (cat) => cat === "PS" || cat === "JHS";

  // Check if a school already has ANY visit assigned in a given YYYY-MM
  function schoolVisitInMonth(schoolCode, ym) {
    return state.visits.find((v) => v.schoolCode === schoolCode && String(v.scheduledDate).slice(0, 7) === ym);
  }

  // Check if the current cluster already has ANY visit on a given YYYY-MM-DD (max 1 visit/day/CRCC!)
  function clusterVisitOnDate(dateStr) {
    const allowed = new Set(scopedSchools().map((x) => x.code));
    return state.visits.find((v) => allowed.has(v.schoolCode) && v.scheduledDate === dateStr);
  }

  // Show Green / Yellow / Red status reporting at ALL stakeholder levels including CRCC
  const showHealth = () => !!state.session;

  function getLatestValidationForVisit(visitId) {
    if (!visitId) return null;
    const list = (state.blockValidations || []).filter((bv) => bv.crcVisitId === visitId);
    if (!list.length) return null;
    return list.sort((a, b) => String(b.visitDate).localeCompare(String(a.visitDate)))[0];
  }

  function scopedBlockValidations(yearId = state.selectedYear) {
    const allowed = new Set(scopedSchools().map((x) => x.code));
    return (state.blockValidations || []).filter((bv) => bv.session === yearId && allowed.has(bv.schoolCode));
  }

  function getTLDef(level) {
    return (DATA.TRAFFIC_LIGHT_DEFS || []).find((d) => d.level === level) || null;
  }

  function validationVerdictBadge(verdict) {
    const v = String(verdict || "");
    if (v.startsWith("Fully")) return `<span class="badge text-bg-success"><i class="bi bi-patch-check-fill me-1"></i>${esc(v)}</span>`;
    if (v.startsWith("Partially")) return `<span class="badge text-bg-warning text-dark"><i class="bi bi-exclamation-circle me-1"></i>${esc(v)}</span>`;
    return `<span class="badge text-bg-danger"><i class="bi bi-exclamation-octagon-fill me-1"></i>${esc(v)}</span>`;
  }

  // Block Validation is optional (random check). If a submitted visit has a Block Validation,
  // Block's rating & remark get priority over CRCC's original rating everywhere!
  function getEffectiveVisitRating(visit) {
    if (!visit) return { level: null, remark: "", source: null, validation: null, crcLevel: null };
    const bv = getLatestValidationForVisit(visit.id);
    if (bv && bv.trafficLight) {
      return {
        level: bv.trafficLight,
        remark: bv.trafficLightRemark || "",
        source: "block",
        validation: bv,
        crcLevel: visit.trafficLight || null
      };
    }
    return {
      level: visit.trafficLight || null,
      remark: visit.trafficLightRemark || "",
      source: visit.trafficLight ? "crc" : null,
      validation: bv || null,
      crcLevel: visit.trafficLight || null
    };
  }

  function renderBlockValidationBannerHtml(visit) {
    if (!visit || visit.status !== "Submitted") return "";
    const bv = getLatestValidationForVisit(visit.id);
    const isBlock = state.session?.role === "block" && !isArchiveYear();
    if (!bv && !isBlock) return "";

    if (!bv && isBlock) {
      return `<div class="bv-feedback-card mb-3 no-print d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div class="small">
          <div class="fw-bold text-primary"><i class="bi bi-patch-check me-1"></i>Optional Random Block Surprise Visit</div>
          <div class="text-muted">Block validation is optional. You may randomly check this school to verify <strong>${esc(visit.officerName)}</strong>'s submitted survey — if validated, Block rating gets priority.</div>
        </div>
        <button type="button" class="btn btn-sm btn-primary" data-start-bv="${esc(visit.id)}"><i class="bi bi-geo-alt-fill me-1"></i>Surprise Visit / Validate</button>
      </div>`;
    }

    const cls = bv.trafficLight === "red" ? "is-red" : bv.trafficLight === "yellow" ? "is-yellow" : "is-green";
    return `<div class="bv-feedback-card ${cls} mb-3 no-print">
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
        <div>
          <div class="fw-bold small text-dark"><i class="bi bi-patch-check-fill text-primary me-1"></i>Block Validation &amp; Feedback <span class="text-muted fw-normal">(${esc(bv.id)} · Priority Rating Active)</span></div>
          <div class="text-muted" style="font-size:.74rem;">Validated by <strong>${esc(bv.officerName)}</strong> on <strong>${esc(fmtDate(bv.visitDate))}</strong> (GPS verified: ${esc(bv.checkInDistanceM)}m)</div>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-1">
          ${validationVerdictBadge(bv.validationStatus)}
          ${trafficBadge(bv.trafficLight, "block")}
          ${isBlock ? `<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="min-block-size:26px;font-size:.72rem;" data-start-bv="${esc(visit.id)}"><i class="bi bi-plus-lg me-1"></i>Re-Validate</button>` : ""}
        </div>
      </div>
      <div class="row g-2 small">
        <div class="col-md-6">
          <div class="p-2 bg-white border rounded-1 h-100">
            <div class="fw-semibold text-primary mb-1" style="font-size:.74rem;"><i class="bi bi-chat-left-quote me-1"></i>Feedback to CRCC (${esc(bv.crcOfficerName || visit.officerName)})</div>
            <div>${esc(bv.feedbackToCrc || "—")}</div>
          </div>
        </div>
        <div class="col-md-6">
          <div class="p-2 bg-white border rounded-1 h-100">
            <div class="fw-semibold text-dark mb-1" style="font-size:.74rem;"><i class="bi bi-clipboard2-check me-1"></i>Overall Survey Feedback &amp; Status Remark</div>
            <div>${esc(bv.overallFeedback || "—")}</div>
            ${bv.trafficLightRemark ? `<div class="text-muted mt-1" style="font-size:.74rem;"><strong>Status Remark:</strong> ${esc(bv.trafficLightRemark)}</div>` : ""}
          </div>
        </div>
      </div>
    </div>`;
  }

  // Responsible Role helpers for ATT/ATR tasks & Dashboard Notifications
  function inferOwnerRole(att) {
    if (att?.ownerRole) return att.ownerRole;
    const o = String(att?.owner || "").toLowerCase();
    if (o.includes("hq") || o.includes("department") || o.includes("state")) return "hq";
    if (o.includes("district") || o.includes("ceo")) return "district";
    if (o.includes("block") || o.includes("bac")) return "block";
    if (o.includes("crc") || o.includes("cluster")) return "crc";
    return "school";
  }

  function ownerRoleLabel(roleKey) {
    const found = (DATA.RESPONSIBLE_ROLES || []).find((r) => r.key === roleKey);
    return found ? found.label : (roleKey || "School");
  }

  function ownerRoleBadge(roleKey) {
    const map = {
      school:   { cls: "text-bg-primary", icon: "bi-building", lbl: "School" },
      crc:      { cls: "text-bg-success", icon: "bi-diagram-3", lbl: "Cluster" },
      block:    { cls: "text-bg-info text-white", icon: "bi-briefcase", lbl: "Block" },
      district: { cls: "text-bg-warning text-dark", icon: "bi-geo-alt", lbl: "District" },
      hq:       { cls: "text-bg-dark", icon: "bi-bank", lbl: "HQ / Dept" }
    };
    const m = map[roleKey] || map.school;
    return `<span class="badge ${m.cls}" style="font-size:.66rem;"><i class="bi ${m.icon} me-1"></i>${m.lbl}</span>`;
  }

  function formatOwnerLabelForRole(roleKey, school) {
    if (roleKey === "school") return school ? `School (${school.hoi})` : "School (HoI / Operator)";
    if (roleKey === "crc") {
      const c = school ? getCRC(school.crcCode) : null;
      return c ? `Cluster (${c.crcc})` : "Cluster (CRCC)";
    }
    if (roleKey === "block") {
      const b = school ? getBlock(school.blockId) : null;
      return b ? `Block (${b.name})` : "Block Office";
    }
    if (roleKey === "district") {
      const d = school ? getDistrict(school.districtId) : null;
      return d ? `District (${d.name})` : "District (CEO Office)";
    }
    return "Department / HQ";
  }

  function renderRoleTasksNotificationHtml() {
    const role = state.session?.role;
    if (!role) return "";
    const myTasks = scopedATTs()
      .filter((a) => a.status !== "Closed" && inferOwnerRole(a) === role)
      .sort((a, b) => {
        const ao = a.status === "Overdue (ANTR)" ? 0 : 1;
        const bo = b.status === "Overdue (ANTR)" ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return String(a.dueDate).localeCompare(String(b.dueDate));
      });
    const overdueCnt = myTasks.filter((a) => a.status === "Overdue (ANTR)").length;
    const soonLimit = addDays(TODAY, 7);
    const dueSoonCnt = myTasks.filter((a) => a.status !== "Overdue (ANTR)" && a.dueDate && a.dueDate >= TODAY && a.dueDate <= soonLimit).length;
    const roleTitle = ownerRoleLabel(role);

    if (!myTasks.length) {
      return `<div class="emmis-card p-2 px-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2 border-start border-4 border-success">
        <div class="small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Tasks to Look Into (${esc(roleTitle)}): No pending actions assigned to your role.</div>
        <button type="button" class="btn btn-sm btn-link p-0 text-decoration-none" data-go="att" style="min-block-size:24px;font-size:.76rem;">View Action Tracking →</button>
      </div>`;
    }

    const shown = myTasks.slice(0, 4);
    const extra = myTasks.length - shown.length;
    return `<details class="hier-node mb-3 border-start border-4 ${overdueCnt ? "border-danger" : "border-warning"}" id="dashTasksCollapse">
      <summary style="background:${overdueCnt ? "#fef5f5" : "#fffcf0"};">
        <div class="d-flex flex-wrap align-items-center gap-2 min-w-0">
          <span class="hier-caret"><i class="bi bi-chevron-right"></i></span>
          <span class="fw-bold small text-dark"><i class="bi bi-bell-fill ${overdueCnt ? "text-danger" : "text-warning"} me-1"></i>Tasks to Look Into — ${esc(roleTitle)}</span>
          <span class="badge ${overdueCnt ? "text-bg-danger" : "text-bg-warning text-dark"} rounded-pill">${myTasks.length} pending</span>
          ${overdueCnt ? `<span class="badge text-bg-danger">${overdueCnt} overdue</span>` : ""}
          ${dueSoonCnt ? `<span class="badge text-bg-warning text-dark">${dueSoonCnt} due soon</span>` : ""}
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="text-muted d-none d-sm-inline" style="font-size:.72rem;">Click to expand</span>
          <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="min-block-size:26px;font-size:.73rem;" id="btnDashMyTasks">View All${extra > 0 ? ` (${myTasks.length})` : ""} →</button>
        </div>
      </summary>
      <div class="p-3 bg-white">
        <div class="row g-2">
          ${shown.map((a) => {
            const sc = getSchool(a.schoolCode);
            return `<div class="col-md-6 col-xl-3">
              <div class="border rounded-2 p-2 bg-light h-100 d-flex flex-column justify-content-between gap-2">
                <div>
                  <div class="d-flex justify-content-between align-items-center gap-1 mb-1">
                    <span class="badge ${a.status === "Overdue (ANTR)" ? "text-bg-danger" : a.status === "In Progress" ? "text-bg-info text-white" : "text-bg-warning text-dark"}" style="font-size:.65rem;">${esc(a.status)}</span>
                    <span class="text-muted" style="font-size:.68rem;">Due: ${esc(fmtDate(a.dueDate))}</span>
                  </div>
                  <div class="fw-semibold small text-dark">${esc(sc?.name || a.schoolCode)}</div>
                  <div class="text-muted mt-1" style="font-size:.73rem;line-height:1.35;">${esc(a.issue.length > 78 ? a.issue.slice(0, 78) + "…" : a.issue)}</div>
                </div>
                <div class="d-flex gap-1">
                  ${!isArchiveYear() && (can("att", "updateATR") || can("att", "close")) ? `<button type="button" class="btn btn-sm btn-outline-primary flex-grow-1" style="min-block-size:28px;font-size:.73rem;" data-dash-atr="${esc(a.id)}">${can("att", "close") ? "Update / Close" : "Update ATR"}</button>` : ""}
                  ${a.visitId ? `<button type="button" class="btn btn-sm btn-outline-secondary" style="min-block-size:28px;font-size:.73rem;" data-open-visit="${esc(a.visitId)}" title="View linked visit"><i class="bi bi-eye"></i></button>` : ""}
                </div>
              </div>
            </div>`;
          }).join("")}
        </div>
        ${extra > 0 ? `<div class="text-end mt-2"><button type="button" class="btn btn-sm btn-link p-0 text-decoration-none" id="btnDashMyTasksMore" style="min-block-size:24px;font-size:.76rem;">+${extra} more task(s) — View All →</button></div>` : ""}
      </div>
    </details>`;
  }

  // Monthly progress calculations for scoped schools
  function monthlyProgressStats(ym = state.selectedMonth) {
    const schools = scopedSchools();
    const psJhs = schools.filter((s) => isPsJhs(s.category));
    const ssSss = schools.filter((s) => !isPsJhs(s.category));

    const completedInMonth = (list) => list.filter((s) => {
      const v = schoolVisitInMonth(s.code, ym);
      return v && v.status === "Submitted";
    }).length;
    const assignedInMonth = (list) => list.filter((s) => !!schoolVisitInMonth(s.code, ym)).length;

    const totalDone = completedInMonth(schools);
    const totalAssigned = assignedInMonth(schools);
    const psDone = completedInMonth(psJhs);
    const ssDone = completedInMonth(ssSss);

    return {
      totalSchools: schools.length, totalDone, totalAssigned,
      totalPct: schools.length ? Math.round((totalDone / schools.length) * 100) : 0,
      psTotal: psJhs.length, psDone, psPct: psJhs.length ? Math.round((psDone / psJhs.length) * 100) : 0,
      ssTotal: ssSss.length, ssDone, ssPct: ssSss.length ? Math.round((ssDone / ssSss.length) * 100) : 0
    };
  }

  function schoolStatsForYear(schoolCode, yearId = state.selectedYear) {
    const vs = state.visits
      .filter((v) => v.schoolCode === schoolCode && v.session === yearId)
      .sort((a, b) => String(a.scheduledDate).localeCompare(String(b.scheduledDate)));
    const submitted = vs.filter((v) => v.status === "Submitted");
    const ongoing = vs.find((v) => v.status.startsWith("Draft"));
    const todayVisit = vs.find((v) => v.scheduledDate === TODAY && v.status !== "Submitted");
    const upcoming = vs.find((v) => v.scheduledDate >= TODAY && v.status === "Scheduled");
    // Always consider the school's LATEST SUBMITTED survey; if Block validated, Block rating gets priority!
    const latestSubmitted = [...submitted].sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)))[0] || null;
    const eff = getEffectiveVisitRating(latestSubmitted);
    return {
      allVisits: vs,
      visitsCount: vs.length,
      submittedCount: submitted.length,
      ongoingVisit: ongoing || null,
      todayVisit: todayVisit || null,
      upcomingVisit: upcoming || null,
      latestSubmitted,
      trafficLight: eff.level,
      trafficSource: eff.source,
      trafficRemark: eff.remark,
      validation: eff.validation
    };
  }

  function can(moduleKey, action = "view") {
    if (!state.session) return false;
    const list = (state.permissions[state.session.role] || {})[moduleKey] || [];
    return action === "view" ? list.length > 0 : list.includes(action);
  }

  function scopedSchools() {
    const s = state.session;
    if (!s) return [];
    if (s.role === "hq") return state.schools;
    if (s.role === "district") return state.schools.filter((x) => x.districtId === Number(s.districtId));
    if (s.role === "block") return state.schools.filter((x) => x.blockId === Number(s.blockId));
    if (s.role === "crc") return state.schools.filter((x) => x.crcCode === s.crcCode);
    if (s.role === "school") return state.schools.filter((x) => x.code === s.schoolCode);
    return [];
  }

  function scopedVisits(yearId = state.selectedYear) {
    const allowed = new Set(scopedSchools().map((x) => x.code));
    return state.visits.filter((v) => v.session === yearId && allowed.has(v.schoolCode));
  }

  function scopedATTs(yearId = state.selectedYear) {
    const allowed = new Set(scopedSchools().map((x) => x.code));
    return state.atts.filter((a) => a.session === yearId && allowed.has(a.schoolCode));
  }

  // Cascading location filter helpers by role:
  // HQ -> District, Block, CRC | District -> Block, CRC | Block -> CRC
  function ensureLocFilter(obj) {
    if (!obj.districtId) obj.districtId = "all";
    if (!obj.blockId) obj.blockId = "all";
    if (!obj.crcCode) obj.crcCode = "all";
    return obj;
  }

  function matchesLocationFilter(school, obj) {
    if (!school) return false;
    const role = state.session?.role;
    if (role === "hq" && obj.districtId && obj.districtId !== "all" && Number(school.districtId) !== Number(obj.districtId)) return false;
    if ((role === "hq" || role === "district") && obj.blockId && obj.blockId !== "all" && Number(school.blockId) !== Number(obj.blockId)) return false;
    if ((role === "hq" || role === "district" || role === "block") && obj.crcCode && obj.crcCode !== "all" && school.crcCode !== obj.crcCode) return false;
    return true;
  }

  function renderLocationFilterFields(obj, prefix) {
    ensureLocFilter(obj);
    const role = state.session?.role;
    if (role === "crc" || role === "school") return "";

    let html = "";
    if (role === "hq") {
      html += `<div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="${prefix}Dist">District</label>
        <select id="${prefix}Dist" class="form-select">
          <option value="all">All Districts</option>
          ${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${String(obj.districtId) === String(d.id) ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
        </select>
      </div>`;
    }

    if (role === "hq" || role === "district") {
      const blocks = DATA.BLOCKS.filter((b) => {
        if (role === "district") return b.districtId === Number(state.session.districtId);
        return obj.districtId === "all" || b.districtId === Number(obj.districtId);
      });
      html += `<div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="${prefix}Block">Block</label>
        <select id="${prefix}Block" class="form-select">
          <option value="all">All Blocks</option>
          ${blocks.map((b) => `<option value="${b.id}" ${String(obj.blockId) === String(b.id) ? "selected" : ""}>${esc(b.name)}</option>`).join("")}
        </select>
      </div>`;
    }

    const crcs = DATA.CRCS.filter((c) => {
      if (role === "block") return c.blockId === Number(state.session.blockId);
      if (obj.blockId !== "all") return c.blockId === Number(obj.blockId);
      if (role === "district") return c.districtId === Number(state.session.districtId);
      return obj.districtId === "all" || c.districtId === Number(obj.districtId);
    });
    html += `<div class="col-12 col-md-3">
      <label class="form-label small mb-1" for="${prefix}Crc">Cluster (CRC)</label>
      <select id="${prefix}Crc" class="form-select">
        <option value="all">All Clusters</option>
        ${crcs.map((c) => `<option value="${c.code}" ${obj.crcCode === c.code ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
      </select>
    </div>`;

    return html;
  }

  function bindLocationFilterFields(obj, prefix, onChange) {
    const dEl = byId(`${prefix}Dist`);
    if (dEl) dEl.onchange = (e) => { obj.districtId = e.target.value; obj.blockId = "all"; obj.crcCode = "all"; onChange(); };
    const bEl = byId(`${prefix}Block`);
    if (bEl) bEl.onchange = (e) => { obj.blockId = e.target.value; obj.crcCode = "all"; onChange(); };
    const cEl = byId(`${prefix}Crc`);
    if (cEl) cEl.onchange = (e) => { obj.crcCode = e.target.value; onChange(); };
  }

  function visitEventClass(v) {
    if (v.status === "Submitted") return "ev-completed";
    if (v.status === "Pending Submit") return "ev-pending-submit";
    if (v.status.startsWith("Draft")) return "ev-draft";
    if (v.status === "Overdue" || (v.scheduledDate < TODAY && v.status !== "Submitted")) return "ev-overdue";
    return "ev-upcoming";
  }

  function visitPillClass(v) {
    if (v.status === "Submitted") return "vp-done";
    if (v.status === "Pending Submit") return "vp-pending-submit";
    if (v.status.startsWith("Draft")) return "vp-draft";
    if (v.scheduledDate === TODAY && v.status === "Scheduled") return "vp-today";
    if (v.status === "Overdue" || (v.scheduledDate < TODAY && v.status !== "Submitted")) return "vp-overdue";
    return "vp-upcoming";
  }

  function visitPillTooltip(v) {
    const isCrc = state.session && state.session.role === "crc";
    if (!isCrc) return `${fmtDate(v.scheduledDate)} — ${v.status} (Click to view, read-only)`;
    if (v.status === "Submitted") return `${fmtDate(v.scheduledDate)} — Submitted (Click to view, read-only)`;
    if (v.status === "Pending Submit") return `${fmtDate(v.scheduledDate)} — Date passed, checked in but NOT submitted (Click to resume & submit)`;
    if (v.status.startsWith("Draft")) return `${fmtDate(v.scheduledDate)} — Ongoing draft (Click to resume survey)`;
    if (v.scheduledDate === TODAY) return `${fmtDate(v.scheduledDate)} — Today's visit (Click to check in & start)`;
    if (v.status === "Overdue" || v.scheduledDate < TODAY) {
      return v.checkedIn
        ? `${fmtDate(v.scheduledDate)} — Overdue, checked in (Click to resume & submit)`
        : `${fmtDate(v.scheduledDate)} — Overdue, not checked in (Click to check in)`;
    }
    return `${fmtDate(v.scheduledDate)} — Scheduled`;
  }

  function trafficBadge(level, source = null) {
    const srcTag = source === "block" ? ` <span class="ms-1 px-1 rounded-1" style="background:#346cb0;color:#fff;font-size:.6rem;font-weight:700;" title="Block-validated rating (takes priority over CRCC)">B</span>` : "";
    if (level === "green") return `<span class="tl-badge tl-green"><span class="tl-dot"></span>Green${srcTag}</span>`;
    if (level === "yellow") return `<span class="tl-badge tl-yellow"><span class="tl-dot"></span>Yellow${srcTag}</span>`;
    if (level === "red") return `<span class="tl-badge tl-red"><span class="tl-dot"></span>Red${srcTag}</span>`;
    return `<span class="tl-badge tl-neutral"><span class="tl-dot"></span>Not Visited</span>`;
  }

  function visitStatusBadge(status) {
    if (status === "Submitted") return `<span class="badge text-bg-success"><i class="bi bi-check-circle me-1"></i>Submitted</span>`;
    if (status === "Pending Submit") return `<span class="badge text-bg-warning text-dark"><i class="bi bi-hourglass-split me-1"></i>Pending Submit</span>`;
    if (status.startsWith("Draft")) return `<span class="badge text-bg-info"><i class="bi bi-pencil-square me-1"></i>Ongoing</span>`;
    if (status === "Overdue") return `<span class="badge text-bg-danger"><i class="bi bi-exclamation-octagon me-1"></i>Overdue</span>`;
    return `<span class="badge text-bg-primary"><i class="bi bi-calendar-event me-1"></i>Scheduled</span>`;
  }

  function computeTrafficLight(visit, school) {
    if (!visit || !school) return { level: "yellow", reasons: [] };
    const a = visit.answers || {}, reasons = [];
    let red = false, yellow = false;
    if (a.drinkingWaterActual === "No") { red = true; reasons.push("Safe drinking water unavailable"); }
    if (a.mealQuality === "Poor") { red = true; reasons.push("PM POSHAN meal quality rated Poor"); }
    if (a.teachersActual !== undefined && a.teachersActual !== "" && school.emmis.teachers > 0 && Number(a.teachersActual) / school.emmis.teachers < 0.75) {
      red = true; reasons.push("Severe teacher shortage (>25% gap)");
    }
    if (a.cwsnToiletActual === "No") { yellow = true; reasons.push("CWSN-friendly toilet missing"); }
    if (a.fireDrillDone === "No" || a.wallEmergencyPlan === "No") { yellow = true; reasons.push("Safety plan / fire drill pending"); }
    if (a.fireExtinguishersActual !== undefined && a.fireExtinguishersActual !== "" && Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers) {
      yellow = true; reasons.push(`Fire extinguishers: ${a.fireExtinguishersActual} functional vs ${school.emmis.fireExtinguishers} in EMMIS`);
    }
    if (a.teachersActual !== undefined && a.teachersActual !== "" && Number(a.teachersActual) !== school.emmis.teachers) {
      yellow = true; reasons.push(`Teaching staff: ${a.teachersActual} actual vs ${school.emmis.teachers} in EMMIS`);
    }
    if (a.emmisAttTally === "No") { yellow = true; reasons.push("Attendance does not tally with EMMIS"); }
    if (a.sdpPrepared === "No") { yellow = true; reasons.push("School Development Plan not prepared"); }
    if (a.loAligned === "No") { yellow = true; reasons.push("Lesson plan not aligned with Learning Outcomes"); }
    if (red) return { level: "red", reasons };
    if (yellow) return { level: "yellow", reasons };
    return { level: "green", reasons: ["Good Practice — No critical gaps"] };
  }

  function logAudit(action) {
    state.auditLog.unshift({ time: nowLabel(), actor: state.session ? state.session.displayName : "System", action });
    if (state.auditLog.length > 30) state.auditLog.pop();
  }

  // Reusable SMF-inspired Monthly Progress Card
  function renderMonthlyProgressCard(ym = state.selectedMonth) {
    const mp = monthlyProgressStats(ym);
    return `
      <div class="emmis-card p-3 mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div>
            <div class="fw-bold small text-dark"><i class="bi bi-calendar-check me-1 text-primary"></i>Monthly Coverage Progress — ${esc(formatMonthLabel(ym))}</div>
            <div class="text-muted" style="font-size:.76rem;">Rule: 1 visit per school per month · <strong>PS + JHS: 2/week</strong> · <strong>SS + SSS: 1/week</strong></div>
          </div>
          <span class="badge ${mp.totalPct === 100 ? "text-bg-success" : "text-bg-primary"}">${mp.totalDone} / ${mp.totalSchools} Completed (${mp.totalPct}%)</span>
        </div>
        <div class="progress mb-2" style="height:10px;" role="progressbar" aria-label="Monthly completion" aria-valuenow="${mp.totalPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-bar ${mp.totalPct === 100 ? "bg-success" : "bg-primary"}" style="width:${mp.totalPct}%"></div>
        </div>
        <div class="row g-2 small">
          <div class="col-md-6">
            <div class="d-flex justify-content-between mb-1"><span class="fw-medium">PS + JHS (2/week)</span><span>${mp.psDone} / ${mp.psTotal} completed</span></div>
            <div class="progress" style="height:6px;"><div class="progress-bar bg-success" style="width:${mp.psPct}%"></div></div>
          </div>
          <div class="col-md-6">
            <div class="d-flex justify-content-between mb-1"><span class="fw-medium">SS + SSS (1/week)</span><span>${mp.ssDone} / ${mp.ssTotal} completed</span></div>
            <div class="progress" style="height:6px;"><div class="progress-bar bg-info" style="width:${mp.ssPct}%"></div></div>
          </div>
        </div>
      </div>`;
  }

  // Reusable Smart Cluster Schools Table (NO Action column, overflow-safe pills, real Bootstrap Popover!)
  function renderTrafficLegendStrip() {
    return `<div class="legend-strip" aria-label="School status color legend">
      <span><span class="legend-dot" style="background:#16a34a;"></span><strong>Green:</strong> Good Practice</span>
      <span><span class="legend-dot" style="background:#d97706;"></span><strong>Yellow:</strong> School-Level Action</span>
      <span><span class="legend-dot" style="background:#dc2626;"></span><strong>Red:</strong> Higher-Level Intervention</span>
      <span><span class="legend-dot" style="background:#94a3b8;"></span><strong>Not Visited</strong></span>
      <span><span class="px-1 rounded-1 me-1" style="background:#346cb0;color:#fff;font-size:.6rem;font-weight:700;">B</span><strong>Block Validated</strong> (priority over CRCC)</span>
    </div>`;
  }

  function renderVisitStatusLegendStrip(forRole = state.session?.role) {
    return `<div class="legend-strip" aria-label="Visit and status legend">
      ${forRole === "crc"
        ? `<span><span class="legend-dot" style="background:#16a34a;"></span><strong>Submitted</strong> (View)</span>
           <span><span class="legend-dot" style="background:#0284c7;"></span><strong>Ongoing</strong> (Resume)</span>
           <span><span class="legend-dot" style="background:#2563eb;"></span><strong>Today</strong> (Check in)</span>
           <span><span class="legend-dot" style="background:#d97706;"></span><strong>Pending Submit</strong></span>
           <span><span class="legend-dot" style="background:#dc2626;"></span><strong>Overdue</strong></span>`
        : `<span><span class="legend-dot" style="background:#16a34a;"></span><strong>Submitted</strong></span>
           <span><span class="legend-dot" style="background:#0284c7;"></span><strong>Ongoing</strong></span>
           <span><span class="legend-dot" style="background:#2563eb;"></span><strong>Today</strong></span>
           <span><span class="legend-dot" style="background:#d97706;"></span><strong>Pending Submit</strong></span>
           <span><span class="legend-dot" style="background:#dc2626;"></span><strong>Overdue</strong></span>`}
      <span><i class="bi bi-patch-check-fill text-info me-1"></i><strong>Validated</strong> by Block</span>
      <span><span class="px-1 rounded-1 me-1" style="background:#346cb0;color:#fff;font-size:.6rem;font-weight:700;">B</span><strong>Block Rating</strong> (priority)</span>
      <span><span class="badge text-bg-primary" style="font-size:.6rem;">Cluster Head</span> Lead school</span>
    </div>`;
  }

  function renderAttLegendStrip() {
    return `<div class="legend-strip" aria-label="Action tracking badge legend">
      <span><span class="badge text-bg-warning me-1" style="font-size:.6rem;">Mismatch</span>Auto-created EMMIS count mismatch</span>
      <span><span class="legend-dot" style="background:#f59e0b;"></span><strong>Pending</strong> (Awaiting action)</span>
      <span><span class="legend-dot" style="background:#0284c7;"></span><strong>In Progress</strong> (ATR submitted)</span>
      <span><span class="legend-dot" style="background:#dc2626;"></span><strong>Overdue (ANTR)</strong> (Past due date)</span>
      <span><span class="legend-dot" style="background:#16a34a;"></span><strong>Closed</strong> (Verified &amp; resolved)</span>
      <span><span class="text-danger fw-semibold">Escalated</span> Flagged to higher office</span>
    </div>`;
  }

  function renderValidationLegendStrip() {
    return `<div class="legend-strip" aria-label="Validation verdict and rating legend">
      <span><span class="legend-dot" style="background:#16a34a;"></span><strong>Fully Verified</strong> (Matches ground reality)</span>
      <span><span class="legend-dot" style="background:#d97706;"></span><strong>Partially Accurate</strong> (Minor variance)</span>
      <span><span class="legend-dot" style="background:#dc2626;"></span><strong>Discrepancy Found</strong> (Needs revision)</span>
      <span><i class="bi bi-arrow-right text-muted mx-1"></i><strong>CRCC → Block</strong> (Block rating takes priority)</span>
      <span><i class="bi bi-geo-alt-fill text-success me-1"></i>Separate Block GPS check-in</span>
    </div>`;
  }

  function renderClusterSchoolsTableHtml(schoolsList) {
    const healthPopoverHtml = `
      <div class='small' style='line-height:1.45;min-width:240px;'>
        <div class='mb-1'><span style='color:#16a34a;font-weight:700;'>● Green:</span> Good Practice / No Intervention Required.</div>
        <div class='mb-1'><span style='color:#d97706;font-weight:700;'>● Yellow:</span> Improvement Required / School-Level Action (minor gaps or EMMIS mismatches).</div>
        <div class='mb-1'><span style='color:#dc2626;font-weight:700;'>● Red:</span> Critical Issue / Requiring Block, District or State-Level Intervention.</div>
        <div class='mb-1'><span style='color:#6b7280;font-weight:700;'>● Not Visited:</span> No survey submitted yet.</div>
        <div class='pt-1 border-top'><span style='background:#346cb0;color:#fff;padding:0 4px;border-radius:2px;font-weight:700;font-size:.65rem;'>B</span> <strong>Block Validated:</strong> Block Officer's rating takes priority over CRCC's original rating.</div>
      </div>`.replace(/"/g, "&quot;");

    return `
      ${renderVisitStatusLegendStrip(state.session?.role)}
      <div tabindex="0" role="region" aria-label="Cluster member schools" class="table-wrapper stack-on-mobile">
        <table>
          <thead>
            <tr>
              <th>School &amp; Category</th>
              <th>Head / Contact</th>
              <th>Visits (${esc(state.selectedYear)})</th>
              <th>Next Visit</th>
              ${showHealth() ? `<th>
                Health
                <button type="button" class="btn btn-link p-0 ms-1 align-baseline text-primary" style="min-block-size:20px;min-inline-size:20px;font-size:.85rem;"
                  data-bs-toggle="popover" data-bs-placement="left" data-bs-title="How Health Is Calculated"
                  data-bs-content="${healthPopoverHtml}" aria-label="How health status is calculated">
                  <i class="bi bi-info-circle-fill"></i>
                </button>
              </th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${schoolsList.map((s) => {
              const st = schoolStatsForYear(s.code);
              // Show submitted, ongoing, pending submit, today, and overdue visits inside VISITS column
              // Show latest 2 inline + "+N more" button to open full history modal!
              const actionVisits = st.allVisits
                .filter((v) => !(v.status === "Scheduled" && v.scheduledDate > TODAY))
                .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));
              const visibleVisits = actionVisits.slice(0, 2);
              const hiddenCount = actionVisits.length - visibleVisits.length;
              const nextUpcoming = st.allVisits.find((v) => v.status === "Scheduled" && v.scheduledDate > TODAY);

              return `<tr>
                <th>
                  <div class="d-flex flex-wrap align-items-center gap-1">
                    <span>${esc(s.name)}</span>
                    ${isClusterHead(s) ? `<span class="badge text-bg-primary" style="font-size:.66rem;">Cluster Head</span>` : ""}
                  </div>
                  <div class="fw-normal text-muted mt-1" style="font-size:.73rem;">
                    <span class="badge text-bg-light border text-dark me-1">${esc(s.category)}</span>
                    UDISE ${esc(s.udise)}${["hq","district","block"].includes(state.session?.role) ? ` · ${esc(getDistrict(s.districtId)?.name || "")} · ${esc(getBlock(s.blockId)?.name || "")}` : ""}
                  </div>
                </th>
                <td data-label="Head">
                  <div class="small">${esc(s.hoi)}</div>
                  <div class="text-muted" style="font-size:.72rem;">${esc(s.hoiPhone)}</div>
                </td>
                <td data-label="Visits">
                  <div class="d-flex flex-wrap align-items-center gap-1 justify-content-end justify-content-md-start">
                    ${visibleVisits.length
                      ? visibleVisits.map((v) => `<button type="button" class="visit-pill-btn ${visitPillClass(v)}" data-open-visit="${v.id}" title="${esc(visitPillTooltip(v))}">${esc(fmtDate(v.scheduledDate))}</button>`).join("")
                      : `<span class="text-muted small">No visits yet</span>`}
                    ${hiddenCount > 0 ? `<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" style="min-block-size:26px;font-size:.7rem;border-radius:999px;" data-history-school="${s.code}">+${hiddenCount} more</button>` : ""}
                  </div>
                </td>
                <td data-label="Next Visit">
                  ${nextUpcoming
                    ? `<span class="fw-semibold text-primary small">${esc(fmtDate(nextUpcoming.scheduledDate))}</span>`
                    : `<span class="text-muted small">—</span>`}
                </td>
                ${showHealth() ? `<td data-label="Health">${trafficBadge(st.trafficLight, st.trafficSource)}</td>` : ""}
              </tr>`;
            }).join("") || `<tr><td colspan="${showHealth() ? 5 : 4}" class="text-center text-muted py-4">No schools found.</td></tr>`}
          </tbody>
        </table>
      </div>`;
  }

  function openVisitHistoryModal(schoolCode) {
    const s = getSchool(schoolCode);
    const st = schoolStatsForYear(schoolCode);
    const allSorted = [...st.allVisits].sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));
    byId("visitHistoryModalLabel").innerHTML = `<i class="bi bi-clock-history text-primary me-1"></i> ${esc(s.name)} — Visit History (${esc(state.selectedYear)})`;
    byId("visitHistoryBody").innerHTML = `
      <div class="small text-muted mb-2">${esc(s.category)} · UDISE ${esc(s.udise)} · Total visits in ${esc(state.selectedYear)}: <strong>${allSorted.length}</strong></div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr><th>Date</th><th>Officer</th><th>Status</th>${showHealth() ? `<th>Health</th>` : ""}<th class="text-end">Action</th></tr>
          </thead>
          <tbody>
            ${allSorted.map((v) => {
              const isFuture = v.scheduledDate > TODAY && v.status === "Scheduled";
              return `<tr>
                <td class="fw-semibold small">${esc(fmtDate(v.scheduledDate))}</td>
                <td class="small">${esc(v.officerName)}</td>
                <td>${visitStatusBadge(v.status)}</td>
                ${showHealth() ? `<td>${trafficBadge(getEffectiveVisitRating(v).level, getEffectiveVisitRating(v).source)}</td>` : ""}
                <td class="text-end">
                  <button type="button" class="btn btn-sm ${v.status === "Submitted" || isFuture || state.session?.role !== "crc" ? "btn-outline-secondary" : "btn-outline-primary"}" data-hist-open="${v.id}">
                    ${state.session?.role !== "crc" ? "View" : v.status === "Submitted" ? "View" : isFuture ? "Upcoming" : v.checkedIn ? "Resume" : "Check In"}
                  </button>
                </td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>`;
    const modal = new bootstrap.Modal(byId("visitHistoryModal"));
    byId("visitHistoryBody").querySelectorAll("[data-hist-open]").forEach((b) => {
      b.onclick = () => {
        modal.hide();
        state.activeVisitId = b.dataset.histOpen;
        state.activeWizardStep = 0;
        navigate("survey");
      };
    });
    modal.show();
  }

  function bindSchoolTableActions(root) {
    root.querySelectorAll("[data-open-visit]").forEach((b) => {
      b.onclick = () => {
        state.activeVisitId = b.dataset.openVisit;
        state.activeWizardStep = 0;
        navigate("survey");
      };
    });
    root.querySelectorAll("[data-quick-sched]").forEach((b) => {
      b.onclick = () => openClusterScheduleModal(b.dataset.quickSched, TODAY);
    });
    root.querySelectorAll("[data-history-school]").forEach((b) => {
      b.onclick = () => openVisitHistoryModal(b.dataset.historySchool);
    });
    initPopovers(root);
  }

  // --------------------------------------------------------------------------
  // DEVICE PREVIEW FRAME (PC / Tablet / Mobile × Portrait / Landscape)
  // --------------------------------------------------------------------------
  function applyHostPreview() {
    if (IS_EMBEDDED) return;
    const dev = state.previewDevice, ori = state.previewOrientation;
    const host = byId("previewHost"), loginView = byId("loginView"), appShell = byId("appShell");

    if (dev === "pc") {
      document.body.classList.remove("device-preview-host");
      host.classList.add("d-none");
      byId("deviceIframe").src = "about:blank";
      if (state.session) {
        loginView.classList.add("d-none"); appShell.classList.remove("d-none");
        updateHeader(); renderNav(); renderView();
      } else {
        appShell.classList.add("d-none"); loginView.classList.remove("d-none");
      }
      return;
    }

    saveState();
    document.body.classList.add("device-preview-host");
    loginView.classList.add("d-none"); appShell.classList.add("d-none"); host.classList.remove("d-none");
    host.querySelectorAll("[data-host-device]").forEach((b) => b.classList.toggle("active", b.dataset.hostDevice === dev));
    host.querySelectorAll("[data-host-orient]").forEach((b) => b.classList.toggle("active", b.dataset.hostOrient === ori));

    const dims = DEVICE_DIMS[dev][ori];
    byId("deviceBezel").classList.toggle("tablet-bezel", dev === "tablet");
    const iframe = byId("deviceIframe");
    iframe.style.width = `${dims.w}px`; iframe.style.height = `${dims.h}px`;
    byId("previewDimsBadge").textContent = `${dims.w} × ${dims.h} (${ori})`;
    fitPreviewFrame();
    if (!iframe.getAttribute("src") || iframe.getAttribute("src") === "about:blank") iframe.setAttribute("src", EMBEDDED_URL);
  }

  function fitPreviewFrame() {
    if (state.previewDevice === "pc" || IS_EMBEDDED) return;
    const dims = DEVICE_DIMS[state.previewDevice][state.previewOrientation];
    const stage = byId("previewStage");
    const scale = Math.min(1, Math.max(300, stage.clientWidth - 48) / (dims.w + 32), Math.max(300, stage.clientHeight - 48) / (dims.h + 32));
    byId("deviceBezel").style.transform = `scale(${scale.toFixed(3)})`;
  }

  function switchPreview(device, orientation = state.previewOrientation) {
    state.previewDevice = device; state.previewOrientation = orientation; saveState();
    if (IS_EMBEDDED) window.parent.postMessage({ type: "EMMIS_SET_PREVIEW", device, orientation }, "*");
    else applyHostPreview();
  }

  // --------------------------------------------------------------------------
  // 1. LOGIN SCREEN (5 Roles, Default District: Gangtok)
  // --------------------------------------------------------------------------
  const ROLE_CARDS = [
    { role: "hq", icon: "bi-building-fill", color: "#346cb0", bg: "#e8f1fb", title: "HQ", desc: "All districts, reports & settings" },
    { role: "district", icon: "bi-geo-alt-fill", color: "#0179a8", bg: "#e6f5fa", title: "District", desc: "District overview & reviews" },
    { role: "block", icon: "bi-diagram-3-fill", color: "#00a28a", bg: "#e5f6f3", title: "Block", desc: "Clusters & action follow-up" },
    { role: "crc", icon: "bi-person-check-fill", color: "#d99b1a", bg: "#fff6e0", title: "CRCC", desc: "Monthly schedules & field visits" },
    { role: "school", icon: "bi-mortarboard-fill", color: "#ea6759", bg: "#fdeceb", title: "School Admin / Operator", desc: "View reports & update actions" }
  ];

  function populateYearDropdowns() {
    const opts = DATA.ACADEMIC_YEARS.map((y) => `<option value="${y.id}" ${y.id === state.selectedYear ? "selected" : ""}>${esc(y.label)}</option>`).join("");
    if (byId("loginAcademicYear")) byId("loginAcademicYear").innerHTML = opts;
    if (byId("globalAcademicYear")) byId("globalAcademicYear").innerHTML = opts;
  }

  function renderLoginRoleCards() {
    const grid = byId("loginRoleGrid");
    grid.innerHTML = ROLE_CARDS.map((c, idx) => `
      <div class="${idx === ROLE_CARDS.length - 1 ? "col-12" : "col-12 col-sm-6"}">
        <button type="button" class="persona-card ${state.selectedLoginRole === c.role ? "active" : ""}" data-role="${c.role}" role="radio" aria-checked="${state.selectedLoginRole === c.role}">
          <div class="d-flex align-items-center gap-2">
            <span class="persona-icon" style="background:${c.bg};color:${c.color};"><i class="bi ${c.icon}"></i></span>
            <div class="min-w-0">
              <div class="fw-semibold small text-dark">${esc(c.title)}</div>
              <div class="text-muted" style="font-size:.75rem;line-height:1.3;">${esc(c.desc)}</div>
            </div>
          </div>
        </button>
      </div>`).join("");
    grid.querySelectorAll("[data-role]").forEach((btn) => btn.onclick = () => { state.selectedLoginRole = btn.dataset.role; renderLoginRoleCards(); renderLoginScopeFields(); });
  }

  function renderLoginScopeFields() {
    const role = state.selectedLoginRole, box = byId("loginScopeFields");
    if (role === "hq") {
      box.innerHTML = `<div class="col-12"><div class="d-flex align-items-center gap-2 small"><i class="bi bi-globe2 text-primary fs-5"></i><div><div class="fw-semibold text-dark">State Level — All Districts</div><div class="text-muted">View all districts, settings, form builder &amp; permissions.</div></div></div></div>`;
      return;
    }
    if (role === "district") {
      box.innerHTML = `<div class="col-12"><label for="loginDistrict" class="form-label small">Select District</label><select id="loginDistrict" class="form-select">${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 1 ? "selected" : ""}>${esc(d.name)} — ${esc(d.ceo)}</option>`).join("")}</select></div>`;
      return;
    }
    if (role === "block") {
      box.innerHTML = `<div class="col-sm-6"><label for="loginDistrict" class="form-label small">District</label><select id="loginDistrict" class="form-select">${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 1 ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div><div class="col-sm-6"><label for="loginBlock" class="form-label small">Block</label><select id="loginBlock" class="form-select"></select></div>`;
      const fill = () => { byId("loginBlock").innerHTML = DATA.BLOCKS.filter((b) => b.districtId === Number(byId("loginDistrict").value)).map((b) => `<option value="${b.id}">${esc(b.name)} — ${esc(b.officer)}</option>`).join(""); };
      byId("loginDistrict").onchange = fill; fill(); return;
    }
    if (role === "crc") {
      box.innerHTML = `<div class="col-sm-5"><label for="loginDistrict" class="form-label small">District</label><select id="loginDistrict" class="form-select">${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 1 ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div><div class="col-sm-7"><label for="loginCRC" class="form-label small">Cluster</label><select id="loginCRC" class="form-select"></select></div>`;
      const fill = () => { byId("loginCRC").innerHTML = DATA.CRCS.filter((c) => c.districtId === Number(byId("loginDistrict").value)).map((c) => `<option value="${c.code}">${esc(c.name)}</option>`).join(""); };
      byId("loginDistrict").onchange = fill; fill(); return;
    }
    if (role === "school") {
      box.innerHTML = `<div class="col-sm-5"><label for="loginDistrict" class="form-label small">District</label><select id="loginDistrict" class="form-select">${DATA.DISTRICTS.map((d) => `<option value="${d.id}" ${d.id === 1 ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div><div class="col-sm-7"><label for="loginSchool" class="form-label small">School</label><select id="loginSchool" class="form-select"></select></div>`;
      const fill = () => { byId("loginSchool").innerHTML = state.schools.filter((s) => s.districtId === Number(byId("loginDistrict").value)).map((s) => `<option value="${s.code}" ${s.code === "ES23A0001116" ? "selected" : ""}>${esc(s.name)} (${esc(s.category)})</option>`).join(""); };
      byId("loginDistrict").onchange = fill; fill();
    }
  }

  function performLogin() {
    const role = state.selectedLoginRole;
    state.selectedYear = byId("loginAcademicYear").value || "2026-27";
    state.selectedMonth = defaultMonthForYear(state.selectedYear);
    let session = { role, districtId: null, blockId: null, crcCode: null, schoolCode: null, displayName: "", scopeLabel: "", avatar: "HQ" };

    if (role === "hq") { session.displayName = "State HQ Officer"; session.scopeLabel = "All Districts"; session.avatar = "HQ"; }
    else if (role === "district") { const d = getDistrict(byId("loginDistrict").value); session.districtId = d.id; session.displayName = d.ceo; session.scopeLabel = `${d.name} District`; session.avatar = d.name.slice(0, 2).toUpperCase(); }
    else if (role === "block") { const b = getBlock(byId("loginBlock").value); const d = getDistrict(b.districtId); session.districtId = d.id; session.blockId = b.id; session.displayName = b.officer; session.scopeLabel = `${b.name} (${d.name})`; session.avatar = "BL"; }
    else if (role === "crc") { const c = getCRC(byId("loginCRC").value); const b = getBlock(c.blockId); session.districtId = c.districtId; session.blockId = c.blockId; session.crcCode = c.code; session.displayName = c.crcc; session.scopeLabel = `${c.name} (${b?.name || ""})`; session.avatar = "CR"; }
    else if (role === "school") { const sc = getSchool(byId("loginSchool").value); session.districtId = sc.districtId; session.blockId = sc.blockId; session.schoolCode = sc.code; session.displayName = sc.hoi; session.scopeLabel = sc.name; session.avatar = "SC"; }

    state.session = session;
    state.activeView = "dashboard";
    const firstV = scopedVisits()[0];
    if (firstV) state.activeVisitId = firstV.id;

    if (!IS_EMBEDDED) {
      const modeVal = byId("loginDeviceMode").value || "pc";
      if (modeVal === "pc") { state.previewDevice = "pc"; state.previewOrientation = "portrait"; }
      else { const [dev, ori] = modeVal.split("-"); state.previewDevice = dev; state.previewOrientation = ori; }
    }
    saveState();
    if (!IS_EMBEDDED && state.previewDevice !== "pc") applyHostPreview();
    else enterAppShell();
  }

  // --------------------------------------------------------------------------
  // 2. SHELL & NAVIGATION
  // --------------------------------------------------------------------------
  const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard", icon: "bi-speedometer2", perm: "dashboard", group: "Monitoring" },
    { id: "visits", label: "Visit Schedule", icon: "bi-calendar3", perm: "visits", group: "Monitoring" },
    { id: "visitRecords", label: "Visit Records", icon: "bi-journal-check", perm: "visits", group: "Monitoring" },
    { id: "validations", label: "Block Validations", icon: "bi-patch-check", perm: "visits", group: "Monitoring" },
    { id: "schools", label: "Cluster Schools", icon: "bi-buildings", perm: "schools", group: "Monitoring" },
    { id: "att", label: "Action Tracking (ATT/ATR)", icon: "bi-list-check", perm: "att", group: "Follow-Up & Reports" },
    { id: "reports", label: "Reports & Trends", icon: "bi-bar-chart-line", perm: "reports", group: "Follow-Up & Reports" },
    { id: "config", label: "Global Settings", icon: "bi-gear", perm: "config", group: "Administration" },
    { id: "formBuilder", label: "Form Builder", icon: "bi-ui-checks-grid", perm: "formBuilder", group: "Administration" },
    { id: "permissions", label: "Permission Matrix", icon: "bi-shield-lock", perm: "permissions", group: "Administration" }
  ];

  function getVisibleNavItems() {
    const role = state.session?.role;
    return NAV_ITEMS.filter((item) => {
      if (item.id === "survey" && (!can("visits", "create") && !can("visits", "edit"))) return false;
      if (item.id === "validations" && role === "school") return false;
      if (item.id === "visits" && !can("visits", "view") && !can("schedule", "view")) return false;
      return can(item.perm, "view");
    });
  }

  function renderNav() {
    const items = getVisibleNavItems();
    const role = state.session?.role;
    const schoolNavLabel = role === "hq" ? "All Schools" : role === "district" ? "District Schools" : role === "block" ? "Block Schools" : role === "school" ? "My School" : "Cluster Schools";
    const valNavLabel = role === "block" ? "Surprise Visits & Validations" : "Block Validations";
    const buildHtml = () => {
      let lastGroup = "";
      return items.map((it) => {
        const displayLabel = it.id === "schools" ? schoolNavLabel : it.id === "validations" ? valNavLabel : it.label;
        const hdr = it.group !== lastGroup ? `<div class="sidebar-section-label">${esc(it.group)}</div>` : "";
        lastGroup = it.group;
        const badge = it.id === "att" ? (() => {
          const overdue = scopedATTs().filter((a) => a.status === "Overdue (ANTR)").length;
          return overdue > 0 ? `<span class="badge rounded-pill text-bg-danger ms-auto">${overdue}</span>` : "";
        })() : (it.id === "validations" && role === "crc") ? (() => {
          const cnt = scopedBlockValidations().length;
          return cnt > 0 ? `<span class="badge rounded-pill text-bg-primary ms-auto">${cnt}</span>` : "";
        })() : "";
        return `${hdr}<a href="#${it.id}" class="nav-link ${state.activeView === it.id ? "active" : ""}" data-nav="${it.id}">
          <i class="bi ${it.icon}"></i><span>${esc(displayLabel)}</span>${badge}
        </a>`;
      }).join("");
    };
    byId("desktopNavList").innerHTML = buildHtml();
    byId("mobileNavList").innerHTML = buildHtml();

    const quickIds = ["dashboard", "visits", "schools", "att", "reports"];
    const bottomItems = quickIds.map((id) => items.find((x) => x.id === id)).filter(Boolean).slice(0, 5);
    byId("mobileBottomNav").innerHTML = bottomItems.map((it) => `
      <button type="button" class="${state.activeView === it.id ? "active" : ""}" data-nav="${it.id}">
        <i class="bi ${it.icon}"></i><span>${esc(it.label.split(" ")[0])}</span>
      </button>`).join("");

    document.querySelectorAll("[data-nav]").forEach((el) => el.addEventListener("click", (e) => {
      e.preventDefault(); navigate(el.dataset.nav);
      const off = bootstrap.Offcanvas.getInstance(byId("mobileSidebar")); if (off) off.hide();
    }));
  }

  function updateHeader() {
    const s = state.session;
    populateYearDropdowns();
    byId("topAvatar").textContent = s.avatar;
    byId("topUserName").textContent = s.displayName;
    byId("topUserScope").textContent = s.scopeLabel;
    byId("ddUserRole").textContent = DATA.ROLE_LABELS[s.role];
    byId("ddUserScope").textContent = s.scopeLabel;
    byId("sideRoleBadge").textContent = DATA.ROLE_LABELS[s.role];
    byId("sideYearBadge").textContent = state.selectedYear;
    byId("sideScopeTitle").textContent = s.scopeLabel;
    byId("sideScopeSub").textContent = `${scopedSchools().length} schools · ${scopedVisits().length} visits`;
    byId("mobSideRole").textContent = `${DATA.ROLE_LABELS[s.role]} · ${state.selectedYear}`;
    byId("mobSideScope").textContent = s.scopeLabel;

    const arch = byId("archiveBanner");
    if (isArchiveYear()) { arch.classList.remove("d-none"); arch.classList.add("d-flex"); byId("archiveYearText").textContent = state.selectedYear; }
    else { arch.classList.add("d-none"); arch.classList.remove("d-flex"); }

    document.querySelectorAll("[data-vp]").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.vp === state.previewDevice);
      b.classList.toggle("btn-outline-secondary", b.dataset.vp !== state.previewDevice);
    });
  }

  function enterAppShell() {
    byId("loginView").classList.add("d-none");
    byId("appShell").classList.remove("d-none");
    updateHeader(); renderNav(); renderView();
  }

  function navigate(viewId) {
    state.activeView = viewId; saveState(); renderNav(); renderView(); window.scrollTo({ top: 0, behavior: "smooth" });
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
      case "visitRecords": renderVisitRecords(root); break;
      case "validations": renderBlockValidations(root); break;
      case "blockValidation": renderBlockValidationPage(root); break;
      case "survey": renderSurvey(root); break;
      case "schools": renderSchools(root); break;
      case "att": renderATTs(root); break;
      case "reports": renderReports(root); break;
      case "config": renderConfig(root); break;
      case "formBuilder": renderFormBuilder(root); break;
      case "permissions": renderPermissions(root); break;
      default: renderDashboard(root);
    }
  }

  // --------------------------------------------------------------------------
  // DASHBOARD (Includes SMF-style Overview + Cluster Member Summary & Today's Action!)
  // --------------------------------------------------------------------------
  // Expandable Hierarchy Explorer: HQ (District -> Block -> Cluster -> Schools),
  // District (Block -> Cluster -> Schools), Block (Cluster -> Schools)
  function renderHierarchyExplorerHtml(role) {
    const isBlockRole = role === "block";
    const statusPills = (schoolsArr) => {
      const sts = schoolsArr.map((s) => schoolStatsForYear(s.code));
      const g = sts.filter((x) => x.trafficLight === "green").length;
      const y = sts.filter((x) => x.trafficLight === "yellow").length;
      const r = sts.filter((x) => x.trafficLight === "red").length;
      const vis = sts.reduce((acc, x) => acc + x.submittedCount, 0);
      return `<div class="d-flex flex-wrap align-items-center gap-1" style="font-size:.72rem;">
        <span class="badge text-bg-light border text-dark">${schoolsArr.length} Schools</span>
        <span class="badge text-bg-light border text-primary">${vis} Submitted</span>
        ${g ? `<span class="tl-badge tl-green"><span class="tl-dot"></span>${g}</span>` : ""}
        ${y ? `<span class="tl-badge tl-yellow"><span class="tl-dot"></span>${y}</span>` : ""}
        ${r ? `<span class="tl-badge tl-red"><span class="tl-dot"></span>${r}</span>` : ""}
      </div>`;
    };

    const renderClusterNode = (crc, openByDefault = false) => {
      const members = state.schools.filter((s) => s.crcCode === crc.code);
      const headSchool = members.find((s) => s.code === crc.code);
      return `<details class="hier-node hier-node-cluster" ${openByDefault ? "open" : ""}>
        <summary>
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="hier-caret"><i class="bi bi-chevron-right"></i></span>
            <div class="min-w-0">
              <div class="fw-semibold small text-dark"><i class="bi bi-diagram-3-fill text-success me-1"></i>${esc(crc.name)} <span class="text-muted fw-normal">(${esc(crc.code)})</span></div>
              <div class="text-muted" style="font-size:.73rem;">
                Cluster Head: <strong>${esc(headSchool ? headSchool.name : crc.name)}</strong> · CRCC: <strong>${esc(crc.crcc)}</strong>
              </div>
            </div>
          </div>
          ${statusPills(members)}
        </summary>
        <div class="hier-body">
          ${members.map((s) => {
            const st = schoolStatsForYear(s.code);
            const latestSub = [...st.allVisits].filter((v) => v.status === "Submitted").sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)))[0];
            const bv = latestSub ? getLatestValidationForVisit(latestSub.id) : null;
            return `<div class="hier-school-row">
              <div class="min-w-0">
                <div class="small fw-semibold text-dark d-flex flex-wrap align-items-center gap-1">
                  <span>${esc(s.name)}</span>
                  ${isClusterHead(s) ? `<span class="badge text-bg-primary" style="font-size:.63rem;">Cluster Head</span>` : ""}
                  <span class="badge text-bg-light border text-dark" style="font-size:.63rem;">${esc(s.category)}</span>
                  ${bv ? `<span class="badge text-bg-info text-white" style="font-size:.63rem;"><i class="bi bi-patch-check-fill me-1"></i>Validated</span>` : ""}
                </div>
                <div class="text-muted" style="font-size:.71rem;">UDISE ${esc(s.udise)} · Head: ${esc(s.hoi)} · Visits done: <strong>${st.submittedCount}</strong>${latestSub ? ` (Last: ${esc(fmtDate(latestSub.scheduledDate))})` : ""}</div>
              </div>
              <div class="d-flex flex-wrap align-items-center gap-1">
                ${trafficBadge(st.trafficLight, st.trafficSource)}
                ${latestSub ? `<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" style="min-block-size:26px;font-size:.72rem;" data-open-visit="${latestSub.id}">View Survey</button>` : ""}
                ${isBlockRole && latestSub && !isArchiveYear() ? `<button type="button" class="btn btn-sm ${bv ? "btn-outline-primary" : "btn-primary"} py-0 px-2" style="min-block-size:26px;font-size:.72rem;" data-start-bv="${latestSub.id}"><i class="bi bi-patch-check me-1"></i>${bv ? "Re-Validate" : "Surprise Visit"}</button>` : ""}
              </div>
            </div>`;
          }).join("") || `<div class="text-muted small">No member schools mapped.</div>`}
        </div>
      </details>`;
    };

    const renderBlockNode = (blk, openByDefault = false) => {
      const crcs = DATA.CRCS.filter((c) => c.blockId === blk.id);
      const blkSchools = state.schools.filter((s) => s.blockId === blk.id);
      return `<details class="hier-node hier-node-block" ${openByDefault ? "open" : ""}>
        <summary>
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="hier-caret"><i class="bi bi-chevron-right"></i></span>
            <div class="min-w-0">
              <div class="fw-bold small text-dark"><i class="bi bi-building text-info me-1"></i>${esc(blk.name)}</div>
              <div class="text-muted" style="font-size:.73rem;">Block Officer: <strong>${esc(blk.officer)}</strong> · ${crcs.length} Cluster(s)</div>
            </div>
          </div>
          ${statusPills(blkSchools)}
        </summary>
        <div class="hier-body">
          <div class="hier-tree">
            ${crcs.map((c, idx) => renderClusterNode(c, openByDefault && idx === 0)).join("") || `<div class="text-muted small">No clusters mapped.</div>`}
          </div>
        </div>
      </details>`;
    };

    let title = "";
    let bodyHtml = "";
    if (role === "block") {
      const crcs = DATA.CRCS.filter((c) => c.blockId === Number(state.session.blockId));
      title = `Clusters, Cluster Heads & Member Schools (${crcs.length} Clusters)`;
      bodyHtml = `<div class="hier-tree">${crcs.map((c) => renderClusterNode(c, false)).join("")}</div>`;
    } else if (role === "district") {
      const blks = DATA.BLOCKS.filter((b) => b.districtId === Number(state.session.districtId));
      title = `Blocks → Clusters → Cluster Heads & Member Schools (${blks.length} Blocks)`;
      bodyHtml = `<div class="hier-tree">${blks.map((b) => renderBlockNode(b, false)).join("")}</div>`;
    } else {
      const dists = DATA.DISTRICTS;
      title = `State → Districts → Blocks → Clusters & Schools (${dists.length} Districts)`;
      bodyHtml = `<div class="hier-tree">${dists.map((d) => {
        const blks = DATA.BLOCKS.filter((b) => b.districtId === d.id);
        const dSchools = state.schools.filter((s) => s.districtId === d.id);
        const dCrcs = DATA.CRCS.filter((c) => c.districtId === d.id);
        return `<details class="hier-node hier-node-district">
          <summary>
            <div class="d-flex align-items-center gap-2 min-w-0">
              <span class="hier-caret"><i class="bi bi-chevron-right"></i></span>
              <div class="min-w-0">
                <div class="fw-bold small text-dark"><i class="bi bi-geo-alt-fill text-primary me-1"></i>${esc(d.name)} District</div>
                <div class="text-muted" style="font-size:.73rem;">CEO: <strong>${esc(d.ceo)}</strong> · ${blks.length} Block(s) · ${dCrcs.length} Cluster(s)</div>
              </div>
            </div>
            ${statusPills(dSchools)}
          </summary>
          <div class="hier-body">
            <div class="hier-tree">
              ${blks.map((b) => renderBlockNode(b, false)).join("")}
            </div>
          </div>
        </details>`;
      }).join("")}</div>`;
    }

    return `<div class="emmis-card mb-3">
      <div class="emmis-card-header">
        <h2 class="h6 fw-bold mb-0"><i class="bi bi-diagram-3 me-1 text-primary"></i>${esc(title)}</h2>
        <div class="d-flex gap-1">
          <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" style="min-block-size:28px;font-size:.73rem;" id="btnHierExpandAll">Expand All</button>
          <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" style="min-block-size:28px;font-size:.73rem;" id="btnHierCollapseAll">Collapse</button>
        </div>
      </div>
      <div class="legend-strip" aria-label="Hierarchy and status legend">
        ${role === "hq" ? `<span><span class="legend-dot" style="background:#346cb0;border-radius:2px;"></span>District</span>` : ""}
        ${role !== "block" ? `<span><span class="legend-dot" style="background:#0179a8;border-radius:2px;"></span>Block</span>` : ""}
        <span><span class="legend-dot" style="background:#6bbd19;border-radius:2px;"></span>Cluster</span>
        <span><span class="badge text-bg-primary" style="font-size:.6rem;">Cluster Head</span> Lead school</span>
        <span><i class="bi bi-patch-check-fill text-info me-1"></i>Validated by Block</span>
        <span><span class="legend-dot" style="background:#16a34a;"></span>Green</span>
        <span><span class="legend-dot" style="background:#d97706;"></span>Yellow</span>
        <span><span class="legend-dot" style="background:#dc2626;"></span>Red</span>
        <span><span class="px-1 rounded-1 me-1" style="background:#346cb0;color:#fff;font-size:.6rem;font-weight:700;">B</span>Block Priority</span>
      </div>
      <div class="p-3">${bodyHtml}</div>
    </div>`;
  }

  function renderDashboard(root) {
    const schools = scopedSchools();
    const visits = scopedVisits();
    const atts = scopedATTs();
    const bvs = scopedBlockValidations();
    const role = state.session.role;
    const statsList = schools.map((s) => schoolStatsForYear(s.code));

    const psCount = schools.filter((s) => s.category === "PS").length;
    const jhsCount = schools.filter((s) => s.category === "JHS").length;
    const ssCount = schools.filter((s) => s.category === "SS").length;
    const sssCount = schools.filter((s) => s.category === "SSS").length;

    const green = statsList.filter((x) => x.trafficLight === "green").length;
    const yellow = statsList.filter((x) => x.trafficLight === "yellow").length;
    const red = statsList.filter((x) => x.trafficLight === "red").length;
    const notVisited = statsList.filter((x) => !x.trafficLight).length;
    const submitted = visits.filter((v) => v.status === "Submitted").length;
    const draft = visits.filter((v) => v.status.startsWith("Draft")).length;
    const overdueVisits = visits.filter((v) => v.status === "Overdue").length;
    const overdueATTs = atts.filter((a) => a.status === "Overdue (ANTR)").length;

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">
            ${role === "hq" ? "State Monitoring Dashboard" :
              role === "district" ? `${esc(getDistrict(state.session.districtId)?.name)} District Dashboard` :
              role === "block" ? `${esc(getBlock(state.session.blockId)?.name)} Block Dashboard` :
              role === "crc" ? "Cluster Field Visit Dashboard" : "School Monitoring Overview"}
          </h1>
          <div class="text-muted small">AY <strong>${esc(state.selectedYear)}</strong> · ${esc(state.session.scopeLabel)} · Today: ${esc(fmtDate(TODAY))}</div>
          ${emmisBreadcrumb("Dashboard")}
        </div>
        <div class="d-flex flex-wrap gap-2 no-print">
          ${role === "block" && !isArchiveYear() ? `<button type="button" class="btn btn-sm btn-primary" id="btnDashSurprise"><i class="bi bi-patch-check-fill me-1"></i>Surprise Visit &amp; Validate</button>` : ""}
          ${role !== "school" ? `<button type="button" class="btn btn-sm btn-outline-primary" id="btnDashConsol"><i class="bi bi-file-earmark-bar-graph me-1"></i>Consolidated Report</button>` : ""}
        </div>
      </div>

      ${renderRoleTasksNotificationHtml()}

      <!-- Clearly Separated Section 1: THIS MONTH ONLY -->
      <div class="d-flex align-items-center gap-2 mb-2 mt-1">
        <span class="badge text-bg-primary"><i class="bi bi-calendar-month me-1"></i>This Month</span>
        <span class="small fw-semibold text-secondary">${esc(formatMonthLabel(state.selectedMonth))} Coverage</span>
        <span class="flex-grow-1 border-bottom"></span>
      </div>
      ${renderMonthlyProgressCard(state.selectedMonth)}

      ${role === "crc" && !isArchiveYear() ? (() => {
        const actionableToday = visits
          .filter((v) => v.status !== "Submitted" && v.scheduledDate <= TODAY)
          .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));
        const shownToday = actionableToday.slice(0, 4);
        const extraToday = actionableToday.length - shownToday.length;
        return actionableToday.length ? `
          <div class="emmis-card p-3 mb-3 border-start border-4 border-primary">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div class="fw-bold small text-dark"><i class="bi bi-lightning-charge-fill text-primary me-1"></i>Quick Access — Today's &amp; Pending Visits (${actionableToday.length})</div>
              <div class="d-flex align-items-center gap-2">
                <span class="text-muted" style="font-size:.73rem;">Only visits scheduled on or before ${esc(fmtDate(TODAY))} can be conducted</span>
                ${extraToday > 0 ? `<button type="button" class="btn btn-sm btn-link p-0 text-decoration-none" id="btnViewAllPending" style="min-block-size:24px;font-size:.75rem;">+${extraToday} more →</button>` : ""}
              </div>
            </div>
            <div class="row g-2">
              ${shownToday.map((v) => {
                const sc = getSchool(v.schoolCode);
                const lbl = v.status.startsWith("Draft") ? "Resume"
                  : v.status === "Pending Submit" ? "Resume & Submit"
                  : v.checkedIn ? "Resume & Submit"
                  : "Check In & Start";
                const btnCls = v.status === "Pending Submit" ? "btn-warning text-dark"
                  : v.status.startsWith("Draft") ? "btn-info text-white"
                  : v.status === "Overdue" ? "btn-danger"
                  : "btn-success";
                return `<div class="col-md-6 col-xl-3">
                  <div class="border rounded-3 p-2 bg-light h-100 d-flex flex-column justify-content-between gap-2">
                    <div>
                      <div class="d-flex justify-content-between align-items-start gap-1 mb-1">
                        <span class="badge text-bg-light border text-dark" style="font-size:.66rem;">${esc(sc?.category || "")}</span>
                        <span class="small text-muted" style="font-size:.7rem;">${esc(fmtDate(v.scheduledDate))}</span>
                      </div>
                      <div class="fw-semibold small text-dark">${esc(sc?.name || v.schoolCode)}</div>
                      <div class="mt-1">${visitStatusBadge(v.status)}</div>
                    </div>
                    <button type="button" class="btn btn-sm ${btnCls} w-100" data-open-visit="${v.id}">${lbl}</button>
                  </div>
                </div>`;
              }).join("")}
            </div>
          </div>` : "";
      })() : ""}

      <!-- Clearly Separated Section 2: FULL ACADEMIC YEAR SESSION -->
      <div class="d-flex align-items-center gap-2 mb-2 mt-3">
        <span class="badge text-bg-dark"><i class="bi bi-calendar-range me-1"></i>Full Session</span>
        <span class="small fw-semibold text-secondary">Academic Year ${esc(state.selectedYear)} Totals</span>
        <span class="flex-grow-1 border-bottom"></span>
      </div>

      <!-- Category Breakdown KPIs (PS / JHS / SS / SSS) — Clickable drill-downs! -->
      <div class="row g-3 mb-3">
        <div class="col-6 col-xl-3">
          <button type="button" class="kpi-tile" id="kpiTotalSchools">
            <div><div class="kpi-label">Total Schools (Session)</div><div class="kpi-value">${schools.length}</div><div class="kpi-sub">PS:${psCount} · JHS:${jhsCount} · SS:${ssCount} · SSS:${sssCount}</div><span class="kpi-link-hint">View schools <i class="bi bi-arrow-right-short"></i></span></div>
            <span class="kpi-icon" style="background:#e8f1fb;color:var(--emmis-primary);"><i class="bi bi-buildings"></i></span>
          </button>
        </div>
        <div class="col-6 col-xl-3">
          <button type="button" class="kpi-tile kpi-green" id="kpiCompletedVisits">
            <div><div class="kpi-label">Completed Visits (${esc(state.selectedYear)})</div><div class="kpi-value">${submitted}</div><div class="kpi-sub">${draft} ongoing · ${overdueVisits} overdue</div><span class="kpi-link-hint">View completed <i class="bi bi-arrow-right-short"></i></span></div>
            <span class="kpi-icon" style="background:var(--tl-green-bg);color:var(--tl-green);"><i class="bi bi-check2-all"></i></span>
          </button>
        </div>
        <div class="col-6 col-xl-3">
          <button type="button" class="kpi-tile kpi-red" id="kpiCriticalSchools">
            <div><div class="kpi-label">School Status (G / Y / R)</div><div class="kpi-value">${red} <span class="fs-6 fw-semibold text-muted">Red</span></div><div class="kpi-sub">${green} Green · ${yellow} Yellow · ${notVisited} Unvisited</div><span class="kpi-link-hint">View red schools <i class="bi bi-arrow-right-short"></i></span></div>
            <span class="kpi-icon" style="background:var(--tl-red-bg);color:var(--tl-red);"><i class="bi bi-stoplights"></i></span>
          </button>
        </div>
        <div class="col-6 col-xl-3">
          <button type="button" class="kpi-tile kpi-yellow" id="kpiOverdueActions">
            <div><div class="kpi-label">Overdue Actions (Session)</div><div class="kpi-value">${overdueATTs}</div><div class="kpi-sub">${atts.filter((a) => a.status !== "Closed").length} open</div><span class="kpi-link-hint">View overdue <i class="bi bi-arrow-right-short"></i></span></div>
            <span class="kpi-icon" style="background:var(--tl-yellow-bg);color:var(--tl-yellow);"><i class="bi bi-bell-fill"></i></span>
          </button>
        </div>
      </div>

      <!-- Green / Yellow / Red Chart + Comparison Chart (ALL roles except single school) -->
      ${role !== "school" ? `
      <div class="row g-3 mb-3">
        <div class="col-lg-5"><div class="emmis-card h-100">
          <div class="emmis-card-header">
            <h2 class="h6 fw-bold mb-0"><i class="bi bi-stoplights me-1 text-primary"></i>School Status (${esc(state.selectedYear)})</h2>
            <button type="button" class="btn btn-link p-0 text-primary" style="min-block-size:20px;min-inline-size:20px;font-size:.85rem;"
              data-bs-toggle="popover" data-bs-placement="left" data-bs-title="Green / Yellow / Red Meaning"
              data-bs-content="<div class='small' style='line-height:1.45;min-width:230px;'><div class='mb-1'><span style='color:#16a34a;font-weight:700;'>● Green:</span> Good Practice / No Intervention Required.</div><div class='mb-1'><span style='color:#d97706;font-weight:700;'>● Yellow:</span> Improvement Required / School-Level Action.</div><div class='mb-1'><span style='color:#dc2626;font-weight:700;'>● Red:</span> Critical Issue / Block, District or State-Level Intervention.</div><div><span style='color:#6b7280;font-weight:700;'>● Not Visited:</span> No submitted survey yet.</div><div class='pt-1 mt-1 border-top'>Calculated from each school's latest submitted survey. Block validation takes priority when present.</div></div>"
              aria-label="What Green, Yellow, and Red mean"><i class="bi bi-info-circle-fill"></i></button>
          </div>
          <div class="p-3"><div class="chart-box"><canvas id="chartTraffic"></canvas></div>
            <div class="d-flex flex-wrap justify-content-center gap-2 mt-2 small">
              <span class="tl-badge tl-green"><span class="tl-dot"></span>Green (${green})</span>
              <span class="tl-badge tl-yellow"><span class="tl-dot"></span>Yellow (${yellow})</span>
              <span class="tl-badge tl-red"><span class="tl-dot"></span>Red (${red})</span>
              ${notVisited ? `<span class="tl-badge tl-neutral"><span class="tl-dot"></span>Not Visited (${notVisited})</span>` : ""}
            </div>
            <div class="text-center text-muted mt-2" style="font-size:.71rem;">Latest submitted survey per school · Block validation takes priority</div>
          </div>
        </div></div>
        <div class="col-lg-7"><div class="emmis-card h-100">
          <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-bar-chart-fill me-1 text-primary"></i>${role === "hq" ? "District-Wise" : role === "district" ? "Block-Wise" : role === "block" ? "Cluster-Wise" : "Category-Wise"} School Status (G / Y / R)</h2><span class="text-muted" style="font-size:.7rem;">Latest submitted · Block priority</span></div>
          <div class="p-3"><div class="chart-box"><canvas id="chartProgress"></canvas></div></div>
        </div></div>
      </div>` : ""}

      ${role === "crc" ? `
      ${bvs.length ? `
      <div class="emmis-card mb-3">
        <div class="emmis-card-header">
          <h2 class="h6 fw-bold mb-0"><i class="bi bi-patch-check-fill me-1 text-primary"></i>Recent Block Validation &amp; Feedback (${bvs.length})</h2>
          <button type="button" class="btn btn-sm btn-outline-primary" data-go="validations">View All</button>
        </div>
        <div class="p-3 row g-2">
          ${bvs.slice(0, 2).map((bv) => {
            const sc = getSchool(bv.schoolCode);
            const cls = bv.trafficLight === "red" ? "is-red" : bv.trafficLight === "yellow" ? "is-yellow" : "is-green";
            return `<div class="col-md-6"><div class="bv-feedback-card ${cls} h-100">
              <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                <div><div class="fw-bold small">${esc(sc?.name || bv.schoolCode)}</div><div class="text-muted" style="font-size:.71rem;">${esc(bv.officerName)} · ${esc(fmtDate(bv.visitDate))}</div></div>
                ${trafficBadge(bv.trafficLight)}
              </div>
              <div class="mb-1">${validationVerdictBadge(bv.validationStatus)}</div>
              <div class="small"><strong>Feedback to you:</strong> ${esc(bv.feedbackToCrc)}</div>
            </div></div>`;
          }).join("")}
        </div>
      </div>` : ""}
      <!-- Cluster Member Schools Hub -->
      <div class="emmis-card mb-3">
        <div class="emmis-card-header">
          <h2 class="h6 fw-bold mb-0"><i class="bi bi-buildings me-1 text-primary"></i>My Cluster Schools (${schools.length})</h2>
          <button class="btn btn-sm btn-outline-primary" data-go="visits"><i class="bi bi-calendar3 me-1"></i> Open Calendar</button>
        </div>
        ${renderClusterSchoolsTableHtml(schools)}
      </div>` : role === "school" ? `
      <div class="emmis-card">
        <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-buildings me-1 text-primary"></i>My School Overview</h2><button class="btn btn-sm btn-outline-primary" data-go="schools">View Profile</button></div>
        ${renderClusterSchoolsTableHtml(schools)}
      </div>` : `
      ${renderHierarchyExplorerHtml(role)}`}
    `;

    root.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => navigate(b.dataset.go));
    bindSchoolTableActions(root);
    root.querySelectorAll("[data-start-bv]").forEach((b) => b.onclick = () => openBlockValidationModal(b.dataset.startBv));
    root.querySelectorAll("[data-dash-atr]").forEach((b) => b.onclick = () => openAtrModal(b.dataset.dashAtr));
    const goMyTasks = (e) => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      state.attFilter = { status: "all", type: "all", ownerRole: state.session.role, search: "", districtId: "all", blockId: "all", crcCode: "all" };
      navigate("att");
    };
    const btnDashMyTasks = byId("btnDashMyTasks");
    if (btnDashMyTasks) btnDashMyTasks.onclick = goMyTasks;
    const btnDashMyTasksMore = byId("btnDashMyTasksMore");
    if (btnDashMyTasksMore) btnDashMyTasksMore.onclick = goMyTasks;

    const bDashSurprise = byId("btnDashSurprise");
    if (bDashSurprise) bDashSurprise.onclick = () => openBlockValidationModal(null);
    const bDashConsol = byId("btnDashConsol");
    if (bDashConsol) bDashConsol.onclick = () => openConsolidatedReportModal();

    const expAll = byId("btnHierExpandAll");
    if (expAll) expAll.onclick = () => root.querySelectorAll("details.hier-node").forEach((d) => d.open = true);
    const colAll = byId("btnHierCollapseAll");
    if (colAll) colAll.onclick = () => root.querySelectorAll("details.hier-node").forEach((d) => d.open = false);
    initPopovers(root);

    const viewAllPending = byId("btnViewAllPending");
    if (viewAllPending) viewAllPending.onclick = () => {
      state.visitFilter = { status: "all", search: "", scope: "year", category: "all", districtId: "all", blockId: "all", crcCode: "all" };
      navigate("visitRecords");
    };

    const kSchools = byId("kpiTotalSchools");
    if (kSchools) kSchools.onclick = () => {
      state.schoolFilter = { mgmt: "all", category: "all", search: "", traffic: "all", districtId: "all", blockId: "all", crcCode: "all" };
      navigate("schools");
    };
    const kComp = byId("kpiCompletedVisits");
    if (kComp) kComp.onclick = () => {
      state.visitFilter = { status: "Submitted", search: "", scope: "year", category: "all", districtId: "all", blockId: "all", crcCode: "all" };
      navigate("visitRecords");
    };
    const kRed = byId("kpiCriticalSchools");
    if (kRed) kRed.onclick = () => {
      state.schoolFilter = { mgmt: "all", category: "all", search: "", traffic: "red", districtId: "all", blockId: "all", crcCode: "all" };
      navigate("schools");
    };
    const kOver = byId("kpiOverdueActions");
    if (kOver) kOver.onclick = () => {
      state.attFilter = { status: "Overdue (ANTR)", type: "all", search: "", districtId: "all", blockId: "all", crcCode: "all" };
      navigate("att");
    };

    if (role !== "school" && window.Chart) {
      charts.push(new Chart(byId("chartTraffic"), {
        type: "doughnut",
        data: { labels: ["Green", "Yellow", "Red", "Not Visited"], datasets: [{ data: [green, yellow, red, notVisited], backgroundColor: ["#16a34a", "#f5b82e", "#dc2626", "#cbd5e1"], borderWidth: 2, borderColor: "#fff" }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: "64%", plugins: { legend: { display: false } } }
      }));
      let labels = [], groups = [];
      if (role === "hq") {
        labels = DATA.DISTRICTS.map((d) => d.name);
        groups = DATA.DISTRICTS.map((d) => schools.filter((s) => s.districtId === d.id));
      } else if (role === "district") {
        const blks = DATA.BLOCKS.filter((b) => b.districtId === Number(state.session.districtId));
        labels = blks.map((b) => b.name);
        groups = blks.map((b) => schools.filter((s) => s.blockId === b.id));
      } else if (role === "block") {
        const crcs = DATA.CRCS.filter((c) => c.blockId === Number(state.session.blockId));
        labels = crcs.map((c) => c.name.length > 20 ? c.name.slice(0, 20) + "…" : c.name);
        groups = crcs.map((c) => schools.filter((s) => s.crcCode === c.code));
      } else {
        const cats = ["PS", "JHS", "SS", "SSS"];
        labels = cats;
        groups = cats.map((cat) => schools.filter((s) => s.category === cat));
      }
      const gArr = groups.map((gs) => gs.filter((s) => schoolStatsForYear(s.code).trafficLight === "green").length);
      const yArr = groups.map((gs) => gs.filter((s) => schoolStatsForYear(s.code).trafficLight === "yellow").length);
      const rArr = groups.map((gs) => gs.filter((s) => schoolStatsForYear(s.code).trafficLight === "red").length);
      const uArr = groups.map((gs) => gs.filter((s) => !schoolStatsForYear(s.code).trafficLight).length);
      charts.push(new Chart(byId("chartProgress"), {
        type: "bar",
        data: {
          labels,
          datasets: [
            { label: "Green", data: gArr, backgroundColor: "#16a34a", borderRadius: 4 },
            { label: "Yellow", data: yArr, backgroundColor: "#f5b82e", borderRadius: 4 },
            { label: "Red", data: rArr, backgroundColor: "#dc2626", borderRadius: 4 },
            { label: "Not Visited", data: uArr, backgroundColor: "#cbd5e1", borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } } },
          plugins: { legend: { position: "bottom" } }
        }
      }));
    }
  }

  // --------------------------------------------------------------------------
  // VISIT SCHEDULE — UNIFIED CALENDAR WIDGET (Month / Week, Mobile-Responsive)
  // --------------------------------------------------------------------------
  function canDeleteVisit(v, canSched) {
    return !!(canSched && v && !v.checkedIn && v.status !== "Submitted");
  }

  function deleteScheduleVisit(visitId, onDone) {
    const v = getVisit(visitId);
    if (!v) return;
    if (v.checkedIn || v.status === "Submitted") {
      showToast("Cannot delete a visit that has already been checked in or submitted.", "danger");
      return;
    }
    const sc = getSchool(v.schoolCode);
    const label = `${sc?.name || v.schoolCode} (${sc?.category || ""}) — ${fmtDate(v.scheduledDate)}`;
    confirmDelete({
      title: "Delete Visit Schedule",
      message: "Are you sure you want to delete this scheduled visit? This action cannot be undone.",
      itemLabel: label,
      onConfirm: () => {
        state.visits = state.visits.filter((x) => x.id !== visitId);
        logAudit(`Deleted schedule for ${sc?.name || v.schoolCode} (${fmtDate(v.scheduledDate)})`);
        saveState();
        showToast(`Schedule removed for ${sc?.name || v.schoolCode} (${fmtDate(v.scheduledDate)}).`, "info");
        if (onDone) onDone();
      }
    });
  }

  function renderVisits(root) {
    const canSched = can("schedule", "create") && !isArchiveYear();
    const months = getMonthsForYear(state.selectedYear);
    if (!months.includes(state.selectedMonth)) state.selectedMonth = months[0];
    if (state.scheduleViewMode === "list") state.scheduleViewMode = "month";

    const mIdx = months.indexOf(state.selectedMonth);
    const todayYm = TODAY.slice(0, 7);
    const weekEnd = addDays(state.selectedWeekStart, 6);
    const isCurrentMonth = state.selectedMonth === todayYm;
    const isCurrentWeek = TODAY >= state.selectedWeekStart && TODAY <= weekEnd;

    if (!state.selectedCalDate || !state.selectedCalDate.startsWith(state.selectedMonth)) {
      state.selectedCalDate = isCurrentMonth ? TODAY : `${state.selectedMonth}-01`;
    }

    const monthVisits = scopedVisits().filter((v) => String(v.scheduledDate).slice(0, 7) === state.selectedMonth);

    root.innerHTML = `
      <div class="mb-3">
        <h1 class="h4 fw-bold mb-0">Visit Schedule — ${esc(formatMonthLabel(state.selectedMonth))}</h1>
        <div class="text-muted small">${canSched ? "Tap <strong>+</strong> on today or a future date to schedule (max 1 visit/day &amp; 1/school/month). Any unchecked-in schedule can be deleted." : "View cluster schedule calendar. Only CRCC users create schedules."}</div>
        ${emmisBreadcrumb("Visit Schedule")}
      </div>

      ${renderMonthlyProgressCard(state.selectedMonth)}

      <div class="emmis-card overflow-hidden">
        <!-- Unified Calendar Toolbar Header -->
        <div class="cal-widget-header">
          <div class="cal-nav-group">
            <div class="btn-group btn-group-sm" role="group" aria-label="Navigate calendar">
              <button type="button" class="btn btn-outline-secondary cal-nav-btn" id="btnCalPrev" ${state.scheduleViewMode === "month" && mIdx <= 0 ? "disabled" : ""} title="${state.scheduleViewMode === "week" ? "Previous week" : "Previous month"}">
                <i class="bi bi-chevron-left"></i>
              </button>
              <button type="button" class="btn btn-outline-secondary cal-nav-btn" id="btnCalNext" ${state.scheduleViewMode === "month" && mIdx >= months.length - 1 ? "disabled" : ""} title="${state.scheduleViewMode === "week" ? "Next week" : "Next month"}">
                <i class="bi bi-chevron-right"></i>
              </button>
            </div>
            <select id="schedMonthSel" class="form-select form-select-sm w-auto fw-semibold" style="min-block-size:34px;" aria-label="Jump to month">
              ${months.map((ym) => `<option value="${ym}" ${ym === state.selectedMonth ? "selected" : ""}>${esc(formatMonthLabel(ym))}</option>`).join("")}
            </select>
            ${state.scheduleViewMode === "week"
              ? `<span class="cal-range-label">${esc(fmtDate(state.selectedWeekStart))} – ${esc(fmtDate(weekEnd))}</span>`
              : ""}
            ${(months.includes(todayYm) && ((state.scheduleViewMode === "month" && !isCurrentMonth) || (state.scheduleViewMode === "week" && !isCurrentWeek)))
              ? `<button type="button" class="btn btn-outline-primary btn-sm" id="btnCalToday" style="min-block-size:34px;">Today</button>`
              : ""}
          </div>
          <div class="btn-group btn-group-sm" role="group" aria-label="Calendar view">
            <button type="button" class="btn ${state.scheduleViewMode === "month" ? "btn-primary" : "btn-outline-secondary"}" style="min-block-size:34px;" data-smode="month"><i class="bi bi-calendar3 me-1"></i>Month</button>
            <button type="button" class="btn ${state.scheduleViewMode === "week" ? "btn-primary" : "btn-outline-secondary"}" style="min-block-size:34px;" data-smode="week"><i class="bi bi-calendar-week me-1"></i>Week</button>
          </div>
        </div>

        <div class="legend-strip" aria-label="Schedule status and icon legend">
          <span><span class="legend-dot" style="background:#16a34a;"></span>Submitted</span>
          <span><span class="legend-dot" style="background:#0284c7;"></span>Ongoing</span>
          <span><span class="legend-dot" style="background:#d97706;"></span>Pending Submit</span>
          <span><span class="legend-dot" style="background:#346cb0;"></span>Upcoming / Today</span>
          <span><span class="legend-dot" style="background:#dc2626;"></span>Overdue</span>
          <span><span class="legend-dot" style="background:#7c3aed;"></span>Block Validation Visit</span>
          <span><i class="bi bi-patch-check-fill text-info me-1"></i>Validated by Block</span>
          ${canSched ? `<span><i class="bi bi-plus-circle text-primary me-1"></i>Add Schedule</span><span><i class="bi bi-trash text-danger me-1"></i>Delete (before check-in)</span>` : ""}
        </div>

        ${state.scheduleViewMode === "week"
          ? `<div class="p-2 p-md-3">${renderWeekCalendarHtml(state.selectedWeekStart, scopedVisits(), canSched)}</div>`
          : renderMonthCalendarHtml(state.selectedMonth, monthVisits, canSched)}
      </div>`;

    byId("schedMonthSel").onchange = (e) => {
      state.selectedMonth = e.target.value;
      state.selectedWeekStart = getMonday(state.selectedMonth === todayYm ? TODAY : `${state.selectedMonth}-01`);
      state.selectedCalDate = state.selectedMonth === todayYm ? TODAY : `${state.selectedMonth}-01`;
      saveState(); renderVisits(root);
    };

    byId("btnCalPrev").onclick = () => {
      if (state.scheduleViewMode === "week") {
        state.selectedWeekStart = addDays(state.selectedWeekStart, -7);
        const midYm = addDays(state.selectedWeekStart, 3).slice(0, 7);
        if (months.includes(midYm)) state.selectedMonth = midYm;
      } else if (mIdx > 0) {
        state.selectedMonth = months[mIdx - 1];
        state.selectedWeekStart = getMonday(`${state.selectedMonth}-01`);
        state.selectedCalDate = state.selectedMonth === todayYm ? TODAY : `${state.selectedMonth}-01`;
      }
      saveState(); renderVisits(root);
    };

    byId("btnCalNext").onclick = () => {
      if (state.scheduleViewMode === "week") {
        state.selectedWeekStart = addDays(state.selectedWeekStart, 7);
        const midYm = addDays(state.selectedWeekStart, 3).slice(0, 7);
        if (months.includes(midYm)) state.selectedMonth = midYm;
      } else if (mIdx < months.length - 1) {
        state.selectedMonth = months[mIdx + 1];
        state.selectedWeekStart = getMonday(`${state.selectedMonth}-01`);
        state.selectedCalDate = state.selectedMonth === todayYm ? TODAY : `${state.selectedMonth}-01`;
      }
      saveState(); renderVisits(root);
    };

    const btnToday = byId("btnCalToday");
    if (btnToday) btnToday.onclick = () => {
      state.selectedMonth = todayYm;
      state.selectedWeekStart = getMonday(TODAY);
      state.selectedCalDate = TODAY;
      saveState(); renderVisits(root);
    };

    root.querySelectorAll("[data-smode]").forEach((b) => b.onclick = () => {
      state.scheduleViewMode = b.dataset.smode;
      if (state.scheduleViewMode === "week") {
        const wEnd = addDays(state.selectedWeekStart, 6);
        const inMonth = state.selectedWeekStart.startsWith(state.selectedMonth) || wEnd.startsWith(state.selectedMonth);
        if (!inMonth) state.selectedWeekStart = getMonday(state.selectedMonth === todayYm ? TODAY : `${state.selectedMonth}-01`);
      }
      saveState(); renderVisits(root);
    });

    root.querySelectorAll("[data-open-ev]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      state.activeVisitId = b.dataset.openEv;
      state.activeWizardStep = 0;
      navigate("survey");
    });

    root.querySelectorAll("[data-open-bv]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const bv = (state.blockValidations || []).find((x) => x.id === b.dataset.openBv);
      if (bv && bv.crcVisitId) {
        state.activeVisitId = bv.crcVisitId;
        state.activeWizardStep = 0;
        navigate("survey");
      } else {
        navigate("validations");
      }
    });

    root.querySelectorAll("[data-add-date]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const dStr = b.dataset.addDate;
      if (dStr < TODAY) { showToast("Cannot create a schedule for a past date.", "danger"); return; }
      openClusterScheduleModal("", dStr);
    });

    root.querySelectorAll("[data-cal-del]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      deleteScheduleVisit(b.dataset.calDel, () => renderVisits(root));
    });

    root.querySelectorAll("[data-select-day]").forEach((cell) => cell.onclick = (e) => {
      if (e.target.closest("button")) return;
      state.selectedCalDate = cell.dataset.selectDay;
      saveState();
      renderVisits(root);
    });

    // Auto-scroll / focus to Today on load when viewing current month or current week
    if ((state.scheduleViewMode === "month" && isCurrentMonth) || (state.scheduleViewMode === "week" && isCurrentWeek)) {
      requestAnimationFrame(() => {
        const todayEl = root.querySelector(".cal-today");
        if (todayEl && typeof todayEl.scrollIntoView === "function") {
          todayEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  }

  // --------------------------------------------------------------------------
  // VISIT RECORDS — DEDICATED LIST / REPORTING PAGE (Separated from Calendar!)
  // --------------------------------------------------------------------------
  function renderVisitRecords(root) {
    const canSched = can("schedule", "create") && !isArchiveYear();
    const vf = ensureLocFilter(state.visitFilter || (state.visitFilter = { status: "all", search: "", scope: "year", category: "all" }));
    if (!vf.category) vf.category = "all";

    const baseVisits = vf.scope === "month"
      ? scopedVisits().filter((v) => String(v.scheduledDate).slice(0, 7) === state.selectedMonth)
      : scopedVisits();

    const visits = baseVisits
      .filter((v) => {
        const sc = getSchool(v.schoolCode);
        if (!matchesLocationFilter(sc, vf)) return false;
        if (vf.status === "Upcoming" && !(v.status === "Scheduled" && v.scheduledDate > TODAY)) return false;
        else if (vf.status === "Draft" && !v.status.startsWith("Draft")) return false;
        else if (!["all", "Upcoming", "Draft"].includes(vf.status) && v.status !== vf.status) return false;
        if (vf.category !== "all" && sc?.category !== vf.category) return false;
        if (vf.search && !sc?.name.toLowerCase().includes(vf.search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));

    const titleMap = {
      all: "All Visit Records",
      Submitted: "Completed Visits",
      Upcoming: "Upcoming Scheduled Visits",
      Draft: "Ongoing Visits",
      "Pending Submit": "Pending Submit Visits",
      Overdue: "Overdue Visits"
    };

    root.innerHTML = `
      <div class="mb-3">
        <h1 class="h4 fw-bold mb-0">${esc(titleMap[vf.status] || "Visit Records")} — ${vf.scope === "month" ? esc(formatMonthLabel(state.selectedMonth)) : esc(state.selectedYear)}</h1>
        <div class="text-muted small">Showing <strong>${visits.length}</strong> visit record(s)</div>
        ${emmisBreadcrumb("Visit Records")}
      </div>

      <search class="emmis-filter-bar mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-md-3"><label class="form-label small mb-1" for="vrSearch">Search School</label><input id="vrSearch" type="search" class="form-control" value="${esc(vf.search || "")}" placeholder="Search school name..."></div>
          ${renderLocationFilterFields(vf, "vr")}
          <div class="col-6 col-md-3"><label class="form-label small mb-1" for="vrScope">Period</label>
            <select id="vrScope" class="form-select">
              <option value="year" ${vf.scope !== "month" ? "selected" : ""}>Full Session (${esc(state.selectedYear)})</option>
              <option value="month" ${vf.scope === "month" ? "selected" : ""}>Selected Month (${esc(formatMonthLabel(state.selectedMonth))})</option>
            </select>
          </div>
          <div class="col-6 col-md-3"><label class="form-label small mb-1" for="vrStatus">Status</label>
            <select id="vrStatus" class="form-select">
              <option value="all" ${vf.status === "all" ? "selected" : ""}>All Statuses</option>
              <option value="Submitted" ${vf.status === "Submitted" ? "selected" : ""}>Submitted</option>
              <option value="Upcoming" ${vf.status === "Upcoming" ? "selected" : ""}>Upcoming Scheduled</option>
              <option value="Draft" ${vf.status === "Draft" ? "selected" : ""}>Ongoing Draft</option>
              <option value="Pending Submit" ${vf.status === "Pending Submit" ? "selected" : ""}>Pending Submit</option>
              <option value="Overdue" ${vf.status === "Overdue" ? "selected" : ""}>Overdue</option>
            </select>
          </div>
          <div class="col-6 col-md-2"><label class="form-label small mb-1" for="vrCat">Category</label>
            <select id="vrCat" class="form-select">
              <option value="all" ${vf.category === "all" ? "selected" : ""}>All</option>
              ${["PS","JHS","SS","SSS"].map((c) => `<option ${vf.category === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
        </div>
      </search>

      <div class="emmis-card">${renderVisitStatusLegendStrip(state.session?.role)}<div tabindex="0" role="region" aria-label="Visit records" class="table-wrapper stack-on-mobile">
        <table>
          <thead><tr><th>School</th><th>Category</th><th>Date</th><th>Check-In</th><th>Status</th><th class="text-end">Action</th></tr></thead>
          <tbody>
            ${visits.map((v) => {
              const sc = getSchool(v.schoolCode);
              const isToday = v.scheduledDate === TODAY && v.status !== "Submitted";
              const isFuture = v.scheduledDate > TODAY && v.status === "Scheduled";
              return `<tr>
                <th><div>${esc(sc?.name || v.schoolCode)}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(v.id)} · ${esc(v.officerName)}</div></th>
                <td data-label="Category"><span class="badge text-bg-light border text-dark">${esc(sc?.category || "")}</span></td>
                <td data-label="Date">${esc(fmtDate(v.scheduledDate))} ${isToday ? '<span class="badge text-bg-success ms-1">Today</span>' : ""}</td>
                <td data-label="Check-In">${v.checkedIn ? `<span class="badge text-bg-success"><i class="bi bi-geo-alt-fill me-1"></i>Verified</span>` : `<span class="badge text-bg-light text-dark border">Pending</span>`}</td>
                <td data-label="Status">${visitStatusBadge(v.status)}${showHealth() ? ` ${trafficBadge(getEffectiveVisitRating(v).level, getEffectiveVisitRating(v).source)}` : ""}${getLatestValidationForVisit(v.id) ? ` <span class="badge text-bg-info text-white" title="Validated by Block Officer (takes priority)"><i class="bi bi-patch-check-fill me-1"></i>Validated</span>` : ""}</td>
                <td data-label="Action"><div class="d-flex gap-1 justify-content-end flex-wrap">
                  ${state.session?.role !== "crc"
                    ? `<button class="btn btn-sm btn-outline-primary" data-vr-open="${v.id}">View</button>
                       ${state.session?.role === "block" && v.status === "Submitted" && !isArchiveYear() ? `<button class="btn btn-sm ${getLatestValidationForVisit(v.id) ? "btn-outline-info" : "btn-primary"}" data-start-bv="${v.id}"><i class="bi bi-patch-check me-1"></i>${getLatestValidationForVisit(v.id) ? "Re-Validate" : "Validate"}</button>` : ""}`
                    : ((v.status.startsWith("Draft") || v.status === "Pending Submit") && !isArchiveYear() ? `<button class="btn btn-sm btn-info text-white" data-vr-open="${v.id}">${v.status === "Pending Submit" ? "Submit" : "Resume"}</button>`
                      : isToday && !isArchiveYear() ? `<button class="btn btn-sm btn-success" data-vr-open="${v.id}">Check In &amp; Start</button>`
                      : isFuture ? `<button class="btn btn-sm btn-outline-secondary" data-vr-open="${v.id}">View</button>`
                      : `<button class="btn btn-sm btn-outline-primary" data-vr-open="${v.id}">${v.status === "Submitted" ? "View" : "Check In"}</button>`)}
                  ${canDeleteVisit(v, canSched) ? `<button class="btn btn-sm btn-outline-danger" data-vr-del="${v.id}" title="Delete unchecked-in schedule" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
                </div></td>
              </tr>`;
            }).join("") || `<tr><td colspan="6" class="text-center text-muted py-4">No visits match your filters.</td></tr>`}
          </tbody>
        </table>
      </div></div>`;

    byId("vrSearch").oninput = (e) => { const pos = e.target.selectionStart; vf.search = e.target.value; renderVisitRecords(root); const inp = byId("vrSearch"); inp.focus(); inp.setSelectionRange(pos, pos); };
    bindLocationFilterFields(vf, "vr", () => { saveState(); renderVisitRecords(root); });
    byId("vrScope").onchange = (e) => { vf.scope = e.target.value; saveState(); renderVisitRecords(root); };
    byId("vrStatus").onchange = (e) => { vf.status = e.target.value; saveState(); renderVisitRecords(root); };
    byId("vrCat").onchange = (e) => { vf.category = e.target.value; saveState(); renderVisitRecords(root); };
    root.querySelectorAll("[data-vr-open]").forEach((b) => b.onclick = () => { state.activeVisitId = b.dataset.vrOpen; state.activeWizardStep = 0; navigate("survey"); });
    root.querySelectorAll("[data-vr-del]").forEach((b) => b.onclick = () => deleteScheduleVisit(b.dataset.vrDel, () => renderVisitRecords(root)));
    root.querySelectorAll("[data-start-bv]").forEach((b) => b.onclick = () => openBlockValidationModal(b.dataset.startBv));
  }

  function renderMonthCalendarHtml(ym, monthVisits, canSched) {
    const [year, month] = ym.split("-").map(Number);
    const first = new Date(year, month - 1, 1);
    const startOffset = first.getDay() === 0 ? 6 : first.getDay() - 1; // Monday start
    const daysInMonth = new Date(year, month, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const dows = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
    const selDate = state.selectedCalDate || (ym === TODAY.slice(0, 7) ? TODAY : `${ym}-01`);
    const monthBvs = scopedBlockValidations().filter((bv) => String(bv.visitDate).slice(0, 7) === ym);

    let cells = dows.map((d) => `<div class="cal-dow">${d}</div>`).join("");
    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        cells += `<div class="cal-cell cal-muted"></div>`;
        continue;
      }
      const dateStr = `${ym}-${String(dayNum).padStart(2, "0")}`;
      const isPast = dateStr < TODAY;
      const isToday = dateStr === TODAY;
      const isSelected = dateStr === selDate;
      const dayEvents = monthVisits.filter((v) => v.scheduledDate === dateStr);
      const dayBvs = monthBvs.filter((bv) => bv.visitDate === dateStr);
      const cls = ["cal-cell", isToday ? "cal-today" : "", isPast ? "cal-past" : "", isSelected ? "cal-selected" : ""].filter(Boolean).join(" ");

      cells += `<div class="${cls}" data-select-day="${dateStr}">
        <div class="cal-day-num">
          <span>${dayNum}${isToday ? ' <span class="badge text-bg-primary ms-1 cal-today-badge-desk" style="font-size:.58rem;">Today</span>' : ""}</span>
          ${canSched && !isPast && dayEvents.length === 0 ? `<button type="button" class="cal-add-btn" data-add-date="${dateStr}" title="Schedule visit on ${fmtDate(dateStr)}" aria-label="Schedule visit on ${fmtDate(dateStr)}"><i class="bi bi-plus-circle"></i></button>` : ""}
        </div>
        ${dayEvents.map((v) => {
          const sc = getSchool(v.schoolCode);
          const bv = getLatestValidationForVisit(v.id);
          return `<div class="cal-ev-wrap">
            <button type="button" class="cal-event ${visitEventClass(v)}" data-open-ev="${v.id}" title="${esc(sc?.name)} (${esc(sc?.category)}) — ${esc(v.status)}${bv ? ` · Block Validated (${bv.trafficLight.toUpperCase()})` : ""}">
              ${esc(sc?.category)}: ${esc(sc?.name || v.schoolCode)}${bv ? `<span class="cal-ev-check" title="Block Validated"><i class="bi bi-patch-check-fill"></i></span>` : ""}
            </button>
            ${canDeleteVisit(v, canSched) ? `<button type="button" class="cal-ev-del" data-cal-del="${v.id}" title="Delete unchecked-in schedule" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
          </div>`;
        }).join("")}
        ${dayBvs.map((bv) => {
          const sc = getSchool(bv.schoolCode);
          return `<div class="cal-ev-wrap">
            <button type="button" class="cal-event ev-block-val" data-open-bv="${esc(bv.id)}" title="Block Validation Visit by ${esc(bv.officerName)} — ${esc(sc?.name || bv.schoolCode)} (${esc(bv.validationStatus)}, ${esc(bv.trafficLight.toUpperCase())})">
              <i class="bi bi-patch-check-fill me-1"></i>Block: ${esc(sc?.name || bv.schoolCode)}
            </button>
          </div>`;
        }).join("")}
        ${(dayEvents.length || dayBvs.length) ? `<div class="cal-mob-dots">${dayEvents.map((v) => `<span class="cal-mob-dot ${visitEventClass(v)}" title="${esc(v.status)}"></span>`).join("")}${dayBvs.map((bv) => `<span class="cal-mob-dot ev-block-val" title="Block Validation Visit"></span>`).join("")}</div>` : ""}
      </div>`;
    }

    // Mobile selected-day detail agenda below grid (zero horizontal scroll!)
    const selEvents = monthVisits.filter((v) => v.scheduledDate === selDate);
    const selBvs = monthBvs.filter((bv) => bv.visitDate === selDate);
    const selIsPast = selDate < TODAY;
    const mobileDetailHtml = `
      <div class="cal-mobile-detail">
        <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
          <div class="fw-bold small text-dark">
            <i class="bi bi-calendar-day text-primary me-1"></i>${esc(fmtDate(selDate))}
            ${selDate === TODAY ? '<span class="badge text-bg-primary ms-1">Today</span>' : selIsPast ? '<span class="badge text-bg-light border text-muted ms-1">Past Date</span>' : ""}
          </div>
          ${canSched && !selIsPast && selEvents.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-add-date="${selDate}" style="min-block-size:32px;"><i class="bi bi-plus-circle me-1"></i>Schedule</button>`
            : ""}
        </div>
        ${(selEvents.length || selBvs.length) ? `${selEvents.map((v) => {
          const sc = getSchool(v.schoolCode);
          const bv = getLatestValidationForVisit(v.id);
          const isFuture = v.scheduledDate > TODAY && v.status === "Scheduled";
          const actionLbl = v.status === "Submitted" ? "View" : isFuture ? "View" : v.checkedIn ? "Resume" : "Check In";
          const actionCls = v.status === "Submitted" || isFuture ? "btn-outline-secondary" : "btn-primary";
          return `<div class="d-flex justify-content-between align-items-center gap-2 p-2 rounded-3 bg-white border mb-2">
            <div class="min-w-0">
              <div class="fw-semibold small text-dark">${esc(sc?.name || v.schoolCode)}</div>
              <div class="mt-1 d-flex flex-wrap align-items-center gap-1">
                <span class="badge text-bg-light border text-dark" style="font-size:.66rem;">${esc(sc?.category || "")}</span>
                ${visitStatusBadge(v.status)}
                ${bv ? `<span class="badge text-bg-info text-white" style="font-size:.65rem;"><i class="bi bi-patch-check-fill me-1"></i>Validated</span>` : ""}
              </div>
            </div>
            <div class="d-flex gap-1 flex-shrink-0">
              <button type="button" class="btn btn-sm ${actionCls}" data-open-ev="${v.id}" style="min-block-size:34px;">${actionLbl}</button>
              ${canDeleteVisit(v, canSched) ? `<button type="button" class="btn btn-sm btn-outline-danger" data-cal-del="${v.id}" style="min-block-size:34px;" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
            </div>
          </div>`;
        }).join("")}${selBvs.map((bv) => {
          const sc = getSchool(bv.schoolCode);
          return `<div class="d-flex justify-content-between align-items-center gap-2 p-2 rounded-3 border mb-2" style="background:#f5f3ff;border-color:#c4b5fd !important;">
            <div class="min-w-0">
              <div class="fw-semibold small" style="color:#5b21b6;"><i class="bi bi-patch-check-fill me-1"></i>Block Validation: ${esc(sc?.name || bv.schoolCode)}</div>
              <div class="mt-1 d-flex flex-wrap align-items-center gap-1" style="font-size:.7rem;">
                <span class="text-muted">${esc(bv.officerName)}</span>
                ${trafficBadge(bv.trafficLight, "block")}
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" data-open-bv="${esc(bv.id)}" style="min-block-size:34px;">View</button>
          </div>`;
        }).join("")}` : `<div class="small text-muted">${selIsPast ? "No visit scheduled on this past date. New schedules cannot be created for past dates." : "No visit scheduled for this date."}</div>`}
      </div>`;

    return `<div class="cal-grid-month">${cells}</div>${mobileDetailHtml}`;
  }

  function renderWeekCalendarHtml(weekStart, allYearVisits, canSched) {
    const allBvs = scopedBlockValidations();
    let cols = "";
    for (let i = 0; i < 7; i++) {
      const dateStr = addDays(weekStart, i);
      const isToday = dateStr === TODAY;
      const isPast = dateStr < TODAY;
      const dObj = new Date(dateStr + "T00:00:00");
      const dayName = dObj.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
      const evs = allYearVisits.filter((v) => v.scheduledDate === dateStr);
      const bvs = allBvs.filter((bv) => bv.visitDate === dateStr);
      cols += `<div class="week-col ${isToday ? "cal-today" : ""} ${isPast ? "cal-past" : ""}">
        <div class="d-flex justify-content-between align-items-center border-bottom pb-1 mb-1">
          <strong class="small">${esc(dayName)}${isToday ? ' <span class="badge text-bg-primary ms-1" style="font-size:.58rem;">Today</span>' : ""}</strong>
          ${canSched && !isPast && evs.length === 0 ? `<button type="button" class="cal-add-btn" data-add-date="${dateStr}" title="Schedule visit on ${fmtDate(dateStr)}" aria-label="Schedule visit on ${fmtDate(dateStr)}"><i class="bi bi-plus-circle"></i></button>` : ""}
        </div>
        ${evs.map((v) => {
          const sc = getSchool(v.schoolCode);
          const bv = getLatestValidationForVisit(v.id);
          return `<div class="cal-ev-wrap">
            <button type="button" class="cal-event ${visitEventClass(v)}" style="white-space:normal;" data-open-ev="${v.id}">
              <div class="fw-bold">${esc(sc?.name || v.schoolCode)}${bv ? `<span class="cal-ev-check" title="Block Validated"><i class="bi bi-patch-check-fill"></i></span>` : ""}</div>
              <div class="fw-normal opacity-75">${esc(sc?.category)} · ${esc(v.status)}${bv ? " · Validated" : ""}</div>
            </button>
            ${canDeleteVisit(v, canSched) ? `<button type="button" class="cal-ev-del" data-cal-del="${v.id}" title="Delete unchecked-in schedule" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
          </div>`;
        }).join("")}
        ${bvs.map((bv) => {
          const sc = getSchool(bv.schoolCode);
          return `<div class="cal-ev-wrap">
            <button type="button" class="cal-event ev-block-val" style="white-space:normal;" data-open-bv="${esc(bv.id)}">
              <div class="fw-bold"><i class="bi bi-patch-check-fill me-1"></i>Block Validation</div>
              <div class="fw-normal">${esc(sc?.name || bv.schoolCode)} · ${esc(bv.trafficLight.toUpperCase())}</div>
            </button>
          </div>`;
        }).join("")}
        ${(!evs.length && !bvs.length) ? `<div class="small text-muted opacity-50 mt-1">${isPast ? "No visits" : "No visits scheduled"}</div>` : ""}
      </div>`;
    }
    return `<div class="week-grid">${cols}</div>`;
  }

  function renderVisitsListHtml(canSched) {
    const vf = state.visitFilter || (state.visitFilter = { status: "all", search: "", scope: "month" });
    const baseVisits = vf.scope === "year"
      ? scopedVisits()
      : scopedVisits().filter((v) => String(v.scheduledDate).slice(0, 7) === state.selectedMonth);

    const visits = baseVisits
      .filter((v) => {
        if (vf.status === "all") return true;
        if (vf.status === "Upcoming") return v.status === "Scheduled" && v.scheduledDate > TODAY;
        if (vf.status === "Draft") return v.status.startsWith("Draft");
        return v.status === vf.status;
      })
      .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));

    return `
      <div class="emmis-card mb-2 p-2 px-3">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div class="d-flex flex-wrap align-items-center gap-2">
            <select id="vlScope" class="form-select form-select-sm w-auto" aria-label="List range">
              <option value="month" ${vf.scope !== "year" ? "selected" : ""}>Selected Month (${esc(formatMonthLabel(state.selectedMonth))})</option>
              <option value="year" ${vf.scope === "year" ? "selected" : ""}>Full Session (${esc(state.selectedYear)})</option>
            </select>
            <select id="vlStatus" class="form-select form-select-sm w-auto" aria-label="Filter by status">
              <option value="all" ${vf.status === "all" ? "selected" : ""}>All Statuses</option>
              <option value="Submitted" ${vf.status === "Submitted" ? "selected" : ""}>Submitted</option>
              <option value="Upcoming" ${vf.status === "Upcoming" ? "selected" : ""}>Upcoming Scheduled</option>
              <option value="Draft" ${vf.status === "Draft" ? "selected" : ""}>Ongoing Draft</option>
              <option value="Pending Submit" ${vf.status === "Pending Submit" ? "selected" : ""}>Pending Submit</option>
              <option value="Overdue" ${vf.status === "Overdue" ? "selected" : ""}>Overdue</option>
            </select>
          </div>
          <span class="small text-muted">Showing <strong>${visits.length}</strong> visit(s)</span>
        </div>
      </div>
      <div class="emmis-card"><div tabindex="0" role="region" aria-label="Monthly visits list" class="table-wrapper stack-on-mobile">
      <table>
        <thead><tr><th>School</th><th>Category</th><th>Date</th><th>Check-In</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${visits.map((v) => {
            const sc = getSchool(v.schoolCode);
            const isToday = v.scheduledDate === TODAY && v.status !== "Submitted";
            const isFuture = v.scheduledDate > TODAY && v.status === "Scheduled";
            return `<tr>
              <th><div>${esc(sc?.name || v.schoolCode)}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(v.id)} · ${esc(v.officerName)}</div></th>
              <td data-label="Category"><span class="badge text-bg-light border text-dark">${esc(sc?.category || "")}</span></td>
              <td data-label="Date">${esc(fmtDate(v.scheduledDate))} ${isToday ? '<span class="badge text-bg-success ms-1">Today</span>' : ""}</td>
              <td data-label="Check-In">${v.checkedIn ? `<span class="badge text-bg-success"><i class="bi bi-geo-alt-fill me-1"></i>Verified</span>` : `<span class="badge text-bg-light text-dark border">Pending</span>`}</td>
              <td data-label="Status">${visitStatusBadge(v.status)}${showHealth() ? ` ${trafficBadge(v.trafficLight)}` : ""}</td>
              <td data-label="Actions"><div class="d-flex gap-1 justify-content-end flex-wrap">
                ${(v.status.startsWith("Draft") || v.status === "Pending Submit") && !isArchiveYear() ? `<button class="btn btn-sm btn-info text-white" data-open-ev="${v.id}">${v.status === "Pending Submit" ? "Submit" : "Resume"}</button>`
                  : isToday && !isArchiveYear() ? `<button class="btn btn-sm btn-success" data-open-ev="${v.id}">Conduct</button>`
                  : isFuture ? `<button class="btn btn-sm btn-outline-secondary" data-open-ev="${v.id}" title="Can conduct on ${esc(fmtDate(v.scheduledDate))}">Upcoming</button>`
                  : `<button class="btn btn-sm btn-outline-primary" data-open-ev="${v.id}">${v.status === "Submitted" ? "Report" : "Check In"}</button>`}
                ${v.status === "Scheduled" && canSched ? `<button class="btn btn-sm btn-outline-danger" data-del-visit="${v.id}" aria-label="Delete"><i class="bi bi-trash"></i></button>` : ""}
              </div></td>
            </tr>`;
          }).join("") || `<tr><td colspan="6" class="text-center text-muted py-4">No visits match this filter.</td></tr>`}
        </tbody>
      </table>
    </div></div>`;
  }

  function openClusterScheduleModal(preSchoolCode = "", preDate = TODAY) {
    if (!can("schedule", "create") || isArchiveYear()) return;
    const crc = getCRC(state.session.crcCode);
    byId("csCrcLabel").textContent = crc ? crc.name : state.session.scopeLabel;
    const csDateEl = byId("csDate");
    csDateEl.min = TODAY;
    csDateEl.value = preDate < TODAY ? TODAY : preDate;

    const refreshSchoolOptions = () => {
      const dateVal = csDateEl.value || TODAY;
      const ym = dateVal.slice(0, 7);
      const mySchools = scopedSchools();
      byId("csSchool").innerHTML = mySchools.map((s) => {
        const dup = schoolVisitInMonth(s.code, ym);
        const sel = s.code === preSchoolCode && !dup ? "selected" : "";
        return `<option value="${s.code}" ${dup ? "disabled" : ""} ${sel}>
          ${esc(s.name)} (${esc(s.category)}) ${dup ? `— Already assigned (${fmtDate(dup.scheduledDate)})` : ""}
        </option>`;
      }).join("");
      const dayConflict = clusterVisitOnDate(dateVal);
      const allAssigned = mySchools.every((s) => !!schoolVisitInMonth(s.code, ym));
      if (dateVal < TODAY) {
        byId("csCadenceHint").innerHTML = `<div class="alert alert-danger py-2 px-3 small mb-0"><i class="bi bi-calendar-x me-1"></i><strong>Past date blocked:</strong> Schedules cannot be created for dates before today (${esc(fmtDate(TODAY))}).</div>`;
      } else if (dayConflict) {
        byId("csCadenceHint").innerHTML = `<div class="alert alert-danger py-2 px-3 small mb-0"><i class="bi bi-calendar-x me-1"></i><strong>Date already booked:</strong> ${esc(getSchool(dayConflict.schoolCode)?.name || "")} is already scheduled on <strong>${esc(fmtDate(dateVal))}</strong>. A CRCC cannot have two visits on the same day.</div>`;
      } else if (allAssigned) {
        byId("csCadenceHint").innerHTML = `<span class="text-success fw-semibold"><i class="bi bi-check-circle me-1"></i>All cluster schools are already assigned for ${esc(formatMonthLabel(ym))}.</span>`;
      } else {
        byId("csCadenceHint").innerHTML = `<span class="text-muted">Rule: Max <strong>1 visit per day</strong> &amp; <strong>1 visit per school per month</strong> (PS+JHS 2/wk, SS+SSS 1/wk).</span>`;
      }
    };

    csDateEl.onchange = refreshSchoolOptions;
    refreshSchoolOptions();
    new bootstrap.Modal(byId("clusterScheduleModal")).show();
  }

  // --------------------------------------------------------------------------
  // SURVEY WIZARD (Powered by window.EMMIS_SURVEY — Full PDF Parity, 10 Steps)
  // Accessed defensively so login/shell never crashes if cached HTML lags.
  // --------------------------------------------------------------------------
  const getSurvey = () => window.EMMIS_SURVEY;
  const OBS_STEP_IDX = 8;

  function stepPillIcon(comp) {
    if (comp === "done") return `<i class="bi bi-check-circle-fill"></i>`;
    if (comp === "req-done") return `<i class="bi bi-info-circle-fill"></i>`;
    if (comp === "partial") return `<i class="bi bi-dash-circle-fill"></i>`;
    return "";
  }

  function syncComputedTotals(visit, fieldKey) {
    const SURVEY = getSurvey();
    if (!SURVEY) return;
    const a = visit.answers || {};
    if (fieldKey.startsWith("st_")) {
      const st = SURVEY.calcStaffTotals(a);
      if (st.hasAny) a.teachersActual = st.total;
    } else if (fieldKey.startsWith("nt_")) {
      if (a.nt_reg !== undefined || a.nt_prob !== undefined) {
        a.nonTeachingActual = Number(a.nt_reg || 0) + Number(a.nt_prob || 0);
      }
    } else if (fieldKey.startsWith("en_")) {
      const en = SURVEY.calcEnrolTotals(a);
      if (en.hasAny) {
        a.enrollmentActual = en.total;
        a.attendanceActual = en.attSum;
      }
    }
  }

  function renderSurvey(root) {
    const SURVEY = getSurvey();
    if (!SURVEY) {
      root.innerHTML = `<div class="alert alert-warning small">Survey module failed to load. Please hard-refresh the page (<strong>Ctrl + Shift + R</strong>).</div>`;
      return;
    }
    const WIZARD_STEPS = SURVEY.WIZARD_STEPS;
    const OBS_KEYS = SURVEY.OBS_SUB_META.map((m) => m.key);
    const allowed = scopedVisits();
    let visit = getVisit(state.activeVisitId);
    if (!visit || !allowed.some((x) => x.id === visit.id)) {
      visit = allowed.find((v) => v.status.startsWith("Draft")) || allowed[0];
      if (visit) state.activeVisitId = visit.id;
    }
    if (!visit) {
      root.innerHTML = `<div class="emmis-card p-4 text-center text-muted">No visits available for ${esc(state.selectedYear)}.</div>`;
      return;
    }

    if (state.activeWizardStep >= WIZARD_STEPS.length) state.activeWizardStep = WIZARD_STEPS.length - 1;
    if (state.activeWizardStep < 0) state.activeWizardStep = 0;
    if (!OBS_KEYS.includes(state.activeObsSub)) state.activeObsSub = "A";

    // Preserve horizontal scroll positions across re-renders
    const prevStrip = root.querySelector("#wizardStepStrip");
    if (prevStrip) state.wizardPillScrollLeft = prevStrip.scrollLeft;
    const prevObsStrip = root.querySelector("#obsSubStrip");
    if (prevObsStrip) state.obsSubScrollLeft = prevObsStrip.scrollLeft;

    const savedPillScroll = state.wizardPillScrollLeft || 0;
    const savedObsScroll = state.obsSubScrollLeft || 0;

    const school = getSchool(visit.schoolCode);
    const a = visit.answers || (visit.answers = {});
    const isSubmitted = visit.status === "Submitted";
    const isFutureVisit = visit.scheduledDate > TODAY && visit.status === "Scheduled";
    // Strictly CRCC-only for conducting/editing surveys; all other roles view-only!
    const isCrcRole = state.session && state.session.role === "crc";
    const readOnly = !isCrcRole || isSubmitted || isFutureVisit || isArchiveYear() || (!can("visits", "edit") && !can("visits", "create"));
    const tlLive = computeTrafficLight(visit, school);
    const pendingItems = SURVEY.getSubmitBlockers(visit);
    const isFirstStep = state.activeWizardStep === 0;
    const isLastStep = state.activeWizardStep === WIZARD_STEPS.length - 1;
    const nextLabel = (readOnly || isFirstStep) ? "Next" : "Save &amp; Next";
    const showCheckInGate = !visit.checkedIn && !readOnly;

    const stepCtx = {
      stepIdx: state.activeWizardStep,
      visit,
      school,
      a,
      readOnly,
      tlLive,
      pendingItems,
      state,
      data: DATA,
      fmtDate,
      nowLabel,
      showHealth,
      trafficBadge,
      stepPillIcon,
      activeCustom: state.dynamicFields.filter((f) => f.active),
      previousOpenATTs: state.atts.filter((x) => {
        if (x.schoolCode !== school.code) return false;
        // Show actions due on or before TODAY (both Open and Closed) —
        // skip items already verified as done in a PREVIOUS visit and not re-opened!
        if (x.dueDate && x.dueDate > TODAY && x.status === "Closed") return false;
        if (x.status === "Closed" && x.crcVerified && x.crcVerifiedVisitId && x.crcVerifiedVisitId !== visit.id) return false;
        return x.status !== "Closed" || !x.crcVerified || x.crcVerifiedVisitId === visit.id;
      }),
      getDistrict,
      getBlock,
      getCRC
    };

    root.innerHTML = `
      ${isFutureVisit ? `<div class="alert alert-info py-2 px-3 small mb-3"><i class="bi bi-calendar-event me-1"></i><strong>Upcoming Visit (${esc(fmtDate(visit.scheduledDate))}):</strong> Surveys can only be conducted on or after the scheduled date (till today: ${esc(fmtDate(TODAY))}).</div>` : ""}
      ${readOnly && !isFutureVisit ? `<div class="alert alert-secondary py-2 px-3 small mb-3 d-flex align-items-center gap-2 no-print"><i class="bi bi-eye-fill"></i><strong>View-Only Mode:</strong> This visit record cannot be edited.</div>` : ""}
      ${isSubmitted ? (() => {
        const isSchoolRole = state.session?.role === "school";
        if (visit.schoolAcknowledged) {
          return `<div class="alert alert-success py-2 px-3 small mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2 no-print">
            <span><i class="bi bi-check2-all me-1"></i><strong>Acknowledged by School:</strong> Reviewed by <strong>${esc(visit.schoolAcknowledgedBy || school.hoi)}</strong> on ${esc(visit.schoolAcknowledgedAt || "")}.</span>
          </div>`;
        }
        if (isSchoolRole) {
          return `<div class="alert alert-warning py-2 px-3 small mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2 no-print">
            <span><i class="bi bi-clipboard2-check me-1"></i><strong>School Acknowledgement Required:</strong> Please review the submitted findings and action points for your school.</span>
            <button type="button" class="btn btn-sm btn-success" id="btnSchoolAckVisit"><i class="bi bi-check2-circle me-1"></i>Acknowledge Findings</button>
          </div>`;
        }
        return `<div class="alert alert-light border py-2 px-3 small mb-3 text-muted no-print"><i class="bi bi-clock-history me-1"></i>School HoI acknowledgement pending.</div>`;
      })() : ""}
      ${renderBlockValidationBannerHtml(visit)}
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div class="min-w-0">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
            <span class="badge text-bg-secondary">${esc(visit.id)} · ${esc(fmtDate(visit.scheduledDate))}</span>
            ${visitStatusBadge(visit.status)}${showHealth() ? ` ${trafficBadge(tlLive.level)}` : ""}
          </div>
          <h1 class="h4 fw-bold mb-0">${esc(school.name)}</h1>
          <div class="text-muted small">UDISE: ${esc(school.udise)} · ${esc(school.category)} · Head: ${esc(school.hoi)}</div>
        </div>
        <div class="d-flex flex-wrap gap-2 no-print">
          <select id="surveyVisitPicker" class="form-select form-select-sm" style="max-width:250px;" aria-label="Switch visit">
            ${allowed.map((v) => `<option value="${v.id}" ${v.id === visit.id ? "selected" : ""}>${esc(fmtDate(v.scheduledDate))} — ${esc(getSchool(v.schoolCode)?.name || "")}</option>`).join("")}
          </select>
          <div class="dropdown">
            <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">
              <i class="bi bi-printer me-1"></i> Print
            </button>
            <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="min-width: 245px;">
              <li>
                <button type="button" class="dropdown-item py-2 small" id="btnPrintFilled">
                  <div class="fw-semibold"><i class="bi bi-file-earmark-check text-success me-1"></i> Print Filled Form</div>
                  <div class="text-muted" style="font-size:.71rem;">All pages with entered details</div>
                </button>
              </li>
              <li>
                <button type="button" class="dropdown-item py-2 small" id="btnPrintBlank">
                  <div class="fw-semibold"><i class="bi bi-file-earmark text-primary me-1"></i> Print Blank Form</div>
                  <div class="text-muted" style="font-size:.71rem;">School info pre-filled, survey blank</div>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      ${showCheckInGate ? `
      <div class="emmis-card mb-3">
        <div class="p-3 p-md-4">${SURVEY.renderStepContent({ ...stepCtx, stepIdx: 0 })}</div>
      </div>` : `
      <div class="step-legend no-print" aria-label="Section status color legend">
        <span><span class="step-legend-dot" style="background:#6bbd19;"></span><strong>Fully Filled</strong></span>
        <span><span class="step-legend-dot" style="background:#7c5ce0;"></span><strong>Only Required Filled</strong></span>
        <span><span class="step-legend-dot" style="background:#f5a623;"></span><strong>Partially Filled</strong></span>
        <span><span class="step-legend-dot" style="background:#cbd5e1;border:1px solid #94a3b8;"></span><strong>Not Filled</strong></span>
        <span><span class="step-legend-dot" style="background:#346cb0;"></span><strong>Active Tab</strong></span>
      </div>

      <nav aria-label="Survey steps" class="step-tracker mb-3 no-print" id="wizardStepStrip">
        ${WIZARD_STEPS.map((st, idx) => {
          const comp = SURVEY.getStepCompletionStatus(idx, visit);
          const isActive = idx === state.activeWizardStep;
          return `<button type="button" class="step-pill ${comp} ${isActive ? "active" : ""}" data-step="${idx}" ${isActive ? 'aria-current="step"' : ""}>${stepPillIcon(comp)}<span>${esc(st.label)}</span></button>`;
        }).join("")}
      </nav>

      <div class="emmis-card mb-3">
        <div class="p-3 p-md-4">${SURVEY.renderStepContent(stepCtx)}</div>
        <div class="survey-sticky-footer d-flex flex-wrap justify-content-between align-items-center gap-2 no-print">
          <div class="small text-muted">${readOnly ? "" : "Draft saved automatically"}</div>
          <div class="d-flex flex-wrap gap-2">
            ${!isFirstStep ? `<button type="button" class="btn btn-sm btn-outline-secondary" id="btnPrevStep"><i class="bi bi-arrow-left me-1"></i> Previous</button>` : ""}
            ${!readOnly ? `<button type="button" class="btn btn-sm btn-outline-success" id="btnOpenCamFromWizard"><i class="bi bi-plus-lg me-1"></i><i class="bi bi-camera me-1"></i> Photo</button>` : ""}
            ${!isLastStep
              ? `<button type="button" class="btn btn-sm btn-primary" id="btnNextStep">${nextLabel} <i class="bi bi-arrow-right ms-1"></i></button>`
              : (!readOnly ? `<button type="button" class="btn btn-sm btn-success" id="btnSubmitSurvey"><i class="bi bi-send-check me-1"></i> Preview &amp; Submit</button>` : "")}
          </div>
        </div>
      </div>`}`;

    const strip = byId("wizardStepStrip");
    if (strip) {
      strip.scrollLeft = savedPillScroll;
      strip.addEventListener("scroll", () => { state.wizardPillScrollLeft = strip.scrollLeft; }, { passive: true });
    }
    const obsStrip = byId("obsSubStrip");
    if (obsStrip) {
      obsStrip.scrollLeft = savedObsScroll;
      obsStrip.addEventListener("scroll", () => { state.obsSubScrollLeft = obsStrip.scrollLeft; }, { passive: true });
    }

    // Auto-grow every textarea to fit its content cleanly
    const autoGrowEl = (el) => {
      el.style.height = "auto";
      el.style.height = `${Math.max(36, el.scrollHeight + 2)}px`;
    };
    root.querySelectorAll("textarea.auto-grow").forEach((ta) => {
      autoGrowEl(ta);
      ta.addEventListener("input", () => autoGrowEl(ta));
    });

    // If triggered by Next / Prev / Jump, scroll form to top & center active pill(s)
    if (state._focusActivePill) {
      state._focusActivePill = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
      requestAnimationFrame(() => {
        const activeMain = strip ? strip.querySelector(".step-pill.active") : null;
        if (activeMain) activeMain.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        const activeSub = obsStrip ? obsStrip.querySelector(".obs-subtab.active") : null;
        if (activeSub) activeSub.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      });
    }

    const goNavStep = () => { state._focusActivePill = true; saveState(); renderSurvey(root); };

    byId("btnPrintFilled").onclick = () => printOfficialForm(visit, school, "filled");
    byId("btnPrintBlank").onclick = () => printOfficialForm(visit, school, "blank");

    const openPrevBtn = byId("btnOpenWebPreview");
    if (openPrevBtn) openPrevBtn.onclick = () => openFormPreviewModal(visit, school, tlLive, pendingItems);

    byId("surveyVisitPicker").onchange = (e) => {
      state.activeVisitId = e.target.value;
      state.activeWizardStep = 0;
      state.activeObsSub = "A";
      state.wizardPillScrollLeft = 0;
      state.obsSubScrollLeft = 0;
      renderSurvey(root);
    };

    root.querySelectorAll("[data-step]").forEach((b) => {
      b.onclick = () => {
        state.activeWizardStep = Number(b.dataset.step);
        renderSurvey(root);
      };
    });

    root.querySelectorAll("[data-obs-sub]").forEach((b) => {
      b.onclick = () => {
        state.activeObsSub = b.dataset.obsSub;
        renderSurvey(root);
      };
    });

    root.querySelectorAll("[data-jump-step]").forEach((b) => {
      b.onclick = () => {
        state.activeWizardStep = Number(b.dataset.jumpStep);
        if (b.dataset.jumpObs) state.activeObsSub = b.dataset.jumpObs;
        goNavStep();
      };
    });

    // Optional Remark toggle button per question (Sec 7–11)
    root.querySelectorAll("[data-toggle-rem]").forEach((btn) => {
      btn.onclick = () => {
        state.openRemarks = state.openRemarks || {};
        const fk = btn.dataset.toggleRem;
        state.openRemarks[fk] = !state.openRemarks[fk];
        renderSurvey(root);
      };
    });

    // Previous / Next step cleanly through Classroom Observation sub-sections A -> B -> C -> D!
    const prevBtn = byId("btnPrevStep");
    if (prevBtn) prevBtn.onclick = () => {
      if (state.activeWizardStep === OBS_STEP_IDX) {
        const subIdx = OBS_KEYS.indexOf(state.activeObsSub || "A");
        if (subIdx > 0) { state.activeObsSub = OBS_KEYS[subIdx - 1]; goNavStep(); return; }
        state.activeWizardStep = OBS_STEP_IDX - 1; goNavStep(); return;
      }
      if (state.activeWizardStep === OBS_STEP_IDX + 1) {
        state.activeWizardStep = OBS_STEP_IDX;
        state.activeObsSub = OBS_KEYS[OBS_KEYS.length - 1];
        goNavStep(); return;
      }
      if (state.activeWizardStep > 0) { state.activeWizardStep--; goNavStep(); }
    };

    const nextBtn = byId("btnNextStep");
    if (nextBtn) nextBtn.onclick = () => {
      if (state.activeWizardStep === OBS_STEP_IDX) {
        const subIdx = OBS_KEYS.indexOf(state.activeObsSub || "A");
        if (subIdx < OBS_KEYS.length - 1) { state.activeObsSub = OBS_KEYS[subIdx + 1]; goNavStep(); return; }
        state.activeWizardStep = OBS_STEP_IDX + 1; goNavStep(); return;
      }
      if (state.activeWizardStep === OBS_STEP_IDX - 1) {
        state.activeWizardStep = OBS_STEP_IDX;
        state.activeObsSub = OBS_KEYS[0];
        goNavStep(); return;
      }
      if (state.activeWizardStep < WIZARD_STEPS.length - 1) { state.activeWizardStep++; goNavStep(); }
    };

    const camBtn = byId("btnOpenCamFromWizard"); if (camBtn) camBtn.onclick = () => openCameraModal(visit);
    root.querySelectorAll("[data-take-photo-cat]").forEach((btn) => {
      btn.onclick = () => openCameraModal(visit, btn.dataset.takePhotoCat);
    });
    const subBtn = byId("btnSubmitSurvey");
    if (subBtn) subBtn.onclick = () => {
      if (pendingItems.length > 0) { showToast(pendingItems[0].text, "danger"); return; }
      openFormPreviewModal(visit, school, tlLive, pendingItems);
    };
    const ciBtn = byId("btnTriggerCheckIn"); if (ciBtn) ciBtn.onclick = () => openCheckInModal(visit.id);
    const ackBtn = byId("btnSchoolAckVisit");
    if (ackBtn) ackBtn.onclick = () => {
      visit.schoolAcknowledged = true;
      visit.schoolAcknowledgedBy = state.session.displayName;
      visit.schoolAcknowledgedAt = nowLabel();
      logAudit(`School acknowledged findings for ${visit.id} (${school.name})`);
      saveState();
      showToast("Visit findings acknowledged.", "success");
      renderSurvey(root);
    };
    root.querySelectorAll("[data-act-verify]").forEach((btn) => {
      btn.onclick = () => {
        const item = state.atts.find((x) => x.id === btn.dataset.actVerify);
        if (!item) return;
        item.status = "Closed";
        item.crcVerified = true;
        item.crcVerifiedVisitId = visit.id;
        item.crcVerifiedDate = TODAY;
        item.reopenRemark = "";
        logAudit(`CRCC verified ${item.id} as DONE during ${visit.id}`);
        saveState();
        showToast(`${item.id} verified as Done — won't reappear on future visits unless re-opened.`, "success");
        renderNav(); renderSurvey(root);
      };
    });
    root.querySelectorAll("[data-act-reopen]").forEach((btn) => {
      btn.onclick = () => {
        const item = state.atts.find((x) => x.id === btn.dataset.actReopen);
        if (!item) return;
        const remark = window.prompt(`Enter remark for keeping open / re-opening ${item.id}:`, item.reopenRemark || "");
        if (remark === null) return;
        if (!remark.trim()) { showToast("A remark is required to re-open or flag an action.", "warning"); return; }
        item.status = item.dueDate < TODAY ? "Overdue (ANTR)" : "Pending";
        item.crcVerified = false;
        item.crcVerifiedVisitId = "";
        item.crcVerifiedDate = "";
        item.reopenRemark = remark.trim();
        item.reopenedBy = state.session.displayName;
        logAudit(`CRCC re-opened ${item.id}: ${remark.trim()}`);
        saveState();
        showToast(`${item.id} marked Open/Re-opened with remark. Visible on School Dashboard.`, "warning");
        renderNav(); renderSurvey(root);
      };
    });
    root.querySelectorAll("[data-start-bv]").forEach((btn) => btn.onclick = () => openBlockValidationModal(btn.dataset.startBv));

    root.querySelectorAll("[data-field]").forEach((el) => {
      const handler = () => {
        const fk = el.dataset.field;
        let val = el.type === "number" && el.value !== "" ? Number(el.value) : el.value;
        // Enforce attendance <= row Total when data-max-total is present
        if (el.dataset.maxTotal !== undefined && val !== "" && Number(val) > Number(el.dataset.maxTotal)) {
          showToast(`Attendance on day of visit cannot exceed total (${el.dataset.maxTotal}).`, "danger");
        }
        visit.answers[fk] = val;
        syncComputedTotals(visit, fk);
        if (!visit.status.startsWith("Draft") && !isSubmitted) visit.status = "Draft (In Progress)";
        if (fk === "manualTrafficLight") visit.trafficLight = val || computeTrafficLight(visit, school).level;
        else if (fk === "trafficLightRemark") visit.trafficLightRemark = String(val || "").trim();
        else if (!visit.answers.manualTrafficLight) visit.trafficLight = computeTrafficLight(visit, school).level;
        saveState();
        if (el.dataset.liveRefresh === "1") renderSurvey(root);
        else {
          // If this was a remark field and user typed text, hide its toggle button immediately!
          if (el.dataset.remParent) {
            const toggleBtn = root.querySelector(`[data-toggle-rem="${el.dataset.remParent}"]`);
            if (toggleBtn && String(el.value || "").trim() !== "") toggleBtn.remove();
          }
          refreshWizardPillColors(visit);
        }
      };
      el.addEventListener("change", handler);
      if (el.tagName === "TEXTAREA" || el.type === "text") el.addEventListener("blur", handler);
    });

    // Dynamic repeating table rows (Add / Edit / Confirm Delete)
    root.querySelectorAll("[data-add-row]").forEach((btn) => {
      btn.onclick = () => {
        const k = btn.dataset.addRow;
        if (!Array.isArray(visit.answers[k])) visit.answers[k] = [];
        visit.answers[k].push({});
        if (!visit.status.startsWith("Draft") && !isSubmitted) visit.status = "Draft (In Progress)";
        saveState();
        renderSurvey(root);
      };
    });

    root.querySelectorAll("[data-row-key]").forEach((el) => {
      const saveRowCell = () => {
        const k = el.dataset.rowKey;
        const idx = Number(el.dataset.rowIdx);
        const col = el.dataset.rowCol;
        if (!Array.isArray(visit.answers[k])) visit.answers[k] = [];
        if (!visit.answers[k][idx]) visit.answers[k][idx] = {};
        visit.answers[k][idx][col] = el.type === "number" && el.value !== "" ? Number(el.value) : el.value;
        if (!visit.status.startsWith("Draft") && !isSubmitted) visit.status = "Draft (In Progress)";
        saveState();
        refreshWizardPillColors(visit);
      };
      el.addEventListener("change", saveRowCell);
      if (el.tagName === "TEXTAREA" || el.type === "text") el.addEventListener("blur", saveRowCell);
    });

    root.querySelectorAll("[data-del-row]").forEach((btn) => {
      btn.onclick = () => {
        const k = btn.dataset.delRow;
        const idx = Number(btn.dataset.rowIdx);
        const row = (visit.answers[k] || [])[idx] || {};
        const label = row.name || row.initiative || `Row #${idx + 1}`;
        confirmDelete({
          title: "Delete Row",
          message: "Are you sure you want to remove this entry from the table?",
          itemLabel: label,
          onConfirm: () => {
            visit.answers[k].splice(idx, 1);
            saveState();
            showToast("Row deleted.", "info");
            renderSurvey(root);
          }
        });
      };
    });

    root.querySelectorAll("[data-cfield]").forEach((el) => {
      el.addEventListener("change", () => {
        visit.customAnswers = visit.customAnswers || {};
        visit.customAnswers[el.dataset.cfield] = el.value;
        saveState();
      });
    });

    const downloadSinglePhoto = (ph) => {
      if (!ph) return;
      const safeName = `${school.udise}_${ph.section}`.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
      let href = ph.dataUrl;
      if (!href) {
        // Build geo-tagged image on the fly for older sample photos without dataUrl
        href = buildGeoTaggedPhotoDataUrl({
          school, category: ph.section, caption: ph.caption || ph.section,
          lat: ph.lat, lng: ph.lng, distM: ph.distM ?? 45, acc: ph.acc || "±8m",
          capturedAt: ph.time, accentColor: ph.color || "#346cb0"
        });
      }
      const a = document.createElement("a");
      a.href = href;
      a.download = `${safeName}_${ph.id}.jpg`;
      a.click();
    };

    root.querySelectorAll("[data-dl-photo]").forEach((b) => {
      b.onclick = () => {
        const ph = (visit.photos || []).find((p) => p.id === b.dataset.dlPhoto);
        downloadSinglePhoto(ph);
        showToast("Geo-tagged photo downloaded.", "success");
      };
    });

    const dlAllBtn = byId("btnDownloadAllPhotos");
    if (dlAllBtn) dlAllBtn.onclick = () => {
      const photos = visit.photos || [];
      if (!photos.length) return;
      photos.forEach((ph, idx) => setTimeout(() => downloadSinglePhoto(ph), idx * 250));
      showToast(`Downloading ${photos.length} geo-tagged photo(s)...`, "success");
    };

    root.querySelectorAll("[data-del-photo]").forEach((b) => {
      b.onclick = () => {
        const ph = (visit.photos || []).find((p) => p.id === b.dataset.delPhoto);
        confirmDelete({
          title: "Delete Photo",
          message: "Are you sure you want to remove this captured site photo?",
          itemLabel: ph ? `${ph.section} — ${ph.caption}` : "",
          onConfirm: () => {
            visit.photos = visit.photos.filter((p) => p.id !== b.dataset.delPhoto);
            saveState();
            showToast("Photo deleted.", "info");
            renderSurvey(root);
          }
        });
      };
    });
  }

  function refreshWizardPillColors(visit) {
    const SURVEY = getSurvey();
    if (!SURVEY) return;
    const WIZARD_STEPS = SURVEY.WIZARD_STEPS;
    const strip = byId("wizardStepStrip");
    if (strip) {
      strip.querySelectorAll("[data-step]").forEach((btn) => {
        const idx = Number(btn.dataset.step);
        const comp = SURVEY.getStepCompletionStatus(idx, visit);
        const isActive = idx === state.activeWizardStep;
        btn.className = `step-pill ${comp} ${isActive ? "active" : ""}`;
        btn.innerHTML = `${stepPillIcon(comp)}<span>${esc(WIZARD_STEPS[idx].label)}</span>`;
      });
    }
    const obsStrip = byId("obsSubStrip");
    if (obsStrip) {
      const obsSub = state.activeObsSub || "A";
      obsStrip.querySelectorAll("[data-obs-sub]").forEach((btn) => {
        const meta = SURVEY.OBS_SUB_META.find((m) => m.key === btn.dataset.obsSub);
        const comp = SURVEY.getObsSubCompletionStatus(btn.dataset.obsSub, visit);
        const isActive = btn.dataset.obsSub === obsSub;
        btn.className = `obs-subtab ${comp} ${isActive ? "active" : ""}`;
        btn.innerHTML = `${stepPillIcon(comp)}<span>${esc(meta ? meta.label : btn.dataset.obsSub)}</span>`;
      });
    }
  }

  function openFormPreviewModal(visit, school, tlLive, blockers) {
    const SURVEY = getSurvey();
    if (!SURVEY) { showToast("Please hard-refresh the page.", "warning"); return; }
    byId("formPreviewBody").innerHTML = SURVEY.renderOfficialPrintHtml({ visit, school, mode: "filled", data: DATA, fmtDate, getDistrict, getBlock, getCRC, blockValidation: getLatestValidationForVisit(visit.id) });
    const prevModal = bootstrap.Modal.getOrCreateInstance(byId("formPreviewModal"));
    byId("btnPreviewPrint").onclick = () => printOfficialForm(visit, school, "filled");

    const procBtn = byId("btnPreviewProceedSubmit");
    const isSubmitted = visit.status === "Submitted";
    const isCrcRole = state.session && state.session.role === "crc";
    procBtn.classList.toggle("d-none", !isCrcRole || isSubmitted || isArchiveYear() || (!can("visits", "edit") && !can("visits", "create")));
    procBtn.onclick = () => {
      if (blockers.length > 0) {
        showToast(blockers[0].text, "danger");
        return;
      }
      prevModal.hide();
      openConfirmSubmitModal(visit, school, tlLive, blockers);
    };
    prevModal.show();
  }

  function openConfirmSubmitModal(visit, school, tlLive, blockers) {
    byId("confirmSubmitSchool").textContent = `${school.name} (${fmtDate(visit.scheduledDate)})`;
    const chk = byId("chkConfirmPreviewed");
    const okBtn = byId("btnConfirmSubmitOk");
    chk.checked = false;
    okBtn.disabled = true;
    chk.onchange = () => { okBtn.disabled = !chk.checked; };
    const modal = bootstrap.Modal.getOrCreateInstance(byId("confirmSubmitModal"));
    okBtn.onclick = () => {
      if (!chk.checked) return;
      modal.hide();
      handleSurveySubmit(visit, school, tlLive, blockers);
    };
    modal.show();
  }

  function handleSurveySubmit(visit, school, tlLive, blockers) {
    if (blockers.length > 0) { showToast(blockers[0].text, "danger"); return; }
    const a = visit.answers || {};
    const finalTL = a.manualTrafficLight || visit.trafficLight || tlLive.level;
    visit.status = "Submitted";
    visit.trafficLight = finalTL;
    visit.trafficLightRemark = String(a.trafficLightRemark || visit.trafficLightRemark || "").trim();
    let autoCreated = 0;
    const st = getSurvey()?.calcStaffTotals(a);
    const totalTeachers = st?.hasAny ? st.total : Number(a.teachersActual);
    if (Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers && !state.atts.some((x) => x.visitId === visit.id && x.mismatchField === "Fire Extinguishers")) {
      state.atts.unshift({ id: "ATT-2627-" + Math.floor(200 + Math.random() * 799), session: visit.session, visitId: visit.id, schoolCode: school.code, category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert", isMismatch: true, mismatchField: "Fire Extinguishers", emmisVal: school.emmis.fireExtinguishers, groundVal: Number(a.fireExtinguishersActual), issue: `Fire extinguishers: EMMIS shows ${school.emmis.fireExtinguishers}, functional count is ${a.fireExtinguishersActual}.`, recommendedAction: "Refill/replace expired extinguishers and verify inventory.", ownerRole: "school", owner: formatOwnerLabelForRole("school", school), dueDate: "2027-01-15", status: "Pending", atrRemarks: "", escalated: false });
      autoCreated++;
    }
    if (isFinite(totalTeachers) && totalTeachers !== school.emmis.teachers && !state.atts.some((x) => x.visitId === visit.id && x.mismatchField === "Teaching Staff")) {
      state.atts.unshift({ id: "ATT-2627-" + Math.floor(200 + Math.random() * 799), session: visit.session, visitId: visit.id, schoolCode: school.code, category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert", isMismatch: true, mismatchField: "Teaching Staff", emmisVal: school.emmis.teachers, groundVal: totalTeachers, issue: `Teaching staff mismatch: EMMIS shows ${school.emmis.teachers}, actual count is ${totalTeachers}.`, recommendedAction: "Update employee records in EMMIS.", ownerRole: "school", owner: formatOwnerLabelForRole("school", school), dueDate: "2027-01-12", status: "Pending", atrRemarks: "", escalated: false });
      autoCreated++;
    }
    logAudit(`Submitted ${visit.id} for ${school.name} (${finalTL.toUpperCase()})`);
    saveState(); showToast(`Report submitted!${autoCreated ? ` ${autoCreated} mismatch alert(s) added.` : ""}`, "success");
    renderNav(); renderSurvey(byId("viewRoot"));
  }

  function printOfficialForm(visit, school, mode = "filled") {
    const SURVEY = getSurvey();
    if (!SURVEY) { showToast("Please hard-refresh the page to print.", "warning"); return; }
    const html = SURVEY.renderOfficialPrintHtml({ visit, school, mode, data: DATA, fmtDate, getDistrict, getBlock, getCRC, blockValidation: mode === "filled" ? getLatestValidationForVisit(visit.id) : null });
    const host = byId("printFormHost");
    host.innerHTML = html;
    document.body.classList.add("printing-official-form");
    const cleanup = () => {
      document.body.classList.remove("printing-official-form");
      host.innerHTML = "";
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => window.print(), 100);
  }

  // --------------------------------------------------------------------------
  // CLUSTER SCHOOLS VIEW (SMF-style!)
  // --------------------------------------------------------------------------
  function renderSchools(root) {
    const sf = ensureLocFilter(state.schoolFilter);
    const filtered = scopedSchools().filter((s) => {
      const f = sf, st = schoolStatsForYear(s.code);
      if (!matchesLocationFilter(s, f)) return false;
      if (f.mgmt !== "all" && s.mgmtType !== f.mgmt) return false;
      if (f.category !== "all" && s.category !== f.category) return false;
      if (f.traffic !== "all" && (st.trafficLight || "none") !== f.traffic) return false;
      if (f.search && !(s.name.toLowerCase().includes(f.search.toLowerCase()) || s.udise.includes(f.search) || s.code.toLowerCase().includes(f.search.toLowerCase()))) return false;
      return true;
    });
    const base = scopedSchools();
    const role = state.session?.role;
    const pageTitle = role === "hq" ? "All Schools (Statewide)" : role === "district" ? `${getDistrict(state.session.districtId)?.name || ""} District Schools` : role === "block" ? `${getBlock(state.session.blockId)?.name || ""} Block Schools` : role === "school" ? "My School Profile" : "Cluster Schools";
    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">${esc(pageTitle)} — ${esc(state.selectedYear)}</h1>
          <div class="text-muted small">
            Total: <strong>${base.length}</strong> · PS: <strong>${base.filter((s) => s.category === "PS").length}</strong> · JHS: <strong>${base.filter((s) => s.category === "JHS").length}</strong> · SS: <strong>${base.filter((s) => s.category === "SS").length}</strong> · SSS: <strong>${base.filter((s) => s.category === "SSS").length}</strong>
          </div>
          ${emmisBreadcrumb(role === "crc" ? "Cluster Schools" : "Schools")}
        </div>
      </div>
      <search class="emmis-filter-bar mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-md-3"><label class="form-label small mb-1" for="sfSearch">Search School / UDISE</label><input id="sfSearch" type="search" class="form-control" value="${esc(state.schoolFilter.search)}" placeholder="Search..."></div>
          ${renderLocationFilterFields(sf, "sf")}
          <div class="col-6 col-md-2"><label class="form-label small mb-1" for="sfCat">Category</label><select id="sfCat" class="form-select"><option value="all">All</option>${["PS","JHS","SS","SSS"].map((c) => `<option ${state.schoolFilter.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
          ${showHealth() ? `<div class="col-6 col-md-2"><label class="form-label small mb-1" for="sfTL">Health Status</label><select id="sfTL" class="form-select"><option value="all">All</option><option value="green" ${state.schoolFilter.traffic === "green" ? "selected" : ""}>Green</option><option value="yellow" ${state.schoolFilter.traffic === "yellow" ? "selected" : ""}>Yellow</option><option value="red" ${state.schoolFilter.traffic === "red" ? "selected" : ""}>Red</option><option value="none" ${state.schoolFilter.traffic === "none" ? "selected" : ""}>Not Visited</option></select></div>` : ""}
        </div>
      </search>
      <div class="emmis-card">${renderClusterSchoolsTableHtml(filtered)}</div>`;

    byId("sfSearch").oninput = (e) => { const pos = e.target.selectionStart; state.schoolFilter.search = e.target.value; renderSchools(root); const inp = byId("sfSearch"); inp.focus(); inp.setSelectionRange(pos, pos); };
    bindLocationFilterFields(sf, "sf", () => { saveState(); renderSchools(root); });
    byId("sfCat").onchange = (e) => { state.schoolFilter.category = e.target.value; renderSchools(root); };
    const tlSel = byId("sfTL"); if (tlSel) tlSel.onchange = (e) => { state.schoolFilter.traffic = e.target.value; renderSchools(root); };
    bindSchoolTableActions(root);
  }

  // --------------------------------------------------------------------------
  // ACTION TRACKING / REPORTS / CONFIG / FORM BUILDER / PERMISSIONS
  // --------------------------------------------------------------------------
  function renderATTs(root) {
    const allYear = scopedATTs();
    const af = ensureLocFilter(state.attFilter);
    if (!af.ownerRole) af.ownerRole = "all";
    const q = (af.search || "").toLowerCase();
    const list = allYear.filter((a) => {
      if (!matchesLocationFilter(getSchool(a.schoolCode), af)) return false;
      if (af.status !== "all" && a.status !== af.status) return false;
      if (af.ownerRole !== "all" && inferOwnerRole(a) !== af.ownerRole) return false;
      if (af.type === "mismatch" && !a.isMismatch) return false;
      if (af.type === "ground" && a.isMismatch) return false;
      if (q) {
        const scName = (getSchool(a.schoolCode)?.name || "").toLowerCase();
        if (!(scName.includes(q) || a.issue.toLowerCase().includes(q) || a.id.toLowerCase().includes(q))) return false;
      }
      return true;
    });
    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Action Tracking (ATT / ATR / ANTR) — ${esc(state.selectedYear)}</h1>
          ${emmisBreadcrumb("Action Tracking")}
        </div>
        <div class="d-flex flex-wrap gap-2">
          <button class="btn btn-outline-secondary btn-sm" type="button" data-bs-toggle="collapse" data-bs-target="#attHowItWorks" aria-expanded="false"><i class="bi bi-info-circle me-1"></i> How Actions Work</button>
          ${can("att", "create") && !isArchiveYear() ? `<button class="btn btn-success btn-sm" id="btnNewAtt"><i class="bi bi-plus-circle me-1"></i> Assign Action</button>` : ""}
        </div>
      </div>
      <div class="collapse mb-3" id="attHowItWorks">
        <div class="emmis-card p-3 small" style="background:#f8fafc;border-left:4px solid #346cb0;">
          <div class="fw-bold text-dark mb-1"><i class="bi bi-lightbulb me-1 text-primary"></i>How ATT / ATR / ANTR Actions Are Created &amp; Resolved</div>
          <ul class="mb-0 ps-3 text-muted" style="line-height:1.5;">
            <li><strong>Auto-Created (EMMIS Mismatch):</strong> When a CRCC submits a survey and <em>Teaching Staff</em> or <em>Functional Fire Extinguishers</em> differ from EMMIS records, an <strong>EMMIS Mismatch Alert</strong> is automatically assigned to the <strong>School</strong>.</li>
            <li><strong>Manually Assigned:</strong> CRCC and Block officers can click <strong>Assign Action</strong> (or create one during a Block Surprise Visit) and assign it to <em>School</em>, <em>Cluster</em>, <em>Block</em>, <em>District</em>, or <em>Department / HQ</em>.</li>
            <li><strong>School Updates &amp; Closes (ATR + Proof):</strong> School Admin / Operator updates progress, attaches optional proof photo/receipt, and can mark resolved actions <strong>Closed</strong>.</li>
            <li><strong>Verify on Re-Visit / Re-Open:</strong> On the next visit, CRCC sees all open and unverified closed actions due till today. Verified items won't appear again; incomplete ones can be <strong>re-opened with a remark</strong>. Block Officers can also validate both <strong>School &amp; CRCC actions</strong> during Surprise Visits.</li>
            <li><strong>Overdue (ANTR):</strong> Open actions past their due date are flagged as <em>Action Not Taken Report (ANTR)</em>.</li>
          </ul>
        </div>
      </div>
      <div class="emmis-filter-bar mb-3"><div class="row g-2 align-items-end">
        <div class="col-md-3"><label class="form-label small mb-1" for="afSearch">Search School / Issue / ID</label><input id="afSearch" type="search" class="form-control" value="${esc(af.search || "")}" placeholder="Search..."></div>
        ${renderLocationFilterFields(af, "af")}
        <div class="col-6 col-md-2"><label class="form-label small mb-1" for="afOwnerRole">Responsible Role</label><select id="afOwnerRole" class="form-select"><option value="all">All Roles</option>${(DATA.RESPONSIBLE_ROLES || []).map((r) => `<option value="${r.key}" ${af.ownerRole === r.key ? "selected" : ""}>${esc(r.label)}</option>`).join("")}</select></div>
        <div class="col-6 col-md-2"><label class="form-label small mb-1" for="afStatus">Status</label><select id="afStatus" class="form-select"><option value="all">All</option>${["Overdue (ANTR)","Pending","In Progress","Closed"].map((x) => `<option ${af.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
        <div class="col-6 col-md-2"><label class="form-label small mb-1" for="afType">Type</label><select id="afType" class="form-select"><option value="all">All</option><option value="mismatch" ${af.type === "mismatch" ? "selected" : ""}>Data Mismatch</option><option value="ground" ${af.type === "ground" ? "selected" : ""}>Visit Findings</option></select></div>
        <div class="col-12 col-md-2"><button type="button" class="btn btn-light btn-sm w-100 border" id="btnAfReset" style="min-block-size:36px;"><i class="bi bi-x-circle me-1"></i> Clear</button></div>
      </div></div>
      <div class="row g-2 mb-3">
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-red py-2 px-3"><div><div class="kpi-label">Overdue</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Overdue (ANTR)").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-yellow py-2 px-3"><div><div class="kpi-label">Data Mismatches</div><div class="kpi-value fs-4">${allYear.filter((a) => a.isMismatch && a.status !== "Closed").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-info py-2 px-3"><div><div class="kpi-label">In Progress</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Pending" || a.status === "In Progress").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-green py-2 px-3"><div><div class="kpi-label">Closed</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Closed").length}</div></div></div></div>
      </div>
      <div class="emmis-card">${renderAttLegendStrip()}<div tabindex="0" role="region" aria-label="Action points" class="table-wrapper stack-on-mobile">
        <table>
          <thead><tr><th>ID &amp; School</th><th>Issue &amp; Action</th><th>Responsible &amp; Due</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${list.map((a) => `<tr>
              <th><div>${esc(a.id)} ${a.isMismatch ? `<span class="badge text-bg-warning">Mismatch</span>` : ""}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(getSchool(a.schoolCode)?.name || a.schoolCode)}</div></th>
              <td data-label="Issue"><div class="small fw-semibold">${esc(a.issue)}</div><div class="text-muted" style="font-size:.73rem;">${esc(a.recommendedAction)}</div>${a.atrRemarks ? `<div class="text-success mt-1" style="font-size:.73rem;">ATR: ${esc(a.atrRemarks)}</div>` : ""}${a.reopenRemark ? `<div class="text-danger mt-1" style="font-size:.73rem;">Re-opened: ${esc(a.reopenRemark)}</div>` : ""}${a.atrProofDataUrl ? `<div class="mt-1 d-flex align-items-center gap-1"><img src="${a.atrProofDataUrl}" alt="Proof" style="width:40px;height:28px;object-fit:cover;border-radius:2px;border:1px solid #cbd5e1;"><span class="text-muted" style="font-size:.69rem;">${esc(a.atrProofName || "Proof attached")}</span></div>` : (a.atrProofName ? `<div class="text-primary mt-1" style="font-size:.71rem;"><i class="bi bi-paperclip me-1"></i>${esc(a.atrProofName)}</div>` : "")}</td>
              <td data-label="Owner"><div class="mb-1">${ownerRoleBadge(inferOwnerRole(a))}</div><div class="small">${esc(a.owner)}</div><div class="text-muted" style="font-size:.72rem;">Due: ${esc(fmtDate(a.dueDate))}</div></td>
              <td data-label="Status"><span class="badge ${a.status === "Closed" ? "text-bg-success" : a.status === "Overdue (ANTR)" ? "text-bg-danger" : a.status === "In Progress" ? "text-bg-info" : "text-bg-warning"}">${esc(a.status)}</span>${a.crcVerified ? `<div class="text-success mt-1" style="font-size:.68rem;"><i class="bi bi-patch-check-fill me-1"></i>CRCC Verified</div>` : ""}${a.blockVerified ? `<div class="text-primary mt-1" style="font-size:.68rem;"><i class="bi bi-patch-check-fill me-1"></i>Block Verified</div>` : ""}${a.escalated ? `<div class="text-danger mt-1" style="font-size:.7rem;">Escalated</div>` : ""}</td>
              <td data-label="Actions"><div class="d-flex flex-wrap gap-1 justify-content-end">
                ${a.visitId ? `<button class="btn btn-sm btn-outline-secondary" data-att-visit="${esc(a.visitId)}" title="Open linked visit"><i class="bi bi-eye me-1"></i>Visit</button>` : ""}
                ${!isArchiveYear() && (can("att", "updateATR") || can("att", "close")) ? `<button class="btn btn-sm btn-outline-primary" data-atr="${a.id}">${can("att", "close") ? "Update / Close" : "Update ATR"}</button>` : ""}
                ${!isArchiveYear() && can("att", "escalate") && !a.escalated && a.status !== "Closed" ? `<button class="btn btn-sm btn-outline-danger" data-esc="${a.id}">Escalate</button>` : ""}
              </div></td>
            </tr>`).join("") || `<tr><td colspan="5" class="text-center text-muted py-4">No actions match your filters for ${esc(state.selectedYear)}.</td></tr>`}
          </tbody>
        </table>
      </div></div>`;
    byId("afSearch").oninput = (e) => { const pos = e.target.selectionStart; af.search = e.target.value; renderATTs(root); const inp = byId("afSearch"); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); } };
    bindLocationFilterFields(af, "af", () => { saveState(); renderATTs(root); });
    byId("afOwnerRole").onchange = (e) => { af.ownerRole = e.target.value; renderATTs(root); };
    byId("afStatus").onchange = (e) => { af.status = e.target.value; renderATTs(root); };
    byId("afType").onchange = (e) => { af.type = e.target.value; renderATTs(root); };
    byId("btnAfReset").onclick = () => { state.attFilter = { status: "all", type: "all", ownerRole: "all", search: "", districtId: "all", blockId: "all", crcCode: "all" }; renderATTs(root); };
    const newBtn = byId("btnNewAtt"); if (newBtn) newBtn.onclick = openAddAttModal;
    root.querySelectorAll("[data-att-visit]").forEach((b) => b.onclick = () => { state.activeVisitId = b.dataset.attVisit; state.activeWizardStep = 0; navigate("survey"); });
    root.querySelectorAll("[data-atr]").forEach((b) => b.onclick = () => openAtrModal(b.dataset.atr));
    root.querySelectorAll("[data-esc]").forEach((b) => b.onclick = () => { const item = state.atts.find((x) => x.id === b.dataset.esc); item.escalated = true; logAudit(`Escalated ${item.id}`); saveState(); showToast("Action escalated.", "warning"); renderATTs(root); });
  }

  function renderReports(root) {
    renderCrcVisitsReport(root);
  }

  // --------------------------------------------------------------------------
  // CRCC VISITS & SCHEDULES REPORT (Filters + Pagination + Auto Excel/CSV Export)
  // --------------------------------------------------------------------------
  function exportReportRows(rows, scopeLabel) {
    if (!rows.length) {
      showToast("No records available to export.", "warning");
      return;
    }
    const headers = [
      "Sl. No.", "Visit ID", "School Name", "UDISE Code", "Category",
      "Scheduled Date", "Check-In", "Check-In Time", "Status", "Rating (G/Y/R)", "Rating Remark", "Block Validated", "Photos", "Notes / Remarks"
    ];
    const dataRows = rows.map((v, idx) => {
      const sc = getSchool(v.schoolCode);
      const eff = getEffectiveVisitRating(v);
      return [
        idx + 1,
        v.id,
        sc?.name || v.schoolCode,
        sc?.udise || "",
        sc?.category || "",
        fmtDate(v.scheduledDate),
        v.checkedIn ? "Verified" : "Pending",
        v.checkInTime || "—",
        v.status,
        eff.level ? eff.level.toUpperCase() : "—",
        eff.remark || "",
        eff.validation ? `${eff.validation.validationStatus} (Block: ${eff.validation.trafficLight.toUpperCase()})` : "Not Validated",
        (v.photos || []).length,
        v.notes || ""
      ];
    });

    const useCsv = dataRows.length > CSV_EXPORT_THRESHOLD;
    const safeScope = scopeLabel.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
    const baseName = `CRCC_Visits_Report_${state.selectedYear}_${safeScope}`;

    if (useCsv) {
      const csvEscape = (val) => {
        const s = String(val ?? "");
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csvContent = [headers, ...dataRows].map((r) => r.map(csvEscape).join(",")).join("\r\n");
      const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${baseName}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast(`Exported ${dataRows.length} row(s) as CSV (${scopeLabel}) — exceeds ${CSV_EXPORT_THRESHOLD.toLocaleString()} rows.`, "success");
      return;
    }

    if (window.XLSX && window.XLSX.utils) {
      const ws = window.XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
      ws["!cols"] = [
        { wch: 8 }, { wch: 15 }, { wch: 36 }, { wch: 14 }, { wch: 10 },
        { wch: 14 }, { wch: 10 }, { wch: 20 }, { wch: 16 }, { wch: 8 }, { wch: 32 }
      ];
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "Visits & Schedules");
      window.XLSX.writeFile(wb, `${baseName}.xlsx`);
      showToast(`Exported ${dataRows.length} row(s) as Excel (.xlsx) — ${scopeLabel}.`, "success");
      return;
    }

    // Fallback Excel-compatible .xls when CDN is unavailable
    const htmlTable = `<table border="1"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${
      dataRows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")
    }</tbody></table>`;
    const blob = new Blob([htmlTable], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${baseName}.xls`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast(`Exported ${dataRows.length} row(s) as Excel (.xls) — ${scopeLabel}.`, "success");
  }

  function renderCrcVisitsReport(root) {
    const rf = ensureLocFilter(state.crcReportFilter || (state.crcReportFilter = { search: "", period: "year", fromDate: "", toDate: "", status: "all", category: "all", checkIn: "all", page: 1, pageSize: 5 }));
    const allYearVisits = [...scopedVisits()].sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));

    const filtered = allYearVisits.filter((v) => {
      const sc = getSchool(v.schoolCode);
      if (!matchesLocationFilter(sc, rf)) return false;
      if (rf.period === "month" && String(v.scheduledDate).slice(0, 7) !== state.selectedMonth) return false;
      if (rf.period === "custom") {
        if (rf.fromDate && v.scheduledDate < rf.fromDate) return false;
        if (rf.toDate && v.scheduledDate > rf.toDate) return false;
      }
      if (rf.status === "Upcoming" && !(v.status === "Scheduled" && v.scheduledDate > TODAY)) return false;
      else if (rf.status === "Draft" && !v.status.startsWith("Draft")) return false;
      else if (!["all", "Upcoming", "Draft"].includes(rf.status) && v.status !== rf.status) return false;
      if (rf.category !== "all" && sc?.category !== rf.category) return false;
      if (rf.checkIn === "verified" && !v.checkedIn) return false;
      if (rf.checkIn === "pending" && v.checkedIn) return false;
      if (rf.search) {
        const q = rf.search.toLowerCase();
        const hit = (sc?.name || "").toLowerCase().includes(q) || (sc?.udise || "").toLowerCase().includes(q) || String(v.id).toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const totalFiltered = filtered.length;
    const isAllSize = rf.pageSize === "all";
    const pageSizeNum = isAllSize ? Math.max(1, totalFiltered) : Number(rf.pageSize) || 5;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSizeNum));
    if (rf.page > totalPages) rf.page = totalPages;
    if (rf.page < 1) rf.page = 1;
    const startIdx = isAllSize ? 0 : (rf.page - 1) * pageSizeNum;
    const pageRows = isAllSize ? filtered : filtered.slice(startIdx, startIdx + pageSizeNum);
    const showingFrom = totalFiltered ? startIdx + 1 : 0;
    const showingTo = startIdx + pageRows.length;

    const cSubmitted = filtered.filter((v) => v.status === "Submitted").length;
    const cUpcoming = filtered.filter((v) => v.status === "Scheduled" && v.scheduledDate > TODAY).length;
    const cOngoing = filtered.filter((v) => v.status.startsWith("Draft") || v.status === "Pending Submit").length;
    const cOverdue = filtered.filter((v) => v.status === "Overdue").length;

    const allFmt = allYearVisits.length > CSV_EXPORT_THRESHOLD ? "CSV" : "Excel";
    const filtFmt = filtered.length > CSV_EXPORT_THRESHOLD ? "CSV" : "Excel";
    const pageFmt = pageRows.length > CSV_EXPORT_THRESHOLD ? "CSV" : "Excel";

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Visits &amp; Schedules Report — ${esc(state.selectedYear)}</h1>
          <div class="text-muted small">All scheduled and completed visits for <strong>${esc(state.session.scopeLabel)}</strong>.</div>
          ${emmisBreadcrumb("Reports")}
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2 no-print">
          <button type="button" class="btn btn-primary btn-sm" id="btnOpenConsolReport">
            <i class="bi bi-file-earmark-bar-graph me-1"></i> Consolidated Report
          </button>
          <div class="dropdown">
            <button type="button" class="btn btn-success btn-sm dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">
              <i class="bi bi-file-earmark-excel me-1"></i> Export
            </button>
            <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="min-width: 280px;">
              <li>
                <button type="button" class="dropdown-item py-2" id="btnExpAll">
                  <div class="fw-semibold small"><i class="bi bi-database-down me-1 text-primary"></i> Export All Data (${allYearVisits.length})</div>
                  <div class="text-muted" style="font-size:.72rem;">Ignores filters &amp; pagination · ${allFmt}</div>
                </button>
              </li>
              <li>
                <button type="button" class="dropdown-item py-2" id="btnExpFilteredAll">
                  <div class="fw-semibold small"><i class="bi bi-funnel me-1 text-success"></i> Export Filtered — All Pages (${filtered.length})</div>
                  <div class="text-muted" style="font-size:.72rem;">Applies current filters, all pages · ${filtFmt}</div>
                </button>
              </li>
              <li>
                <button type="button" class="dropdown-item py-2" id="btnExpFilteredPage">
                  <div class="fw-semibold small"><i class="bi bi-file-earmark-spreadsheet me-1 text-warning"></i> Export Filtered — Current Page (${pageRows.length})</div>
                  <div class="text-muted" style="font-size:.72rem;">Applies current filters &amp; page ${rf.page} · ${pageFmt}</div>
                </button>
              </li>
              <li><hr class="dropdown-divider my-1"></li>
              <li class="px-3 py-1 text-muted" style="font-size:.7rem;">
                Auto-format rule: <strong>Excel (.xlsx)</strong> up to ${CSV_EXPORT_THRESHOLD.toLocaleString()} rows, <strong>CSV</strong> if more than ${CSV_EXPORT_THRESHOLD.toLocaleString()} rows.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- EMMIS Orange Filter Bar -->
      <search class="emmis-filter-bar mb-3 no-print">
        <div class="row g-2 align-items-end">
          <div class="col-md-3">
            <label class="form-label" for="crSearch">Search School / UDISE / Visit ID</label>
            <input id="crSearch" type="search" class="form-control" value="${esc(rf.search)}" placeholder="Search...">
          </div>
          ${renderLocationFilterFields(rf, "cr")}
          <div class="col-6 col-md-2">
            <label class="form-label" for="crPeriod">Period</label>
            <select id="crPeriod" class="form-select">
              <option value="year" ${rf.period === "year" ? "selected" : ""}>Full Session (${esc(state.selectedYear)})</option>
              <option value="month" ${rf.period === "month" ? "selected" : ""}>Current Month (${esc(formatMonthLabel(state.selectedMonth))})</option>
              <option value="custom" ${rf.period === "custom" ? "selected" : ""}>Custom Date Range</option>
            </select>
          </div>
          ${rf.period === "custom" ? `
            <div class="col-6 col-md-2"><label class="form-label" for="crFrom">From Date</label><input id="crFrom" type="date" class="form-control" value="${esc(rf.fromDate)}"></div>
            <div class="col-6 col-md-2"><label class="form-label" for="crTo">To Date</label><input id="crTo" type="date" class="form-control" value="${esc(rf.toDate)}"></div>
          ` : ""}
          <div class="col-6 col-md-2">
            <label class="form-label" for="crStatus">Status</label>
            <select id="crStatus" class="form-select">
              <option value="all" ${rf.status === "all" ? "selected" : ""}>All Statuses</option>
              <option value="Submitted" ${rf.status === "Submitted" ? "selected" : ""}>Submitted</option>
              <option value="Upcoming" ${rf.status === "Upcoming" ? "selected" : ""}>Upcoming Scheduled</option>
              <option value="Draft" ${rf.status === "Draft" ? "selected" : ""}>Ongoing Draft</option>
              <option value="Pending Submit" ${rf.status === "Pending Submit" ? "selected" : ""}>Pending Submit</option>
              <option value="Overdue" ${rf.status === "Overdue" ? "selected" : ""}>Overdue</option>
            </select>
          </div>
          <div class="col-6 col-md-1">
            <label class="form-label" for="crCat">Category</label>
            <select id="crCat" class="form-select">
              <option value="all" ${rf.category === "all" ? "selected" : ""}>All</option>
              ${["PS","JHS","SS","SSS"].map((c) => `<option value="${c}" ${rf.category === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
          <div class="col-6 col-md-2">
            <label class="form-label" for="crCheckIn">Check-In</label>
            <select id="crCheckIn" class="form-select">
              <option value="all" ${rf.checkIn === "all" ? "selected" : ""}>All</option>
              <option value="verified" ${rf.checkIn === "verified" ? "selected" : ""}>Verified</option>
              <option value="pending" ${rf.checkIn === "pending" ? "selected" : ""}>Pending</option>
            </select>
          </div>
          <div class="col-6 col-md-2">
            <button type="button" class="btn btn-light btn-sm w-100 border" id="btnCrReset" style="min-block-size:36px;">
              <i class="bi bi-x-circle me-1"></i> Clear Filters
            </button>
          </div>
        </div>
      </search>

      <!-- Filtered Summary Strip (No Health indicators for CRCC) -->
      <div class="row g-2 mb-3">
        <div class="col-6 col-md-3 col-lg">
          <div class="kpi-tile py-2 px-3"><div><div class="kpi-label">Filtered Total</div><div class="kpi-value fs-4">${totalFiltered}</div></div></div>
        </div>
        <div class="col-6 col-md-3 col-lg">
          <div class="kpi-tile kpi-green py-2 px-3"><div><div class="kpi-label">Submitted</div><div class="kpi-value fs-4">${cSubmitted}</div></div></div>
        </div>
        <div class="col-6 col-md-3 col-lg">
          <div class="kpi-tile kpi-info py-2 px-3"><div><div class="kpi-label">Upcoming</div><div class="kpi-value fs-4">${cUpcoming}</div></div></div>
        </div>
        <div class="col-6 col-md-3 col-lg">
          <div class="kpi-tile kpi-yellow py-2 px-3"><div><div class="kpi-label">Ongoing / Pending</div><div class="kpi-value fs-4">${cOngoing}</div></div></div>
        </div>
        <div class="col-6 col-md-3 col-lg">
          <div class="kpi-tile kpi-red py-2 px-3"><div><div class="kpi-label">Overdue</div><div class="kpi-value fs-4">${cOverdue}</div></div></div>
        </div>
      </div>

      <!-- Data Table Card with EMMIS Steel-Blue Header & Pagination Footer -->
      <div class="emmis-card">
        <div class="emmis-card-header">
          <div class="small fw-semibold text-dark">
            Showing <strong>${showingFrom}–${showingTo}</strong> of <strong>${totalFiltered}</strong> filtered record(s)
            <span class="text-muted fw-normal">(${allYearVisits.length} total in ${esc(state.selectedYear)})</span>
          </div>
          <div class="d-flex align-items-center gap-2 no-print">
            <label for="crPageSize" class="small text-muted mb-0">Rows / page:</label>
            <select id="crPageSize" class="form-select form-select-sm w-auto" style="min-block-size:30px;">
              ${["5","10","25","50","all"].map((sz) => `<option value="${sz}" ${String(rf.pageSize) === sz ? "selected" : ""}>${sz === "all" ? "All" : sz}</option>`).join("")}
            </select>
          </div>
        </div>

        ${renderVisitStatusLegendStrip(state.session?.role)}
        <div tabindex="0" role="region" aria-label="CRCC visits and schedules report" class="table-wrapper stack-on-mobile">
          <table>
            <thead>
              <tr>
                <th>Sl. No.</th>
                <th>Visit ID</th>
                <th>School &amp; UDISE</th>
                <th>Category</th>
                <th>Date</th>
                <th>Check-In</th>
                <th>Check-In Time</th>
                <th>Status</th>
                <th>Photos</th>
                <th>Notes</th>
                <th class="text-end no-print">Action</th>
              </tr>
            </thead>
            <tbody>
              ${pageRows.map((v, i) => {
                const sc = getSchool(v.schoolCode);
                const isFuture = v.scheduledDate > TODAY && v.status === "Scheduled";
                const isCrc = state.session?.role === "crc";
                const actLbl = !isCrc ? "View" : v.status === "Submitted" ? "View" : isFuture ? "View" : v.checkedIn ? "Resume" : "Check In";
                const locSub = !isCrc ? ` · ${esc(getDistrict(sc?.districtId)?.name || "")} / ${esc(getBlock(sc?.blockId)?.name || "")} · ${esc(v.officerName)}` : "";
                return `<tr>
                  <td data-label="Sl. No.">${startIdx + i + 1}</td>
                  <td data-label="Visit ID" class="text-nowrap small fw-semibold">${esc(v.id)}</td>
                  <th>
                    <div>${esc(sc?.name || v.schoolCode)}</div>
                    <div class="fw-normal text-muted" style="font-size:.72rem;">UDISE: ${esc(sc?.udise || "—")}${locSub}</div>
                  </th>
                  <td data-label="Category"><span class="badge text-bg-light border text-dark">${esc(sc?.category || "")}</span></td>
                  <td data-label="Date" class="text-nowrap">${esc(fmtDate(v.scheduledDate))}</td>
                  <td data-label="Check-In">${v.checkedIn ? `<span class="badge text-bg-success"><i class="bi bi-geo-alt-fill me-1"></i>Verified</span>` : `<span class="badge text-bg-light text-dark border">Pending</span>`}</td>
                  <td data-label="Check-In Time" class="small text-nowrap">${esc(v.checkInTime || "—")}</td>
                  <td data-label="Status">${visitStatusBadge(v.status)}${showHealth() ? ` ${trafficBadge(getEffectiveVisitRating(v).level, getEffectiveVisitRating(v).source)}` : ""}${getLatestValidationForVisit(v.id) ? ` <span class="badge text-bg-info text-white" title="Validated by Block Officer (takes priority)"><i class="bi bi-patch-check-fill"></i></span>` : ""}</td>
                  <td data-label="Photos" class="text-center">${(v.photos || []).length}</td>
                  <td data-label="Notes" class="small text-muted" style="max-width:200px;">${esc(v.notes || v.trafficLightRemark || "—")}</td>
                  <td data-label="Action" class="text-end no-print">
                    <div class="d-flex gap-1 justify-content-end flex-wrap">
                      <button type="button" class="btn btn-sm ${v.status === "Submitted" || isFuture ? "btn-outline-secondary" : "btn-outline-primary"}" data-cr-open="${v.id}" style="min-block-size:30px;">${actLbl}</button>
                      ${state.session?.role === "block" && v.status === "Submitted" && !isArchiveYear() ? `<button type="button" class="btn btn-sm btn-primary" data-start-bv="${v.id}" style="min-block-size:30px;"><i class="bi bi-patch-check"></i></button>` : ""}
                    </div>
                  </td>
                </tr>`;
              }).join("") || `<tr><td colspan="11" class="text-center text-muted py-4">No visits or schedules match your filters.</td></tr>`}
            </tbody>
          </table>
        </div>

        <!-- Pagination Bar -->
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-2 border-top bg-light no-print">
          <div class="small text-muted">
            Page <strong>${rf.page}</strong> of <strong>${totalPages}</strong>
          </div>
          <nav aria-label="Report pagination">
            <ul class="pagination pagination-sm mb-0">
              <li class="page-item ${rf.page <= 1 ? "disabled" : ""}">
                <button type="button" class="page-link" data-cr-page="${rf.page - 1}" aria-label="Previous">&laquo; Prev</button>
              </li>
              ${Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => `
                <li class="page-item ${p === rf.page ? "active" : ""}">
                  <button type="button" class="page-link" data-cr-page="${p}">${p}</button>
                </li>`).join("")}
              <li class="page-item ${rf.page >= totalPages ? "disabled" : ""}">
                <button type="button" class="page-link" data-cr-page="${rf.page + 1}" aria-label="Next">Next &raquo;</button>
              </li>
            </ul>
          </nav>
        </div>
      </div>`;

    const rerender = (resetPage = true) => {
      if (resetPage) rf.page = 1;
      saveState();
      renderCrcVisitsReport(root);
    };

    byId("crSearch").oninput = (e) => {
      const pos = e.target.selectionStart;
      rf.search = e.target.value;
      rf.page = 1;
      saveState();
      renderCrcVisitsReport(root);
      const inp = byId("crSearch");
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    };
    byId("crPeriod").onchange = (e) => { rf.period = e.target.value; rerender(true); };
    bindLocationFilterFields(rf, "cr", () => rerender(true));
    const fromEl = byId("crFrom"); if (fromEl) fromEl.onchange = (e) => { rf.fromDate = e.target.value; rerender(true); };
    const toEl = byId("crTo"); if (toEl) toEl.onchange = (e) => { rf.toDate = e.target.value; rerender(true); };
    byId("crStatus").onchange = (e) => { rf.status = e.target.value; rerender(true); };
    byId("crCat").onchange = (e) => { rf.category = e.target.value; rerender(true); };
    byId("crCheckIn").onchange = (e) => { rf.checkIn = e.target.value; rerender(true); };
    byId("crPageSize").onchange = (e) => { rf.pageSize = e.target.value === "all" ? "all" : Number(e.target.value); rerender(true); };

    byId("btnCrReset").onclick = () => {
      state.crcReportFilter = { search: "", period: "year", fromDate: "", toDate: "", status: "all", category: "all", checkIn: "all", districtId: "all", blockId: "all", crcCode: "all", page: 1, pageSize: rf.pageSize };
      saveState();
      renderCrcVisitsReport(root);
    };

    root.querySelectorAll("[data-cr-page]").forEach((btn) => {
      btn.onclick = () => {
        const target = Number(btn.dataset.crPage);
        if (target >= 1 && target <= totalPages) {
          rf.page = target;
          saveState();
          renderCrcVisitsReport(root);
        }
      };
    });

    root.querySelectorAll("[data-cr-open]").forEach((btn) => {
      btn.onclick = () => {
        state.activeVisitId = btn.dataset.crOpen;
        state.activeWizardStep = 0;
        navigate("survey");
      };
    });

    byId("btnExpAll").onclick = () => exportReportRows(allYearVisits, "All Data");
    byId("btnExpFilteredAll").onclick = () => exportReportRows(filtered, "Filtered All Pages");
    byId("btnExpFilteredPage").onclick = () => exportReportRows(pageRows, `Filtered Page ${rf.page}`);
    const bCons = byId("btnOpenConsolReport");
    if (bCons) bCons.onclick = () => openConsolidatedReportModal();
    root.querySelectorAll("[data-start-bv]").forEach((btn) => btn.onclick = () => openBlockValidationModal(btn.dataset.startBv));
  }

  function renderBlockValidations(root) {
    const role = state.session?.role;
    const isBlock = role === "block" && !isArchiveYear();
    const bf = ensureLocFilter(state.bvFilter || (state.bvFilter = { search: "", verdict: "all" }));
    const allBvs = [...scopedBlockValidations()].sort((a, b) => String(b.visitDate).localeCompare(String(a.visitDate)));
    const q = (bf.search || "").toLowerCase();
    const list = allBvs.filter((bv) => {
      const sc = getSchool(bv.schoolCode);
      if (!matchesLocationFilter(sc, bf)) return false;
      if (bf.verdict !== "all" && bv.validationStatus !== bf.verdict) return false;
      if (q && !(
        (sc?.name || "").toLowerCase().includes(q) ||
        (bv.officerName || "").toLowerCase().includes(q) ||
        (bv.crcOfficerName || "").toLowerCase().includes(q) ||
        (bv.feedbackToCrc || "").toLowerCase().includes(q) ||
        bv.id.toLowerCase().includes(q)
      )) return false;
      return true;
    });

    const pageTitle = role === "block" ? "Surprise Visits & CRC Validations" : role === "crc" ? "Block Validation & Feedback on My Surveys" : "Block Surprise Visits & Validations";
    const subDesc = role === "block"
      ? "Optional random surprise visits on CRCC-submitted surveys (separate from the original CRCC report). When validated, Block rating & info get priority."
      : role === "crc"
        ? "View what your Block Officer validated on your submitted surveys along with feedback and Green / Yellow / Red rating."
        : "Review random surprise visits and data validations conducted by Block Officers across clusters.";

    const cVerified = allBvs.filter((b) => String(b.validationStatus).startsWith("Fully")).length;
    const cPartial = allBvs.filter((b) => String(b.validationStatus).startsWith("Partially")).length;
    const cDisc = allBvs.filter((b) => String(b.validationStatus).startsWith("Discrepancy")).length;
    const pendingPool = isBlock ? scopedVisits().filter((v) => v.status === "Submitted" && !getLatestValidationForVisit(v.id)).length : 0;

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">${esc(pageTitle)} — ${esc(state.selectedYear)}</h1>
          <div class="text-muted small">${esc(subDesc)}</div>
          ${emmisBreadcrumb(role === "block" ? "Surprise Visits" : "Block Validations")}
        </div>
        ${isBlock ? `<button type="button" class="btn btn-primary btn-sm" id="btnNewSurpriseVisit"><i class="bi bi-geo-alt-fill me-1"></i>New Surprise Visit / Validate</button>` : ""}
      </div>

      <search class="emmis-filter-bar mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-md-3"><label class="form-label small mb-1" for="bvSearch">Search School / Officer / Feedback</label><input id="bvSearch" type="search" class="form-control" value="${esc(bf.search || "")}" placeholder="Search..."></div>
          ${renderLocationFilterFields(bf, "bv")}
          <div class="col-6 col-md-2"><label class="form-label small mb-1" for="bvVerdict">Verdict</label>
            <select id="bvVerdict" class="form-select">
              <option value="all">All Verdicts</option>
              <option value="Fully Verified / Accurate" ${bf.verdict === "Fully Verified / Accurate" ? "selected" : ""}>Fully Verified</option>
              <option value="Partially Accurate (Minor Variance)" ${bf.verdict === "Partially Accurate (Minor Variance)" ? "selected" : ""}>Partially Accurate</option>
              <option value="Discrepancy Found (Needs Revision)" ${bf.verdict === "Discrepancy Found (Needs Revision)" ? "selected" : ""}>Discrepancy Found</option>
            </select>
          </div>
          <div class="col-6 col-md-2"><button type="button" class="btn btn-light btn-sm w-100 border" id="btnBvReset" style="min-block-size:36px;"><i class="bi bi-x-circle me-1"></i> Clear</button></div>
        </div>
      </search>

      <div class="row g-2 mb-3">
        <div class="col-6 col-md-3"><div class="kpi-tile py-2 px-3"><div><div class="kpi-label">Total Validations</div><div class="kpi-value fs-4">${allBvs.length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-green py-2 px-3"><div><div class="kpi-label">Fully Verified</div><div class="kpi-value fs-4">${cVerified}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-yellow py-2 px-3"><div><div class="kpi-label">Partially Accurate</div><div class="kpi-value fs-4">${cPartial}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-red py-2 px-3"><div><div class="kpi-label">${isBlock ? "Discrepancies / Pending" : "Discrepancies"}</div><div class="kpi-value fs-4">${cDisc}${isBlock ? ` <span class="fs-6 text-muted fw-normal">/ ${pendingPool} left</span>` : ""}</div></div></div></div>
      </div>

      <div class="emmis-card">
        ${renderValidationLegendStrip()}
        <div tabindex="0" role="region" aria-label="Block surprise visits and validations" class="table-wrapper stack-on-mobile">
          <table>
            <thead>
              <tr>
                <th>School &amp; Visit Info</th>
                <th>Ratings (CRCC → Block)</th>
                <th>Verdict &amp; Check-In</th>
                <th>Feedback to CRCC</th>
                <th>Overall Feedback</th>
                <th class="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((bv) => {
                const sc = getSchool(bv.schoolCode);
                return `<tr>
                  <th>
                    <div>${esc(sc?.name || bv.schoolCode)}</div>
                    <div class="fw-normal text-muted" style="font-size:.72rem;">${esc(bv.id)} · Validated ${esc(fmtDate(bv.visitDate))} by ${esc(bv.officerName)}</div>
                    <div class="fw-normal text-muted" style="font-size:.71rem;">Linked CRCC Visit: ${esc(bv.crcVisitId)} (${esc(bv.crcOfficerName || "")})</div>
                  </th>
                  <td data-label="Ratings">
                    <div class="d-flex flex-wrap align-items-center gap-1 justify-content-end justify-content-md-start">
                      <span class="small text-muted">CRCC:</span> ${trafficBadge(bv.crcTrafficLight)}
                      <i class="bi bi-arrow-right text-muted"></i>
                      <span class="small text-muted">Block:</span> ${trafficBadge(bv.trafficLight)}
                    </div>
                    ${bv.trafficLightRemark ? `<div class="text-muted mt-1" style="font-size:.72rem;">${esc(bv.trafficLightRemark)}</div>` : ""}
                  </td>
                  <td data-label="Verdict">
                    ${validationVerdictBadge(bv.validationStatus)}
                    <div class="text-success mt-1" style="font-size:.71rem;"><i class="bi bi-geo-alt-fill me-1"></i>GPS ${esc(bv.checkInDistanceM)}m · ${esc(bv.checkInTime || "")}</div>
                  </td>
                  <td data-label="Feedback to CRCC" class="small">${esc(bv.feedbackToCrc || "—")}</td>
                  <td data-label="Overall Feedback" class="small text-muted">${esc(bv.overallFeedback || "—")}</td>
                  <td data-label="Action" class="text-end">
                    <div class="d-flex gap-1 justify-content-end flex-wrap">
                      <button type="button" class="btn btn-sm btn-outline-secondary" data-bv-open-visit="${esc(bv.crcVisitId)}">View CRCC Survey</button>
                      ${isBlock ? `<button type="button" class="btn btn-sm btn-outline-primary" data-start-bv="${esc(bv.crcVisitId)}">Re-Validate</button>` : ""}
                    </div>
                  </td>
                </tr>`;
              }).join("") || `<tr><td colspan="6" class="text-center text-muted py-4">No Block validation records found for ${esc(state.selectedYear)}.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    byId("bvSearch").oninput = (e) => { const pos = e.target.selectionStart; bf.search = e.target.value; renderBlockValidations(root); const inp = byId("bvSearch"); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); } };
    bindLocationFilterFields(bf, "bv", () => { saveState(); renderBlockValidations(root); });
    byId("bvVerdict").onchange = (e) => { bf.verdict = e.target.value; renderBlockValidations(root); };
    byId("btnBvReset").onclick = () => { state.bvFilter = { search: "", verdict: "all", districtId: "all", blockId: "all", crcCode: "all" }; renderBlockValidations(root); };
    const newBtn = byId("btnNewSurpriseVisit");
    if (newBtn) newBtn.onclick = () => openBlockValidationModal(null);
    root.querySelectorAll("[data-bv-open-visit]").forEach((b) => b.onclick = () => { state.activeVisitId = b.dataset.bvOpenVisit; state.activeWizardStep = 0; navigate("survey"); });
    root.querySelectorAll("[data-start-bv]").forEach((b) => b.onclick = () => openBlockValidationModal(b.dataset.startBv));
  }

  function openBlockValidationModal(preselectVisitId = null) {
    if (state.session?.role !== "block") {
      showToast("Only Block Officers can conduct Surprise Visits & Validations.", "warning");
      return;
    }
    const candidates = scopedVisits()
      .filter((v) => v.status === "Submitted")
      .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));

    if (!candidates.length) {
      showToast("No submitted CRCC surveys found in this block to validate yet.", "warning");
      return;
    }
    const targetId = preselectVisitId && candidates.some((c) => c.id === preselectVisitId) ? preselectVisitId : candidates[0].id;
    state._bvDraft = {
      selectedVisitId: targetId,
      step: 1,
      checkInInfo: null,
      verdict: "Fully Verified / Accurate",
      trafficLight: getVisit(targetId)?.trafficLight || "yellow",
      trafficLightRemark: "",
      feedbackToCrc: "",
      overallFeedback: "",
      createAtt: false,
      attIssue: "",
      attRole: "school",
      attDue: addDays(TODAY, 14)
    };
    navigate("blockValidation");
  }

  function renderBlockValidationPage(root) {
    if (state.session?.role !== "block") {
      root.innerHTML = `<div class="alert alert-warning small">Only Block Officers can access the Surprise Visit &amp; Validation page.</div>`;
      return;
    }
    const candidates = scopedVisits()
      .filter((v) => v.status === "Submitted")
      .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));

    if (!candidates.length) {
      root.innerHTML = `<div class="emmis-card p-4 text-center text-muted">No submitted CRCC surveys found in this block to validate yet.</div>`;
      return;
    }

    const d = state._bvDraft || (state._bvDraft = {
      selectedVisitId: candidates[0].id,
      step: 1,
      checkInInfo: null,
      verdict: "Fully Verified / Accurate",
      trafficLight: candidates[0].trafficLight || "yellow",
      trafficLightRemark: "",
      feedbackToCrc: "",
      overallFeedback: "",
      createAtt: false,
      attIssue: "",
      attRole: "school",
      attDue: addDays(TODAY, 14)
    });

    const visit = getVisit(d.selectedVisitId) || candidates[0];
    d.selectedVisitId = visit.id;
    const school = getSchool(visit.schoolCode);
    const radius = state.config.gpsRadiusM;
    const a = visit.answers || {};
    const defs = DATA.TRAFFIC_LIGHT_DEFS || [];
    const colorMap = {
      green:  { bg: "#ecfdf3", border: "#16a34a", dot: "#16a34a", text: "#14532d" },
      yellow: { bg: "#fffbeb", border: "#d97706", dot: "#f59e0b", text: "#78350f" },
      red:    { bg: "#fef2f2", border: "#dc2626", dot: "#dc2626", text: "#7f1d1d" }
    };

    const valActs = state.atts.filter((x) => {
      if (x.schoolCode !== school.code) return false;
      const rk = inferOwnerRole(x);
      if (rk !== "school" && rk !== "crc") return false;
      return x.status !== "Closed" || !x.blockVerified;
    });

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0"><i class="bi bi-patch-check-fill text-primary me-1"></i>Block Random Surprise Visit &amp; Validation</h1>
          <div class="text-muted small">Optional separate verification record — does not overwrite the CRCC's original survey. When saved, Block rating takes priority.</div>
          ${emmisBreadcrumb("Surprise Visit & Validation")}
        </div>
        <div class="d-flex flex-wrap gap-2">
          <button type="button" class="btn btn-sm btn-outline-secondary" id="btnBvPageBackList"><i class="bi bi-arrow-left me-1"></i>Back to Validations</button>
          <button type="button" class="btn btn-sm btn-outline-primary" id="btnBvViewCrcSurvey"><i class="bi bi-eye me-1"></i>View Full CRCC Survey</button>
        </div>
      </div>

      ${d.step === 1 ? `
      <div class="emmis-card mb-3">
        <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0">Step 1: Select School &amp; Complete Block Officer Check-In</h2></div>
        <div class="p-3 p-md-4">
          <div class="mb-3">
            <label class="form-label fw-semibold small" for="bvVisitSelect">Select Any School With a CRCC-Submitted Survey</label>
            <select id="bvVisitSelect" class="form-select">
              ${candidates.map((v) => {
                const sc = getSchool(v.schoolCode);
                const already = getLatestValidationForVisit(v.id);
                return `<option value="${v.id}" ${v.id === d.selectedVisitId ? "selected" : ""}>${esc(sc?.name || v.schoolCode)} (${esc(sc?.category || "")}) — ${esc(fmtDate(v.scheduledDate))} by ${esc(v.officerName)} [${(v.trafficLight || "—").toUpperCase()}]${already ? " · Validated" : ""}</option>`;
              }).join("")}
            </select>
          </div>

          <div class="p-3 rounded-2 border bg-light mb-3">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div>
                <div class="fw-bold small text-dark">${esc(school.name)} <span class="badge text-bg-light border text-dark ms-1">${esc(school.category)}</span></div>
                <div class="text-muted" style="font-size:.73rem;">UDISE ${esc(school.udise)} · Head: ${esc(school.hoi)} · CRCC Visit: ${esc(visit.id)} (${esc(fmtDate(visit.scheduledDate))}) by ${esc(visit.officerName)}</div>
              </div>
              ${trafficBadge(visit.trafficLight)}
            </div>
            <div class="row g-2 small">
              <div class="col-6 col-md-3"><span class="text-muted">Teachers:</span> <strong>${esc(a.teachersActual ?? "—")}</strong> <span class="text-muted">(EMMIS ${school.emmis.teachers})</span></div>
              <div class="col-6 col-md-3"><span class="text-muted">Extinguishers:</span> <strong>${esc(a.fireExtinguishersActual ?? "—")}</strong> <span class="text-muted">(EMMIS ${school.emmis.fireExtinguishers})</span></div>
              <div class="col-6 col-md-3"><span class="text-muted">Drinking Water:</span> <strong>${esc(a.drinkingWaterActual || "—")}</strong></div>
              <div class="col-6 col-md-3"><span class="text-muted">CWSN Toilet:</span> <strong>${esc(a.cwsnToiletActual || "—")}</strong></div>
              <div class="col-12"><span class="text-muted">CRCC Status Remark:</span> ${esc(visit.trafficLightRemark || "No remark added.")}</div>
            </div>
          </div>

          <div class="p-3 rounded-2 border bg-white">
            <h3 class="h6 fw-bold mb-2"><i class="bi bi-geo-alt-fill text-primary me-1"></i>On-Campus Geo-Fence Check-In (Block Officer)</h3>
            <div class="mb-2">
              <label for="bvDistSlider" class="form-label small d-flex justify-content-between"><span>Distance from School Campus</span><strong id="bvDistVal">${school.hasGIS ? "35 m" : "No Pin"}</strong></label>
              <input type="range" class="form-range" id="bvDistSlider" min="10" max="600" step="5" value="35" ${school.hasGIS ? "" : "disabled"}>
            </div>
            <div class="form-check form-switch mb-3">
              <input class="form-check-input" type="checkbox" id="bvMockGps">
              <label class="form-check-label small" for="bvMockGps">Simulate fake location detected</label>
            </div>
            <div id="bvGpsStatus" class="alert alert-success py-2 px-3 small mb-3"></div>
            <button type="button" class="btn btn-primary" id="btnBvPageCheckIn"><i class="bi bi-geo-alt-fill me-1"></i>Check In &amp; Open Validation Form</button>
          </div>
        </div>
      </div>` : `
      <form id="bvPageForm">
        <div class="alert alert-success py-2 px-3 small mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span><i class="bi bi-check-circle-fill me-1"></i>Checked in at <strong>${esc(school.name)}</strong> (${esc(d.checkInInfo.distM)}m · ${esc(d.checkInInfo.time)}) · Linked to CRCC Visit <strong>${esc(visit.id)}</strong></span>
          <div class="d-flex align-items-center gap-2">
            <span>CRCC Rated: ${trafficBadge(visit.trafficLight)}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" style="min-block-size:26px;font-size:.72rem;" id="btnBvChangeSchool">Change School</button>
          </div>
        </div>

        <!-- Card 1: Validate Open & Unverified Closed Actions (School & CRCC) -->
        <div class="emmis-card mb-3">
          <div class="emmis-card-header">
            <h2 class="h6 fw-bold mb-0"><i class="bi bi-list-check text-primary me-1"></i>1. Verify School &amp; CRCC Actions (${valActs.length})</h2>
            <span class="text-muted" style="font-size:.72rem;">Verify completed items on ground or re-open incomplete ones with a remark</span>
          </div>
          <div class="p-3">
            ${valActs.length ? `<div class="d-flex flex-column gap-2">
              ${valActs.map((x) => {
                const isClosed = x.status === "Closed";
                const isVer = !!x.blockVerified;
                return `<div class="p-2 p-md-3 rounded-2 border ${isVer ? "bg-primary bg-opacity-10 border-primary" : isClosed ? "bg-warning bg-opacity-10 border-warning" : "bg-white"} d-flex flex-wrap justify-content-between align-items-start gap-2">
                  <div class="min-w-0 flex-grow-1">
                    <div class="d-flex flex-wrap align-items-center gap-1 mb-1">
                      ${ownerRoleBadge(inferOwnerRole(x))}
                      <span class="badge ${isClosed ? "text-bg-success" : x.status === "Overdue (ANTR)" ? "text-bg-danger" : "text-bg-warning text-dark"}" style="font-size:.66rem;">${esc(x.status)}</span>
                      ${x.isMismatch ? `<span class="badge text-bg-warning text-dark" style="font-size:.64rem;">EMMIS Mismatch</span>` : ""}
                      ${x.crcVerified ? `<span class="badge text-bg-success" style="font-size:.64rem;">CRCC Verified</span>` : ""}
                      ${isVer ? `<span class="badge text-bg-primary" style="font-size:.64rem;"><i class="bi bi-patch-check-fill me-1"></i>Block Verified</span>` : ""}
                      <span class="text-muted small" style="font-size:.72rem;">${esc(x.id)} · Due: ${esc(fmtDate(x.dueDate))}</span>
                    </div>
                    <div class="small fw-semibold text-dark">${esc(x.issue)}</div>
                    ${x.atrRemarks ? `<div class="text-success small mt-1" style="font-size:.74rem;"><strong>ATR:</strong> ${esc(x.atrRemarks)}</div>` : ""}
                    ${x.reopenRemark ? `<div class="text-danger small mt-1" style="font-size:.74rem;"><strong>Re-opened Remark:</strong> ${esc(x.reopenRemark)}</div>` : ""}
                    ${x.atrProofDataUrl ? `<div class="mt-2 d-flex align-items-center gap-2"><img src="${x.atrProofDataUrl}" alt="ATR proof" style="width:52px;height:38px;object-fit:cover;border-radius:3px;border:1px solid #cbd5e1;"><span class="small text-muted">${esc(x.atrProofName || "Proof attached")}</span></div>` : (x.atrProofName ? `<div class="mt-1 small text-primary"><i class="bi bi-paperclip me-1"></i>${esc(x.atrProofName)}</div>` : "")}
                  </div>
                  <div class="d-flex flex-wrap gap-1 flex-shrink-0">
                    <button type="button" class="btn btn-sm ${isVer ? "btn-primary" : "btn-outline-success"}" style="min-block-size:30px;font-size:.73rem;" data-bv-act-verify="${esc(x.id)}" ${isVer ? "disabled" : ""}><i class="bi bi-check2-circle me-1"></i>${isVer ? "Verified" : "Verify Done"}</button>
                    <button type="button" class="btn btn-sm btn-outline-danger" style="min-block-size:30px;font-size:.73rem;" data-bv-act-reopen="${esc(x.id)}"><i class="bi bi-arrow-counterclockwise me-1"></i>${isClosed ? "Re-open" : "Keep Open / Remark"}</button>
                  </div>
                </div>`;
              }).join("")}
            </div>` : `<div class="small text-success"><i class="bi bi-check-circle-fill me-1"></i>No pending or unverified School/CRCC actions for this school.</div>`}
          </div>
        </div>

        <!-- Card 2: Validation Verdict & Block Status Rating -->
        <div class="emmis-card mb-3">
          <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-stoplights text-primary me-1"></i>2. Survey Validation Verdict &amp; Block Status Rating</h2></div>
          <div class="p-3">
            <div class="mb-3" style="max-width:440px;">
              <label class="form-label fw-semibold small" for="bvVerdictSel">Data Validation Verdict (CRCC Survey Accuracy) <span class="text-danger">*</span></label>
              <select id="bvVerdictSel" class="form-select" required>
                ${["Fully Verified / Accurate", "Partially Accurate (Minor Variance)", "Discrepancy Found (Needs Revision)"].map((opt) => `<option value="${esc(opt)}" ${d.verdict === opt ? "selected" : ""}>${esc(opt)}</option>`).join("")}
              </select>
            </div>
            <label class="form-label fw-semibold small">Block Overall Status Classification (Green / Yellow / Red) <span class="text-danger">*</span></label>
            <div class="row g-2 mb-3">
              ${defs.map((df) => {
                const c = colorMap[df.level];
                const act = d.trafficLight === df.level;
                return `<div class="col-12 col-md-4">
                  <label class="tl-select-card w-100 h-100 p-2 p-md-3 rounded-2 border" data-bv-tl-card="${df.level}" style="cursor:pointer;border-color:${act ? c.border : "#d5dde8"} !important;border-width:${act ? "2px" : "1px"} !important;background:${act ? c.bg : "#fff"};display:block;">
                    <div class="d-flex align-items-start gap-2">
                      <input type="radio" class="form-check-input mt-1 flex-shrink-0" name="bvTrafficLight" value="${df.level}" ${act ? "checked" : ""} required>
                      <div>
                        <div class="fw-bold small" style="color:${c.text};"><span style="width:9px;height:9px;border-radius:50%;background:${c.dot};display:inline-block;margin-right:4px;"></span>${esc(df.label)} — ${esc(df.shortTitle)}</div>
                        <div class="text-muted mt-1" style="font-size:.72rem;line-height:1.35;">${esc(df.description)}</div>
                      </div>
                    </div>
                  </label>
                </div>`;
              }).join("")}
            </div>
            <label class="form-label small mb-1" for="bvTLRemark">Status Remark <span class="text-muted">(optional — reason for marking Green / Yellow / Red)</span></label>
            <textarea id="bvTLRemark" class="form-control" rows="2" placeholder="Optional remark for the rating...">${esc(d.trafficLightRemark)}</textarea>
          </div>
        </div>

        <!-- Card 3: Feedback & Optional Follow-Up ATT -->
        <div class="emmis-card mb-3">
          <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-chat-left-quote text-primary me-1"></i>3. Feedback &amp; New Follow-Up Action</h2></div>
          <div class="p-3">
            <div class="row g-3 mb-3">
              <div class="col-md-6">
                <label class="form-label fw-semibold small" for="bvFeedbackCrc">Feedback to CRCC (${esc(visit.officerName)}) <span class="text-danger">*</span></label>
                <textarea id="bvFeedbackCrc" class="form-control" rows="3" required placeholder="Constructive mentoring feedback visible to the CRCC...">${esc(d.feedbackToCrc)}</textarea>
              </div>
              <div class="col-md-6">
                <label class="form-label fw-semibold small" for="bvOverallFb">Overall Survey / School Feedback <span class="text-danger">*</span></label>
                <textarea id="bvOverallFb" class="form-control" rows="3" required placeholder="Overall findings from your surprise visit...">${esc(d.overallFeedback)}</textarea>
              </div>
            </div>
            <div class="form-check border rounded-2 p-2 ps-5 bg-light">
              <input class="form-check-input" type="checkbox" id="bvCreateAtt" ${d.createAtt ? "checked" : ""}>
              <label class="form-check-label small fw-semibold" for="bvCreateAtt">Also create a new Follow-Up Action (ATT) from this Surprise Visit</label>
              <div id="bvAttBox" class="mt-2 ${d.createAtt ? "" : "d-none"}">
                <input type="text" class="form-control form-control-sm mb-2" id="bvAttIssue" value="${esc(d.attIssue)}" placeholder="Issue description for ATT...">
                <div class="row g-2">
                  <div class="col-md-7">
                    <select id="bvAttRole" class="form-select form-select-sm" aria-label="Responsible role">
                      ${(DATA.RESPONSIBLE_ROLES || []).map((r) => `<option value="${r.key}" ${d.attRole === r.key ? "selected" : ""}>${esc(r.label)}</option>`).join("")}
                    </select>
                  </div>
                  <div class="col-md-5">
                    <input type="date" class="form-control form-control-sm" id="bvAttDue" value="${esc(d.attDue)}">
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="survey-sticky-footer d-flex flex-wrap justify-content-between align-items-center gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnBvCancelBottom"><i class="bi bi-arrow-left me-1"></i>Back</button>
            <button type="submit" class="btn btn-sm btn-success"><i class="bi bi-check2-circle me-1"></i>Save Validation &amp; Feedback</button>
          </div>
        </div>
      </form>`}`;

    byId("btnBvPageBackList").onclick = () => navigate("validations");
    byId("btnBvViewCrcSurvey").onclick = () => { state.activeVisitId = visit.id; state.activeWizardStep = 0; navigate("survey"); };

    if (d.step === 1) {
      byId("bvVisitSelect").onchange = (e) => {
        d.selectedVisitId = e.target.value;
        d.trafficLight = getVisit(d.selectedVisitId)?.trafficLight || "yellow";
        renderBlockValidationPage(root);
      };
      const updateGps = () => {
        const mock = byId("bvMockGps").checked;
        const dist = Number(byId("bvDistSlider").value);
        const stBox = byId("bvGpsStatus");
        byId("bvDistVal").textContent = school.hasGIS ? `${dist} m` : "No Pin";
        if (mock) { stBox.className = "alert alert-danger py-2 px-3 small mb-3"; stBox.textContent = "Blocked: Fake location detected."; }
        else if (!school.hasGIS) { stBox.className = "alert alert-warning py-2 px-3 small mb-3"; stBox.textContent = "Location pin missing — current coordinates will be logged."; }
        else if (dist > radius) { stBox.className = "alert alert-danger py-2 px-3 small mb-3"; stBox.textContent = `Too far (${dist}m > ${radius}m allowed).`; }
        else { stBox.className = "alert alert-success py-2 px-3 small mb-3"; stBox.textContent = `Verified inside school premises (${dist}m). Ready to proceed.`; }
      };
      byId("bvDistSlider").oninput = updateGps;
      byId("bvMockGps").onchange = updateGps;
      updateGps();
      byId("btnBvPageCheckIn").onclick = () => {
        if (byId("bvMockGps").checked) { showToast("Blocked: Fake location detected.", "danger"); return; }
        const dist = Number(byId("bvDistSlider").value);
        if (school.hasGIS && dist > radius) { showToast("Too far from school campus to check in.", "danger"); return; }
        d.checkInInfo = {
          distM: school.hasGIS ? dist : 0,
          lat: school.lat ? +(school.lat + 0.0001).toFixed(4) : 27.3380,
          lng: school.lng ? +(school.lng + 0.0001).toFixed(4) : 88.6130,
          time: nowLabel()
        };
        d.step = 2;
        renderBlockValidationPage(root);
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    } else {
      const syncDraft = () => {
        d.verdict = byId("bvVerdictSel").value;
        d.trafficLightRemark = byId("bvTLRemark").value;
        d.feedbackToCrc = byId("bvFeedbackCrc").value;
        d.overallFeedback = byId("bvOverallFb").value;
        d.createAtt = byId("bvCreateAtt").checked;
        d.attIssue = byId("bvAttIssue")?.value || "";
        d.attRole = byId("bvAttRole")?.value || "school";
        d.attDue = byId("bvAttDue")?.value || addDays(TODAY, 14);
      };
      byId("btnBvChangeSchool").onclick = () => { d.step = 1; renderBlockValidationPage(root); };
      byId("btnBvCancelBottom").onclick = () => { d.step = 1; renderBlockValidationPage(root); };
      byId("bvVerdictSel").onchange = syncDraft;
      byId("bvTLRemark").oninput = syncDraft;
      byId("bvFeedbackCrc").oninput = syncDraft;
      byId("bvOverallFb").oninput = syncDraft;
      byId("bvCreateAtt").onchange = (e) => { syncDraft(); byId("bvAttBox").classList.toggle("d-none", !e.target.checked); };
      root.querySelectorAll('input[name="bvTrafficLight"]').forEach((r) => {
        r.onchange = () => {
          d.trafficLight = r.value;
          root.querySelectorAll("[data-bv-tl-card]").forEach((card) => {
            const lv = card.dataset.bvTlCard;
            const c = colorMap[lv];
            const sel = lv === r.value;
            card.style.borderColor = sel ? c.border : "#d5dde8";
            card.style.borderWidth = sel ? "2px" : "1px";
            card.style.background = sel ? c.bg : "#fff";
          });
        };
      });
      root.querySelectorAll("[data-bv-act-verify]").forEach((btn) => {
        btn.onclick = () => {
          syncDraft();
          const it = state.atts.find((x) => x.id === btn.dataset.bvActVerify);
          if (!it) return;
          it.status = "Closed";
          it.blockVerified = true;
          it.blockVerifiedDate = TODAY;
          it.crcVerified = true;
          it.reopenRemark = "";
          saveState();
          showToast(`${it.id} verified by Block Officer.`, "success");
          renderBlockValidationPage(root);
        };
      });
      root.querySelectorAll("[data-bv-act-reopen]").forEach((btn) => {
        btn.onclick = () => {
          syncDraft();
          const it = state.atts.find((x) => x.id === btn.dataset.bvActReopen);
          if (!it) return;
          const rem = window.prompt(`Enter remark for keeping open / re-opening ${it.id}:`, it.reopenRemark || "");
          if (rem === null || !rem.trim()) { if (rem !== null) showToast("Remark required to re-open.", "warning"); return; }
          it.status = it.dueDate < TODAY ? "Overdue (ANTR)" : "Pending";
          it.blockVerified = false;
          it.crcVerified = false;
          it.reopenRemark = rem.trim();
          saveState();
          showToast(`${it.id} re-opened with remark.`, "warning");
          renderBlockValidationPage(root);
        };
      });

      byId("bvPageForm").onsubmit = (e) => {
        e.preventDefault();
        syncDraft();
        const bvId = "BV-2627-" + Math.floor(100 + Math.random() * 899);
        state.blockValidations.unshift({
          id: bvId,
          session: state.selectedYear,
          crcVisitId: visit.id,
          schoolCode: school.code,
          blockId: school.blockId,
          officerName: state.session.displayName,
          visitDate: TODAY,
          checkInTime: d.checkInInfo.time,
          checkInLat: d.checkInInfo.lat,
          checkInLng: d.checkInInfo.lng,
          checkInDistanceM: d.checkInInfo.distM,
          crcOfficerName: visit.officerName,
          crcTrafficLight: visit.trafficLight || "yellow",
          validationStatus: d.verdict,
          trafficLight: d.trafficLight,
          trafficLightRemark: d.trafficLightRemark.trim(),
          feedbackToCrc: d.feedbackToCrc.trim(),
          overallFeedback: d.overallFeedback.trim(),
          createdAt: nowLabel()
        });
        if (d.createAtt) {
          const issueTxt = d.attIssue.trim() || d.overallFeedback.trim();
          state.atts.unshift({
            id: "ATT-2627-" + Math.floor(400 + Math.random() * 599),
            session: state.selectedYear,
            visitId: visit.id,
            schoolCode: school.code,
            category: "Block Surprise Visit",
            severity: d.trafficLight === "red" ? "Red" : d.trafficLight === "yellow" ? "Yellow" : "Green",
            type: "Ground Finding",
            issue: `[Block Validation ${bvId}] ${issueTxt}`,
            recommendedAction: d.feedbackToCrc.trim() || "Address findings verified during Block surprise visit.",
            ownerRole: d.attRole,
            owner: formatOwnerLabelForRole(d.attRole, school),
            dueDate: d.attDue || addDays(TODAY, 14),
            status: "Pending",
            atrRemarks: "",
            escalated: d.trafficLight === "red",
            isMismatch: false
          });
        }
        state._bvDraft = null;
        logAudit(`Block validated ${visit.id} (${school.name}) — ${d.verdict}, ${d.trafficLight.toUpperCase()}`);
        saveState();
        showToast(`Surprise visit & validation saved (${bvId}). Feedback is now visible to CRCC.`, "success");
        navigate("validations");
      };
    }
  }

  // --------------------------------------------------------------------------
  // CONSOLIDATED REPORT (Whole Session / Specific Month / Custom Month Range)
  // --------------------------------------------------------------------------
  function getSessionMonths(yearId = state.selectedYear) {
    const yr = DATA.ACADEMIC_YEARS.find((y) => y.id === yearId) || DATA.ACADEMIC_YEARS[0];
    const out = [];
    let [y, m] = yr.start.slice(0, 7).split("-").map(Number);
    const endYM = yr.end.slice(0, 7);
    while (`${y}-${String(m).padStart(2, "0")}` <= endYM && out.length < 15) {
      const ym = `${y}-${String(m).padStart(2, "0")}`;
      out.push({ ym, label: formatMonthLabel(ym) });
      m++; if (m > 12) { m = 1; y++; }
    }
    return out;
  }

  function buildConsolidatedData(periodMode, singleMonth, fromMonth, toMonth) {
    const schools = scopedSchools();
    const visits = scopedVisits().filter((v) => {
      const vm = String(v.scheduledDate).slice(0, 7);
      if (periodMode === "month") return vm === singleMonth;
      if (periodMode === "range") {
        if (fromMonth && vm < fromMonth) return false;
        if (toMonth && vm > toMonth) return false;
        return true;
      }
      return true;
    }).sort((a, b) => String(a.scheduledDate).localeCompare(String(b.scheduledDate)));

    const submitted = visits.filter((v) => v.status === "Submitted");

    // Pick ONLY the latest submitted survey per school inside the selected period;
    // if Block validated that latest submitted survey, Block's rating & remark get priority!
    const latestPerSchool = [];
    const latestMap = new Map();
    schools.forEach((s) => {
      const schoolSubs = submitted
        .filter((v) => v.schoolCode === s.code)
        .sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));
      const latest = schoolSubs[0] || null;
      if (latest) {
        const eff = getEffectiveVisitRating(latest);
        const rec = { school: s, visit: latest, eff, visitsCount: visits.filter((v) => v.schoolCode === s.code).length, submittedCount: schoolSubs.length };
        latestPerSchool.push(rec);
        latestMap.set(s.code, rec);
      } else {
        latestMap.set(s.code, null);
      }
    });

    const green = latestPerSchool.filter((r) => r.eff.level === "green").length;
    const yellow = latestPerSchool.filter((r) => r.eff.level === "yellow").length;
    const red = latestPerSchool.filter((r) => r.eff.level === "red").length;
    const notVisitedCount = schools.length - latestPerSchool.length;
    const validatedCount = latestPerSchool.filter((r) => r.eff.source === "block").length;

    const visitIds = new Set(visits.map((v) => v.id));
    const validations = scopedBlockValidations().filter((bv) => {
      const bm = String(bv.visitDate).slice(0, 7);
      if (periodMode === "month") return bm === singleMonth;
      if (periodMode === "range") {
        if (fromMonth && bm < fromMonth) return false;
        if (toMonth && bm > toMonth) return false;
        return true;
      }
      return true;
    });

    const atts = scopedATTs().filter((a) => !a.visitId || visitIds.has(a.visitId) || periodMode === "year");

    const periodLabel = periodMode === "month"
      ? formatMonthLabel(singleMonth)
      : periodMode === "range"
        ? `${formatMonthLabel(fromMonth)} to ${formatMonthLabel(toMonth)}`
        : `Whole Academic Session (${state.selectedYear})`;

    // Build hierarchy summary rows depending on role (counts based on latest submitted survey per school + Block priority!)
    const role = state.session?.role || "crc";
    let groupTitle = "Cluster";
    let groups = [];
    if (role === "hq") {
      groupTitle = "District → Block → Cluster";
      DATA.CRCS.forEach((c) => {
        const d = getDistrict(c.districtId)?.name || "";
        const b = getBlock(c.blockId)?.name || "";
        groups.push({ label: `${d} / ${b} / ${c.name}`, crcc: c.crcc, schoolCodes: new Set(schools.filter((s) => s.crcCode === c.code).map((s) => s.code)) });
      });
    } else if (role === "district") {
      groupTitle = "Block → Cluster";
      DATA.CRCS.filter((c) => c.districtId === Number(state.session.districtId)).forEach((c) => {
        const b = getBlock(c.blockId)?.name || "";
        groups.push({ label: `${b} / ${c.name}`, crcc: c.crcc, schoolCodes: new Set(schools.filter((s) => s.crcCode === c.code).map((s) => s.code)) });
      });
    } else if (role === "block") {
      groupTitle = "Cluster";
      DATA.CRCS.filter((c) => c.blockId === Number(state.session.blockId)).forEach((c) => {
        groups.push({ label: c.name, crcc: c.crcc, schoolCodes: new Set(schools.filter((s) => s.crcCode === c.code).map((s) => s.code)) });
      });
    } else {
      groupTitle = "School Category";
      ["PS", "JHS", "SS", "SSS"].forEach((cat) => {
        groups.push({ label: `${cat} Schools`, crcc: state.session.displayName, schoolCodes: new Set(schools.filter((s) => s.category === cat).map((s) => s.code)) });
      });
    }

    const hierarchyRows = groups.map((g) => {
      const gv = visits.filter((v) => g.schoolCodes.has(v.schoolCode));
      const gLatest = latestPerSchool.filter((r) => g.schoolCodes.has(r.school.code));
      return {
        label: g.label,
        crcc: g.crcc,
        totalSchools: g.schoolCodes.size,
        totalVisits: gv.length,
        schoolsCovered: gLatest.length,
        notVisited: g.schoolCodes.size - gLatest.length,
        green: gLatest.filter((r) => r.eff.level === "green").length,
        yellow: gLatest.filter((r) => r.eff.level === "yellow").length,
        red: gLatest.filter((r) => r.eff.level === "red").length,
        validated: gLatest.filter((r) => r.eff.source === "block").length
      };
    });

    return { role, schools, visits, submitted, latestPerSchool, latestMap, notVisitedCount, validatedCount, green, yellow, red, validations, atts, periodLabel, groupTitle, hierarchyRows };
  }

  function openConsolidatedReportModal() {
    const months = getSessionMonths();
    const role = state.session?.role || "crc";
    const scopeTitle = role === "hq" ? "State Consolidated Report" : role === "district" ? `${getDistrict(state.session.districtId)?.name} District Consolidated Report` : role === "block" ? `${getBlock(state.session.blockId)?.name} Block Consolidated Report` : "Cluster Consolidated Report";

    byId("consolidatedReportModalLabel").innerHTML = `<i class="bi bi-file-earmark-bar-graph me-1"></i> ${esc(scopeTitle)}`;
    byId("consolidatedReportBody").innerHTML = `
      <div class="text-muted mb-3">Generate a print-ready or downloadable consolidated summary covering <strong>${esc(state.session.scopeLabel)}</strong> for Academic Year <strong>${esc(state.selectedYear)}</strong>.</div>
      <div class="mb-3">
        <label class="form-label fw-semibold small d-block">Select Reporting Period</label>
        <div class="btn-group w-100 flex-wrap" role="group" aria-label="Consolidated report period">
          <input type="radio" class="btn-check" name="consolMode" id="cmYear" value="year" checked>
          <label class="btn btn-outline-primary btn-sm" for="cmYear">Whole Academic Session</label>
          <input type="radio" class="btn-check" name="consolMode" id="cmMonth" value="month">
          <label class="btn btn-outline-primary btn-sm" for="cmMonth">Specific Month</label>
          <input type="radio" class="btn-check" name="consolMode" id="cmRange" value="range">
          <label class="btn btn-outline-primary btn-sm" for="cmRange">Custom Month Range</label>
        </div>
      </div>
      <div id="cmMonthBox" class="row g-2 mb-3 d-none">
        <div class="col-md-6">
          <label class="form-label small mb-1" for="cmSingleMonth">Month</label>
          <select id="cmSingleMonth" class="form-select form-select-sm">${months.map((m) => `<option value="${m.ym}" ${m.ym === state.selectedMonth ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select>
        </div>
      </div>
      <div id="cmRangeBox" class="row g-2 mb-3 d-none">
        <div class="col-6">
          <label class="form-label small mb-1" for="cmFromMonth">From Month</label>
          <select id="cmFromMonth" class="form-select form-select-sm">${months.map((m, i) => `<option value="${m.ym}" ${i === 0 ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select>
        </div>
        <div class="col-6">
          <label class="form-label small mb-1" for="cmToMonth">To Month</label>
          <select id="cmToMonth" class="form-select form-select-sm">${months.map((m) => `<option value="${m.ym}" ${m.ym === state.selectedMonth ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select>
        </div>
      </div>
      <div id="cmPreviewStats" class="p-3 bg-light border rounded-2"></div>`;

    const getSelection = () => {
      const mode = document.querySelector('input[name="consolMode"]:checked')?.value || "year";
      const single = byId("cmSingleMonth").value;
      const fromM = byId("cmFromMonth").value;
      const toM = byId("cmToMonth").value;
      return { mode, single, fromM, toM };
    };

    const refreshPreview = () => {
      const { mode, single, fromM, toM } = getSelection();
      byId("cmMonthBox").classList.toggle("d-none", mode !== "month");
      byId("cmRangeBox").classList.toggle("d-none", mode !== "range");
      const d = buildConsolidatedData(mode, single, fromM, toM);
      byId("cmPreviewStats").innerHTML = `
        <div class="fw-semibold text-dark mb-2"><i class="bi bi-calendar-range me-1 text-primary"></i>${esc(d.periodLabel)}</div>
        <div class="row g-2 text-center">
          <div class="col-4 col-md-2"><div class="p-2 bg-white border rounded-1"><div class="fw-bold fs-5">${d.schools.length}</div><div class="text-muted" style="font-size:.68rem;">Schools</div></div></div>
          <div class="col-4 col-md-2"><div class="p-2 bg-white border rounded-1"><div class="fw-bold fs-5 text-primary">${d.latestPerSchool.length}</div><div class="text-muted" style="font-size:.68rem;">Covered</div></div></div>
          <div class="col-4 col-md-2"><div class="p-2 bg-white border rounded-1"><div class="fw-bold fs-5 text-success">${d.green}</div><div class="text-muted" style="font-size:.68rem;">Green</div></div></div>
          <div class="col-4 col-md-2"><div class="p-2 bg-white border rounded-1"><div class="fw-bold fs-5 text-warning">${d.yellow}</div><div class="text-muted" style="font-size:.68rem;">Yellow</div></div></div>
          <div class="col-4 col-md-2"><div class="p-2 bg-white border rounded-1"><div class="fw-bold fs-5 text-danger">${d.red}</div><div class="text-muted" style="font-size:.68rem;">Red</div></div></div>
          <div class="col-4 col-md-2"><div class="p-2 bg-white border rounded-1"><div class="fw-bold fs-5 text-info">${d.validatedCount}</div><div class="text-muted" style="font-size:.68rem;">Block Validated</div></div></div>
        </div>
        <div class="text-muted mt-2" style="font-size:.73rem;">Uses each school's <strong>latest submitted survey</strong> in the selected period. Where a Block Officer validated a school (optional random check), the <strong>Block-validated rating &amp; remark take priority</strong>.</div>`;
    };

    byId("consolidatedReportBody").querySelectorAll("input, select").forEach((el) => { el.onchange = refreshPreview; });
    refreshPreview();

    const modal = bootstrap.Modal.getOrCreateInstance(byId("consolidatedReportModal"));
    byId("btnConsolPrint").onclick = () => {
      const { mode, single, fromM, toM } = getSelection();
      if (mode === "range" && fromM > toM) { showToast("From Month cannot be after To Month.", "danger"); return; }
      modal.hide();
      printConsolidatedReport(buildConsolidatedData(mode, single, fromM, toM), scopeTitle);
    };
    byId("btnConsolDownload").onclick = () => {
      const { mode, single, fromM, toM } = getSelection();
      if (mode === "range" && fromM > toM) { showToast("From Month cannot be after To Month.", "danger"); return; }
      exportConsolidatedReport(buildConsolidatedData(mode, single, fromM, toM), scopeTitle);
    };
    modal.show();
  }

  function printConsolidatedReport(d, scopeTitle) {
    const html = `
      <div class="pf-page">
        <div class="pf-title-center">Education Department · Government of Sikkim</div>
        <div class="pf-subtitle-center">${esc(scopeTitle)}</div>
        <div class="pf-kv" style="margin-bottom:6pt;font-size:8.5pt;">
          <div><strong>Scope:</strong> ${esc(state.session.scopeLabel)}</div>
          <div><strong>Reporting Period:</strong> ${esc(d.periodLabel)}</div>
          <div><strong>Generated By:</strong> ${esc(state.session.displayName)} (${esc(DATA.ROLE_LABELS[d.role])})</div>
          <div><strong>Generated On:</strong> ${esc(nowLabel())}</div>
        </div>
        <div class="pf-kpi-grid">
          <div class="pf-kpi-box"><div class="pf-kpi-num">${d.schools.length}</div><div class="pf-kpi-lbl">Total Schools</div></div>
          <div class="pf-kpi-box"><div class="pf-kpi-num">${d.latestPerSchool.length} / ${d.schools.length}</div><div class="pf-kpi-lbl">Covered Schools</div></div>
          <div class="pf-kpi-box"><div class="pf-kpi-num">${d.green}</div><div class="pf-kpi-lbl">Green</div></div>
          <div class="pf-kpi-box"><div class="pf-kpi-num">${d.yellow}</div><div class="pf-kpi-lbl">Yellow</div></div>
          <div class="pf-kpi-box"><div class="pf-kpi-num">${d.red}</div><div class="pf-kpi-lbl">Red</div></div>
        </div>
        <div class="pf-note-muted" style="margin-bottom:6pt;">Status Basis: Each school's latest submitted survey in the selected period. If validated by a Block Officer (optional random check), Block-validated status &amp; remark take priority over CRCC rating.</div>

        <div class="pf-sec-head">1. ${esc(d.groupTitle)}-Wise Consolidated Summary</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th>${esc(d.groupTitle)}</th><th>Officer</th><th>Schools</th><th>Covered</th><th>Not Visited</th><th>Green</th><th>Yellow</th><th>Red</th><th>Block Validated</th></tr></thead>
          <tbody>
            ${d.hierarchyRows.map((r) => `<tr>
              <td><strong>${esc(r.label)}</strong></td><td>${esc(r.crcc)}</td>
              <td style="text-align:center;">${r.totalSchools}</td><td style="text-align:center;">${r.schoolsCovered}</td>
              <td style="text-align:center;">${r.notVisited}</td><td style="text-align:center;">${r.green}</td>
              <td style="text-align:center;">${r.yellow}</td><td style="text-align:center;">${r.red}</td>
              <td style="text-align:center;">${r.validated}</td>
            </tr>`).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">2. School-Wise Latest Submitted Survey (${d.latestPerSchool.length} Covered · ${d.notVisitedCount} Not Visited)</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th>School (Cat.)</th><th>Latest Survey Date</th><th>Officer</th><th>Effective Rating</th><th>Source</th><th>CRCC / Block Remarks</th></tr></thead>
          <tbody>
            ${d.schools.map((s) => {
              const rec = d.latestMap.get(s.code);
              if (!rec) {
                return `<tr><td><strong>${esc(s.name)}</strong> (${esc(s.category)})</td><td style="text-align:center;">—</td><td>—</td><td>Not Visited</td><td>—</td><td>—</td></tr>`;
              }
              const { visit: v, eff } = rec;
              const bv = eff.validation;
              return `<tr>
                <td><strong>${esc(s.name)}</strong> (${esc(s.category)})</td>
                <td style="white-space:nowrap;">${esc(fmtDate(v.scheduledDate))}</td>
                <td>${esc(v.officerName)}</td>
                <td><strong>${eff.level ? esc(eff.level.toUpperCase()) : "—"}</strong>${bv && eff.crcLevel && eff.crcLevel !== eff.level ? `<br><span style="font-size:6.8pt;color:#555;">(CRCC: ${esc(eff.crcLevel.toUpperCase())})</span>` : ""}</td>
                <td>${eff.source === "block" ? `<strong>Block Validated</strong><br><span style="font-size:6.8pt;">${esc(bv.validationStatus)}</span>` : "CRCC Survey"}</td>
                <td>${esc(eff.remark || "—")}${bv && bv.feedbackToCrc ? `<br><em>CRCC Feedback: ${esc(bv.feedbackToCrc)}</em>` : ""}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">3. Follow-Up Actions Summary (ATT / ATR / ANTR)</div>
        <div class="pf-line-field">
          Total: <strong>${d.atts.length}</strong> &nbsp;|&nbsp;
          Overdue (ANTR): <strong>${d.atts.filter((a) => a.status === "Overdue (ANTR)").length}</strong> &nbsp;|&nbsp;
          EMMIS Mismatches Open: <strong>${d.atts.filter((a) => a.isMismatch && a.status !== "Closed").length}</strong> &nbsp;|&nbsp;
          Closed: <strong>${d.atts.filter((a) => a.status === "Closed").length}</strong>
        </div>

        <div class="pf-sig-row">
          <div><div class="pf-sig-line">Prepared By (${esc(DATA.ROLE_LABELS[d.role])})</div><div>${esc(state.session.displayName)}</div></div>
          <div><div class="pf-sig-line">Reviewed By (Block / BRC)</div></div>
          <div><div class="pf-sig-line">Verified By (CEO / District)</div></div>
        </div>
      </div>`;
    const host = byId("printFormHost");
    host.innerHTML = html;
    document.body.classList.add("printing-official-form");
    const cleanup = () => {
      document.body.classList.remove("printing-official-form");
      host.innerHTML = "";
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => window.print(), 100);
  }

  function exportConsolidatedReport(d, scopeTitle) {
    const safeName = `${scopeTitle}_${d.periodLabel}`.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
    const surveyHeaders = ["Sl.", "District", "Block", "Cluster", "School", "UDISE", "Category", "Latest Survey ID", "Latest Survey Date", "CRCC Officer", "Effective Status (Priority)", "Status Source", "Effective Remark", "CRCC Original Rating", "Block Validated", "Block Verdict", "Block Feedback to CRCC"];
    const surveyRows = d.schools.map((s, i) => {
      const rec = d.latestMap.get(s.code);
      if (!rec) {
        return [
          i + 1, getDistrict(s.districtId)?.name || "", getBlock(s.blockId)?.name || "", getCRC(s.crcCode)?.name || "",
          s.name, s.udise, s.category, "—", "—", "—", "NOT VISITED", "—", "", "—", "No", "—", ""
        ];
      }
      const { visit: v, eff } = rec;
      const bv = eff.validation;
      return [
        i + 1, getDistrict(s.districtId)?.name || "", getBlock(s.blockId)?.name || "", getCRC(s.crcCode)?.name || "",
        s.name, s.udise, s.category, v.id, fmtDate(v.scheduledDate), v.officerName,
        eff.level ? eff.level.toUpperCase() : "—",
        eff.source === "block" ? "Block Validated (Priority)" : "CRCC Survey",
        eff.remark || "",
        eff.crcLevel ? eff.crcLevel.toUpperCase() : "—",
        bv ? "Yes" : "No", bv ? bv.validationStatus : "Not Validated", bv ? bv.feedbackToCrc : ""
      ];
    });

    if (surveyRows.length <= CSV_EXPORT_THRESHOLD && window.XLSX && window.XLSX.utils) {
      const wb = window.XLSX.utils.book_new();
      const wsSum = window.XLSX.utils.aoa_to_sheet([
        [scopeTitle],
        ["Scope", state.session.scopeLabel],
        ["Period", d.periodLabel],
        ["Status Rule", "Latest submitted survey per school; Block validation takes priority when present"],
        ["Generated By", `${state.session.displayName} (${DATA.ROLE_LABELS[d.role]})`],
        ["Generated On", nowLabel()],
        [],
        ["Total Schools", d.schools.length],
        ["Schools Covered (Latest Submitted)", d.latestPerSchool.length],
        ["Not Visited", d.notVisitedCount],
        ["Green", d.green],
        ["Yellow", d.yellow],
        ["Red", d.red],
        ["Block Validated (Optional Random Check)", d.validatedCount],
        ["Open Actions", d.atts.filter((a) => a.status !== "Closed").length]
      ]);
      window.XLSX.utils.book_append_sheet(wb, wsSum, "Summary");

      const wsHier = window.XLSX.utils.aoa_to_sheet([
        [d.groupTitle, "Officer", "Total Schools", "Covered", "Not Visited", "Green", "Yellow", "Red", "Block Validated"],
        ...d.hierarchyRows.map((r) => [r.label, r.crcc, r.totalSchools, r.schoolsCovered, r.notVisited, r.green, r.yellow, r.red, r.validated])
      ]);
      window.XLSX.utils.book_append_sheet(wb, wsHier, "Hierarchy Summary");

      const wsSurveys = window.XLSX.utils.aoa_to_sheet([surveyHeaders, ...surveyRows]);
      window.XLSX.utils.book_append_sheet(wb, wsSurveys, "School Status (Latest)");

      const wsAtt = window.XLSX.utils.aoa_to_sheet([
        ["ATT ID", "School", "Type", "Severity", "Issue", "Owner", "Due Date", "Status", "ATR Remarks"],
        ...d.atts.map((a) => [a.id, getSchool(a.schoolCode)?.name || a.schoolCode, a.type, a.severity, a.issue, a.owner, fmtDate(a.dueDate), a.status, a.atrRemarks || ""])
      ]);
      window.XLSX.utils.book_append_sheet(wb, wsAtt, "Actions");

      window.XLSX.writeFile(wb, `${safeName}.xlsx`);
      showToast(`Downloaded consolidated Excel report (${safeName}.xlsx).`, "success");
      return;
    }

    const csvEsc = (val) => { const s = String(val ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [surveyHeaders, ...surveyRows].map((r) => r.map(csvEsc).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast(`Downloaded consolidated CSV report (${safeName}.csv).`, "success");
  }

  function renderConfig(root) {
    const editable = can("config", "edit") && !isArchiveYear();
    root.innerHTML = `
      <div class="mb-3"><h1 class="h4 fw-bold mb-0">Global Settings</h1>${emmisBreadcrumb("Global Settings")}</div>
      <div class="row g-3">
        <div class="col-lg-6"><form class="emmis-card p-3 p-md-4 h-100" id="configForm">
          <h2 class="h6 fw-bold mb-3">Monthly Monitoring Rules</h2>
          <div class="row g-3">
            <div class="col-6"><label class="form-label small" for="cfgSess">Current Academic Year</label><input id="cfgSess" class="form-control" value="${esc(state.config.academicSession)}" ${editable ? "" : "disabled"}></div>
            <div class="col-6"><label class="form-label small" for="cfgRadius">Allowed Distance (m)</label><input id="cfgRadius" type="number" min="50" max="1000" step="10" class="form-control" value="${state.config.gpsRadiusM}" ${editable ? "" : "disabled"}></div>
            <div class="col-6"><label class="form-label small" for="cfgPsJhs">PS + JHS Target / Week</label><input id="cfgPsJhs" type="number" min="1" max="10" class="form-control" value="${state.config.psJhsPerWeek}" ${editable ? "" : "disabled"}></div>
            <div class="col-6"><label class="form-label small" for="cfgSsSss">SS + SSS Target / Week</label><input id="cfgSsSss" type="number" min="1" max="10" class="form-control" value="${state.config.ssSssPerWeek}" ${editable ? "" : "disabled"}></div>
            <div class="col-6"><label class="form-label small" for="cfgStart">Session Start Date</label><input id="cfgStart" type="date" class="form-control" value="${state.config.startDate}" ${editable ? "" : "disabled"}></div>
            <div class="col-6"><label class="form-label small" for="cfgEnd">Session End Date</label><input id="cfgEnd" type="date" class="form-control" value="${state.config.endDate}" ${editable ? "" : "disabled"}></div>
          </div>
          <div class="alert alert-light border small mt-3 mb-0">Rule: A cluster covers all its member schools within a month (maximum <strong>1 visit per school per month</strong>).</div>
          ${editable ? `<div class="mt-3"><button type="submit" class="btn btn-primary"><i class="bi bi-save me-1"></i> Save Settings</button></div>` : ""}
        </form></div>
        <div class="col-lg-6"><div class="emmis-card p-3 p-md-4 h-100">
          <h2 class="h6 fw-bold mb-3">Cluster Head Schools</h2>
          <div class="list-group list-group-flush small">${DATA.CRCS.slice(0, 6).map((c) => `<div class="list-group-item px-0 d-flex justify-content-between align-items-center gap-2"><div><div class="fw-semibold">${esc(c.name)}</div><div class="text-muted" style="font-size:.73rem;">${esc(getDistrict(c.districtId)?.name)} · ${esc(getBlock(c.blockId)?.name)}</div></div><span class="badge text-bg-light border text-dark">${c.totalCount} schools</span></div>`).join("")}</div>
        </div></div>
      </div>`;
    if (editable) byId("configForm").onsubmit = (e) => {
      e.preventDefault();
      state.config.academicSession = byId("cfgSess").value;
      state.config.gpsRadiusM = Number(byId("cfgRadius").value) || 200;
      state.config.psJhsPerWeek = Number(byId("cfgPsJhs").value) || 2;
      state.config.ssSssPerWeek = Number(byId("cfgSsSss").value) || 1;
      state.config.startDate = byId("cfgStart").value;
      state.config.endDate = byId("cfgEnd").value;
      saveState(); showToast("Settings saved.", "success");
    };
  }

  function renderFormBuilder(root) {
    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div><h1 class="h4 fw-bold mb-0">Form Builder</h1><div class="text-muted small">Add or turn questions on/off — updates the Survey form immediately.</div>${emmisBreadcrumb("Form Builder")}</div>
        <button class="btn btn-success btn-sm" data-bs-toggle="modal" data-bs-target="#addFieldModal"><i class="bi bi-plus-circle me-1"></i> Add Question</button>
      </div>
      <div class="emmis-card"><div class="emmis-card-header"><h2 class="h6 fw-bold mb-0">Additional Questions</h2></div>
        <div class="p-3">${state.dynamicFields.map((f) => `<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-2 px-3 mb-2 border rounded-3 ${f.active ? "bg-white" : "bg-light opacity-75"}">
          <div class="min-w-0"><div class="small fw-semibold">${esc(f.label)}</div><div class="text-muted" style="font-size:.73rem;">${esc(f.section)} ${f.required ? "· Required" : ""} ${f.photoRequired ? "· Photo Required" : ""}</div></div>
          <div class="form-check form-switch mb-0"><input class="form-check-input" type="checkbox" ${f.active ? "checked" : ""} data-toggle-df="${f.id}"></div>
        </div>`).join("")}</div>
      </div>`;
    root.querySelectorAll("[data-toggle-df]").forEach((cb) => cb.onchange = () => { const f = state.dynamicFields.find((x) => x.id === cb.dataset.toggleDf); f.active = cb.checked; saveState(); renderFormBuilder(root); });
  }

  function renderPermissions(root) {
    const roles = Object.keys(DATA.ROLE_LABELS);
    root.innerHTML = `
      <div class="mb-3"><h1 class="h4 fw-bold mb-0">Permission Matrix</h1>${emmisBreadcrumb("Permission Matrix")}</div>
      <div class="emmis-card"><div tabindex="0" role="region" aria-label="Permission matrix" class="table-wrapper">
        <table class="perm-table"><thead><tr><th>Feature</th>${roles.map((r) => `<th>${esc(DATA.ROLE_LABELS[r])}</th>`).join("")}</tr></thead>
          <tbody>${DATA.PERMISSION_MODULES.map((m) => `<tr><th>${esc(m.label)}</th>${roles.map((r) => `<td><input type="checkbox" class="form-check-input" ${(state.permissions[r]?.[m.key] || []).length > 0 ? "checked" : ""} ${r === "hq" && m.key === "permissions" ? "disabled" : ""} data-perm-role="${r}" data-perm-mod="${m.key}"></td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div></div>`;
    root.querySelectorAll("[data-perm-role]").forEach((cb) => cb.onchange = () => {
      state.permissions[cb.dataset.permRole][cb.dataset.permMod] = cb.checked ? ["view","create","edit","export","escalate","close","updateATR"] : [];
      saveState(); renderNav(); showToast("Permission updated.", "success");
    });
  }

  // --------------------------------------------------------------------------
  // MODALS
  // --------------------------------------------------------------------------
  function openCheckInModal(visitId) {
    const visit = getVisit(visitId), school = getSchool(visit.schoolCode), radius = state.config.gpsRadiusM;
    byId("checkInModalBody").innerHTML = `
      <div class="small mb-3"><div class="fw-semibold">${esc(school.name)}</div><div class="text-muted">${school.hasGIS ? `Allowed radius: <strong>${radius}m</strong>` : `<span class="text-danger fw-semibold">School location pin is missing.</span>`}</div></div>
      <div class="mb-3"><label for="ciDistSlider" class="form-label small d-flex justify-content-between"><span>Distance from School</span><strong id="ciDistVal">${school.hasGIS ? "45 m" : "No Pin"}</strong></label><input type="range" class="form-range" id="ciDistSlider" min="10" max="600" step="5" value="45" ${school.hasGIS ? "" : "disabled"}></div>
      <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="ciMockGps"><label class="form-check-label small" for="ciMockGps">Simulate fake location detected</label></div>
      <div id="ciStatusBox" class="alert alert-success py-2 px-3 small mb-0"></div>`;
    const updateStatus = () => {
      const box = byId("ciStatusBox"), mock = byId("ciMockGps").checked, dist = Number(byId("ciDistSlider").value);
      byId("ciDistVal").textContent = school.hasGIS ? `${dist} m` : "Missing Pin";
      if (mock) { box.className = "alert alert-danger py-2 px-3 small mb-0"; box.textContent = "Blocked: Fake location detected."; }
      else if (!school.hasGIS) { box.className = "alert alert-warning py-2 px-3 small mb-0"; box.textContent = "Current location will be saved for verification."; }
      else if (dist > radius) { box.className = "alert alert-danger py-2 px-3 small mb-0"; box.textContent = `Too far (${dist}m > ${radius}m).`; }
      else { box.className = "alert alert-success py-2 px-3 small mb-0"; box.textContent = `Inside school premises (${dist}m). Ready to check in.`; }
    };
    byId("ciDistSlider").oninput = updateStatus; byId("ciMockGps").onchange = updateStatus; updateStatus();
    byId("btnConfirmCheckIn").onclick = () => {
      if (byId("ciMockGps").checked) { showToast("Blocked: Fake location detected.", "danger"); return; }
      const dist = Number(byId("ciDistSlider").value);
      if (school.hasGIS && dist > radius) { showToast("Too far from school.", "danger"); return; }
      visit.checkedIn = true; visit.checkInDistanceM = school.hasGIS ? dist : 0;
      visit.checkInLat = school.lat ? +(school.lat + 0.0001).toFixed(4) : 27.3380;
      visit.checkInLng = school.lng ? +(school.lng + 0.0001).toFixed(4) : 88.6130;
      visit.checkInTime = nowLabel(); visit.status = "Draft (Checked-In)";
      logAudit(`Checked in at ${school.name}`); saveState(); bootstrap.Modal.getInstance(byId("checkInModal")).hide();
      showToast(`Checked in at ${school.name}.`, "success"); state.activeVisitId = visit.id; renderView();
    };
    new bootstrap.Modal(byId("checkInModal")).show();
  }

  function buildGeoTaggedPhotoDataUrl({ school, category, caption, lat, lng, distM, acc, capturedAt, accentColor }) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");

    // Clean simulated camera scene backdrop tailored to category
    const grad = ctx.createLinearGradient(0, 0, 0, 400);
    grad.addColorStop(0, "#1d3557");
    grad.addColorStop(0.55, accentColor || "#346cb0");
    grad.addColorStop(1, "#1e293b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 400);

    // Subtle viewfinder grid / depth lines
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    for (let x = 80; x < 640; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 300); ctx.stroke(); }
    for (let y = 75; y < 300; y += 75) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(640, y); ctx.stroke(); }

    // Center school/evidence visual marker
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.arc(320, 145, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px 'Fira Sans', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(category.length > 34 ? category.slice(0, 34) + "…" : category, 320, 144);
    ctx.font = "14px 'Fira Sans', Arial, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.fillText(caption ? (caption.length > 48 ? caption.slice(0, 48) + "…" : caption) : "On-site photo captured via live camera", 320, 170);

    // Top-right GPS Verified pill
    ctx.fillStyle = "rgba(20,122,63,0.92)";
    ctx.fillRect(458, 16, 166, 28);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px 'Fira Sans', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ GPS GEO-TAGGED", 541, 34);

    // Authentic bottom geo-tag watermark bar burned directly into image
    ctx.fillStyle = "rgba(10, 16, 28, 0.86)";
    ctx.fillRect(0, 290, 640, 110);
    ctx.fillStyle = "#6bbd19";
    ctx.fillRect(0, 290, 6, 110);

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px 'Fira Sans', Arial, sans-serif";
    ctx.fillText(`${school.name}  (UDISE: ${school.udise})`, 18, 314);

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 13px 'Fira Sans', Arial, sans-serif";
    ctx.fillText(`Category: ${category}`, 18, 336);

    ctx.fillStyle = "#d1fae5";
    ctx.font = "12.5px monospace";
    ctx.fillText(`LAT ${lat}   LNG ${lng}   Accuracy: ${acc}   Dist: ${distM}m`, 18, 359);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px 'Fira Sans', Arial, sans-serif";
    ctx.fillText(`Captured: ${capturedAt}   |   EMMIS School Monitoring`, 18, 382);

    return canvas.toDataURL("image/jpeg", 0.78);
  }

  function openCameraModal(visit, preselectCategory = "") {
    const school = getSchool(visit.schoolCode);
    if (!visit.checkedIn) {
      showToast("Please check in at the school first.", "warning");
      openCheckInModal(visit.id);
      return;
    }

    const sel = byId("camSectionSelect");
    // Add any custom photo-required Form Builder questions cleanly if not already listed
    const baseCats = [
      "Safe Drinking Water Facility",
      "Fire Extinguisher",
      "CWSN-Friendly Toilet & Ramps",
      "Sanitary Vending & Incinerator",
      "PM POSHAN Kitchen & Menu Board",
      "Mandatory Wall Displays",
      "Policy & Safety Drill",
      "Classroom Observation",
      "General Campus / Other"
    ];
    const extraCats = state.dynamicFields
      .filter((f) => f.active && f.photoRequired && !baseCats.includes(f.label))
      .map((f) => f.label);
    const allCats = [...baseCats, ...extraCats];
    if (preselectCategory && !allCats.includes(preselectCategory)) allCats.unshift(preselectCategory);

    sel.innerHTML = allCats.map((c) => `<option value="${esc(c)}" ${c === preselectCategory ? "selected" : ""}>${esc(c)}</option>`).join("");

    const captureTime = nowLabel();
    const acc = "±8 m";
    const distM = visit.checkInDistanceM ?? 45;
    byId("camCoordsText").textContent = `${visit.checkInLat}, ${visit.checkInLng} (${acc})`;
    byId("camTimeText").textContent = captureTime;
    byId("camDistBadge").textContent = `GPS ${distM}m FROM SCHOOL`;
    byId("camTargetLabel").textContent = `Point camera at: ${sel.value}`;
    byId("camCaptionInput").value = "";

    sel.onchange = () => { byId("camTargetLabel").textContent = `Point camera at: ${sel.value}`; };

    // Always reset to Capture Stage when modal opens
    const stageCap = byId("camStageCapture");
    const stagePrev = byId("camStagePreview");
    const btnShutter = byId("btnShutterCapture");
    const btnRetake = byId("btnCamRetake");
    const btnUpload = byId("btnCamConfirmUpload");
    const chkSafe = byId("chkChildSafe");
    if (chkSafe) {
      chkSafe.checked = false;
      chkSafe.onchange = () => { btnUpload.disabled = !chkSafe.checked; };
    }

    const showCaptureStage = () => {
      stageCap.classList.remove("d-none");
      stagePrev.classList.add("d-none");
      btnShutter.classList.remove("d-none");
      btnRetake.classList.add("d-none");
      btnUpload.classList.add("d-none");
      btnUpload.disabled = true;
      if (chkSafe) chkSafe.checked = false;
    };
    showCaptureStage();

    let pendingPhoto = null;

    btnShutter.onclick = () => {
      const category = sel.value;
      const caption = byId("camCaptionInput").value.trim() || category;
      const colors = ["#346cb0", "#00a28a", "#0179a8", "#5f4b8b", "#b42318"];
      const accentColor = colors[((visit.photos || []).length) % colors.length];
      const capturedAt = nowLabel();
      const dataUrl = buildGeoTaggedPhotoDataUrl({
        school, category, caption,
        lat: visit.checkInLat, lng: visit.checkInLng,
        distM, acc, capturedAt, accentColor
      });

      pendingPhoto = {
        id: "PH-" + Date.now(),
        section: category,
        caption,
        lat: visit.checkInLat,
        lng: visit.checkInLng,
        acc,
        distM,
        time: capturedAt,
        color: accentColor,
        dataUrl
      };

      byId("camPreviewImg").src = dataUrl;
      byId("camPrevCat").textContent = category;
      byId("camPrevAcc").textContent = `${acc} (${distM}m from school)`;
      byId("camPrevCoords").textContent = `${visit.checkInLat}, ${visit.checkInLng}`;
      byId("camPrevTime").textContent = capturedAt;
      byId("camPrevCaption").textContent = caption;

      stageCap.classList.add("d-none");
      stagePrev.classList.remove("d-none");
      btnShutter.classList.add("d-none");
      btnRetake.classList.remove("d-none");
      btnUpload.classList.remove("d-none");
      btnUpload.disabled = !(chkSafe && chkSafe.checked);
    };

    btnRetake.onclick = () => {
      pendingPhoto = null;
      showCaptureStage();
    };

    btnUpload.onclick = () => {
      if (!pendingPhoto) return;
      if (chkSafe && !chkSafe.checked) {
        showToast("Please confirm the child-safeguarding notice before uploading.", "warning");
        return;
      }
      pendingPhoto.childSafeConfirmed = true;
      visit.photos = visit.photos || [];
      visit.photos.push(pendingPhoto);
      logAudit(`Uploaded geo-tagged photo (${pendingPhoto.section}) for ${school.name}`);
      saveState();
      bootstrap.Modal.getInstance(byId("cameraModal")).hide();
      showToast(`Geo-tagged photo uploaded for ${pendingPhoto.section}.`, "success");
      pendingPhoto = null;
      renderSurvey(byId("viewRoot"));
    };

    new bootstrap.Modal(byId("cameraModal")).show();
  }

  function openAtrModal(attId) {
    const item = state.atts.find((x) => x.id === attId); state.selectedAtrId = attId;
    const canClose = can("att", "close");
    const statuses = canClose ? ["Pending", "In Progress", "Overdue (ANTR)", "Closed"] : ["Pending", "In Progress", "Overdue (ANTR)"];
    byId("atrModalBody").innerHTML = `<div class="small mb-2 p-2 rounded-3 bg-light border"><strong>${esc(item.id)}</strong> — ${esc(item.issue)}${item.isMismatch ? ` <span class="badge text-bg-warning ms-1">EMMIS Mismatch</span>` : ""}</div>
      ${item.reopenRemark ? `<div class="alert alert-danger py-1 px-2 small mb-2"><strong>Re-opened Remark:</strong> ${esc(item.reopenRemark)}</div>` : ""}
      <div class="mb-3"><label for="atrStatusSel" class="form-label small">Status</label><select id="atrStatusSel" class="form-select">${statuses.map((s) => `<option ${item.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
      <div class="form-text small">Schools can update &amp; mark resolved items Closed; CRCC/Block verify on re-visit (or re-open with remark).</div></div>
      <div class="mb-3"><label for="atrRemInput" class="form-label small">Action Taken Remarks</label><textarea id="atrRemInput" class="form-control" rows="3" required>${esc(item.atrRemarks || "")}</textarea></div>
      <div class="mb-1">
        <label for="atrProofFile" class="form-label small">Upload Proof Photo / Receipt <span class="text-muted">(optional — recommended when closing)</span></label>
        <input type="file" id="atrProofFile" class="form-control form-control-sm" accept="image/*,.pdf">
        <div id="atrProofPreview" class="mt-2">
          ${item.atrProofDataUrl ? `<div class="d-flex align-items-center gap-2"><img src="${item.atrProofDataUrl}" alt="ATR proof" style="width:72px;height:52px;object-fit:cover;border-radius:3px;border:1px solid #cbd5e1;"><span class="small text-success fw-semibold">${esc(item.atrProofName || "Proof attached")}</span></div>` : (item.atrProofName ? `<span class="small text-primary"><i class="bi bi-paperclip me-1"></i>${esc(item.atrProofName)}</span>` : "")}
        </div>
      </div>`;
    state._pendingAtrProof = null;
    byId("atrProofFile").onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = () => {
          state._pendingAtrProof = { name: file.name, dataUrl: reader.result };
          byId("atrProofPreview").innerHTML = `<div class="d-flex align-items-center gap-2"><img src="${reader.result}" alt="ATR proof preview" style="width:72px;height:52px;object-fit:cover;border-radius:3px;border:1px solid #cbd5e1;"><span class="small text-success fw-semibold">${esc(file.name)}</span></div>`;
        };
        reader.readAsDataURL(file);
      } else {
        state._pendingAtrProof = { name: file.name, dataUrl: "" };
        byId("atrProofPreview").innerHTML = `<span class="small text-primary"><i class="bi bi-paperclip me-1"></i>${esc(file.name)}</span>`;
      }
    };
    new bootstrap.Modal(byId("atrModal")).show();
  }

  function openAddAttModal() {
    byId("attSchool").innerHTML = scopedSchools().map((s) => `<option value="${s.code}">${esc(s.name)}</option>`).join("");
    new bootstrap.Modal(byId("addAttModal")).show();
  }

  // --------------------------------------------------------------------------
  // INIT
  // --------------------------------------------------------------------------
  function init() {
    if (IS_EMBEDDED) document.body.classList.add("is-embedded");
    populateYearDropdowns(); renderLoginRoleCards(); renderLoginScopeFields();

    byId("btnLogin").onclick = performLogin;
    const goSwitch = () => {
      state.session = null; saveState();
      if (IS_EMBEDDED) { byId("appShell").classList.add("d-none"); byId("loginView").classList.remove("d-none"); renderLoginRoleCards(); renderLoginScopeFields(); }
      else { state.previewDevice = "pc"; saveState(); applyHostPreview(); renderLoginRoleCards(); renderLoginScopeFields(); }
    };
    byId("btnSwitchUser").onclick = goSwitch;
    byId("btnLogout").onclick = goSwitch;
    byId("btnResetData").onclick = () => { localStorage.removeItem(STORAGE_KEY); state = defaultState(); goSwitch(); showToast("Sample data reset.", "info"); };

    byId("globalAcademicYear").onchange = (e) => {
      state.selectedYear = e.target.value;
      state.selectedMonth = defaultMonthForYear(state.selectedYear);
      state.selectedWeekStart = getMonday(`${state.selectedMonth}-01`);
      const firstV = scopedVisits()[0]; if (firstV) state.activeVisitId = firstV.id;
      saveState(); updateHeader(); renderNav(); renderView();
    };
    byId("btnBackToCurrentYear").onclick = () => {
      state.selectedYear = "2026-27"; state.selectedMonth = "2026-12"; state.selectedWeekStart = "2026-12-21";
      saveState(); updateHeader(); renderNav(); renderView();
    };

    document.querySelectorAll("[data-vp]").forEach((btn) => btn.onclick = () => switchPreview(btn.dataset.vp, state.previewOrientation));
    document.querySelectorAll("[data-host-device]").forEach((btn) => btn.onclick = () => { state = loadState(); state.previewDevice = btn.dataset.hostDevice; saveState(); applyHostPreview(); });
    document.querySelectorAll("[data-host-orient]").forEach((btn) => btn.onclick = () => { state = loadState(); state.previewOrientation = btn.dataset.hostOrient; saveState(); applyHostPreview(); });
    window.addEventListener("resize", fitPreviewFrame);
    window.addEventListener("message", (e) => {
      if (!IS_EMBEDDED && e.data?.type === "EMMIS_SET_PREVIEW") {
        state = loadState(); state.previewDevice = e.data.device; state.previewOrientation = e.data.orientation; saveState(); applyHostPreview();
      }
    });

    // Cluster Schedule Form (hard checks: 1 visit/school/month AND 1 visit/day/CRCC!)
    byId("clusterScheduleForm").onsubmit = (e) => {
      e.preventDefault();
      const scCode = byId("csSchool").value;
      const dateStr = byId("csDate").value;
      const ym = dateStr.slice(0, 7);
      if (!scCode) { showToast("All schools are already assigned for this month.", "warning"); return; }
      if (dateStr < TODAY) { showToast(`Cannot create a schedule for a past date (before ${fmtDate(TODAY)}).`, "danger"); return; }
      const dayDup = clusterVisitOnDate(dateStr);
      if (dayDup) {
        showToast(`Cannot schedule two visits on ${fmtDate(dateStr)} — already assigned to ${getSchool(dayDup.schoolCode)?.name}.`, "danger");
        return;
      }
      const existing = schoolVisitInMonth(scCode, ym);
      if (existing) {
        showToast(`Cannot assign again: ${getSchool(scCode)?.name} already has a visit on ${fmtDate(existing.scheduledDate)}.`, "danger");
        return;
      }
      const sc = getSchool(scCode);
      const id = "VIS-2627-C" + Math.floor(100 + Math.random() * 899);
      state.visits.unshift({
        id, schoolCode: scCode, visitNo: schoolStatsForYear(scCode).visitsCount + 1,
        session: state.selectedYear, scheduledDate: dateStr,
        officerName: state.session.displayName, officerRole: "crc",
        status: dateStr < TODAY ? "Overdue" : "Scheduled", visitType: "Regular Monitoring",
        notes: byId("csNotes").value.trim(), checkedIn: false, photos: [], answers: {}, customAnswers: {}
      });
      state.selectedMonth = ym;
      logAudit(`Scheduled ${sc.name} on ${dateStr}`);
      saveState(); e.target.reset(); bootstrap.Modal.getInstance(byId("clusterScheduleModal")).hide();
      showToast(`Visit scheduled for ${sc.name} on ${fmtDate(dateStr)}.`, "success"); renderView();
    };

    byId("atrForm").onsubmit = (e) => {
      e.preventDefault();
      const item = state.atts.find((x) => x.id === state.selectedAtrId);
      const newStatus = byId("atrStatusSel").value;
      item.status = newStatus;
      item.atrRemarks = byId("atrRemInput").value.trim();
      if (state._pendingAtrProof) {
        item.atrProofName = state._pendingAtrProof.name;
        item.atrProofDataUrl = state._pendingAtrProof.dataUrl;
        state._pendingAtrProof = null;
      }
      if (newStatus === "Closed" && state.session?.role === "school") {
        // School closed it — awaits CRCC/Block verification on next visit
        item.crcVerified = false;
        item.blockVerified = false;
      }
      logAudit(`Updated ${item.id} → ${item.status}`);
      saveState(); bootstrap.Modal.getInstance(byId("atrModal")).hide();
      showToast(newStatus === "Closed" && state.session?.role === "school" ? "Action marked Closed — CRCC will verify on next visit." : "Action updated.", "success");
      renderNav(); renderView();
    };

    byId("addAttForm").onsubmit = (e) => {
      e.preventDefault();
      const scCode = byId("attSchool").value;
      const sc = getSchool(scCode);
      const roleKey = byId("attOwnerRole").value || "school";
      const id = "ATT-2627-" + Math.floor(300 + Math.random() * 699);
      state.atts.unshift({
        id, session: state.selectedYear, visitId: state.activeVisitId || "", schoolCode: scCode,
        category: "Follow-Up", severity: byId("attSeverity").value, type: "Ground Finding",
        issue: byId("attIssue").value.trim(), recommendedAction: byId("attAction").value.trim(),
        ownerRole: roleKey, owner: formatOwnerLabelForRole(roleKey, sc),
        dueDate: byId("attDueDate").value, status: "Pending", atrRemarks: "", escalated: false, isMismatch: false
      });
      saveState(); e.target.reset(); bootstrap.Modal.getInstance(byId("addAttModal")).hide();
      showToast(`Action assigned to ${ownerRoleLabel(roleKey)} — visible on their Dashboard.`, "success");
      renderNav(); renderView();
    };

    byId("addFieldForm").onsubmit = (e) => {
      e.preventDefault();
      state.dynamicFields.push({ id: "cf_" + Date.now(), form: "School Monitoring", section: byId("dfSection").value, label: byId("dfLabel").value.trim(), type: byId("dfType").value, options: ["Yes","Partially","No","N/A"], required: byId("dfRequired").checked, photoRequired: byId("dfPhotoRequired").checked, active: true });
      saveState(); e.target.reset(); bootstrap.Modal.getInstance(byId("addFieldModal")).hide();
      showToast("Question added.", "success"); renderFormBuilder(byId("viewRoot"));
    };

    if (!IS_EMBEDDED && state.previewDevice !== "pc") applyHostPreview();
    else if (state.session) enterAppShell();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
