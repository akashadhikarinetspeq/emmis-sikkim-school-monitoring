/* ============================================================================
   EMMIS — School Academic & Administrative Monitoring
   SMF-inspired Cluster Hub: Monthly Cadence (PS+JHS 2/wk, SS+SSS 1/wk),
   1 visit per school per month, Month/Week Calendar Views, Conduct/Resume flow.
   ============================================================================ */

(function () {
  "use strict";

  const DATA = window.EMMIS_DATA;
  const STORAGE_KEY = "emmis_smm_prototype_v9";
  const URL_PARAMS = new URLSearchParams(window.location.search);
  const IS_EMBEDDED = URL_PARAMS.get("embedded") === "1";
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
      attFilter: { status: "all", type: "all" },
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
        if (parsed.permissions?.crc && (!parsed.permissions.crc.reports || parsed.permissions.crc.reports.length === 0)) {
          parsed.permissions.crc.reports = ["view", "export"];
        }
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

  const showHealth = () => state.session && state.session.role !== "crc";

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
    const latestWithTL = [...vs].filter((v) => v.trafficLight).sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)))[0];
    return {
      allVisits: vs,
      visitsCount: vs.length,
      submittedCount: submitted.length,
      ongoingVisit: ongoing || null,
      todayVisit: todayVisit || null,
      upcomingVisit: upcoming || null,
      trafficLight: latestWithTL ? latestWithTL.trafficLight : null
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

  function trafficBadge(level) {
    if (level === "green") return `<span class="tl-badge tl-green"><span class="tl-dot"></span>Green</span>`;
    if (level === "yellow") return `<span class="tl-badge tl-yellow"><span class="tl-dot"></span>Yellow</span>`;
    if (level === "red") return `<span class="tl-badge tl-red"><span class="tl-dot"></span>Red</span>`;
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
  function renderClusterSchoolsTableHtml(schoolsList) {
    const healthPopoverHtml = `
      <div class='small' style='line-height:1.45;min-width:210px;'>
        <div class='mb-1'><span style='color:#16a34a;font-weight:700;'>● Green:</span> Good practice, no critical/warning issues.</div>
        <div class='mb-1'><span style='color:#d97706;font-weight:700;'>● Yellow:</span> Improvement or EMMIS mismatch needed (e.g. CWSN toilet, fire drill, staff/extinguisher count, SDP).</div>
        <div class='mb-1'><span style='color:#dc2626;font-weight:700;'>● Red:</span> Critical issue (no drinking water, poor meal quality, or &gt;25% teacher shortage).</div>
        <div><span style='color:#6b7280;font-weight:700;'>● Not Visited:</span> No survey started/submitted yet.</div>
      </div>`.replace(/"/g, "&quot;");

    return `
      <div class="legend-strip" aria-label="Visit status color legend">
        <span><span class="legend-dot" style="background:#16a34a;"></span><strong>Submitted</strong> (View only)</span>
        <span><span class="legend-dot" style="background:#0284c7;"></span><strong>Ongoing</strong> (Resume)</span>
        <span><span class="legend-dot" style="background:#2563eb;"></span><strong>Today</strong> (Check in &amp; start)</span>
        <span><span class="legend-dot" style="background:#d97706;"></span><strong>Pending Submit</strong> (Date passed · Submit)</span>
        <span><span class="legend-dot" style="background:#dc2626;"></span><strong>Overdue</strong> (Check in / Resume)</span>
      </div>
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
                    UDISE ${esc(s.udise)}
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
                ${showHealth() ? `<td data-label="Health">${trafficBadge(st.trafficLight)}</td>` : ""}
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
                ${showHealth() ? `<td>${trafficBadge(v.trafficLight)}</td>` : ""}
                <td class="text-end">
                  <button type="button" class="btn btn-sm ${v.status === "Submitted" || isFuture ? "btn-outline-secondary" : "btn-outline-primary"}" data-hist-open="${v.id}">
                    ${v.status === "Submitted" ? "View" : isFuture ? "Upcoming" : v.checkedIn ? "Resume" : "Check In"}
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
    if (!iframe.getAttribute("src") || iframe.getAttribute("src") === "about:blank") iframe.setAttribute("src", "index.html?embedded=1");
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
    { id: "schools", label: "Cluster Schools", icon: "bi-buildings", perm: "schools", group: "Monitoring" },
    { id: "att", label: "Action Tracking (ATT/ATR)", icon: "bi-list-check", perm: "att", group: "Follow-Up & Reports" },
    { id: "reports", label: "Reports & Trends", icon: "bi-bar-chart-line", perm: "reports", group: "Follow-Up & Reports" },
    { id: "config", label: "Global Settings", icon: "bi-gear", perm: "config", group: "Administration" },
    { id: "formBuilder", label: "Form Builder", icon: "bi-ui-checks-grid", perm: "formBuilder", group: "Administration" },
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
  function renderDashboard(root) {
    const schools = scopedSchools();
    const visits = scopedVisits();
    const atts = scopedATTs();
    const role = state.session.role;
    const statsList = schools.map((s) => schoolStatsForYear(s.code));

    const psCount = schools.filter((s) => s.category === "PS").length;
    const jhsCount = schools.filter((s) => s.category === "JHS").length;
    const ssCount = schools.filter((s) => s.category === "SS").length;
    const sssCount = schools.filter((s) => s.category === "SSS").length;

    const green = statsList.filter((x) => x.trafficLight === "green").length;
    const yellow = statsList.filter((x) => x.trafficLight === "yellow").length;
    const red = statsList.filter((x) => x.trafficLight === "red").length;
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
      </div>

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
        ${showHealth()
          ? `<div class="col-6 col-xl-3">
              <button type="button" class="kpi-tile kpi-red" id="kpiCriticalSchools">
                <div><div class="kpi-label">Critical (Red) Schools</div><div class="kpi-value">${red}</div><div class="kpi-sub">${yellow} Yellow · ${green} Green</div><span class="kpi-link-hint">View red schools <i class="bi bi-arrow-right-short"></i></span></div>
                <span class="kpi-icon" style="background:var(--tl-red-bg);color:var(--tl-red);"><i class="bi bi-stoplights"></i></span>
              </button>
            </div>`
          : `<div class="col-6 col-xl-3">
              <button type="button" class="kpi-tile kpi-info" id="kpiUpcomingVisits">
                <div><div class="kpi-label">Upcoming Scheduled</div><div class="kpi-value">${visits.filter((v) => v.status === "Scheduled" && v.scheduledDate > TODAY).length}</div><div class="kpi-sub">${visits.filter((v) => v.status === "Pending Submit").length} pending submit</div><span class="kpi-link-hint">View upcoming <i class="bi bi-arrow-right-short"></i></span></div>
                <span class="kpi-icon" style="background:#e6f5fa;color:var(--emmis-info);"><i class="bi bi-calendar-event"></i></span>
              </button>
            </div>`}
        <div class="col-6 col-xl-3">
          <button type="button" class="kpi-tile kpi-yellow" id="kpiOverdueActions">
            <div><div class="kpi-label">Overdue Actions (Session)</div><div class="kpi-value">${overdueATTs}</div><div class="kpi-sub">${atts.filter((a) => a.status !== "Closed").length} open</div><span class="kpi-link-hint">View overdue <i class="bi bi-arrow-right-short"></i></span></div>
            <span class="kpi-icon" style="background:var(--tl-yellow-bg);color:var(--tl-yellow);"><i class="bi bi-bell-fill"></i></span>
          </button>
        </div>
      </div>

      ${role === "crc" ? `
      <!-- Cluster Member Schools Hub (Quick Conduct / Resume / Upcoming / View Reports!) -->
      <div class="emmis-card mb-3">
        <div class="emmis-card-header">
          <h2 class="h6 fw-bold mb-0"><i class="bi bi-buildings me-1 text-primary"></i>My Cluster Schools (${schools.length})</h2>
          <button class="btn btn-sm btn-outline-primary" data-go="visits"><i class="bi bi-calendar3 me-1"></i> Open Calendar</button>
        </div>
        ${renderClusterSchoolsTableHtml(schools)}
      </div>` : `
      <div class="row g-3 mb-3">
        <div class="col-lg-5"><div class="emmis-card h-100">
          <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-stoplights me-1 text-primary"></i>School Status (${esc(state.selectedYear)})</h2></div>
          <div class="p-3"><div class="chart-box"><canvas id="chartTraffic"></canvas></div>
            <div class="d-flex flex-wrap justify-content-center gap-2 mt-2 small">
              <span class="tl-badge tl-green"><span class="tl-dot"></span>Green (${green})</span>
              <span class="tl-badge tl-yellow"><span class="tl-dot"></span>Yellow (${yellow})</span>
              <span class="tl-badge tl-red"><span class="tl-dot"></span>Red (${red})</span>
            </div>
          </div>
        </div></div>
        <div class="col-lg-7"><div class="emmis-card h-100">
          <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-bar-chart-fill me-1 text-primary"></i>${role === "hq" ? "District-Wise" : "School-Wise"} Visits</h2></div>
          <div class="p-3"><div class="chart-box"><canvas id="chartProgress"></canvas></div></div>
        </div></div>
      </div>
      <div class="emmis-card">
        <div class="emmis-card-header"><h2 class="h6 fw-bold mb-0"><i class="bi bi-buildings me-1 text-primary"></i>Schools Overview</h2><button class="btn btn-sm btn-outline-primary" data-go="schools">View All</button></div>
        ${renderClusterSchoolsTableHtml(schools.slice(0, 6))}
      </div>`}`;

    root.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => navigate(b.dataset.go));
    bindSchoolTableActions(root);

    const viewAllPending = byId("btnViewAllPending");
    if (viewAllPending) viewAllPending.onclick = () => {
      state.visitFilter = { status: "all", search: "", scope: "year", category: "all" };
      navigate("visitRecords");
    };

    // Clickable KPI card drill-downs → go to clean Visit Records / Schools / ATT pages!
    const kSchools = byId("kpiTotalSchools");
    if (kSchools) kSchools.onclick = () => {
      state.schoolFilter = { mgmt: "all", category: "all", search: "", traffic: "all" };
      navigate("schools");
    };
    const kComp = byId("kpiCompletedVisits");
    if (kComp) kComp.onclick = () => {
      state.visitFilter = { status: "Submitted", search: "", scope: "year", category: "all" };
      navigate("visitRecords");
    };
    const kUp = byId("kpiUpcomingVisits");
    if (kUp) kUp.onclick = () => {
      state.visitFilter = { status: "Upcoming", search: "", scope: "year", category: "all" };
      navigate("visitRecords");
    };
    const kRed = byId("kpiCriticalSchools");
    if (kRed) kRed.onclick = () => {
      state.schoolFilter = { mgmt: "all", category: "all", search: "", traffic: "red" };
      navigate("schools");
    };
    const kOver = byId("kpiOverdueActions");
    if (kOver) kOver.onclick = () => {
      state.attFilter = { status: "Overdue (ANTR)", type: "all" };
      navigate("att");
    };

    if (role !== "crc" && window.Chart) {
      charts.push(new Chart(byId("chartTraffic"), {
        type: "doughnut",
        data: { labels: ["Green", "Yellow", "Red"], datasets: [{ data: [green, yellow, red], backgroundColor: ["#16a34a", "#f5b82e", "#dc2626"], borderWidth: 2, borderColor: "#fff" }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: "64%", plugins: { legend: { display: false } } }
      }));
      let labels = [], subArr = [], pendArr = [];
      if (role === "hq") {
        labels = DATA.DISTRICTS.map((d) => d.name);
        subArr = DATA.DISTRICTS.map((d) => visits.filter((v) => getSchool(v.schoolCode)?.districtId === d.id && v.status === "Submitted").length);
        pendArr = DATA.DISTRICTS.map((d) => visits.filter((v) => getSchool(v.schoolCode)?.districtId === d.id && v.status !== "Submitted").length);
      } else {
        const subset = schools.slice(0, 6);
        labels = subset.map((s) => s.name.length > 18 ? s.name.slice(0, 18) + "…" : s.name);
        subArr = subset.map((s) => schoolStatsForYear(s.code).submittedCount);
        pendArr = subset.map((s) => schoolStatsForYear(s.code).visitsCount - schoolStatsForYear(s.code).submittedCount);
      }
      charts.push(new Chart(byId("chartProgress"), {
        type: "bar",
        data: { labels, datasets: [{ label: "Completed", data: subArr, backgroundColor: "#00a28a", borderRadius: 6 }, { label: "Scheduled / Ongoing", data: pendArr, backgroundColor: "#f7c46c", borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }, plugins: { legend: { position: "bottom" } } }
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

        <div class="legend-strip" aria-label="Schedule status legend">
          <span><span class="legend-dot" style="background:#16a34a;"></span>Submitted</span>
          <span><span class="legend-dot" style="background:#0284c7;"></span>Ongoing</span>
          <span><span class="legend-dot" style="background:#d97706;"></span>Pending Submit</span>
          <span><span class="legend-dot" style="background:#346cb0;"></span>Upcoming / Today</span>
          <span><span class="legend-dot" style="background:#dc2626;"></span>Overdue</span>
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
    const vf = state.visitFilter || (state.visitFilter = { status: "all", search: "", scope: "year", category: "all" });
    if (!vf.category) vf.category = "all";

    const baseVisits = vf.scope === "month"
      ? scopedVisits().filter((v) => String(v.scheduledDate).slice(0, 7) === state.selectedMonth)
      : scopedVisits();

    const visits = baseVisits
      .filter((v) => {
        const sc = getSchool(v.schoolCode);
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
          <div class="col-md-4"><label class="form-label small mb-1" for="vrSearch">Search School</label><input id="vrSearch" type="search" class="form-control" value="${esc(vf.search || "")}" placeholder="Search school name..."></div>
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

      <div class="emmis-card"><div tabindex="0" role="region" aria-label="Visit records" class="table-wrapper stack-on-mobile">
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
                <td data-label="Status">${visitStatusBadge(v.status)}${showHealth() ? ` ${trafficBadge(v.trafficLight)}` : ""}</td>
                <td data-label="Action"><div class="d-flex gap-1 justify-content-end flex-wrap">
                  ${(v.status.startsWith("Draft") || v.status === "Pending Submit") && !isArchiveYear() ? `<button class="btn btn-sm btn-info text-white" data-vr-open="${v.id}">${v.status === "Pending Submit" ? "Submit" : "Resume"}</button>`
                    : isToday && !isArchiveYear() ? `<button class="btn btn-sm btn-success" data-vr-open="${v.id}">Check In &amp; Start</button>`
                    : isFuture ? `<button class="btn btn-sm btn-outline-secondary" data-vr-open="${v.id}">View</button>`
                    : `<button class="btn btn-sm btn-outline-primary" data-vr-open="${v.id}">${v.status === "Submitted" ? "View" : "Check In"}</button>`}
                  ${canDeleteVisit(v, canSched) ? `<button class="btn btn-sm btn-outline-danger" data-vr-del="${v.id}" title="Delete unchecked-in schedule" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
                </div></td>
              </tr>`;
            }).join("") || `<tr><td colspan="6" class="text-center text-muted py-4">No visits match your filters.</td></tr>`}
          </tbody>
        </table>
      </div></div>`;

    byId("vrSearch").oninput = (e) => { const pos = e.target.selectionStart; vf.search = e.target.value; renderVisitRecords(root); const inp = byId("vrSearch"); inp.focus(); inp.setSelectionRange(pos, pos); };
    byId("vrScope").onchange = (e) => { vf.scope = e.target.value; saveState(); renderVisitRecords(root); };
    byId("vrStatus").onchange = (e) => { vf.status = e.target.value; saveState(); renderVisitRecords(root); };
    byId("vrCat").onchange = (e) => { vf.category = e.target.value; saveState(); renderVisitRecords(root); };
    root.querySelectorAll("[data-vr-open]").forEach((b) => b.onclick = () => { state.activeVisitId = b.dataset.vrOpen; state.activeWizardStep = 0; navigate("survey"); });
    root.querySelectorAll("[data-vr-del]").forEach((b) => b.onclick = () => deleteScheduleVisit(b.dataset.vrDel, () => renderVisitRecords(root)));
  }

  function renderMonthCalendarHtml(ym, monthVisits, canSched) {
    const [year, month] = ym.split("-").map(Number);
    const first = new Date(year, month - 1, 1);
    const startOffset = first.getDay() === 0 ? 6 : first.getDay() - 1; // Monday start
    const daysInMonth = new Date(year, month, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const dows = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
    const selDate = state.selectedCalDate || (ym === TODAY.slice(0, 7) ? TODAY : `${ym}-01`);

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
      const cls = ["cal-cell", isToday ? "cal-today" : "", isPast ? "cal-past" : "", isSelected ? "cal-selected" : ""].filter(Boolean).join(" ");

      cells += `<div class="${cls}" data-select-day="${dateStr}">
        <div class="cal-day-num">
          <span>${dayNum}${isToday ? ' <span class="badge text-bg-primary ms-1 cal-today-badge-desk" style="font-size:.58rem;">Today</span>' : ""}</span>
          ${canSched && !isPast && dayEvents.length === 0 ? `<button type="button" class="cal-add-btn" data-add-date="${dateStr}" title="Schedule visit on ${fmtDate(dateStr)}" aria-label="Schedule visit on ${fmtDate(dateStr)}"><i class="bi bi-plus-circle"></i></button>` : ""}
        </div>
        ${dayEvents.map((v) => {
          const sc = getSchool(v.schoolCode);
          return `<div class="cal-ev-wrap">
            <button type="button" class="cal-event ${visitEventClass(v)}" data-open-ev="${v.id}" title="${esc(sc?.name)} (${esc(sc?.category)}) — ${esc(v.status)}">
              ${esc(sc?.category)}: ${esc(sc?.name || v.schoolCode)}
            </button>
            ${canDeleteVisit(v, canSched) ? `<button type="button" class="cal-ev-del" data-cal-del="${v.id}" title="Delete unchecked-in schedule" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
          </div>`;
        }).join("")}
        ${dayEvents.length ? `<div class="cal-mob-dots">${dayEvents.map((v) => `<span class="cal-mob-dot ${visitEventClass(v)}" title="${esc(v.status)}"></span>`).join("")}</div>` : ""}
      </div>`;
    }

    // Mobile selected-day detail agenda below grid (zero horizontal scroll!)
    const selEvents = monthVisits.filter((v) => v.scheduledDate === selDate);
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
        ${selEvents.length ? selEvents.map((v) => {
          const sc = getSchool(v.schoolCode);
          const isFuture = v.scheduledDate > TODAY && v.status === "Scheduled";
          const actionLbl = v.status === "Submitted" ? "View" : isFuture ? "View" : v.checkedIn ? "Resume" : "Check In";
          const actionCls = v.status === "Submitted" || isFuture ? "btn-outline-secondary" : "btn-primary";
          return `<div class="d-flex justify-content-between align-items-center gap-2 p-2 rounded-3 bg-white border">
            <div class="min-w-0">
              <div class="fw-semibold small text-dark">${esc(sc?.name || v.schoolCode)}</div>
              <div class="mt-1 d-flex flex-wrap align-items-center gap-1">
                <span class="badge text-bg-light border text-dark" style="font-size:.66rem;">${esc(sc?.category || "")}</span>
                ${visitStatusBadge(v.status)}
              </div>
            </div>
            <div class="d-flex gap-1 flex-shrink-0">
              <button type="button" class="btn btn-sm ${actionCls}" data-open-ev="${v.id}" style="min-block-size:34px;">${actionLbl}</button>
              ${canDeleteVisit(v, canSched) ? `<button type="button" class="btn btn-sm btn-outline-danger" data-cal-del="${v.id}" style="min-block-size:34px;" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
            </div>
          </div>`;
        }).join("") : `<div class="small text-muted">${selIsPast ? "No visit scheduled on this past date. New schedules cannot be created for past dates." : "No visit scheduled for this date."}</div>`}
      </div>`;

    return `<div class="cal-grid-month">${cells}</div>${mobileDetailHtml}`;
  }

  function renderWeekCalendarHtml(weekStart, allYearVisits, canSched) {
    let cols = "";
    for (let i = 0; i < 7; i++) {
      const dateStr = addDays(weekStart, i);
      const isToday = dateStr === TODAY;
      const isPast = dateStr < TODAY;
      const dObj = new Date(dateStr + "T00:00:00");
      const dayName = dObj.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
      const evs = allYearVisits.filter((v) => v.scheduledDate === dateStr);
      cols += `<div class="week-col ${isToday ? "cal-today" : ""} ${isPast ? "cal-past" : ""}">
        <div class="d-flex justify-content-between align-items-center border-bottom pb-1 mb-1">
          <strong class="small">${esc(dayName)}${isToday ? ' <span class="badge text-bg-primary ms-1" style="font-size:.58rem;">Today</span>' : ""}</strong>
          ${canSched && !isPast && evs.length === 0 ? `<button type="button" class="cal-add-btn" data-add-date="${dateStr}" title="Schedule visit on ${fmtDate(dateStr)}" aria-label="Schedule visit on ${fmtDate(dateStr)}"><i class="bi bi-plus-circle"></i></button>` : ""}
        </div>
        ${evs.map((v) => {
          const sc = getSchool(v.schoolCode);
          return `<div class="cal-ev-wrap">
            <button type="button" class="cal-event ${visitEventClass(v)}" style="white-space:normal;" data-open-ev="${v.id}">
              <div class="fw-bold">${esc(sc?.name || v.schoolCode)}</div>
              <div class="fw-normal opacity-75">${esc(sc?.category)} · ${esc(v.status)}</div>
            </button>
            ${canDeleteVisit(v, canSched) ? `<button type="button" class="cal-ev-del" data-cal-del="${v.id}" title="Delete unchecked-in schedule" aria-label="Delete schedule"><i class="bi bi-trash"></i></button>` : ""}
          </div>`;
        }).join("") || `<div class="small text-muted opacity-50 mt-1">${isPast ? "No visits" : "No visits scheduled"}</div>`}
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
  // SURVEY WIZARD (8 Steps: Classroom Observation right before Final Submit)
  // --------------------------------------------------------------------------
  const WIZARD_STEPS = [
    { id: "prep", label: "1. Pre-Visit & Check-In" },
    { id: "staff", label: "2. Staff & Enrolment (Sec 1–6)" },
    { id: "poshan", label: "3. PM POSHAN & EMMIS (Sec 7–8)" },
    { id: "infra", label: "4. Infra & Safety (Sec 9)" },
    { id: "policy", label: "5. Displays & Policy (Sec 10–20)" },
    { id: "teachers", label: "6. Teachers & HoI (Sec 21–22)" },
    { id: "obs", label: "7. Classroom Observation" },
    { id: "summary", label: "8. Notes, Photos & Submit" }
  ];

  function isFilled(v) {
    return v !== undefined && v !== null && String(v).trim() !== "";
  }

  function getStepCompletionStatus(stepIdx, visit) {
    const a = visit.answers || {};
    const statusFromKeys = (allKeys, reqKeys = []) => {
      const filledCount = allKeys.filter((k) => isFilled(a[k])).length;
      if (filledCount === 0) return "empty";
      if (filledCount >= allKeys.length) return "done";
      if (reqKeys.length > 0 && reqKeys.every((k) => isFilled(a[k]))) return "req-done";
      return "partial";
    };
    switch (stepIdx) {
      case 0: return visit.checkedIn ? "done" : "empty";
      case 1: return statusFromKeys(
        ["teachersActual", "nonTeachingActual", "enrollmentActual", "attendanceActual", "teacherGuardian", "smcRte"],
        ["teachersActual"]
      );
      case 2: return statusFromKeys(
        ["kitchenShed", "mealAsMenu", "mealQuality", "tithiBhojCount", "emmisAttTally", "emmisStaffUpgraded"],
        []
      );
      case 3: return statusFromKeys(
        ["fireExtinguishersActual", "drinkingWaterActual", "cwsnToiletActual", "computersActual", "sanitaryMachine", "firstAid"],
        ["fireExtinguishersActual", "drinkingWaterActual"]
      );
      case 4: return statusFromKeys(
        ["wallLOChart", "wallEmergencyPlan", "wallManoDarpan", "tofeiFollowed", "pocsoAwareness", "fireDrillDone", "cpd50Hours", "sdpPrepared", "vidyanjaliUploaded"],
        []
      );
      case 5: return statusFromKeys(
        ["teachersLessonPlans", "teachersInService", "teacherInnovative", "flnActivities", "hoiAcademic", "hoiManpower", "hoiTeacher", "hoiStudents", "hoiInfra"],
        []
      );
      case 6: return statusFromKeys(
        ["teacherName", "subject", "obsClass", "topic", "lessonPlan", "loAligned", "intro", "clarity", "subjectCmd", "questioning", "interaction", "participation", "teachingAid", "timeMgmt", "diffInstr", "autonomy", "assessment", "obsStrength", "obsWeakness", "obsSuggestions"],
        ["teacherName", "subject"]
      );
      case 7: {
        const hasPhoto = (visit.photos || []).length > 0;
        const hasNote = isFilled(a.hoiRemarks);
        if (visit.status === "Submitted" || (hasPhoto && hasNote)) return "done";
        if (hasPhoto) return "req-done";
        if (hasNote) return "partial";
        return "empty";
      }
      default: return "empty";
    }
  }

  function stepPillIcon(comp) {
    if (comp === "done") return `<i class="bi bi-check-circle-fill"></i>`;
    if (comp === "req-done") return `<i class="bi bi-info-circle-fill"></i>`;
    if (comp === "partial") return `<i class="bi bi-dash-circle-fill"></i>`;
    return ``;
  }

  const OBS_SUB_META = [
    { key: "A", label: "A. Basic Information" },
    { key: "B", label: "B. Pre-Class Preparation" },
    { key: "C", label: "C. Classroom Pedagogy" },
    { key: "D", label: "D. Post Classroom Discussion" }
  ];

  function getObsSubCompletionStatus(subKey, visit) {
    const a = visit.answers || {};
    const statusFromKeys = (allKeys, reqKeys = []) => {
      const filledCount = allKeys.filter((k) => isFilled(a[k])).length;
      if (filledCount === 0) return "empty";
      if (filledCount >= allKeys.length) return "done";
      if (reqKeys.length > 0 && reqKeys.every((k) => isFilled(a[k]))) return "req-done";
      return "partial";
    };
    if (subKey === "A") return statusFromKeys(["obsClass", "obsDuration", "teacherName", "teacherDesignation", "subject", "topic"], ["teacherName", "subject"]);
    if (subKey === "B") return statusFromKeys(["obsStudentsCount", "obsSubPeriods", "obsWorkload", "obsDiary", "obsPrePrepInput", "lessonPlan", "loAligned", "obsContentPrep", "obsReadiness", "obsPreObsInput"], []);
    if (subKey === "C") return statusFromKeys(["intro", "clarity", "subjectCmd", "questioning", "interaction", "participation", "teachingAid", "timeMgmt", "diffInstr", "autonomy", "assessment"], []);
    if (subKey === "D") return statusFromKeys(["obsStrength", "obsWeakness", "obsSuggestions"], []);
    return "empty";
  }

  function renderSurvey(root) {
    const allowed = scopedVisits();
    let visit = getVisit(state.activeVisitId);
    if (!visit || !allowed.some((x) => x.id === visit.id)) {
      visit = allowed.find((v) => v.status.startsWith("Draft")) || allowed[0];
      if (visit) state.activeVisitId = visit.id;
    }
    if (!visit) { root.innerHTML = `<div class="emmis-card p-4 text-center text-muted">No visits available for ${esc(state.selectedYear)}.</div>`; return; }

    // Preserve horizontal scroll position of step pills across re-renders
    const prevStrip = root.querySelector(".step-tracker");
    const savedPillScroll = prevStrip ? prevStrip.scrollLeft : (state.wizardPillScrollLeft || 0);
    state.wizardPillScrollLeft = savedPillScroll;

    const school = getSchool(visit.schoolCode);
    const a = visit.answers || (visit.answers = {});
    const isSubmitted = visit.status === "Submitted";
    const isFutureVisit = visit.scheduledDate > TODAY && visit.status === "Scheduled";
    const readOnly = isSubmitted || isFutureVisit || isArchiveYear() || (!can("visits", "edit") && !can("visits", "create"));
    const tlLive = computeTrafficLight(visit, school);
    const pendingItems = getSubmitBlockers(visit);
    const isFirstStep = state.activeWizardStep === 0;
    const isLastStep = state.activeWizardStep === WIZARD_STEPS.length - 1;
    const nextLabel = (readOnly || isFirstStep) ? "Next" : "Save &amp; Next";

    const showCheckInGate = !visit.checkedIn && !readOnly;

    root.innerHTML = `
      ${isFutureVisit ? `<div class="alert alert-info py-2 px-3 small mb-3"><i class="bi bi-calendar-event me-1"></i><strong>Upcoming Visit (${esc(fmtDate(visit.scheduledDate))}):</strong> Surveys can only be conducted on or after the scheduled date (till today: ${esc(fmtDate(TODAY))}).</div>` : ""}
      ${readOnly && !isFutureVisit ? `<div class="alert alert-secondary py-2 px-3 small mb-3 d-flex align-items-center gap-2 no-print"><i class="bi bi-eye-fill"></i><strong>View-Only Mode:</strong> This visit record cannot be edited.</div>` : ""}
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
        <div class="p-3 p-md-4">${renderWizardStepContent(0, visit, school, a, readOnly, tlLive, pendingItems)}</div>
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
          const comp = getStepCompletionStatus(idx, visit);
          const isActive = idx === state.activeWizardStep;
          return `<button type="button" class="step-pill ${comp} ${isActive ? "active" : ""}" data-step="${idx}" ${isActive ? 'aria-current="step"' : ""}>${stepPillIcon(comp)}<span>${esc(st.label)}</span></button>`;
        }).join("")}
      </nav>

      <div class="emmis-card mb-3">
        <div class="p-3 p-md-4">${renderWizardStepContent(state.activeWizardStep, visit, school, a, readOnly, tlLive, pendingItems)}</div>
        <div class="survey-sticky-footer d-flex flex-wrap justify-content-between align-items-center gap-2 no-print">
          <div class="small text-muted">${readOnly ? "" : "Draft saved automatically"}</div>
          <div class="d-flex flex-wrap gap-2">
            ${!isFirstStep ? `<button type="button" class="btn btn-sm btn-outline-secondary" id="btnPrevStep"><i class="bi bi-arrow-left me-1"></i> Previous</button>` : ""}
            ${!readOnly ? `<button type="button" class="btn btn-sm btn-outline-success" id="btnOpenCamFromWizard"><i class="bi bi-camera me-1"></i> Photo</button>` : ""}
            ${!isLastStep
              ? `<button type="button" class="btn btn-sm btn-primary" id="btnNextStep">${nextLabel} <i class="bi bi-arrow-right ms-1"></i></button>`
              : (!readOnly ? `<button type="button" class="btn btn-sm btn-success" id="btnSubmitSurvey"><i class="bi bi-send-check me-1"></i> Submit Report</button>` : "")}
          </div>
        </div>
      </div>`}`;

    // Restore horizontal scroll position on step-tracker pill bar (keep it still until user scrolls!)
    const strip = byId("wizardStepStrip");
    if (strip) {
      strip.scrollLeft = savedPillScroll;
      strip.addEventListener("scroll", () => { state.wizardPillScrollLeft = strip.scrollLeft; }, { passive: true });
    }
    const obsStrip = byId("obsSubStrip");
    if (obsStrip) {
      obsStrip.scrollLeft = state.obsSubScrollLeft || 0;
      obsStrip.addEventListener("scroll", () => { state.obsSubScrollLeft = obsStrip.scrollLeft; }, { passive: true });
    }

    byId("btnPrintFilled").onclick = () => printOfficialForm(visit, school, "filled");
    byId("btnPrintBlank").onclick = () => printOfficialForm(visit, school, "blank");

    byId("surveyVisitPicker").onchange = (e) => { state.activeVisitId = e.target.value; state.activeWizardStep = 0; state.wizardPillScrollLeft = 0; renderSurvey(root); };
    root.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => { state.activeWizardStep = Number(b.dataset.step); renderSurvey(root); });
    root.querySelectorAll("[data-obs-sub]").forEach((b) => b.onclick = () => { state.activeObsSub = b.dataset.obsSub; renderSurvey(root); });
    root.querySelectorAll("[data-jump-step]").forEach((b) => b.onclick = () => { state.activeWizardStep = Number(b.dataset.jumpStep); renderSurvey(root); window.scrollTo({ top: 0, behavior: "smooth" }); });
    const prevBtn = byId("btnPrevStep"); if (prevBtn) prevBtn.onclick = () => { if (state.activeWizardStep > 0) { state.activeWizardStep--; renderSurvey(root); } };
    const nextBtn = byId("btnNextStep"); if (nextBtn) nextBtn.onclick = () => { state.activeWizardStep++; saveState(); renderSurvey(root); };
    const camBtn = byId("btnOpenCamFromWizard"); if (camBtn) camBtn.onclick = () => openCameraModal(visit);
    const subBtn = byId("btnSubmitSurvey"); if (subBtn) subBtn.onclick = () => handleSurveySubmit(visit, school, tlLive, pendingItems);
    const ciBtn = byId("btnTriggerCheckIn"); if (ciBtn) ciBtn.onclick = () => openCheckInModal(visit.id);

    root.querySelectorAll("[data-field]").forEach((el) => {
      const handler = () => {
        visit.answers[el.dataset.field] = el.type === "number" && el.value !== "" ? Number(el.value) : el.value;
        if (!visit.status.startsWith("Draft") && !isSubmitted) visit.status = "Draft (In Progress)";
        visit.trafficLight = computeTrafficLight(visit, school).level;
        saveState();
        if (el.dataset.liveRefresh === "1") renderSurvey(root);
        else refreshWizardPillColors(visit);
      };
      el.addEventListener("change", handler);
      if (el.tagName === "TEXTAREA" || el.type === "text") el.addEventListener("blur", handler);
    });
    root.querySelectorAll("[data-cfield]").forEach((el) => el.addEventListener("change", () => { visit.customAnswers = visit.customAnswers || {}; visit.customAnswers[el.dataset.cfield] = el.value; saveState(); }));
    root.querySelectorAll("[data-del-photo]").forEach((b) => b.onclick = () => {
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
    });
  }

  function refreshWizardPillColors(visit) {
    const strip = byId("wizardStepStrip");
    if (strip) {
      strip.querySelectorAll("[data-step]").forEach((btn) => {
        const idx = Number(btn.dataset.step);
        const comp = getStepCompletionStatus(idx, visit);
        const isActive = idx === state.activeWizardStep;
        btn.className = `step-pill ${comp} ${isActive ? "active" : ""}`;
        btn.innerHTML = `${stepPillIcon(comp)}<span>${esc(WIZARD_STEPS[idx].label)}</span>`;
      });
    }
    const obsStrip = byId("obsSubStrip");
    if (obsStrip) {
      const obsSub = state.activeObsSub || "A";
      obsStrip.querySelectorAll("[data-obs-sub]").forEach((btn) => {
        const meta = OBS_SUB_META.find((m) => m.key === btn.dataset.obsSub);
        const comp = getObsSubCompletionStatus(btn.dataset.obsSub, visit);
        const isActive = btn.dataset.obsSub === obsSub;
        btn.className = `obs-subtab ${comp} ${isActive ? "active" : ""}`;
        btn.innerHTML = `${stepPillIcon(comp)}<span>${esc(meta ? meta.label : btn.dataset.obsSub)}</span>`;
      });
    }
  }

  function renderWizardStepContent(stepIdx, visit, school, a, readOnly, tlLive, pendingItems) {
    const dis = readOnly ? "disabled" : "";
    const previousOpenATTs = state.atts.filter((x) => x.schoolCode === school.code && x.status !== "Closed");

    if (stepIdx === 0) {
      const distName = getDistrict(school.districtId)?.name || "—";
      const blkName = getBlock(school.blockId)?.name || "—";
      const crcName = getCRC(school.crcCode)?.name || "—";
      const officerLabel = `${visit.officerName} (${DATA.ROLE_LABELS[visit.officerRole] || "CRCC"})`;
      const showGateOnly = !visit.checkedIn && !readOnly;
      return `
        <h2 class="h5 fw-bold mb-2">${showGateOnly ? "School Details &amp; Campus Check-In" : "Pre-Visit Details &amp; Campus Check-In"}</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">
            <i class="bi bi-info-circle me-1"></i>1. General School Information
          </div>
          <div class="pdf-subcard-body">
            <div class="row g-2 small">
              <div class="col-12 col-md-6"><div class="text-muted" style="font-size:.72rem;">Name of School</div><div class="fw-semibold text-dark">${esc(school.name)}</div></div>
              <div class="col-6 col-md-3"><div class="text-muted" style="font-size:.72rem;">UDISE Number</div><div class="fw-semibold text-dark">${esc(school.udise)}</div></div>
              <div class="col-6 col-md-3"><div class="text-muted" style="font-size:.72rem;">Year of Establishment</div><div class="fw-semibold text-dark">${esc(school.estYear || "—")}</div></div>
              <div class="col-6 col-md-4"><div class="text-muted" style="font-size:.72rem;">Name of HoI / Incharge</div><div class="fw-semibold text-dark">${esc(school.hoi)}</div></div>
              <div class="col-6 col-md-4"><div class="text-muted" style="font-size:.72rem;">Contact Number</div><div class="fw-semibold text-dark">${esc(school.hoiPhone || "—")}</div></div>
              <div class="col-12 col-md-4"><div class="text-muted" style="font-size:.72rem;">School Management</div><div class="fw-semibold text-dark">${esc(school.mgmtType || "Government")}</div></div>
              <div class="col-12 col-md-6"><div class="text-muted" style="font-size:.72rem;">Name of Inspecting Officer &amp; Designation</div><div class="fw-semibold text-dark">${esc(officerLabel)}</div></div>
              <div class="col-12 col-md-6"><div class="text-muted" style="font-size:.72rem;">Block / Cluster &amp; District</div><div class="fw-semibold text-dark">${esc(blkName)} / ${esc(crcName)} &amp; ${esc(distName)}</div></div>
            </div>
          </div>
        </div>
        <div class="${showGateOnly ? "mb-0" : "mb-3"}">
          <div class="p-3 rounded-1 border ${visit.checkedIn ? "bg-success bg-opacity-10 border-success" : "bg-light"}">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div class="fw-semibold"><i class="bi bi-geo-alt-fill me-1 ${visit.checkedIn ? "text-success" : "text-primary"}"></i>On-Campus Check-In</div>
              ${visit.checkedIn ? `<span class="badge text-bg-success">Verified</span>` : `<span class="badge text-bg-warning">Required to Start Survey</span>`}
            </div>
            ${visit.checkedIn ? `<div class="small"><div><strong>Time:</strong> ${esc(visit.checkInTime)}</div><div><strong>Distance from school:</strong> <span class="text-success fw-semibold">${visit.checkInDistanceM} m</span></div></div>`
              : `<p class="small text-muted mb-2">${school.hasGIS ? "Please check in at the school premises to unlock and begin the monitoring survey." : `<span class="text-danger fw-semibold">School location pin is missing.</span>`}</p>${!readOnly ? `<button type="button" class="btn btn-primary btn-sm" id="btnTriggerCheckIn"><i class="bi bi-geo-alt me-1"></i> Check In Now</button>` : ""}`}
          </div>
        </div>
        ${showGateOnly ? "" : `
        <h3 class="h6 fw-bold mb-2">Previous Open Actions (${previousOpenATTs.length})</h3>
        ${previousOpenATTs.length ? `<ul class="list-group">${previousOpenATTs.map((x) => `<li class="list-group-item d-flex flex-wrap justify-content-between gap-2 small"><div><span class="badge ${x.isMismatch ? "text-bg-warning" : "text-bg-danger"} me-1">${esc(x.session)}</span>${esc(x.issue)}</div><span class="text-muted">Due: ${esc(fmtDate(x.dueDate))}</span></li>`).join("")}</ul>` : `<div class="small text-success">No pending actions.</div>`}`}`;
    }
    if (stepIdx === 1) {
      const tMismatch = a.teachersActual !== undefined && a.teachersActual !== "" && Number(a.teachersActual) !== school.emmis.teachers;
      return `
        <h2 class="h5 fw-bold mb-2">School Monitoring Format (Sections 1–6)</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Section 1 &amp; 2 · General Info &amp; Man-Power Status</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">Teaching Staff (Actual) <span class="text-danger">*</span></label>
              <div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.teachers}</strong></span><input type="number" class="form-control" data-field="teachersActual" data-live-refresh="1" value="${esc(a.teachersActual ?? "")}" ${dis}></div>
              ${tMismatch ? `<div class="mismatch-alert"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Mismatch:</strong> EMMIS shows ${school.emmis.teachers}, actual is ${a.teachersActual}.</div>` : ""}
            </div>
            <div class="col-md-6"><label class="form-label small">Non-Teaching Staff (Actual)</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.nonTeaching}</strong></span><input type="number" class="form-control" data-field="nonTeachingActual" value="${esc(a.nonTeachingActual ?? "")}" ${dis}></div></div>
            <div class="col-12"><label class="form-label small">Unauthorized Absence / Irregular Attendance Observed? (Administrative steps taken)</label><textarea class="form-control" rows="2" data-field="staffAbsenceNote" ${dis} placeholder="Optional remarks...">${esc(a.staffAbsenceNote || "")}</textarea></div>
          </div>
        </div>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Section 3 &amp; 4 · Teacher-Guardian, Enrolment &amp; Attendance</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-4"><label class="form-label small">Teacher-Guardian System?</label><select class="form-select" data-field="teacherGuardian" ${dis}>${["","Yes","Partially","No"].map((o) => `<option ${a.teacherGuardian === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Student Enrolment</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.enrollment}</strong></span><input type="number" class="form-control" data-field="enrollmentActual" value="${esc(a.enrollmentActual ?? "")}" ${dis}></div></div>
            <div class="col-md-4"><label class="form-label small">Students Present Today</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.attendanceToday}</strong></span><input type="number" class="form-control" data-field="attendanceActual" value="${esc(a.attendanceActual ?? "")}" ${dis}></div></div>
            <div class="col-md-6"><label class="form-label small">Irregular Students Identified &amp; Initiative</label><input class="form-control" data-field="irregularInitiative" value="${esc(a.irregularInitiative || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Initiatives to Increase Enrolment</label><input class="form-control" data-field="enrolmentInitiative" value="${esc(a.enrolmentInitiative || "")}" ${dis}></div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">Section 5 &amp; 6 · Dropouts &amp; Statutory Committees (SMC / SMDC)</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">Dropouts / Initiatives to Check Dropouts</label><input class="form-control" data-field="dropoutNote" value="${esc(a.dropoutNote || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Out-of-School Children Admitted (Count)</label><input type="number" class="form-control" data-field="ooscCount" value="${esc(a.ooscCount ?? "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">SMC / SMDC as per RTE Guidelines?</label><select class="form-select" data-field="smcRte" ${dis}>${["","Yes","No"].map((o) => `<option ${a.smcRte === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-6"><label class="form-label small">Meeting Frequency</label><input class="form-control" data-field="smcFreq" value="${esc(a.smcFreq || "")}" ${dis} placeholder="e.g., Monthly / Quarterly"></div>
          </div>
        </div>`;
    }
    if (stepIdx === 2) {
      return `
        <h2 class="h5 fw-bold mb-2">PM POSHAN &amp; EMMIS Verification (Sections 7–8)</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Section 7 · PM POSHAN Review</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-4"><label class="form-label small">PM POSHAN In-Charge</label><input class="form-control" data-field="poshanIncharge" value="${esc(a.poshanIncharge || "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Kitchen Shed Available?</label><select class="form-select" data-field="kitchenShed" ${dis}>${["","Yes","No"].map((o) => `<option ${a.kitchenShed === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Menu Displayed?</label><select class="form-select" data-field="menuDisplayed" ${dis}>${["","Yes","No"].map((o) => `<option ${a.menuDisplayed === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Meal as per Menu?</label><select class="form-select" data-field="mealAsMenu" ${dis}>${["","Yes","No"].map((o) => `<option ${a.mealAsMenu === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Food Quality &amp; Taste</label><select class="form-select" data-field="mealQuality" data-live-refresh="1" ${dis}>${["","Good","Average","Poor"].map((o) => `<option ${a.mealQuality === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Tithi Bhoj Provided</label><input type="number" class="form-control" data-field="tithiBhojCount" value="${esc(a.tithiBhojCount ?? "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">No. of Students Taking Meal</label><input type="number" class="form-control" data-field="mealStudentsCount" value="${esc(a.mealStudentsCount ?? "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Adequate Serving Utensils?</label><select class="form-select" data-field="adequateUtensils" ${dis}>${["","Yes","No"].map((o) => `<option ${a.adequateUtensils === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Dining Hall Available?</label><select class="form-select" data-field="diningHall" ${dis}>${["","Yes","No"].map((o) => `<option ${a.diningHall === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">Section 8 · EMMIS Data Verification</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-4"><label class="form-label small">EMMIS Data In-Charge</label><input class="form-control" data-field="emmisIncharge" value="${esc(a.emmisIncharge || "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Attendance Tally w/ EMMIS?</label><select class="form-select" data-field="emmisAttTally" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisAttTally === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Staff/Student Profiles Updated?</label><select class="form-select" data-field="emmisStaffUpgraded" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisStaffUpgraded === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Session Config Completed?</label><select class="form-select" data-field="emmisSessionCfg" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisSessionCfg === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Infra Details Upgraded?</label><select class="form-select" data-field="emmisInfraUpgraded" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisInfraUpgraded === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Transfers &amp; Pending Resolved?</label><select class="form-select" data-field="emmisTransfersResolved" ${dis}>${["","Yes","No"].map((o) => `<option ${a.emmisTransfersResolved === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          </div>
        </div>`;
    }
    if (stepIdx === 3) {
      const fMismatch = a.fireExtinguishersActual !== undefined && a.fireExtinguishersActual !== "" && Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers;
      return `
        <h2 class="h5 fw-bold mb-2">Infrastructure &amp; Safety Audit (Section 9)</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Key Safety &amp; EMMIS-Verified Items</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">Functional Fire Extinguishers <span class="text-danger">*</span></label>
              <div class="input-group"><span class="input-group-text small bg-light">EMMIS: <strong>${school.emmis.fireExtinguishers}</strong></span><input type="number" class="form-control" data-field="fireExtinguishersActual" data-live-refresh="1" value="${esc(a.fireExtinguishersActual ?? "")}" ${dis}></div>
              ${fMismatch ? `<div class="mismatch-alert"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Mismatch:</strong> EMMIS shows ${school.emmis.fireExtinguishers}, functional is ${a.fireExtinguishersActual}.</div>` : ""}
            </div>
            <div class="col-md-3"><label class="form-label small">Safe Drinking Water? <span class="text-danger">*</span></label><select class="form-select" data-field="drinkingWaterActual" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.drinkingWaterActual === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-3"><label class="form-label small">CWSN Toilet &amp; Ramps?</label><select class="form-select" data-field="cwsnToiletActual" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.cwsnToiletActual === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Functional Computers</label><div class="input-group"><span class="input-group-text small bg-light">EMMIS: ${school.emmis.computers}</span><input type="number" class="form-control" data-field="computersActual" value="${esc(a.computersActual ?? school.emmis.computers)}" ${dis}></div></div>
            <div class="col-md-4"><label class="form-label small">Sanitary Vending &amp; Incinerator?</label><select class="form-select" data-field="sanitaryMachine" ${dis}>${["","Yes","No","N/A"].map((o) => `<option ${a.sanitaryMachine === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Sick Room / First Aid?</label><select class="form-select" data-field="firstAid" ${dis}>${["","Yes","No"].map((o) => `<option ${a.firstAid === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">Additional Facility Checklist (Quick Select)</div>
          <div class="pdf-subcard-body row g-2">
            ${[
              ["facHoiRoom","Separate HoI Room"], ["facStaffRoom","Staff Room"], ["facAdequateClass","Adequate Classrooms"],
              ["facLibrary","Library / Reading Corner"], ["facSciLab","Science Lab"], ["facIctLab","ICT / ATL / Digital Library"],
              ["facHandWash","Functional Hand Wash Basins"], ["facFurniture","Adequate Furniture"], ["facHall","Hall / Auditorium"],
              ["facPlayground","Playground / Sports"], ["facBoundary","Boundary Wall / Fencing"], ["facElectricity","Electricity Connection"],
              ["facSmartClass","Smart Classroom"], ["facCwsnRoom","CWSN Resource Room"], ["facSportsMat","Adequate Sports Material"],
              ["facLandReg","Land Registered"], ["facRainWater","Rain Water Harvesting"], ["facKitchenGarden","Functional Kitchen Garden"]
            ].map(([k, lbl]) => `<div class="col-6 col-md-4 col-lg-3">
              <label class="form-label mb-1" style="font-size:.73rem;">${lbl}</label>
              <select class="form-select form-select-sm" data-field="${k}" ${dis}>${["","Yes","No","N/A"].map((o) => `<option ${a[k] === o ? "selected" : ""} value="${o}">${o || "—"}</option>`).join("")}</select>
            </div>`).join("")}
          </div>
        </div>`;
    }
    if (stepIdx === 4) {
      const activeCustom = state.dynamicFields.filter((f) => f.active);
      return `
        <h2 class="h5 fw-bold mb-2">Wall Displays, Policy, Grants &amp; Clubs (Sections 10–20)</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Section 10 · Mandatory Wall Displays</div>
          <div class="pdf-subcard-body row g-2">
            <div class="col-6 col-md-4"><label class="form-label small">LO Chart on Wall?</label><select class="form-select form-select-sm" data-field="wallLOChart" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallLOChart === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Emergency Evacuation Plan?</label><select class="form-select form-select-sm" data-field="wallEmergencyPlan" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallEmergencyPlan === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Mano-Darpan &amp; Tele-Manas?</label><select class="form-select form-select-sm" data-field="wallManoDarpan" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallManoDarpan === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Emergency Contact Numbers?</label><select class="form-select form-select-sm" data-field="wallEmergencyContacts" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallEmergencyContacts === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Teachers Profile Displayed?</label><select class="form-select form-select-sm" data-field="wallTeacherProfile" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallTeacherProfile === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Attendance Chart Displayed?</label><select class="form-select form-select-sm" data-field="wallAttChart" ${dis}>${["","Yes","No"].map((o) => `<option ${a.wallAttChart === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          </div>
        </div>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Section 11 · Compliance with Policy Guidelines</div>
          <div class="pdf-subcard-body row g-2">
            <div class="col-6 col-md-4"><label class="form-label small">ToFEI Guidelines?</label><select class="form-select form-select-sm" data-field="tofeiFollowed" ${dis}>${["","Yes","No"].map((o) => `<option ${a.tofeiFollowed === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">POCSO &amp; COTPA Awareness?</label><select class="form-select form-select-sm" data-field="pocsoAwareness" ${dis}>${["","Yes","No"].map((o) => `<option ${a.pocsoAwareness === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Disaster / Fire Drill?</label><select class="form-select form-select-sm" data-field="fireDrillDone" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.fireDrillDone === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Ek Bharat Shrestha Bharat?</label><select class="form-select form-select-sm" data-field="policyEbsb" ${dis}>${["","Yes","No"].map((o) => `<option ${a.policyEbsb === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Nasha Mukt Abhiyaan?</label><select class="form-select form-select-sm" data-field="policyNasha" ${dis}>${["","Yes","No"].map((o) => `<option ${a.policyNasha === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-6 col-md-4"><label class="form-label small">Friday Safety Fire?</label><select class="form-select form-select-sm" data-field="policyFridayFire" ${dis}>${["","Yes","No"].map((o) => `<option ${a.policyFridayFire === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
          </div>
        </div>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">Sections 12–18 · CPD, Grants, SDP &amp; Vidhyanjali</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-4"><label class="form-label small">50-Hr CPD Status</label><input class="form-control" data-field="cpd50Hours" value="${esc(a.cpd50Hours || "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">SDP Prepared?</label><select class="form-select" data-field="sdpPrepared" data-live-refresh="1" ${dis}>${["","Yes","No"].map((o) => `<option ${a.sdpPrepared === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-4"><label class="form-label small">Vidhyanjali Uploaded?</label><select class="form-select" data-field="vidyanjaliUploaded" ${dis}>${["","Yes","No"].map((o) => `<option ${a.vidyanjaliUploaded === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
            <div class="col-md-6"><label class="form-label small">Samagra Shiksha Grant Utilization</label><input class="form-control" data-field="grantUtil" value="${esc(a.grantUtil || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Community / NGO / CSR Support</label><input class="form-control" data-field="csrSupport" value="${esc(a.csrSupport || "")}" ${dis}></div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">Programme Questions</div>
          <div class="pdf-subcard-body row g-3">
            ${activeCustom.map((f) => `<div class="col-md-6"><label class="form-label small">${esc(f.label)} ${f.photoRequired ? '<span class="badge text-bg-info ms-1">Photo Req</span>' : ""}</label>
              ${f.type === "select" ? `<select class="form-select" data-cfield="${f.id}" ${dis}><option value="">Select...</option>${(f.options || ["Yes","No"]).map((o) => `<option ${(visit.customAnswers?.[f.id] || "") === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
                : f.type === "textarea" ? `<textarea class="form-control" rows="2" data-cfield="${f.id}" ${dis}>${esc(visit.customAnswers?.[f.id] || "")}</textarea>`
                : `<input type="${f.type}" class="form-control" data-cfield="${f.id}" value="${esc(visit.customAnswers?.[f.id] || "")}" ${dis}>`}</div>`).join("")}
          </div>
        </div>`;
    }
    if (stepIdx === 5) {
      return `
        <h2 class="h5 fw-bold mb-1">Report on Teachers &amp; HoI/In-Charge (Sections 21–22)</h2>
        <div class="row g-3 mt-1 mb-3">
          <div class="col-md-6"><label class="form-label small">Teachers writing TC / Lesson Plans</label><input class="form-control" data-field="teachersLessonPlans" value="${esc(a.teachersLessonPlans || "")}" ${dis} placeholder="e.g., 10 / 12"></div>
          <div class="col-md-6"><label class="form-label small">In-service Training (last year)</label><input class="form-control" data-field="teachersInService" value="${esc(a.teachersInService || "")}" ${dis} placeholder="Count of teachers"></div>
          <div class="col-md-6"><label class="form-label small">Innovative Practices Observed</label><textarea class="form-control" rows="2" data-field="teacherInnovative" ${dis}>${esc(a.teacherInnovative || "")}</textarea></div>
          <div class="col-md-6"><label class="form-label small">FLN Activities in School</label><textarea class="form-control" rows="2" data-field="flnActivities" ${dis}>${esc(a.flnActivities || "")}</textarea></div>
        </div>
        <div class="border-top pt-3">
          <h3 class="h6 fw-bold mb-2">Section 22 · Report by HoI / In-Charge</h3>
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">1. Academic</label><textarea class="form-control" rows="2" data-field="hoiAcademic" ${dis}>${esc(a.hoiAcademic || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">2. Man-Power</label><textarea class="form-control" rows="2" data-field="hoiManpower" ${dis}>${esc(a.hoiManpower || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">3. Teacher</label><textarea class="form-control" rows="2" data-field="hoiTeacher" ${dis}>${esc(a.hoiTeacher || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">4. Students / Parents</label><textarea class="form-control" rows="2" data-field="hoiStudents" ${dis}>${esc(a.hoiStudents || "")}</textarea></div>
            <div class="col-12"><label class="form-label small">5. Physical Infrastructure</label><textarea class="form-control" rows="2" data-field="hoiInfra" ${dis}>${esc(a.hoiInfra || "")}</textarea></div>
          </div>
        </div>`;
    }
    if (stepIdx === 6) {
      const obsSub = state.activeObsSub || "A";
      const readDateTime = `${fmtDate(visit.scheduledDate)}${visit.checkInTime ? ` · ${visit.checkInTime.split(" ").slice(1).join(" ")}` : ` · ${nowLabel().split(" ").slice(1).join(" ")}`}`;
      const obsDesig = DATA.ROLE_LABELS[visit.officerRole] || "CRCC";
      const pedFields = [
        { k: "intro", label: "a) Lesson Introduction", opts: ["Engaging and connects prior knowledge", "Clear", "Basic"] },
        { k: "clarity", label: "b) Clarity of Explanation", opts: ["Clear and Accurate", "Sometimes Clear", "Difficult to understand"] },
        { k: "subjectCmd", label: "c) Subject Knowledge", opts: ["Strong command", "Good subject knowledge", "Some gaps"] },
        { k: "questioning", label: "d) Art of Questioning (Assessment)", opts: ["Uses varied higher order and probing questions", "Uses mostly recall questions", "Very limited questioning"] },
        { k: "interaction", label: "e) Classroom Interaction", opts: ["Regular interaction (two-way)", "Some interaction", "Predominantly one-way (only teacher)"] },
        { k: "participation", label: "f) Student Participation", opts: ["Majority participation", "Limited participation", "Passive Classroom"] },
        { k: "teachingAid", label: "g) Use of Teaching Aids / ICT", opts: ["Appropriate Use", "Limited Use", "No use / Ineffective"] },
        { k: "timeMgmt", label: "h) Classroom & Time Management", opts: ["Well managed", "Occasional disruption", "Poor Management"] },
        { k: "diffInstr", label: "i) Differentiated Instruction", opts: ["Addresses diverse learning groups", "Limited adaptation", "Same for all"] },
        { k: "autonomy", label: "j) Learners Autonomy", opts: ["Students think, explore and present opinions", "Limited independence", "Teacher dominates learning"] },
        { k: "assessment", label: "k) Continuous Assessment", opts: ["Regular within classroom teaching", "At the end of class", "Only has home-work"] }
      ];

      let subBody = "";
      if (obsSub === "A") {
        subBody = `
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">Name of School</label><input class="form-control bg-light" value="${esc(school.name)}" readonly disabled></div>
            <div class="col-md-3"><label class="form-label small">Class</label><input class="form-control" data-field="obsClass" value="${esc(a.obsClass || "")}" ${dis} placeholder="e.g., VII-A"></div>
            <div class="col-md-3"><label class="form-label small">Duration of Observation</label><input class="form-control" data-field="obsDuration" value="${esc(a.obsDuration || "40 mins")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Name of Teacher <span class="text-danger">*</span></label><input class="form-control" data-field="teacherName" value="${esc(a.teacherName || "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Subject Teacher Designation</label><input class="form-control" data-field="teacherDesignation" value="${esc(a.teacherDesignation || "")}" ${dis} placeholder="e.g., GT (Science) / PRT"></div>
            <div class="col-md-4"><label class="form-label small">Subject <span class="text-danger">*</span></label><input class="form-control" data-field="subject" value="${esc(a.subject || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Topic</label><input class="form-control" data-field="topic" value="${esc(a.topic || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Date &amp; Time <span class="text-muted">(Read-only)</span></label><input class="form-control bg-light" value="${esc(readDateTime)}" readonly disabled></div>
            <div class="col-md-6"><label class="form-label small">Name of Observer <span class="text-muted">(Read-only)</span></label><input class="form-control bg-light" value="${esc(visit.officerName)}" readonly disabled></div>
            <div class="col-md-6"><label class="form-label small">Observer Designation <span class="text-muted">(Read-only)</span></label><input class="form-control bg-light" value="${esc(obsDesig)}" readonly disabled></div>
          </div>`;
      } else if (obsSub === "B") {
        subBody = `
          <div class="pdf-subcard">
            <div class="pdf-subcard-head">Pre-Class Preparation (Brief talk with Subject Teacher)</div>
            <div class="pdf-subcard-body row g-3">
              <div class="col-md-4"><label class="form-label small">a) Number of students in the class</label><input type="number" class="form-control" data-field="obsStudentsCount" value="${esc(a.obsStudentsCount ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">b) Periods per week for the subject</label><input type="number" class="form-control" data-field="obsSubPeriods" value="${esc(a.obsSubPeriods ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">c) Teacher workload (periods/week)</label><input type="number" class="form-control" data-field="obsWorkload" value="${esc(a.obsWorkload ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">d) Writes Teacher Diary / Lesson Plan?</label><select class="form-select" data-field="obsDiary" ${dis}>${["","Yes","No"].map((o) => `<option ${a.obsDiary === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
              <div class="col-md-8"><label class="form-label small">Observer's Input (If any)</label><textarea class="form-control" rows="2" data-field="obsPrePrepInput" ${dis}>${esc(a.obsPrePrepInput || "")}</textarea></div>
            </div>
          </div>
          <div class="pdf-subcard mb-0">
            <div class="pdf-subcard-head">Pre-Class Observation</div>
            <div class="pdf-subcard-body row g-3">
              <div class="col-md-6"><label class="form-label small">a) Lesson Plan well-structured with logical sequencing?</label><select class="form-select" data-field="lessonPlan" ${dis}>${["","Adequate","Some gaps in sequencing","Inadequate"].map((o) => `<option ${a.lessonPlan === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
              <div class="col-md-6"><label class="form-label small">b) Learning Objective clear &amp; aligned with LO?</label><select class="form-select" data-field="loAligned" data-live-refresh="1" ${dis}>${["","Yes","Partially aligned","No"].map((o) => `<option ${a.loAligned === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
              <div class="col-md-6"><label class="form-label small">c) Content preparation accurate &amp; contextualised?</label><select class="form-select" data-field="obsContentPrep" ${dis}>${["","Yes","Significant gaps","No"].map((o) => `<option ${a.obsContentPrep === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
              <div class="col-md-6"><label class="form-label small">d) Teacher fully prepared for the class?</label><select class="form-select" data-field="obsReadiness" ${dis}>${["","Yes","Some preparation incomplete","No"].map((o) => `<option ${a.obsReadiness === o ? "selected" : ""} value="${o}">${o || "Select..."}</option>`).join("")}</select></div>
              <div class="col-12"><label class="form-label small">Observer's Input (If any)</label><textarea class="form-control" rows="2" data-field="obsPreObsInput" ${dis}>${esc(a.obsPreObsInput || "")}</textarea></div>
            </div>
          </div>`;
      } else if (obsSub === "C") {
        subBody = `<div class="row g-3">${pedFields.map((pf) => `<div class="col-12"><fieldset><legend class="form-label small mb-1">${esc(pf.label)}</legend><div class="rating-group">${pf.opts.map((opt) => `<label class="rating-option"><input type="radio" name="ped_${pf.k}" value="${esc(opt)}" data-field="${pf.k}" ${a[pf.k] === opt ? "checked" : ""} ${dis}><span>${esc(opt)}</span></label>`).join("")}</div></fieldset></div>`).join("")}</div>`;
      } else {
        subBody = `
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">a) Strength</label><textarea class="form-control" rows="4" data-field="obsStrength" ${dis}>${esc(a.obsStrength || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">b) Weakness</label><textarea class="form-control" rows="4" data-field="obsWeakness" ${dis}>${esc(a.obsWeakness || "")}</textarea></div>
            <div class="col-12"><label class="form-label small">c) Any other suggestions / areas for further improvements</label><textarea class="form-control" rows="3" data-field="obsSuggestions" ${dis}>${esc(a.obsSuggestions || "")}</textarea></div>
          </div>`;
      }

      return `
        <h2 class="h5 fw-bold mb-2">Classroom Observation Tool</h2>
        <div class="obs-subtabs" id="obsSubStrip" role="tablist" aria-label="Classroom Observation sections">
          ${OBS_SUB_META.map((m) => {
            const comp = getObsSubCompletionStatus(m.key, visit);
            const isAct = obsSub === m.key;
            return `<button type="button" class="obs-subtab ${comp} ${isAct ? "active" : ""}" data-obs-sub="${m.key}">${stepPillIcon(comp)}<span>${esc(m.label)}</span></button>`;
          }).join("")}
        </div>
        ${subBody}`;
    }
    return `
      <h2 class="h5 fw-bold mb-1">Summary, Site Photos &amp; Submit</h2>
      <div class="mb-3 mt-2"><label class="form-label small">Suggestions &amp; Feedback by BRC / CRC</label><textarea class="form-control" rows="3" data-field="hoiRemarks" ${dis}>${esc(a.hoiRemarks || "")}</textarea></div>
      <div class="mb-3"><h3 class="h6 fw-bold mb-2">Site Photos (${(visit.photos || []).length})</h3>
        <div class="row g-2">${(visit.photos || []).map((p) => `<div class="col-6 col-md-4"><div class="photo-thumb-card">
          <div style="height:100px;background:${p.color};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:.5rem;text-align:center;"><i class="bi bi-camera-fill fs-3 opacity-75"></i><span style="font-size:.7rem;" class="fw-semibold">${esc(p.section)}</span></div>
          <div class="photo-thumb-meta"><div class="fw-semibold text-truncate">${esc(p.caption)}</div><div class="text-muted"><i class="bi bi-geo-alt-fill text-success"></i> ${p.lat}, ${p.lng}</div>
          <div class="d-flex justify-content-between align-items-center mt-1"><span class="text-muted">${esc(p.time)}</span>${!readOnly ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" data-del-photo="${p.id}" style="min-block-size:24px;"><i class="bi bi-trash"></i></button>` : ""}</div></div>
        </div></div>`).join("") || `<div class="col-12"><div class="alert alert-light border small text-muted mb-0">No photos added yet.</div></div>`}</div>
      </div>
      ${showHealth() ? `<div class="p-3 rounded-3 mb-3 border ${tlLive.level === "red" ? "bg-danger bg-opacity-10 border-danger" : tlLive.level === "yellow" ? "bg-warning bg-opacity-10 border-warning" : "bg-success bg-opacity-10 border-success"}">
        <div class="d-flex justify-content-between align-items-center mb-1"><span class="fw-bold small">Calculated School Status</span>${trafficBadge(tlLive.level)}</div>
        <ul class="small mb-0 ps-3">${tlLive.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      </div>` : ""}
      <div class="p-3 rounded-3 bg-light border"><div class="fw-semibold small mb-2">Submission Checklist</div>
        ${pendingItems.length === 0
          ? `<div class="small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Ready to submit.</div>`
          : `<ul class="list-group list-group-flush bg-transparent mb-0">
              ${pendingItems.map((it) => `<li class="list-group-item bg-transparent px-0 py-1 d-flex flex-wrap justify-content-between align-items-center gap-2 small">
                <span class="text-danger"><i class="bi bi-exclamation-circle me-1"></i>${esc(it.text)}</span>
                <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="min-block-size:26px;font-size:.73rem;" data-jump-step="${it.stepIdx}">Go to Step ${it.stepIdx + 1} &rarr;</button>
              </li>`).join("")}
            </ul>`}
      </div>`;
  }

  function getSubmitBlockers(visit) {
    const a = visit.answers || {}, errs = [];
    if (!visit.checkedIn) errs.push({ text: "Complete On-Campus Check-In (Step 1).", stepIdx: 0 });
    if (a.teachersActual === undefined || a.teachersActual === "") errs.push({ text: "Enter actual Teaching Staff count (Step 2).", stepIdx: 1 });
    if (a.fireExtinguishersActual === undefined || a.fireExtinguishersActual === "") errs.push({ text: "Enter functional Fire Extinguishers count (Step 4).", stepIdx: 3 });
    if (!a.drinkingWaterActual) errs.push({ text: "Select Safe Drinking Water status (Step 4).", stepIdx: 3 });
    if (!a.teacherName) errs.push({ text: "Enter Subject Teacher Name (Step 7).", stepIdx: 6 });
    if (!a.subject) errs.push({ text: "Enter Subject (Step 7).", stepIdx: 6 });
    if ((visit.photos || []).length === 0) errs.push({ text: "Capture at least 1 site photo.", stepIdx: 7 });
    return errs;
  }

  function handleSurveySubmit(visit, school, tlLive, blockers) {
    if (blockers.length > 0) { showToast(blockers[0].text, "danger"); return; }
    visit.status = "Submitted"; visit.trafficLight = tlLive.level;
    const a = visit.answers || {}; let autoCreated = 0;
    if (Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers && !state.atts.some((x) => x.visitId === visit.id && x.mismatchField === "Fire Extinguishers")) {
      state.atts.unshift({ id: "ATT-2627-" + Math.floor(200 + Math.random() * 799), session: visit.session, visitId: visit.id, schoolCode: school.code, category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert", isMismatch: true, mismatchField: "Fire Extinguishers", emmisVal: school.emmis.fireExtinguishers, groundVal: Number(a.fireExtinguishersActual), issue: `Fire extinguishers: EMMIS shows ${school.emmis.fireExtinguishers}, functional count is ${a.fireExtinguishersActual}.`, recommendedAction: "Refill/replace expired extinguishers and verify inventory.", owner: `School Admin (${school.hoi})`, dueDate: "2027-01-15", status: "Pending", atrRemarks: "", escalated: false });
      autoCreated++;
    }
    if (Number(a.teachersActual) !== school.emmis.teachers && !state.atts.some((x) => x.visitId === visit.id && x.mismatchField === "Teaching Staff")) {
      state.atts.unshift({ id: "ATT-2627-" + Math.floor(200 + Math.random() * 799), session: visit.session, visitId: visit.id, schoolCode: school.code, category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert", isMismatch: true, mismatchField: "Teaching Staff", emmisVal: school.emmis.teachers, groundVal: Number(a.teachersActual), issue: `Teaching staff mismatch: EMMIS shows ${school.emmis.teachers}, actual count is ${a.teachersActual}.`, recommendedAction: "Update employee records in EMMIS.", owner: "School Operator / Block Office", dueDate: "2027-01-12", status: "Pending", atrRemarks: "", escalated: false });
      autoCreated++;
    }
    logAudit(`Submitted ${visit.id} for ${school.name} (${tlLive.level.toUpperCase()})`);
    saveState(); showToast(`Report submitted!${autoCreated ? ` ${autoCreated} mismatch alert(s) added.` : ""}`, "success");
    renderNav(); renderSurvey(byId("viewRoot"));
  }

  // --------------------------------------------------------------------------
  // OFFICIAL PRINTABLE FORM (Matches ALL 9 pages of PDF: pages 6–14 verbatim)
  // mode: "filled" (school info + entered answers) | "blank" (school info only)
  // --------------------------------------------------------------------------
  function printOfficialForm(visit, school, mode = "filled") {
    const filled = mode === "filled";
    const a = filled ? (visit.answers || {}) : {};
    const dist = getDistrict(school.districtId)?.name || "";
    const blk = getBlock(school.blockId)?.name || "";
    const crc = getCRC(school.crcCode)?.name || "";

    const fv = (val, minW = "120px") =>
      (filled && isFilled(val))
        ? `<span class="pf-val">${esc(val)}</span>`
        : `<span class="pf-blank" style="min-width:${minW};"></span>`;

    const yn = (val) => {
      if (!filled || !isFilled(val)) return `&#9744; Yes &nbsp; &#9744; No`;
      return `${val === "Yes" ? "&#9745;" : "&#9744;"} Yes &nbsp; ${val === "No" ? "&#9745;" : "&#9744;"} No`;
    };

    const optsRow = (opts, selected) => opts.map((o) =>
      `<span class="pf-check">${filled && selected === o ? "&#9745;" : "&#9744;"} ${esc(o)}</span>`
    ).join(" ");

    const blankRows = (count, cols) => Array.from({ length: count }, (_, i) =>
      `<tr><td style="text-align:center;">${i + 1}</td>${Array.from({ length: cols - 1 }, () => `<td style="height:17pt;">&nbsp;</td>`).join("")}</tr>`
    ).join("");

    const infraItems = [
      ["Separate room for HoI", ""],
      ["Staff room for teachers", ""],
      ["Adequate class rooms", ""],
      ["Library room with books / Reading Corner", ""],
      ["Science Laboratory room", ""],
      ["ICT Lab / Atal Tinkering Lab / Digital Library room", ""],
      ["Safe Drinking Water Facility", a.drinkingWaterActual],
      ["Functional Hand Wash Basins", ""],
      ["Adequate furniture", ""],
      ["Hall / Auditorium", ""],
      ["No. of separate Boys Toilet", filled ? school.emmis.boysToilet : ""],
      ["No. of separate Girls Toilet", filled ? school.emmis.girlsToilet : ""],
      ["CWSN-Friendly Accessible Toilets &amp; Ramps", a.cwsnToiletActual],
      ["Playground / Sports Facility", ""],
      ["Boundary Wall / Fencing", ""],
      ["Permanent / Temporary Electricity Connection", ""],
      ["Sanitary Napkin Vending and incinerator machine", a.sanitaryMachine],
      ["Functional Smart Classroom", ""],
      ["Resource room for CWSN", ""],
      ["No. of functional computer / Laptop", filled ? (a.computersActual ?? school.emmis.computers) : ""],
      ["Sick Room / First Aid Box available", a.firstAid],
      ["No. of Functional Fire Extinguisher", a.fireExtinguishersActual],
      ["Adequate sports materials", ""],
      ["School Land Registered / Under process", ""],
      ["Rain water harvesting structure", ""],
      ["Functional Kitchen garden", ""],
      ["Display Board for School, Teachers, &amp; Students Achievements", ""]
    ];

    const wallItems = [
      ["Class-wise Learning Outcomes Chart", a.wallLOChart],
      ["Emergency Evacuation Safety Plan", a.wallEmergencyPlan],
      ["Emergency Contact Numbers", ""],
      ["Mano-Darpan &amp; Tele-Manas Helpline Numbers", a.wallManoDarpan],
      ["School Disaster &amp; Safety Management Plan", ""],
      ["Name of Nasha Mukt Club Monitors", ""],
      ["Teachers Profile", ""],
      ["Students Attendance Chart Display", ""],
      ["Disaster Management Plan", ""]
    ];

    const policyItems = [
      ["Ek Bharat Shrestha Bharat", ""],
      ["ToFEI guidelines", a.tofeiFollowed],
      ["Nasha Mukt Vidyalaya Abhiyaan Guidelines", ""],
      ["POCSO &amp; COTPA-2003 Awareness Guidelines", a.pocsoAwareness],
      ["Disaster Management — Mock drill", a.fireDrillDone],
      ["Friday Safety Fire", ""]
    ];

    const html = `
      <!-- PAGE 1: PDF Page 6 — Classroom Observation Tool (A, B, Pre-Class) -->
      <div class="pf-page">
        <div class="pf-title-center">Classroom Observation Tool</div>
        <div class="pf-sec-head">A. BASIC INFORMATION:</div>
        <div class="pf-kv">
          <div>Name of School: <span class="pf-val">${esc(school.name)}</span></div>
          <div>Class: ${fv(a.obsClass, "80px")}</div>
          <div>Name of Teacher: ${fv(a.teacherName, "150px")}</div>
          <div>Designation: ${fv(a.teacherDesignation, "130px")}</div>
          <div>Subject: ${fv(a.subject, "130px")}</div>
          <div>Topic: ${fv(a.topic, "150px")}</div>
          <div>Date &amp; Time: <span class="pf-val">${esc(fmtDate(visit.scheduledDate))}</span> ${filled && visit.checkInTime ? `(${esc(visit.checkInTime)})` : ""}</div>
          <div>Duration of Observation: ${fv(a.obsDuration, "90px")}</div>
          <div>Name of Observer: <span class="pf-val">${esc(visit.officerName)}</span></div>
          <div>Designation: <span class="pf-val">${esc(DATA.ROLE_LABELS[visit.officerRole] || "CRCC")}</span></div>
        </div>

        <div class="pf-sec-head">B. PRE-CLASS PREPARATION: (A brief talk/chat before class with Subject Teacher)</div>
        <div class="pf-line-field">a) Number of students in the class: ${fv(a.obsStudentsCount, "100px")}</div>
        <div class="pf-line-field">b) Number of periods per week for the subject: ${fv(a.obsSubPeriods, "100px")} &nbsp;&nbsp; c) Workload of the teacher (Total teaching periods per week): ${fv(a.obsWorkload, "100px")}</div>
        <div class="pf-line-field">d) Whether the teacher writes Teacher Diary or prepares Lesson Plan? ${yn(a.obsDiary)}</div>
        <div class="pf-line-field">Observer's Input (If any):</div>
        <div class="pf-box-text">${filled ? esc(a.obsPrePrepInput || "") : ""}</div>

        <div class="pf-sec-head">PRE-CLASS OBSERVATION:</div>
        <table class="pf-table">
          <tbody>
            <tr>
              <td style="width:52%;">a) Whether the Lesson Plan is well-structured with logical sequencing?</td>
              <td>${optsRow(["Adequate", "Some gaps in sequencing", "Inadequate"], a.lessonPlan)}</td>
            </tr>
            <tr>
              <td>b) Whether the Learning Objective is clear, measurable and aligned with Learning Outcomes?</td>
              <td>${optsRow(["Yes", "Partially aligned", "No"], a.loAligned)}</td>
            </tr>
            <tr>
              <td>c) Whether the Content preparation is accurate, relevant and appropriately contextualised?</td>
              <td>${optsRow(["Yes", "Significant gaps", "No"], a.obsContentPrep)}</td>
            </tr>
            <tr>
              <td>d) Whether the teacher is fully prepared for the class (readiness for classroom)?</td>
              <td>${optsRow(["Yes", "Some preparation incomplete", "No"], a.obsReadiness)}</td>
            </tr>
          </tbody>
        </table>
        <div class="pf-line-field">Observer's Input (If any):</div>
        <div class="pf-box-text">${filled ? esc(a.obsPreObsInput || "") : ""}</div>
      </div>

      <!-- PAGE 2: PDF Page 7 — Classroom Pedagogy (C) & Post Discussion (D a–b) -->
      <div class="pf-page">
        <div class="pf-sec-head">C. CLASSROOM PEDAGOGY:</div>
        <table class="pf-table">
          <thead><tr><th style="width:30%;">Indicator</th><th>Observation Options</th></tr></thead>
          <tbody>
            <tr><td>a) Lesson Introduction</td><td>${optsRow(["Engaging and connects prior knowledge", "Clear", "Basic"], a.intro)}</td></tr>
            <tr><td>b) Clarity of Explanation</td><td>${optsRow(["Clear and Accurate", "Sometimes Clear", "Difficult to understand"], a.clarity)}</td></tr>
            <tr><td>c) Subject Knowledge</td><td>${optsRow(["Strong command", "Good subject knowledge", "Some gaps"], a.subjectCmd)}</td></tr>
            <tr><td>d) Art of questioning (assessment)</td><td>${optsRow(["Uses varied higher order and probing questions", "Uses mostly recall questions", "Very limited questioning"], a.questioning)}</td></tr>
            <tr><td>e) Classroom interaction</td><td>${optsRow(["Regular interaction (two-way)", "Some interaction", "Predominantly one-way (only teacher)"], a.interaction)}</td></tr>
            <tr><td>f) Student Participation</td><td>${optsRow(["Majority participation", "Limited participation", "Passive Classroom"], a.participation)}</td></tr>
            <tr><td>g) Use of Teaching Aids / ICT</td><td>${optsRow(["Appropriate Use", "Limited Use", "No use / Ineffective"], a.teachingAid)}</td></tr>
            <tr><td>h) Classroom &amp; Time Management</td><td>${optsRow(["Well managed", "Occasional disruption", "Poor Management"], a.timeMgmt)}</td></tr>
            <tr><td>i) Differentiated Instruction</td><td>${optsRow(["Addresses diverse learning groups", "Limited adaptation", "Same for all"], a.diffInstr)}</td></tr>
            <tr><td>j) Learners Autonomy</td><td>${optsRow(["Students think, explore and present opinions", "Limited independence", "Teacher dominates learning"], a.autonomy)}</td></tr>
            <tr><td>k) Assessment (Continuous)</td><td>${optsRow(["Regular within classroom teaching", "At the end of class", "Only has home-work"], a.assessment)}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">D. POST CLASSROOM DISCUSSION:</div>
        <div class="pf-line-field"><strong>a) STRENGTH:</strong></div>
        <div class="pf-box-text" style="min-height:60pt;">${filled ? esc(a.obsStrength || "") : ""}</div>
        <div class="pf-line-field"><strong>b) WEAKNESS:</strong></div>
        <div class="pf-box-text" style="min-height:60pt;">${filled ? esc(a.obsWeakness || "") : ""}</div>
      </div>

      <!-- PAGE 3: PDF Page 8 — Post Classroom Discussion (c) + Signatures -->
      <div class="pf-page">
        <div class="pf-sec-head">c) Any other suggestions / areas for further improvements:</div>
        <div class="pf-box-text" style="min-height:130pt;">${filled ? esc(a.obsSuggestions || "") : ""}</div>

        <div class="pf-sig-row">
          <div><div class="pf-sig-line">Sign. of Observer</div><div>${esc(visit.officerName)}</div></div>
          <div><div class="pf-sig-line">Sign. of Subject Teacher</div><div>${filled ? esc(a.teacherName || "") : ""}</div></div>
          <div><div class="pf-sig-line">Sign. of HoI</div><div>${esc(school.hoi)}</div></div>
        </div>
      </div>

      <!-- PAGE 4: PDF Page 9 — School Monitoring Format (Sections 1–3) -->
      <div class="pf-page">
        <div class="pf-title-center">Education Department<br>Government of Sikkim</div>
        <div class="pf-subtitle-center">SCHOOL MONITORING FORMAT</div>

        <div class="pf-sec-head">1. General School Information:</div>
        <table class="pf-table">
          <tbody>
            <tr><th style="width:35%;">Name of School</th><td><strong>${esc(school.name)}</strong></td></tr>
            <tr><th>UDISE Number</th><td>${esc(school.udise)}</td></tr>
            <tr><th>Year of Establishment</th><td>${fv("", "100px")}</td></tr>
            <tr><th>Name of HoI / Incharge</th><td>${esc(school.hoi)}</td></tr>
            <tr><th>Contact Number</th><td>${esc(school.hoiPhone || "")}</td></tr>
            <tr><th>School Management</th><td>${esc(school.mgmtType || "Government")}</td></tr>
            <tr><th>Name of Inspecting Officer &amp; Designation</th><td>${esc(visit.officerName)} (${esc(DATA.ROLE_LABELS[visit.officerRole] || "CRCC")})</td></tr>
            <tr><th>Block / Cluster &amp; District</th><td>${esc(blk)} / ${esc(crc)} &amp; ${esc(dist)}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">2. Man-Power Status:</div>
        <div class="pf-line-field"><strong>i) Teaching Staff:</strong></div>
        <table class="pf-table">
          <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
          <tbody>
            ${["PPT","PRT","GT (Arts/Science/Maths)","PGT","VOC"].map((c) => `<tr><td>${c}</td><td></td><td></td><td></td><td></td></tr>`).join("")}
            <tr><th>Total</th><td></td><td></td><td><strong>${filled ? esc(a.teachersActual ?? "") : ""}</strong></td><td></td></tr>
          </tbody>
        </table>
        <div class="pf-line-field"><strong>ii) Non-Teaching Staff:</strong></div>
        <table class="pf-table">
          <thead><tr><th>Staff Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
          <tbody>
            <tr><td>Non-Teaching Staff</td><td></td><td></td><td><strong>${filled ? esc(a.nonTeachingActual ?? "") : ""}</strong></td><td></td></tr>
          </tbody>
        </table>
        <div class="pf-line-field">iii) Whether any instances of habitual unauthorized absence or irregular attendance of teachers/staff were observed? If yes, what administrative steps have been taken by HoI/Incharge?</div>
        <div class="pf-box-text">${filled ? esc(a.staffAbsenceNote || "") : ""}</div>

        <div class="pf-sec-head">3. Teacher-Guardian System Implementation:</div>
        <table class="pf-table">
          <thead><tr><th>Whether implemented?</th><th>Details on progress</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody><tr><td style="height:36pt;">${yn(a.teacherGuardian)}</td><td></td><td></td><td></td></tr></tbody>
        </table>
      </div>

      <!-- PAGE 5: PDF Page 10 — Sections 4–6 -->
      <div class="pf-page">
        <div class="pf-sec-head">4. Students Enrolment, Attendance Metrics &amp; Retention Interventions:</div>
        <table class="pf-table">
          <thead><tr><th>Category</th><th>Boys</th><th>Girls</th><th>Total</th><th>CWSN (if any)</th><th>Attendance on day of visit</th></tr></thead>
          <tbody>
            ${["Bal Vatika","I–V","VI–VIII","IX–X","XI–XII"].map((c) => `<tr><td>${c}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join("")}
            <tr><th>Total</th><td></td><td></td><td><strong>${filled ? esc(a.enrollmentActual ?? "") : ""}</strong></td><td></td><td><strong>${filled ? esc(a.attendanceActual ?? "") : ""}</strong></td></tr>
          </tbody>
        </table>
        <div class="pf-line-field">i) Has school identified any irregular students? If yes, what initiative has been taken?</div>
        <div class="pf-box-text" style="min-height:24pt;">${filled ? esc(a.irregularInitiative || "") : ""}</div>
        <div class="pf-line-field">ii) Has the school/teacher taken any initiatives to increase enrolment?</div>
        <div class="pf-box-text" style="min-height:20pt;">${filled ? esc(a.enrolmentInitiative || "") : ""}</div>
        <table class="pf-table">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Initiative taken by the school/teacher</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody>${blankRows(2, 4)}</tbody>
        </table>

        <div class="pf-sec-head">5. Dropout Tracking &amp; Direct Admissions:</div>
        <div class="pf-line-field">i) Any Drop outs (last year / current year)? If yes, give details.</div>
        <table class="pf-table">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Name</th><th>Gender</th><th>Age</th><th>Class</th><th>Initiative taken by school/teacher</th></tr></thead>
          <tbody>${blankRows(3, 6)}</tbody>
        </table>
        <div class="pf-line-field">ii) Any initiative taken by the school to check drop-outs?</div>
        <div class="pf-box-text" style="min-height:24pt;"></div>
        <div class="pf-line-field">iii) Out of School Children admitted / mainstreamed in age-appropriate classes (Current Academic Year):</div>
        <table class="pf-table">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Name</th><th>Gender</th><th>Age</th><th>Class</th><th>Initiative taken by the school</th></tr></thead>
          <tbody>${blankRows(3, 6)}</tbody>
        </table>

        <div class="pf-sec-head">6. Institutional Governance &amp; Statutory Committees:</div>
        <table class="pf-table">
          <thead><tr><th>Committee</th><th>SMC (Y/N)</th><th>SMDC (Y/N)</th><th>Any other</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody><tr><td style="height:26pt;">Constituted?</td><td>${yn(a.smcRte)}</td><td>${yn("")}</td><td></td><td></td><td></td></tr></tbody>
        </table>
        <div class="pf-line-field">i) Do the representation members of SMC/SMDC comply with RTE guidelines? ${yn(a.smcRte)}</div>
        <div class="pf-line-field">ii) How often are their meetings conducted? ${fv(a.smcFreq, "180px")}</div>
        <div class="pf-line-field">iii) Do they actively participate in school administrative / developmental tasks? ${yn("")}</div>
      </div>

      <!-- PAGE 6: PDF Page 11 — Sections 7–8 -->
      <div class="pf-page">
        <div class="pf-sec-head">7. PM POSHAN REVIEW:</div>
        <div class="pf-line-field">PM Poshan In-Charge: ${fv("", "220px")}</div>
        <table class="pf-table">
          <tbody>
            <tr><th style="width:45%;">Kitchen shed available</th><td>${yn(a.kitchenShed)}</td></tr>
            <tr><th>Has school displayed menu?</th><td>${yn("")}</td></tr>
            <tr><th>Was meal prepared as per displayed menu on day of visit?</th><td>${yn(a.mealAsMenu)}</td></tr>
            <tr><th>No. of students taking meal</th><td>${fv("", "120px")}</td></tr>
            <tr><th>Has school adequate serving utensils?</th><td>${yn("")}</td></tr>
            <tr><th>How is the condition of kitchen shed?</th><td>${fv("", "200px")}</td></tr>
            <tr><th>Does school have dining hall?</th><td>${yn("")}</td></tr>
            <tr><th>Food quality and taste of meal on day of visit</th><td>${fv(a.mealQuality, "200px")}</td></tr>
            <tr><th>Cleanliness and hygiene of kitchen</th><td>${fv("", "200px")}</td></tr>
            <tr><th>Number of Tithi Bhoj provided till date</th><td>${fv(a.tithiBhojCount, "120px")}</td></tr>
            <tr><th>Any issues related to PM POSHAN?</th><td>${fv("", "260px")}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">8. Education Management Information System (EMMIS) Data Verification:</div>
        <div class="pf-line-field">EMMIS Data In-Charge: ${fv("", "220px")}</div>
        <table class="pf-table">
          <tbody>
            <tr><th style="width:55%;">Academic session configuration completed?</th><td>${yn("")}</td></tr>
            <tr><th>Physical students / teachers attendance tally with EMMIS Logs?</th><td>${yn(a.emmisAttTally)}</td></tr>
            <tr><th>General School basic Profile upgraded?</th><td>${yn("")}</td></tr>
            <tr><th>School Infrastructure detail upgraded?</th><td>${yn("")}</td></tr>
            <tr><th>Staff Profile &amp; Employee data upgraded?</th><td>${yn(a.emmisStaffUpgraded)}</td></tr>
            <tr><th>Student Registry &amp; Personal details upgraded?</th><td>${yn("")}</td></tr>
            <tr><th>Student Academic Progress Cards uploaded?</th><td>${yn("")}</td></tr>
            <tr><th>Students' transfers &amp; Pending registrations resolved?</th><td>${yn("")}</td></tr>
            <tr><th>Any other</th><td>${fv("", "200px")}</td></tr>
          </tbody>
        </table>
      </div>

      <!-- PAGE 7: PDF Page 12 — Sections 9, 10, 11 -->
      <div class="pf-page">
        <div class="pf-sec-head">9. Physical Infrastructure &amp; Safety Audit:</div>
        <table class="pf-table">
          <thead><tr><th style="width:52%;">Facility Indicator</th><th style="width:20%;">Status / Count</th><th>Remarks</th></tr></thead>
          <tbody>
            ${infraItems.map(([lbl, val]) => `<tr><td>${lbl}</td><td>${filled && isFilled(val) ? `<strong>${esc(val)}</strong>` : ""}</td><td></td></tr>`).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">10. Mandatory Wall Displays &amp; Public Information:</div>
        <table class="pf-table">
          <thead><tr><th style="width:65%;">Display Item</th><th>Yes / No</th></tr></thead>
          <tbody>${wallItems.map(([lbl, val]) => `<tr><td>${lbl}</td><td>${yn(val)}</td></tr>`).join("")}</tbody>
        </table>

        <div class="pf-sec-head">11. Compliance with National &amp; State Policy Guidelines:</div>
        <table class="pf-table">
          <thead><tr><th style="width:65%;">Guideline</th><th>Yes / No</th></tr></thead>
          <tbody>${policyItems.map(([lbl, val]) => `<tr><td>${lbl}</td><td>${yn(val)}</td></tr>`).join("")}</tbody>
        </table>
      </div>

      <!-- PAGE 8: PDF Page 13 — Sections 12–20 -->
      <div class="pf-page">
        <div class="pf-sec-head">12. Continuous Professional Development (CPD) in the current year:</div>
        <table class="pf-table">
          <thead><tr><th style="width:7%;">Sl.</th><th>Name of teacher attended training</th><th>Designation</th><th>Training Topic</th><th>Duration</th></tr></thead>
          <tbody>${blankRows(4, 5)}</tbody>
        </table>

        <div class="pf-sec-head">13. Name of teachers who have not attended any training:</div>
        <table class="pf-table">
          <thead><tr><th style="width:7%;">Sl.</th><th>Name of teacher</th><th>Designation</th><th>Remarks</th></tr></thead>
          <tbody>${blankRows(3, 4)}</tbody>
        </table>

        <div class="pf-line-field"><strong>14.</strong> In what manner the school is utilizing the grants received from Samagra Shiksha? ${fv(a.grantUtil, "260px")}</div>
        <div class="pf-line-field"><strong>15.</strong> Does school prepare School Development Plan (SDP)? ${yn(a.sdpPrepared)}</div>
        <div class="pf-line-field"><strong>16.</strong> Does SMC/SMDC involve in drafting the SDP? ${yn("")}</div>
        <div class="pf-line-field"><strong>17.</strong> Have any other community members, NGOs, or CSR Programmes extended any help to school? ${fv(a.csrSupport, "200px")}</div>
        <div class="pf-line-field"><strong>18.</strong> Has the school uploaded the contributions in the Vidhyanjali Portal? ${yn(a.vidyanjaliUploaded)}</div>

        <div class="pf-sec-head">19. Government Scholarships &amp; Incentive Programs Awareness &amp; Coverage:</div>
        <table class="pf-table">
          <thead><tr><th style="width:6%;">Sl.</th><th>Programmes</th><th style="width:18%;">Applicable Classes</th><th style="width:16%;">No. of Beneficiaries</th><th style="width:22%;">Material / Grant Distributed</th></tr></thead>
          <tbody>
            ${["HCM Merit Scholarship","Prerna Merit Scholarship","Exposure Tour","Kala Utsav","NMMS Scholarship","Inspire & Manak Award","Any other Schemes"].map((p, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${esc(p)}</td><td></td><td></td><td></td></tr>`).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">20. Co-Curricular Clubs &amp; Students Activities (Yes / No):</div>
        <table class="pf-table">
          <tbody>
            <tr><td>Eco Club: ${yn("")}</td><td>NSS / NCC Unit: ${yn("")}</td><td>Nasha Mukt Club: ${yn("")}</td></tr>
            <tr><td>Prahari Club: ${yn("")}</td><td>Regular Yoga sessions: ${yn("")}</td><td>School Safety Club: ${yn("")}</td></tr>
            <tr><td>Health &amp; Wellness Club: ${yn("")}</td><td>Red Ribbon Club: ${yn("")}</td><td>Any other Club: ${fv("", "70px")}</td></tr>
          </tbody>
        </table>
      </div>

      <!-- PAGE 9: PDF Page 14 — Sections 21–22 + Signatures -->
      <div class="pf-page">
        <div class="pf-sec-head">21. Report on Teachers:</div>
        <table class="pf-table">
          <thead><tr><th style="width:52%;">Questions</th><th>Answers</th></tr></thead>
          <tbody>
            <tr><td>1. How many teachers are writing TC / preparing lesson plans?</td><td>${filled ? esc(a.teachersLessonPlans || "") : ""}</td></tr>
            <tr><td>2. Are teachers undergoing 50 hours of CPD as mandated by NEP 2020?</td><td>${filled ? esc(a.cpd50Hours || "") : ""}</td></tr>
            <tr><td>3. What is the present Pupil Teacher Ratio in the school?</td><td></td></tr>
            <tr><td>4. How many teachers have gone for in-service training? (last year)</td><td>${filled ? esc(a.teachersInService || "") : ""}</td></tr>
            <tr><td>5. Any innovative practices of teachers that helped students academically?</td><td>${filled ? esc(a.teacherInnovative || "") : ""}</td></tr>
            <tr><td>6. List the FLN activities going on in school:</td><td>${filled ? esc(a.flnActivities || "") : ""}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">22. Report by the HoI / In-Charge:</div>
        <table class="pf-table">
          <thead><tr><th style="width:26%;">AREAS</th><th>REPORT</th></tr></thead>
          <tbody>
            <tr><th>1. ACADEMIC</th><td style="height:40pt;">${filled ? esc(a.hoiAcademic || "") : ""}</td></tr>
            <tr><th>2. MAN-POWER</th><td style="height:40pt;">${filled ? esc(a.hoiManpower || "") : ""}</td></tr>
            <tr><th>3. TEACHER</th><td style="height:40pt;">${filled ? esc(a.hoiTeacher || "") : ""}</td></tr>
            <tr><th>4. STUDENTS / PARENTS</th><td style="height:40pt;">${filled ? esc(a.hoiStudents || "") : ""}</td></tr>
            <tr><th>5. PHYSICAL INFRASTRUCTURE</th><td style="height:40pt;">${filled ? esc(a.hoiInfra || "") : ""}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">Suggestions and Feedback by the BRC / CRC:</div>
        <div class="pf-box-text" style="min-height:80pt;">${filled ? esc(a.hoiRemarks || "") : ""}</div>

        <div class="pf-line-field">Date: <span class="pf-val">${esc(fmtDate(visit.scheduledDate))}</span></div>
        <div class="pf-sig-row-2">
          <div><div class="pf-sig-line">Signature of HOI</div><div>${esc(school.hoi)}</div></div>
          <div><div class="pf-sig-line">Signature of BRC / CRC</div><div>${esc(visit.officerName)}</div></div>
        </div>
        <div class="pf-note-muted" style="margin-top:14pt;">Mode: ${filled ? "Filled Form" : "Blank Field Form (School details pre-filled)"} · Visit ID: ${esc(visit.id)}</div>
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

  // --------------------------------------------------------------------------
  // CLUSTER SCHOOLS VIEW (SMF-style!)
  // --------------------------------------------------------------------------
  function renderSchools(root) {
    const filtered = scopedSchools().filter((s) => {
      const f = state.schoolFilter, st = schoolStatsForYear(s.code);
      if (f.mgmt !== "all" && s.mgmtType !== f.mgmt) return false;
      if (f.category !== "all" && s.category !== f.category) return false;
      if (f.traffic !== "all" && (st.trafficLight || "none") !== f.traffic) return false;
      if (f.search && !(s.name.toLowerCase().includes(f.search.toLowerCase()) || s.udise.includes(f.search) || s.code.toLowerCase().includes(f.search.toLowerCase()))) return false;
      return true;
    });
    const base = scopedSchools();
    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Cluster Schools — ${esc(state.selectedYear)}</h1>
          <div class="text-muted small">
            Total: <strong>${base.length}</strong> · PS: <strong>${base.filter((s) => s.category === "PS").length}</strong> · JHS: <strong>${base.filter((s) => s.category === "JHS").length}</strong> · SS: <strong>${base.filter((s) => s.category === "SS").length}</strong> · SSS: <strong>${base.filter((s) => s.category === "SSS").length}</strong>
          </div>
          ${emmisBreadcrumb("Cluster Schools")}
        </div>
      </div>
      <search class="emmis-filter-bar mb-3">
        <div class="row g-2 align-items-end">
          <div class="${showHealth() ? "col-md-5" : "col-md-7"}"><label class="form-label small mb-1" for="sfSearch">Search School / UDISE</label><input id="sfSearch" type="search" class="form-control" value="${esc(state.schoolFilter.search)}" placeholder="Search..."></div>
          <div class="col-6 ${showHealth() ? "col-md-3" : "col-md-5"}"><label class="form-label small mb-1" for="sfCat">Category</label><select id="sfCat" class="form-select"><option value="all">All</option>${["PS","JHS","SS","SSS"].map((c) => `<option ${state.schoolFilter.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
          ${showHealth() ? `<div class="col-6 col-md-4"><label class="form-label small mb-1" for="sfTL">Health Status</label><select id="sfTL" class="form-select"><option value="all">All</option><option value="green" ${state.schoolFilter.traffic === "green" ? "selected" : ""}>Green</option><option value="yellow" ${state.schoolFilter.traffic === "yellow" ? "selected" : ""}>Yellow</option><option value="red" ${state.schoolFilter.traffic === "red" ? "selected" : ""}>Red</option><option value="none" ${state.schoolFilter.traffic === "none" ? "selected" : ""}>Not Visited</option></select></div>` : ""}
        </div>
      </search>
      <div class="emmis-card">${renderClusterSchoolsTableHtml(filtered)}</div>`;

    byId("sfSearch").oninput = (e) => { const pos = e.target.selectionStart; state.schoolFilter.search = e.target.value; renderSchools(root); const inp = byId("sfSearch"); inp.focus(); inp.setSelectionRange(pos, pos); };
    byId("sfCat").onchange = (e) => { state.schoolFilter.category = e.target.value; renderSchools(root); };
    const tlSel = byId("sfTL"); if (tlSel) tlSel.onchange = (e) => { state.schoolFilter.traffic = e.target.value; renderSchools(root); };
    bindSchoolTableActions(root);
  }

  // --------------------------------------------------------------------------
  // ACTION TRACKING / REPORTS / CONFIG / FORM BUILDER / PERMISSIONS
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
          <h1 class="h4 fw-bold mb-0">Action Tracking (ATT / ATR / ANTR) — ${esc(state.selectedYear)}</h1>
          ${emmisBreadcrumb("Action Tracking")}
        </div>
        ${can("att", "create") && !isArchiveYear() ? `<button class="btn btn-success btn-sm" id="btnNewAtt"><i class="bi bi-plus-circle me-1"></i> Assign Action</button>` : ""}
      </div>
      <div class="emmis-filter-bar mb-3"><div class="row g-2">
        <div class="col-sm-6 col-md-4"><label class="form-label small mb-1" for="afStatus">Status</label><select id="afStatus" class="form-select"><option value="all">All</option>${["Overdue (ANTR)","Pending","In Progress","Closed"].map((x) => `<option ${state.attFilter.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
        <div class="col-sm-6 col-md-4"><label class="form-label small mb-1" for="afType">Type</label><select id="afType" class="form-select"><option value="all">All</option><option value="mismatch" ${state.attFilter.type === "mismatch" ? "selected" : ""}>Data Mismatch</option><option value="ground" ${state.attFilter.type === "ground" ? "selected" : ""}>Visit Findings</option></select></div>
      </div></div>
      <div class="row g-2 mb-3">
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-red py-2 px-3"><div><div class="kpi-label">Overdue</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Overdue (ANTR)").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-yellow py-2 px-3"><div><div class="kpi-label">Data Mismatches</div><div class="kpi-value fs-4">${allYear.filter((a) => a.isMismatch && a.status !== "Closed").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-info py-2 px-3"><div><div class="kpi-label">In Progress</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Pending" || a.status === "In Progress").length}</div></div></div></div>
        <div class="col-6 col-md-3"><div class="kpi-tile kpi-green py-2 px-3"><div><div class="kpi-label">Closed</div><div class="kpi-value fs-4">${allYear.filter((a) => a.status === "Closed").length}</div></div></div></div>
      </div>
      <div class="emmis-card"><div tabindex="0" role="region" aria-label="Action points" class="table-wrapper stack-on-mobile">
        <table>
          <thead><tr><th>ID &amp; School</th><th>Issue &amp; Action</th><th>Responsible &amp; Due</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${list.map((a) => `<tr>
              <th><div>${esc(a.id)} ${a.isMismatch ? `<span class="badge text-bg-warning">Mismatch</span>` : ""}</div><div class="fw-normal text-muted" style="font-size:.73rem;">${esc(getSchool(a.schoolCode)?.name || a.schoolCode)}</div></th>
              <td data-label="Issue"><div class="small fw-semibold">${esc(a.issue)}</div><div class="text-muted" style="font-size:.73rem;">${esc(a.recommendedAction)}</div>${a.atrRemarks ? `<div class="text-success mt-1" style="font-size:.73rem;">ATR: ${esc(a.atrRemarks)}</div>` : ""}</td>
              <td data-label="Owner"><div class="small">${esc(a.owner)}</div><div class="text-muted" style="font-size:.72rem;">Due: ${esc(fmtDate(a.dueDate))}</div></td>
              <td data-label="Status"><span class="badge ${a.status === "Closed" ? "text-bg-success" : a.status === "Overdue (ANTR)" ? "text-bg-danger" : a.status === "In Progress" ? "text-bg-info" : "text-bg-warning"}">${esc(a.status)}</span>${a.escalated ? `<div class="text-danger mt-1" style="font-size:.7rem;">Escalated</div>` : ""}</td>
              <td data-label="Actions"><div class="d-flex flex-wrap gap-1 justify-content-end">
                ${!isArchiveYear() && (can("att", "updateATR") || can("att", "close")) ? `<button class="btn btn-sm btn-outline-primary" data-atr="${a.id}">Update</button>` : ""}
                ${!isArchiveYear() && can("att", "escalate") && !a.escalated && a.status !== "Closed" ? `<button class="btn btn-sm btn-outline-danger" data-esc="${a.id}">Escalate</button>` : ""}
              </div></td>
            </tr>`).join("") || `<tr><td colspan="5" class="text-center text-muted py-4">No actions for ${esc(state.selectedYear)}.</td></tr>`}
          </tbody>
        </table>
      </div></div>`;
    byId("afStatus").onchange = (e) => { state.attFilter.status = e.target.value; renderATTs(root); };
    byId("afType").onchange = (e) => { state.attFilter.type = e.target.value; renderATTs(root); };
    const newBtn = byId("btnNewAtt"); if (newBtn) newBtn.onclick = openAddAttModal;
    root.querySelectorAll("[data-atr]").forEach((b) => b.onclick = () => openAtrModal(b.dataset.atr));
    root.querySelectorAll("[data-esc]").forEach((b) => b.onclick = () => { const item = state.atts.find((x) => x.id === b.dataset.esc); item.escalated = true; logAudit(`Escalated ${item.id}`); saveState(); showToast("Action escalated.", "warning"); renderATTs(root); });
  }

  function renderReports(root) {
    if (state.session.role === "crc") {
      renderCrcVisitsReport(root);
      return;
    }
    const yearsAsc = [...DATA.ACADEMIC_YEARS].reverse();
    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h4 fw-bold mb-0">Reports &amp; Year-Wise Trends</h1>
          ${emmisBreadcrumb("Reports & Trends")}
        </div>
        <div class="d-flex gap-2 no-print">
          <button class="btn btn-sm btn-outline-success" id="btnExportCsv"><i class="bi bi-filetype-csv me-1"></i> Export Excel / CSV</button>
          <button class="btn btn-sm btn-primary" onclick="window.print()"><i class="bi bi-printer me-1"></i> Print Report</button>
        </div>
      </div>
      <div class="emmis-card mb-3"><div class="emmis-card-header"><h2 class="h6 fw-bold mb-0">Year-over-Year School Status</h2></div><div class="p-3"><div class="chart-box"><canvas id="chartYoY"></canvas></div></div></div>
      <div class="emmis-card mb-3"><div class="emmis-card-header"><h2 class="h6 fw-bold mb-0">Cluster Coverage Summary</h2></div>
        <div tabindex="0" role="region" aria-label="Cluster coverage" class="table-wrapper stack-on-mobile">
          <table>
            <thead><tr><th>District / Block</th><th>Cluster</th><th>Dept of Edn</th><th>Other</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>${DATA.CLUSTER_WORKLOAD.map((c) => `<tr>
              <th>${esc(c.district)}<div class="fw-normal text-muted" style="font-size:.73rem;">${esc(c.block)}</div></th>
              <td data-label="Cluster">${esc(c.crc)}</td>
              <td data-label="Dept of Edn"><strong>${c.deptEdn}</strong></td>
              <td data-label="Other">${c.other}</td>
              <td data-label="Total"><strong>${c.deptEdn + c.other}</strong></td>
              <td data-label="Status">${c.deptEdn === 0 ? `<span class="tl-badge tl-yellow"><span class="tl-dot"></span>${esc(c.note)}</span>` : `<span class="tl-badge tl-green"><span class="tl-dot"></span>${esc(c.note)}</span>`}</td>
            </tr>`).join("")}</tbody>
          </table>
        </div>
      </div>
      <div class="emmis-card"><div class="emmis-card-header"><h2 class="h6 fw-bold mb-0">Recent Activity</h2></div><div class="p-3"><ul class="list-group list-group-flush small">${state.auditLog.slice(0, 8).map((l) => `<li class="list-group-item px-0 d-flex flex-wrap justify-content-between gap-2"><span><strong>${esc(l.actor)}</strong> — ${esc(l.action)}</span><span class="text-muted">${esc(l.time)}</span></li>`).join("")}</ul></div></div>`;
    if (window.Chart) {
      charts.push(new Chart(byId("chartYoY"), {
        type: "bar",
        data: { labels: yearsAsc.map((y) => y.id), datasets: [
          { label: "Green", data: yearsAsc.map((y) => scopedVisits(y.id).filter((v) => v.trafficLight === "green").length), backgroundColor: "#16a34a", borderRadius: 5 },
          { label: "Yellow", data: yearsAsc.map((y) => scopedVisits(y.id).filter((v) => v.trafficLight === "yellow").length), backgroundColor: "#f5b82e", borderRadius: 5 },
          { label: "Red", data: yearsAsc.map((y) => scopedVisits(y.id).filter((v) => v.trafficLight === "red").length), backgroundColor: "#dc2626", borderRadius: 5 }
        ]},
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }, plugins: { legend: { position: "bottom" } } }
      }));
    }
    byId("btnExportCsv").onclick = () => {
      const rows = [["District","Block","Cluster","DeptOfEdn","Other","Note"]];
      DATA.CLUSTER_WORKLOAD.forEach((c) => rows.push([c.district, c.block, `"${c.crc}"`, c.deptEdn, c.other, `"${c.note}"`]));
      const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `Cluster_Report_${state.selectedYear}.csv`; a.click();
      showToast("CSV exported.", "success");
    };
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
      "Scheduled Date", "Check-In", "Check-In Time", "Status", "Photos", "Notes / Remarks"
    ];
    const dataRows = rows.map((v, idx) => {
      const sc = getSchool(v.schoolCode);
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
    const rf = state.crcReportFilter || (state.crcReportFilter = { search: "", period: "year", fromDate: "", toDate: "", status: "all", category: "all", checkIn: "all", page: 1, pageSize: 5 });
    const allYearVisits = [...scopedVisits()].sort((a, b) => String(b.scheduledDate).localeCompare(String(a.scheduledDate)));

    const filtered = allYearVisits.filter((v) => {
      const sc = getSchool(v.schoolCode);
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
                const actLbl = v.status === "Submitted" ? "View" : isFuture ? "View" : v.checkedIn ? "Resume" : "Check In";
                return `<tr>
                  <td data-label="Sl. No.">${startIdx + i + 1}</td>
                  <td data-label="Visit ID" class="text-nowrap small fw-semibold">${esc(v.id)}</td>
                  <th>
                    <div>${esc(sc?.name || v.schoolCode)}</div>
                    <div class="fw-normal text-muted" style="font-size:.72rem;">UDISE: ${esc(sc?.udise || "—")}</div>
                  </th>
                  <td data-label="Category"><span class="badge text-bg-light border text-dark">${esc(sc?.category || "")}</span></td>
                  <td data-label="Date" class="text-nowrap">${esc(fmtDate(v.scheduledDate))}</td>
                  <td data-label="Check-In">${v.checkedIn ? `<span class="badge text-bg-success"><i class="bi bi-geo-alt-fill me-1"></i>Verified</span>` : `<span class="badge text-bg-light text-dark border">Pending</span>`}</td>
                  <td data-label="Check-In Time" class="small text-nowrap">${esc(v.checkInTime || "—")}</td>
                  <td data-label="Status">${visitStatusBadge(v.status)}</td>
                  <td data-label="Photos" class="text-center">${(v.photos || []).length}</td>
                  <td data-label="Notes" class="small text-muted" style="max-width:200px;">${esc(v.notes || "—")}</td>
                  <td data-label="Action" class="text-end no-print">
                    <button type="button" class="btn btn-sm ${v.status === "Submitted" || isFuture ? "btn-outline-secondary" : "btn-outline-primary"}" data-cr-open="${v.id}" style="min-block-size:30px;">${actLbl}</button>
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
    const fromEl = byId("crFrom"); if (fromEl) fromEl.onchange = (e) => { rf.fromDate = e.target.value; rerender(true); };
    const toEl = byId("crTo"); if (toEl) toEl.onchange = (e) => { rf.toDate = e.target.value; rerender(true); };
    byId("crStatus").onchange = (e) => { rf.status = e.target.value; rerender(true); };
    byId("crCat").onchange = (e) => { rf.category = e.target.value; rerender(true); };
    byId("crCheckIn").onchange = (e) => { rf.checkIn = e.target.value; rerender(true); };
    byId("crPageSize").onchange = (e) => { rf.pageSize = e.target.value === "all" ? "all" : Number(e.target.value); rerender(true); };

    byId("btnCrReset").onclick = () => {
      state.crcReportFilter = { search: "", period: "year", fromDate: "", toDate: "", status: "all", category: "all", checkIn: "all", page: 1, pageSize: rf.pageSize };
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

  function openCameraModal(visit) {
    const school = getSchool(visit.schoolCode);
    if (!visit.checkedIn) { showToast("Please check in at the school first.", "warning"); openCheckInModal(visit.id); return; }
    byId("camCoordsText").textContent = `${visit.checkInLat}, ${visit.checkInLng}`;
    byId("camTimeText").textContent = nowLabel();
    byId("camCaptionInput").value = "";
    byId("btnShutterCapture").onclick = () => {
      const section = byId("camSectionSelect").value, caption = byId("camCaptionInput").value.trim() || section;
      const colors = ["#346cb0", "#00a28a", "#0179a8", "#5f4b8b", "#b42318"];
      visit.photos = visit.photos || [];
      visit.photos.push({ id: "PH-" + Date.now(), section, caption, lat: visit.checkInLat, lng: visit.checkInLng, acc: "8m", time: nowLabel(), color: colors[visit.photos.length % colors.length] });
      logAudit(`Captured site photo for ${school.name}`); saveState(); bootstrap.Modal.getInstance(byId("cameraModal")).hide();
      showToast("Photo captured.", "success"); renderSurvey(byId("viewRoot"));
    };
    new bootstrap.Modal(byId("cameraModal")).show();
  }

  function openAtrModal(attId) {
    const item = state.atts.find((x) => x.id === attId); state.selectedAtrId = attId;
    byId("atrModalBody").innerHTML = `<div class="small mb-2 p-2 rounded-3 bg-light border"><strong>${esc(item.id)}</strong> — ${esc(item.issue)}</div>
      <div class="mb-3"><label for="atrStatusSel" class="form-label small">Status</label><select id="atrStatusSel" class="form-select">${["Pending","In Progress","Overdue (ANTR)","Closed"].map((s) => `<option ${item.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
      <div class="mb-1"><label for="atrRemInput" class="form-label small">Action Taken Remarks</label><textarea id="atrRemInput" class="form-control" rows="3" required>${esc(item.atrRemarks || "")}</textarea></div>`;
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
      item.status = byId("atrStatusSel").value; item.atrRemarks = byId("atrRemInput").value.trim();
      logAudit(`Updated ${item.id} → ${item.status}`);
      saveState(); bootstrap.Modal.getInstance(byId("atrModal")).hide();
      showToast("Action updated.", "success"); renderNav(); renderATTs(byId("viewRoot"));
    };

    byId("addAttForm").onsubmit = (e) => {
      e.preventDefault();
      const id = "ATT-2627-" + Math.floor(300 + Math.random() * 699);
      state.atts.unshift({ id, session: state.selectedYear, visitId: state.activeVisitId || "", schoolCode: byId("attSchool").value, category: "Follow-Up", severity: byId("attSeverity").value, type: "Ground Finding", issue: byId("attIssue").value.trim(), recommendedAction: byId("attAction").value.trim(), owner: byId("attOwner").value.trim(), dueDate: byId("attDueDate").value, status: "Pending", atrRemarks: "", escalated: false, isMismatch: false });
      saveState(); e.target.reset(); bootstrap.Modal.getInstance(byId("addAttModal")).hide();
      showToast("Action assigned.", "success"); renderNav(); renderATTs(byId("viewRoot"));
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
