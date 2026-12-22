/* ============================================================================
   EMMIS — Complete PDF-Aligned School Monitoring Format & Classroom Observation
   Single source of truth for Website Form (Steps 1–10), Pill Status Colors,
   Dynamic Repeating Tables, and Official Printout (Filled & Blank modes).
   ============================================================================ */

(function () {
  "use strict";

  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const isFilled = (v) => v !== undefined && v !== null && String(v).trim() !== "";

  function formatOfficer(name, roleLabel) {
    const clean = String(name || "").trim();
    const role = String(roleLabel || "CRCC").trim();
    if (!clean) return role;
    if (clean.toLowerCase().includes(`(${role.toLowerCase()})`)) return clean;
    return `${clean} (${role})`;
  }

  // Exact PDF Step Order (10 clean steps matching PDF pages!)
  const WIZARD_STEPS = [
    { id: "prep",     label: "1. Check-In & General Info" },
    { id: "manpower", label: "2. Man-Power & Teacher-Guardian" },
    { id: "enrol",    label: "3. Enrolment, Dropouts & SMC" },
    { id: "poshan",   label: "4. PM POSHAN & EMMIS" },
    { id: "infra",    label: "5. Infra & Safety (Sec 9)" },
    { id: "wall",     label: "6. Wall Displays & Policy" },
    { id: "cpd",      label: "7. CPD, Grants, Schemes & Clubs" },
    { id: "teachers", label: "8. Teachers & HoI Report" },
    { id: "obs",      label: "9. Classroom Observation" },
    { id: "summary",  label: "10. Feedback, Photos & Submit" }
  ];

  const OBS_SUB_META = [
    { key: "A", label: "A. Basic Information" },
    { key: "B", label: "B. Pre-Class Preparation" },
    { key: "C", label: "C. Classroom Pedagogy" },
    { key: "D", label: "D. Post Classroom Discussion" }
  ];

  const STAFF_CATS = [
    { key: "ppt", label: "PPT" },
    { key: "prt", label: "PRT" },
    { key: "gt",  label: "GT (Arts/Science/Maths)" },
    { key: "pgt", label: "PGT" },
    { key: "voc", label: "VOC" }
  ];

  const ENROL_CATS = [
    { key: "bv",   label: "Bal Vatika" },
    { key: "p15",  label: "I–V" },
    { key: "m68",  label: "VI–VIII" },
    { key: "s910", label: "IX–X" },
    { key: "ss12", label: "XI–XII" }
  ];

  const POSHAN_FIELDS = [
    { k: "kitchenShed",      label: "Kitchen shed available", type: "yn", photoCat: "PM POSHAN Kitchen & Menu Board" },
    { k: "menuDisplayed",    label: "Has school displayed menu?", type: "yn" },
    { k: "mealAsMenu",       label: "Was the meal prepared as per displayed menu on the day of visit?", type: "yn" },
    { k: "mealStudentsCount",label: "No. of students taking meal", type: "number" },
    { k: "adequateUtensils", label: "Has school adequate serving utensils?", type: "yn" },
    { k: "kitchenCondition", label: "How is the condition of kitchen shed?", type: "text" },
    { k: "diningHall",       label: "Does school have dining hall?", type: "yn" },
    { k: "mealQuality",      label: "How were the food quality and taste of meal on the day of visit?", type: "select", opts: ["Good", "Average", "Poor"], live: true },
    { k: "kitchenCleanliness", label: "How was the cleanliness and hygiene of kitchen?", type: "text" },
    { k: "tithiBhojCount",   label: "Number of Tithi Bhoj provided till date", type: "number" },
    { k: "poshanIssues",     label: "Any issues related to PM POSHAN?", type: "text" }
  ];

  const EMMIS_FIELDS = [
    { k: "emmisSessionCfg",        label: "Academic session configuration completed?", type: "yn" },
    { k: "emmisAttTally",          label: "Physical students / teachers attendance tally with EMMIS Portal Logs?", type: "yn", live: true },
    { k: "emmisBasicProfile",      label: "General School basic Profile upgraded?", type: "yn" },
    { k: "emmisSchoolInfraUp",     label: "Has the school Infrastructure detail been upgraded?", type: "yn" },
    { k: "emmisInfraUpgraded",     label: "Physical Infrastructure details upgraded?", type: "yn" },
    { k: "emmisStaffUpgraded",     label: "Staff Profile & Employee data upgraded?", type: "yn" },
    { k: "emmisStudentRegistry",   label: "Student Registry & Personal details upgraded?", type: "yn" },
    { k: "emmisProgressCards",     label: "Student Academic Progress Cards uploaded?", type: "yn" },
    { k: "emmisTransfersResolved", label: "Students' transfers & Pending registrations resolved?", type: "yn" },
    { k: "emmisAnyOther",          label: "Any other", type: "text" }
  ];

  const INFRA_ITEMS = [
    { k: "facHoiRoom",            label: "Separate room for HoI", type: "yn" },
    { k: "facStaffRoom",          label: "Staff room for teachers", type: "yn" },
    { k: "facAdequateClass",      label: "Adequate class rooms", type: "yn" },
    { k: "facLibrary",            label: "Library room with books / Reading Corner", type: "yn" },
    { k: "facSciLab",             label: "Science Laboratory room", type: "yn" },
    { k: "facIctLab",             label: "ICT Lab / Atal Tinkering Lab / Digital Library room", type: "yn" },
    { k: "drinkingWaterActual",   label: "Safe Drinking Water Facility", type: "yn", req: true, live: true, photoCat: "Safe Drinking Water Facility" },
    { k: "facHandWash",           label: "Functional Hand Wash Basins", type: "yn" },
    { k: "facFurniture",          label: "Adequate furniture", type: "yn" },
    { k: "facHall",               label: "Hall / Auditorium", type: "yn" },
    { k: "boysToiletActual",      label: "No. of separate Boys Toilet", type: "number", emmisKey: "boysToilet" },
    { k: "girlsToiletActual",     label: "No. of separate Girls Toilet", type: "number", emmisKey: "girlsToilet" },
    { k: "cwsnToiletActual",      label: "CWSN-Friendly Accessible Toilets & Ramps", type: "yn", live: true, photoCat: "CWSN-Friendly Toilet & Ramps" },
    { k: "facPlayground",         label: "Playground / Sports Facility", type: "yn" },
    { k: "facBoundary",           label: "Boundary Wall / Fencing", type: "yn" },
    { k: "facElectricity",        label: "Permanent / Temporary Electricity Connection", type: "select", opts: ["Permanent", "Temporary", "No"] },
    { k: "sanitaryMachine",       label: "Sanitary Napkin Vending and incinerator machine", type: "select", opts: ["Yes", "No", "N/A"], photoCat: "Sanitary Vending & Incinerator" },
    { k: "facSmartClass",         label: "Functional Smart Classroom", type: "yn" },
    { k: "facCwsnRoom",           label: "Resource room for CWSN", type: "yn" },
    { k: "computersActual",       label: "No. of functional computer / Laptop", type: "number", emmisKey: "computers" },
    { k: "firstAid",              label: "Sick Room / First Aid Box available", type: "yn" },
    { k: "fireExtinguishersActual", label: "No. of Functional Fire Extinguisher", type: "number", req: true, live: true, emmisKey: "fireExtinguishers", photoCat: "Fire Extinguisher" },
    { k: "facSportsMat",          label: "Adequate sports materials", type: "yn" },
    { k: "facLandReg",            label: "School Land Registered / Under process", type: "select", opts: ["Registered", "Under process", "No"] },
    { k: "facRainWater",          label: "Rain water harvesting structure", type: "yn" },
    { k: "facKitchenGarden",      label: "Functional Kitchen garden", type: "yn" },
    { k: "facDisplayBoard",       label: "Display Board for School, Teachers, & Students Achievements", type: "yn" }
  ];

  const WALL_ITEMS = [
    { k: "wallLOChart",           label: "Class-wise Learning Outcomes Chart" },
    { k: "wallEmergencyPlan",     label: "Emergency Evacuation Safety Plan", live: true, photoCat: "Mandatory Wall Displays" },
    { k: "wallEmergencyContacts", label: "Emergency Contact Numbers" },
    { k: "wallManoDarpan",        label: "Mano-Darpan & Tele-Manas Helpline Numbers" },
    { k: "wallSafetyMgmtPlan",    label: "School Disaster & Safety Management Plan" },
    { k: "wallNashaMonitors",     label: "Name of Nasha Mukt Club Monitors" },
    { k: "wallTeacherProfile",    label: "Teachers Profile" },
    { k: "wallAttChart",          label: "Students Attendance Chart Display" },
    { k: "wallDisasterPlan",      label: "Disaster Management Plan" }
  ];

  const POLICY_ITEMS = [
    { k: "policyEbsb",       label: "Ek Bharat Shrestha Bharat" },
    { k: "tofeiFollowed",    label: "ToFEI guidelines" },
    { k: "policyNasha",      label: "Nasha Mukt Vidyalaya Abhiyaan Guidelines" },
    { k: "pocsoAwareness",   label: "POCSO & COPTA-2003 Awareness Guidelines" },
    { k: "fireDrillDone",    label: "Disaster Management — Mock drill", live: true, photoCat: "Policy & Safety Drill" },
    { k: "policyFridayFire", label: "Friday Safety Fire" }
  ];

  const SCHOLARSHIP_ITEMS = [
    { k: "hcm",     label: "HCM Merit Scholarship" },
    { k: "prerna",  label: "Prerna Merit Scholarship" },
    { k: "expo",    label: "Exposure Tour" },
    { k: "kala",    label: "Kala Utsav" },
    { k: "nmms",    label: "NMMS Scholarship" },
    { k: "inspire", label: "Inspire & Manak Award" },
    { k: "other",   label: "Any other Schemes" }
  ];

  const CLUB_ITEMS = [
    { k: "clubEco",     label: "Eco Club" },
    { k: "clubNss",     label: "NSS / NCC Unit" },
    { k: "clubNasha",   label: "Nasha Mukt Club" },
    { k: "clubPrahari", label: "Prahari Club" },
    { k: "clubYoga",    label: "Regular Yoga sessions" },
    { k: "clubSafety",  label: "School Safety Club" },
    { k: "clubHealth",  label: "Health & Wellness Club" },
    { k: "clubRedRib",  label: "Red Ribbon Club" }
  ];

  const PED_FIELDS = [
    { k: "intro",         label: "a) Lesson Introduction",               opts: ["Engaging and connects prior knowledge", "Clear", "Basic"] },
    { k: "clarity",       label: "b) Clarity of Explanation",            opts: ["Clear and Accurate", "Sometimes Clear", "Difficult to understand"] },
    { k: "subjectCmd",    label: "c) Subject Knowledge",                 opts: ["Strong command", "Good subject knowledge", "Some gaps"] },
    { k: "questioning",   label: "d) Art of questioning (assessment)",   opts: ["Uses varied higher order and probing questions", "Uses mostly recall questions", "Very limited questioning"] },
    { k: "interaction",   label: "e) Classroom interaction",             opts: ["Regular interaction (two-way)", "Some interaction", "Predominantly one-way (only teacher)"] },
    { k: "participation", label: "f) Student Participation",             opts: ["Majority participation", "Limited participation", "Passive Classroom"] },
    { k: "teachingAid",   label: "g) Use of Teaching Aids / ICT",        opts: ["Appropriate Use", "Limited Use", "No use / Ineffective"] },
    { k: "timeMgmt",      label: "h) Classroom & Time Management",       opts: ["Well managed", "Occasional disruption", "Poor Management"] },
    { k: "diffInstr",     label: "i) Differentiated Instruction",        opts: ["Addresses diverse learning groups", "Limited adaptation", "Same for all"] },
    { k: "autonomy",      label: "j) Learners Autonomy",                 opts: ["Students think, explore and present opinions", "Limited independence", "Teacher dominates learning"] },
    { k: "assessment",    label: "k) Assessment (Continuous)",           opts: ["Regular within classroom teaching", "At the end of class", "Only has home-work"] }
  ];

  // Auto-sum helpers for Teaching Staff, Non-Teaching Staff, Enrolment
  function calcStaffTotals(a) {
    let regSum = 0, probSum = 0, attSum = 0, hasAny = false;
    STAFF_CATS.forEach(({ key }) => {
      const r = a[`st_${key}_reg`], p = a[`st_${key}_prob`], at = a[`st_${key}_att`];
      if (isFilled(r) || isFilled(p) || isFilled(at)) hasAny = true;
      regSum += Number(r || 0);
      probSum += Number(p || 0);
      attSum += Number(at || 0);
    });
    return { hasAny, regSum, probSum, total: regSum + probSum, attSum };
  }

  function calcEnrolTotals(a) {
    let bSum = 0, gSum = 0, cwsnSum = 0, attSum = 0, hasAny = false;
    ENROL_CATS.forEach(({ key }) => {
      const b = a[`en_${key}_b`], g = a[`en_${key}_g`], c = a[`en_${key}_cwsn`], at = a[`en_${key}_att`];
      if (isFilled(b) || isFilled(g) || isFilled(c) || isFilled(at)) hasAny = true;
      bSum += Number(b || 0);
      gSum += Number(g || 0);
      cwsnSum += Number(c || 0);
      attSum += Number(at || 0);
    });
    return { hasAny, bSum, gSum, total: bSum + gSum, cwsnSum, attSum };
  }

  function ensureRows(a, key) {
    if (!Array.isArray(a[key])) a[key] = [];
    return a[key];
  }

  // Dynamic repeatable table renderer (website)
  function renderDynamicTable(listKey, title, cols, rows, dis) {
    return `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div class="fw-semibold small text-dark">${title}</div>
        ${dis ? "" : `<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="min-block-size:28px;font-size:.74rem;" data-add-row="${listKey}"><i class="bi bi-plus-circle me-1"></i>Add Row</button>`}
      </div>
      <div class="pdf-entry-table-wrap mb-2">
        <table class="pdf-entry-table">
          <thead>
            <tr>
              <th style="width:42px;text-align:center;">Sl.</th>
              ${cols.map((c) => `<th>${c.label}</th>`).join("")}
              ${dis ? "" : `<th style="width:44px;text-align:center;">Del</th>`}
            </tr>
          </thead>
          <tbody>
            ${rows.length ? rows.map((row, idx) => `
              <tr>
                <td class="mob-card-title text-center small text-muted"><span class="fw-bold text-primary">#${idx + 1}</span></td>
                ${cols.map((c) => `<td data-label="${esc(c.label)}" class="${cols.length <= 3 || c.full ? "mob-full" : ""}">
                  ${c.type === "select"
                    ? `<select class="form-select" data-row-key="${listKey}" data-row-idx="${idx}" data-row-col="${c.key}" ${dis}>
                        <option value="">—</option>
                        ${c.opts.map((o) => `<option value="${esc(o)}" ${row[c.key] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}
                      </select>`
                    : `<input type="${c.type || "text"}" class="form-control" data-row-key="${listKey}" data-row-idx="${idx}" data-row-col="${c.key}" value="${esc(row[c.key] ?? "")}" ${dis} placeholder="${esc(c.ph || "")}">`}
                </td>`).join("")}
                ${dis ? "" : `<td class="mob-del-cell text-center"><button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-del-row="${listKey}" data-row-idx="${idx}" style="min-block-size:28px;font-size:.73rem;" aria-label="Remove row"><i class="bi bi-trash me-1"></i><span class="d-md-none">Remove</span></button></td>`}
              </tr>`).join("") : `<tr class="pdf-empty-row"><td colspan="${cols.length + (dis ? 1 : 2)}" class="text-center text-muted small py-2">No entries added.${dis ? "" : " Click <strong>Add Row</strong> if applicable."}</td></tr>`}
          </tbody>
        </table>
      </div>`;
  }

  function statusFromKeys(a, allKeys, reqKeys = []) {
    const filledCount = allKeys.filter((k) => isFilled(a[k])).length;
    if (filledCount === 0) return "empty";
    if (filledCount >= allKeys.length) return "done";
    if (reqKeys.length > 0 && reqKeys.every((k) => isFilled(a[k]))) return "req-done";
    return "partial";
  }

  function hasRows(a, k) {
    return Array.isArray(a[k]) && a[k].length > 0;
  }

  function getObsSubCompletionStatus(subKey, visit) {
    const a = visit.answers || {};
    if (subKey === "A") return statusFromKeys(a, ["obsClass", "obsDuration", "teacherName", "teacherDesignation", "subject", "topic"], ["teacherName", "subject"]);
    if (subKey === "B") return statusFromKeys(a, ["obsStudentsCount", "obsSubPeriods", "obsWorkload", "obsDiary", "obsPrePrepInput", "lessonPlan", "loAligned", "obsContentPrep", "obsReadiness", "obsPreObsInput"], []);
    if (subKey === "C") return statusFromKeys(a, PED_FIELDS.map((p) => p.k), []);
    if (subKey === "D") return statusFromKeys(a, ["obsStrength", "obsWeakness", "obsSuggestions"], []);
    return "empty";
  }

  function getStepCompletionStatus(stepIdx, visit) {
    const a = visit.answers || {};
    switch (stepIdx) {
      case 0: return visit.checkedIn ? "done" : "empty";
      case 1: {
        const keys = [
          "teachersActual", "nt_reg", "nt_prob", "nt_att", "staffAbsenceNote",
          "teacherGuardian", "tgProgress", "tgObservation", "tgSuggestions"
        ];
        STAFF_CATS.forEach(({ key }) => keys.push(`st_${key}_reg`, `st_${key}_prob`, `st_${key}_att`));
        return statusFromKeys(a, keys, ["teachersActual"]);
      }
      case 2: {
        const keys = ["enrollmentActual", "irregularInitiative", "enrolmentInitiative", "dropoutNote", "smcConstituted", "smdcConstituted", "smcOther", "smcObservation", "smcSuggestions", "smcRte", "smcFreq", "smcActivePart"];
        ENROL_CATS.forEach(({ key }) => keys.push(`en_${key}_b`, `en_${key}_g`, `en_${key}_cwsn`, `en_${key}_att`));
        const st = statusFromKeys(a, keys, []);
        if (st === "empty" && (hasRows(a, "enrolInitiatives") || hasRows(a, "dropoutRows") || hasRows(a, "ooscRows") || hasRows(a, "dropoutInitiatives"))) return "partial";
        return st;
      }
      case 3:
        return statusFromKeys(a, ["poshanIncharge", ...POSHAN_FIELDS.map((f) => f.k), "emmisIncharge", ...EMMIS_FIELDS.map((f) => f.k)], []);
      case 4:
        return statusFromKeys(a, INFRA_ITEMS.map((i) => i.k), INFRA_ITEMS.filter((i) => i.req).map((i) => i.k));
      case 5:
        return statusFromKeys(a, [...WALL_ITEMS.map((i) => i.k), ...POLICY_ITEMS.map((i) => i.k)], []);
      case 6: {
        const keys = ["grantUtil", "sdpPrepared", "smcInSdp", "csrSupport", "vidyanjaliUploaded", ...CLUB_ITEMS.map((i) => i.k), "clubOther"];
        SCHOLARSHIP_ITEMS.forEach((s) => keys.push(`sch_${s.k}_cls`, `sch_${s.k}_ben`, `sch_${s.k}_mat`));
        const st = statusFromKeys(a, keys, []);
        if (st === "empty" && (hasRows(a, "cpdTrainedRows") || hasRows(a, "cpdUntrainedRows"))) return "partial";
        return st;
      }
      case 7:
        return statusFromKeys(a, ["teachersLessonPlans", "cpd50Hours", "ptrRatio", "teachersInService", "teacherInnovative", "flnActivities", "hoiAcademic", "hoiManpower", "hoiTeacher", "hoiStudents", "hoiInfra"], []);
      case 8:
        return statusFromKeys(a, [
          "obsClass", "obsDuration", "teacherName", "teacherDesignation", "subject", "topic",
          "obsStudentsCount", "obsSubPeriods", "obsWorkload", "obsDiary", "lessonPlan", "loAligned", "obsContentPrep", "obsReadiness",
          ...PED_FIELDS.map((p) => p.k), "obsStrength", "obsWeakness", "obsSuggestions"
        ], ["teacherName", "subject"]);
      case 9: {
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

  function getSubmitBlockers(visit) {
    const a = visit.answers || {}, errs = [];
    if (!visit.checkedIn) errs.push({ text: "Complete On-Campus Check-In (Step 1).", stepIdx: 0 });
    if (!isFilled(a.teachersActual)) errs.push({ text: "Enter Teaching Staff count (Step 2).", stepIdx: 1 });
    if (!isFilled(a.drinkingWaterActual)) errs.push({ text: "Select Safe Drinking Water status (Step 5).", stepIdx: 4 });
    if (!isFilled(a.fireExtinguishersActual)) errs.push({ text: "Enter functional Fire Extinguishers count (Step 5).", stepIdx: 4 });
    if (!isFilled(a.teacherName)) errs.push({ text: "Enter Subject Teacher Name (Step 9 · Section A).", stepIdx: 8, obsSub: "A" });
    if (!isFilled(a.subject)) errs.push({ text: "Enter Subject (Step 9 · Section A).", stepIdx: 8, obsSub: "A" });
    if ((visit.photos || []).length === 0) errs.push({ text: "Capture at least 1 site photo (Step 10).", stepIdx: 9 });
    return errs;
  }

  function ynSelect(field, val, dis, live = false, opts = ["Yes", "No"]) {
    return `<select class="form-select form-select-sm" data-field="${field}" ${live ? 'data-live-refresh="1"' : ""} ${dis}>
      <option value="">Select...</option>
      ${opts.map((o) => `<option value="${esc(o)}" ${val === o ? "selected" : ""}>${esc(o)}</option>`).join("")}
    </select>`;
  }

  // Inline photo status / capture chip for fields that explicitly require photo evidence
  function inlinePhotoChip(visit, photoCat, dis) {
    if (!photoCat) return "";
    const matched = (visit.photos || []).filter((p) => p.section === photoCat);
    if (matched.length > 0) {
      const latest = matched[matched.length - 1];
      return `<div class="d-flex flex-wrap align-items-center gap-2 mt-1">
        <span class="badge text-bg-success" style="font-size:.69rem;"><i class="bi bi-check-circle-fill me-1"></i>Photo Taken (${matched.length}) · ${esc(latest.lat)}, ${esc(latest.lng)}</span>
        ${dis ? "" : `<button type="button" class="btn btn-sm btn-link p-0 text-decoration-none" style="min-block-size:22px;font-size:.72rem;" data-take-photo-cat="${esc(photoCat)}"><i class="bi bi-camera me-1"></i>Add another</button>`}
      </div>`;
    }
    return `<div class="d-flex flex-wrap align-items-center gap-2 mt-1">
      <span class="badge text-bg-warning text-dark" style="font-size:.68rem;"><i class="bi bi-camera-fill me-1"></i>Photo Required</span>
      ${dis ? `<span class="text-muted" style="font-size:.71rem;">Not captured</span>` : `<button type="button" class="btn btn-sm btn-outline-success py-0 px-2" style="min-block-size:24px;font-size:.72rem;" data-take-photo-cat="${esc(photoCat)}"><i class="bi bi-camera me-1"></i>Take Photo</button>`}
    </div>`;
  }

  function renderStepContent(ctx) {
    const { stepIdx, visit, school, a, readOnly, tlLive, pendingItems, state, data, fmtDate, nowLabel, showHealth, trafficBadge, stepPillIcon, activeCustom, previousOpenATTs, getDistrict, getBlock, getCRC } = ctx;
    const dis = readOnly ? "disabled" : "";
    const officerLabel = formatOfficer(visit.officerName, data.ROLE_LABELS[visit.officerRole] || "CRCC");

    // STEP 1: Check-In & General School Information (Sec 1)
    if (stepIdx === 0) {
      const distName = getDistrict(school.districtId)?.name || "—";
      const blkName = getBlock(school.blockId)?.name || "—";
      const crcName = getCRC(school.crcCode)?.name || "—";
      const showGateOnly = !visit.checkedIn && !readOnly;
      return `
        <h2 class="h5 fw-bold mb-2">${showGateOnly ? "School Details &amp; Campus Check-In" : "Pre-Visit Details &amp; Campus Check-In"}</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head"><i class="bi bi-info-circle me-1"></i>1. General School Information</div>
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

    // STEP 2: Man-Power Status (Sec 2) & Teacher-Guardian System (Sec 3)
    if (stepIdx === 1) {
      const st = calcStaffTotals(a);
      const ntTotal = Number(a.nt_reg || 0) + Number(a.nt_prob || 0);
      const tMismatch = isFilled(a.teachersActual) && Number(a.teachersActual) !== school.emmis.teachers;
      return `
        <h2 class="h5 fw-bold mb-2">Man-Power Status &amp; Teacher-Guardian System</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">2. Man-Power Status — i) Teaching Staff</div>
          <div class="pdf-subcard-body">
            <div class="pdf-entry-table-wrap mb-3">
              <table class="pdf-entry-table">
                <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
                <tbody>
                  ${STAFF_CATS.map(({ key, label }) => {
                    const rowSum = Number(a[`st_${key}_reg`] || 0) + Number(a[`st_${key}_prob`] || 0);
                    return `<tr>
                      <td class="mob-card-title fw-semibold px-2">${label}</td>
                      <td data-label="Regular"><input type="number" min="0" class="form-control" data-field="st_${key}_reg" data-live-refresh="1" value="${esc(a[`st_${key}_reg`] ?? "")}" ${dis}></td>
                      <td data-label="Probationary"><input type="number" min="0" class="form-control" data-field="st_${key}_prob" data-live-refresh="1" value="${esc(a[`st_${key}_prob`] ?? "")}" ${dis}></td>
                      <td data-label="Total" class="mob-inline-stat text-center fw-semibold">${isFilled(a[`st_${key}_reg`]) || isFilled(a[`st_${key}_prob`]) ? rowSum : "—"}</td>
                      <td data-label="Attendance today"><input type="number" min="0" class="form-control" data-field="st_${key}_att" data-live-refresh="1" value="${esc(a[`st_${key}_att`] ?? "")}" ${dis}></td>
                    </tr>`;
                  }).join("")}
                  <tr class="total-row">
                    <td class="mob-card-title">Total (Auto-calculated)</td>
                    <td data-label="Regular" class="mob-inline-stat text-center">${st.hasAny ? st.regSum : "—"}</td>
                    <td data-label="Probationary" class="mob-inline-stat text-center">${st.hasAny ? st.probSum : "—"}</td>
                    <td data-label="Total" class="mob-inline-stat text-center">${st.hasAny ? st.total : "—"}</td>
                    <td data-label="Attendance today" class="mob-inline-stat text-center">${st.hasAny ? st.attSum : "—"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="row g-2 align-items-end">
              <div class="col-md-6">
                <label class="form-label small">Total Teaching Staff (Actual) <span class="text-danger">*</span></label>
                <div class="input-group input-group-sm">
                  <span class="input-group-text bg-light">EMMIS: <strong>${school.emmis.teachers}</strong></span>
                  <input type="number" min="0" class="form-control" data-field="teachersActual" data-live-refresh="1" value="${esc(a.teachersActual ?? "")}" ${dis}>
                </div>
                ${tMismatch ? `<div class="mismatch-alert"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>Mismatch:</strong> EMMIS shows ${school.emmis.teachers}, actual is ${a.teachersActual}.</div>` : ""}
              </div>
              <div class="col-md-6 small text-muted pb-1">Entering Regular/Probationary counts above auto-updates the total row.</div>
            </div>
          </div>
        </div>

        <div class="pdf-subcard">
          <div class="pdf-subcard-head">2. ii) Non-Teaching Staff &amp; iii) Attendance Remarks</div>
          <div class="pdf-subcard-body">
            <div class="pdf-entry-table-wrap mb-3">
              <table class="pdf-entry-table">
                <thead><tr><th>Staff Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
                <tbody>
                  <tr>
                    <td class="mob-card-title fw-semibold px-2">Staff <span class="text-muted fw-normal">(EMMIS: ${school.emmis.nonTeaching})</span></td>
                    <td data-label="Regular"><input type="number" min="0" class="form-control" data-field="nt_reg" data-live-refresh="1" value="${esc(a.nt_reg ?? "")}" ${dis}></td>
                    <td data-label="Probationary"><input type="number" min="0" class="form-control" data-field="nt_prob" data-live-refresh="1" value="${esc(a.nt_prob ?? "")}" ${dis}></td>
                    <td data-label="Total" class="mob-inline-stat text-center fw-semibold">${isFilled(a.nt_reg) || isFilled(a.nt_prob) ? ntTotal : esc(a.nonTeachingActual ?? "—")}</td>
                    <td data-label="Attendance today"><input type="number" min="0" class="form-control" data-field="nt_att" value="${esc(a.nt_att ?? "")}" ${dis}></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <label class="form-label small">iii) Whether any instances of habitual unauthorized absence or irregular attendance of teachers/staff were observed? If yes, what administrative steps have been taken by HoI/Incharge?</label>
            <textarea class="form-control" rows="2" data-field="staffAbsenceNote" ${dis}>${esc(a.staffAbsenceNote || "")}</textarea>
          </div>
        </div>

        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">3. Teacher-Guardian System Implementation</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-4"><label class="form-label small">i) Whether implemented in school?</label>${ynSelect("teacherGuardian", a.teacherGuardian, dis)}</div>
            <div class="col-md-8"><label class="form-label small">Details on progress of Teacher-Guardian System</label><textarea class="form-control" rows="2" data-field="tgProgress" ${dis}>${esc(a.tgProgress || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Observation</label><textarea class="form-control" rows="2" data-field="tgObservation" ${dis}>${esc(a.tgObservation || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Suggestions</label><textarea class="form-control" rows="2" data-field="tgSuggestions" ${dis}>${esc(a.tgSuggestions || "")}</textarea></div>
          </div>
        </div>`;
    }

    // STEP 3: Enrolment (Sec 4), Dropouts (Sec 5) & Governance/SMC (Sec 6)
    if (stepIdx === 2) {
      const en = calcEnrolTotals(a);
      return `
        <h2 class="h5 fw-bold mb-2">Enrolment, Dropouts &amp; Statutory Committees</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">4. Students Enrolment, Attendance Metrics &amp; Retention Interventions</div>
          <div class="pdf-subcard-body">
            <div class="pdf-entry-table-wrap mb-3">
              <table class="pdf-entry-table">
                <thead><tr><th>Category</th><th>No. of Boys</th><th>No. of Girls</th><th>Total</th><th>CWSN (if any)</th><th>Students' attendance today</th></tr></thead>
                <tbody>
                  ${ENROL_CATS.map(({ key, label }) => {
                    const rowSum = Number(a[`en_${key}_b`] || 0) + Number(a[`en_${key}_g`] || 0);
                    return `<tr>
                      <td class="mob-card-title fw-semibold px-2">${label}</td>
                      <td data-label="No. of Boys"><input type="number" min="0" class="form-control" data-field="en_${key}_b" data-live-refresh="1" value="${esc(a[`en_${key}_b`] ?? "")}" ${dis}></td>
                      <td data-label="No. of Girls"><input type="number" min="0" class="form-control" data-field="en_${key}_g" data-live-refresh="1" value="${esc(a[`en_${key}_g`] ?? "")}" ${dis}></td>
                      <td data-label="Total" class="mob-inline-stat text-center fw-semibold">${isFilled(a[`en_${key}_b`]) || isFilled(a[`en_${key}_g`]) ? rowSum : "—"}</td>
                      <td data-label="CWSN (if any)"><input type="number" min="0" class="form-control" data-field="en_${key}_cwsn" data-live-refresh="1" value="${esc(a[`en_${key}_cwsn`] ?? "")}" ${dis}></td>
                      <td data-label="Attendance today" class="mob-full"><input type="number" min="0" class="form-control" data-field="en_${key}_att" data-live-refresh="1" value="${esc(a[`en_${key}_att`] ?? "")}" ${dis}></td>
                    </tr>`;
                  }).join("")}
                  <tr class="total-row">
                    <td class="mob-card-title">Total <span class="text-muted fw-normal">(EMMIS: ${school.emmis.enrollment})</span></td>
                    <td data-label="Boys" class="mob-inline-stat text-center">${en.hasAny ? en.bSum : "—"}</td>
                    <td data-label="Girls" class="mob-inline-stat text-center">${en.hasAny ? en.gSum : "—"}</td>
                    <td data-label="Total" class="mob-inline-stat text-center">${en.hasAny ? en.total : esc(a.enrollmentActual ?? "—")}</td>
                    <td data-label="CWSN" class="mob-inline-stat text-center">${en.hasAny ? en.cwsnSum : "—"}</td>
                    <td data-label="Attendance today" class="mob-inline-stat mob-full text-center">${en.hasAny ? en.attSum : esc(a.attendanceActual ?? "—")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="mb-2"><label class="form-label small">i) Has school identified any irregular students? If yes, what initiative has been taken by the school/teachers?</label><textarea class="form-control" rows="2" data-field="irregularInitiative" ${dis}>${esc(a.irregularInitiative || "")}</textarea></div>
            <div class="mb-3"><label class="form-label small">ii) Has the school/teacher taken any initiatives to increase the enrolment?</label><textarea class="form-control" rows="2" data-field="enrolmentInitiative" ${dis}>${esc(a.enrolmentInitiative || "")}</textarea></div>
            ${renderDynamicTable("enrolInitiatives", "Initiatives to Increase Enrolment — Details", [
              { key: "initiative", label: "Initiative taken by school/teacher" },
              { key: "observation", label: "Observation" },
              { key: "suggestions", label: "Suggestions" }
            ], ensureRows(a, "enrolInitiatives"), dis)}
          </div>
        </div>

        <div class="pdf-subcard">
          <div class="pdf-subcard-head">5. Dropout Tracking &amp; Direct Admissions</div>
          <div class="pdf-subcard-body">
            ${renderDynamicTable("dropoutRows", "i) Any Drop outs (last year / current year)? If yes, give details.", [
              { key: "name", label: "Name" },
              { key: "gender", label: "Gender", type: "select", opts: ["Boy", "Girl", "Other"] },
              { key: "age", label: "Age", type: "number" },
              { key: "cls", label: "Class" },
              { key: "remarks", label: "Remarks" }
            ], ensureRows(a, "dropoutRows"), dis)}
            <hr class="my-3">
            ${renderDynamicTable("ooscRows", "ii) Out of School Children admitted / mainstreamed in age-appropriate classes (Current Year)", [
              { key: "name", label: "Name" },
              { key: "gender", label: "Gender", type: "select", opts: ["Boy", "Girl", "Other"] },
              { key: "age", label: "Age", type: "number" },
              { key: "cls", label: "Class" },
              { key: "remarks", label: "Remarks" }
            ], ensureRows(a, "ooscRows"), dis)}
            <hr class="my-3">
            ${renderDynamicTable("dropoutInitiatives", "iii) Any initiative taken by the school to check drop-outs?", [
              { key: "initiative", label: "Initiative taken by the school" },
              { key: "observation", label: "Observation" },
              { key: "suggestions", label: "Suggestions" }
            ], ensureRows(a, "dropoutInitiatives"), dis)}
          </div>
        </div>

        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">6. Institutional Governance &amp; Statutory Committees</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-6 col-md-3"><label class="form-label small">i) SMC constituted?</label>${ynSelect("smcConstituted", a.smcConstituted, dis)}</div>
            <div class="col-6 col-md-3"><label class="form-label small">SMDC constituted?</label>${ynSelect("smdcConstituted", a.smdcConstituted, dis)}</div>
            <div class="col-md-6"><label class="form-label small">Any other committee</label><input class="form-control form-control-sm" data-field="smcOther" value="${esc(a.smcOther || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Observation</label><textarea class="form-control" rows="2" data-field="smcObservation" ${dis}>${esc(a.smcObservation || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Suggestions</label><textarea class="form-control" rows="2" data-field="smcSuggestions" ${dis}>${esc(a.smcSuggestions || "")}</textarea></div>
            <div class="col-md-4"><label class="form-label small">ii) SMC/SMDC members as per RTE guidelines?</label>${ynSelect("smcRte", a.smcRte, dis)}</div>
            <div class="col-md-4"><label class="form-label small">iii) How often are meetings conducted?</label><input class="form-control form-control-sm" data-field="smcFreq" value="${esc(a.smcFreq || "")}" ${dis} placeholder="e.g., Monthly / Quarterly"></div>
            <div class="col-md-4"><label class="form-label small">iv) Active participation in development tasks?</label>${ynSelect("smcActivePart", a.smcActivePart, dis)}</div>
          </div>
        </div>`;
    }

    // STEP 4: PM POSHAN Review (Sec 7) & EMMIS Data Verification (Sec 8)
    if (stepIdx === 3) {
      return `
        <h2 class="h5 fw-bold mb-2">PM POSHAN Review &amp; EMMIS Data Verification</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">7. PM POSHAN Review</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">PM Poshan In-Charge</label><input class="form-control form-control-sm" data-field="poshanIncharge" value="${esc(a.poshanIncharge || "")}" ${dis}></div>
            <div class="col-12">
              ${POSHAN_FIELDS.map((f) => `
                <div class="pdf-yn-row">
                  <div class="small text-dark">${f.label}${inlinePhotoChip(visit, f.photoCat, dis)}</div>
                  <div>
                    ${f.type === "yn" ? ynSelect(f.k, a[f.k], dis, !!f.live)
                      : f.type === "select" ? ynSelect(f.k, a[f.k], dis, !!f.live, f.opts)
                      : `<input type="${f.type}" class="form-control form-control-sm" data-field="${f.k}" value="${esc(a[f.k] ?? "")}" ${dis}>`}
                  </div>
                  <div class="pdf-yn-rem"><input class="form-control form-control-sm" data-field="${f.k}_rem" value="${esc(a[`${f.k}_rem`] || "")}" ${dis} placeholder="Remarks (optional)"></div>
                </div>`).join("")}
            </div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">8. Education Management Information System (EMMIS) Data Verification</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">EMMIS Data In-Charge</label><input class="form-control form-control-sm" data-field="emmisIncharge" value="${esc(a.emmisIncharge || "")}" ${dis}></div>
            <div class="col-12">
              ${EMMIS_FIELDS.map((f) => `
                <div class="pdf-yn-row">
                  <div class="small text-dark">${f.label}</div>
                  <div>${f.type === "yn" ? ynSelect(f.k, a[f.k], dis, !!f.live) : `<input type="text" class="form-control form-control-sm" data-field="${f.k}" value="${esc(a[f.k] || "")}" ${dis}>`}</div>
                  <div class="pdf-yn-rem"><input class="form-control form-control-sm" data-field="${f.k}_rem" value="${esc(a[`${f.k}_rem`] || "")}" ${dis} placeholder="Remarks (optional)"></div>
                </div>`).join("")}
            </div>
          </div>
        </div>`;
    }

    // STEP 5: Physical Infrastructure & Safety Audit (Sec 9 — ALL 27 items + Remarks!)
    if (stepIdx === 4) {
      return `
        <h2 class="h5 fw-bold mb-2">9. Physical Infrastructure &amp; Safety Audit</h2>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">All Facility Indicators (27 items)</div>
          <div class="pdf-subcard-body">
            ${INFRA_ITEMS.map((item) => {
              const emmisVal = item.emmisKey ? school.emmis[item.emmisKey] : null;
              const isFireMismatch = item.k === "fireExtinguishersActual" && isFilled(a.fireExtinguishersActual) && Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers;
              return `
                <div class="pdf-yn-row">
                  <div class="small text-dark">
                    ${item.label}${item.req ? ' <span class="text-danger">*</span>' : ""}
                    ${emmisVal !== null && emmisVal !== undefined ? `<span class="badge text-bg-light border text-muted ms-1" style="font-size:.66rem;">EMMIS: ${emmisVal}</span>` : ""}
                    ${isFireMismatch ? `<div class="text-danger fw-semibold" style="font-size:.72rem;"><i class="bi bi-exclamation-triangle-fill me-1"></i>Mismatch with EMMIS (${school.emmis.fireExtinguishers})</div>` : ""}
                    ${inlinePhotoChip(visit, item.photoCat, dis)}
                  </div>
                  <div>
                    ${item.type === "yn" ? ynSelect(item.k, a[item.k], dis, !!item.live)
                      : item.type === "select" ? ynSelect(item.k, a[item.k], dis, !!item.live, item.opts)
                      : `<input type="number" min="0" class="form-control form-control-sm" data-field="${item.k}" ${item.live ? 'data-live-refresh="1"' : ""} value="${esc(a[item.k] ?? "")}" ${dis} placeholder="Count">`}
                  </div>
                  <div class="pdf-yn-rem"><input class="form-control form-control-sm" data-field="${item.k}_rem" value="${esc(a[`${item.k}_rem`] || "")}" ${dis} placeholder="Remarks"></div>
                </div>`;
            }).join("")}
          </div>
        </div>`;
    }

    // STEP 6: Mandatory Wall Displays (Sec 10) & Policy Guidelines (Sec 11)
    if (stepIdx === 5) {
      return `
        <h2 class="h5 fw-bold mb-2">Mandatory Wall Displays &amp; Policy Guidelines</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">10. Mandatory Wall Displays &amp; Public Information (9 items)</div>
          <div class="pdf-subcard-body">
            ${WALL_ITEMS.map((item) => `
              <div class="pdf-yn-row">
                <div class="small text-dark">${item.label}${inlinePhotoChip(visit, item.photoCat, dis)}</div>
                <div>${ynSelect(item.k, a[item.k], dis, !!item.live)}</div>
                <div class="pdf-yn-rem"><input class="form-control form-control-sm" data-field="${item.k}_rem" value="${esc(a[`${item.k}_rem`] || "")}" ${dis} placeholder="Remarks (optional)"></div>
              </div>`).join("")}
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">11. Compliance with National &amp; State Policy Guidelines (6 items)</div>
          <div class="pdf-subcard-body">
            ${POLICY_ITEMS.map((item) => `
              <div class="pdf-yn-row">
                <div class="small text-dark">${item.label}${inlinePhotoChip(visit, item.photoCat, dis)}</div>
                <div>${ynSelect(item.k, a[item.k], dis, !!item.live)}</div>
                <div class="pdf-yn-rem"><input class="form-control form-control-sm" data-field="${item.k}_rem" value="${esc(a[`${item.k}_rem`] || "")}" ${dis} placeholder="Remarks (optional)"></div>
              </div>`).join("")}
          </div>
        </div>`;
    }

    // STEP 7: CPD (Sec 12–13), Grants/SDP/Vidhyanjali (Sec 14–18), Scholarships (Sec 19), Clubs (Sec 20)
    if (stepIdx === 6) {
      return `
        <h2 class="h5 fw-bold mb-2">CPD, Grants, Scholarships &amp; Co-Curricular Clubs</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">12. Continuous Professional Development (CPD) in the current year</div>
          <div class="pdf-subcard-body">
            ${renderDynamicTable("cpdTrainedRows", "Teachers who attended training", [
              { key: "name", label: "Name of teacher" },
              { key: "desig", label: "Designation" },
              { key: "topic", label: "Training Topic" },
              { key: "duration", label: "Programme Duration" }
            ], ensureRows(a, "cpdTrainedRows"), dis)}
          </div>
        </div>

        <div class="pdf-subcard">
          <div class="pdf-subcard-head">13. Name of teachers who have not attended any training</div>
          <div class="pdf-subcard-body">
            ${renderDynamicTable("cpdUntrainedRows", "Teachers who have not attended training", [
              { key: "name", label: "Name of teacher" },
              { key: "desig", label: "Designation" },
              { key: "remarks", label: "Remarks" }
            ], ensureRows(a, "cpdUntrainedRows"), dis)}
          </div>
        </div>

        <div class="pdf-subcard">
          <div class="pdf-subcard-head">14–18. Grants, School Development Plan (SDP), Community &amp; Vidhyanjali</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-12"><label class="form-label small">14. In what manner is the school utilizing grants received from Samagra Shiksha?</label><textarea class="form-control" rows="2" data-field="grantUtil" ${dis}>${esc(a.grantUtil || "")}</textarea></div>
            <div class="col-md-4"><label class="form-label small">15. Does school prepare SDP?</label>${ynSelect("sdpPrepared", a.sdpPrepared, dis, true)}</div>
            <div class="col-md-4"><label class="form-label small">16. SMC/SMDC involved in drafting SDP?</label>${ynSelect("smcInSdp", a.smcInSdp, dis)}</div>
            <div class="col-md-4"><label class="form-label small">18. Contributions uploaded in Vidhyanjali?</label>${ynSelect("vidyanjaliUploaded", a.vidyanjaliUploaded, dis)}</div>
            <div class="col-12"><label class="form-label small">17. Have any community members, NGOs, or CSR Programmes extended help? Specify details:</label><textarea class="form-control" rows="2" data-field="csrSupport" ${dis}>${esc(a.csrSupport || "")}</textarea></div>
          </div>
        </div>

        <div class="pdf-subcard">
          <div class="pdf-subcard-head">19. Government Scholarships &amp; Incentive Programs Awareness &amp; Coverage</div>
          <div class="pdf-subcard-body">
            <div class="pdf-entry-table-wrap">
              <table class="pdf-entry-table">
                <thead><tr><th style="width:42px;text-align:center;">Sl.</th><th>Programmes</th><th>Applicable Classes</th><th>No. of Beneficiaries</th><th>Material / Grant Distributed</th></tr></thead>
                <tbody>
                  ${SCHOLARSHIP_ITEMS.map((s, idx) => `<tr>
                    <td class="mob-card-title text-center small text-muted"><span class="d-none d-md-inline">${idx + 1}</span><span class="d-md-none fw-bold text-primary">${idx + 1}. ${esc(s.label)}</span></td>
                    <td class="d-none d-md-table-cell fw-semibold px-2">${esc(s.label)}</td>
                    <td data-label="Applicable Classes"><input class="form-control" data-field="sch_${s.k}_cls" value="${esc(a[`sch_${s.k}_cls`] || "")}" ${dis}></td>
                    <td data-label="No. of Beneficiaries"><input type="number" min="0" class="form-control" data-field="sch_${s.k}_ben" value="${esc(a[`sch_${s.k}_ben`] ?? "")}" ${dis}></td>
                    <td data-label="Material / Grant Distributed" class="mob-full"><input class="form-control" data-field="sch_${s.k}_mat" value="${esc(a[`sch_${s.k}_mat`] || "")}" ${dis}></td>
                  </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="pdf-subcard ${activeCustom.length ? "" : "mb-0"}">
          <div class="pdf-subcard-head">20. Co-Curricular Clubs &amp; Students Activities</div>
          <div class="pdf-subcard-body row g-2">
            ${CLUB_ITEMS.map((c) => `<div class="col-6 col-md-4"><label class="form-label small mb-1">${esc(c.label)}</label>${ynSelect(c.k, a[c.k], dis)}</div>`).join("")}
            <div class="col-md-4"><label class="form-label small mb-1">Any other Club</label><input class="form-control form-control-sm" data-field="clubOther" value="${esc(a.clubOther || "")}" ${dis} placeholder="Specify name..."></div>
          </div>
        </div>

        ${activeCustom.length ? `<div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">Additional Programme Questions</div>
          <div class="pdf-subcard-body row g-3">
            ${activeCustom.map((f) => `<div class="col-md-6"><label class="form-label small">${esc(f.label)}</label>
              ${f.type === "select" ? `<select class="form-select form-select-sm" data-cfield="${f.id}" ${dis}><option value="">Select...</option>${(f.options || ["Yes","No"]).map((o) => `<option ${(visit.customAnswers?.[f.id] || "") === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
                : f.type === "textarea" ? `<textarea class="form-control" rows="2" data-cfield="${f.id}" ${dis}>${esc(visit.customAnswers?.[f.id] || "")}</textarea>`
                : `<input type="${f.type}" class="form-control form-control-sm" data-cfield="${f.id}" value="${esc(visit.customAnswers?.[f.id] || "")}" ${dis}>`}
              ${f.photoRequired ? inlinePhotoChip(visit, f.label, dis) : ""}</div>`).join("")}
          </div>
        </div>` : ""}`;
    }

    // STEP 8: Report on Teachers (Sec 21) & Report by HoI/In-Charge (Sec 22)
    if (stepIdx === 7) {
      const autoPtr = (Number(a.teachersActual) > 0 && Number(a.enrollmentActual) > 0)
        ? `Approx. ${Math.round(Number(a.enrollmentActual) / Number(a.teachersActual))} : 1`
        : "";
      return `
        <h2 class="h5 fw-bold mb-2">Report on Teachers &amp; HoI / In-Charge</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">21. Report on Teachers</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">1. How many teachers are writing TC / preparing lesson plans?</label><input class="form-control" data-field="teachersLessonPlans" value="${esc(a.teachersLessonPlans || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">2. Are teachers undergoing 50 hours of CPD as mandated by NEP 2020?</label><input class="form-control" data-field="cpd50Hours" value="${esc(a.cpd50Hours || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">3. What is the present Pupil Teacher Ratio in the school? ${autoPtr ? `<span class="text-muted">(${autoPtr})</span>` : ""}</label><input class="form-control" data-field="ptrRatio" value="${esc(a.ptrRatio || "")}" ${dis} placeholder="${esc(autoPtr || "e.g., 18 : 1")}"></div>
            <div class="col-md-6"><label class="form-label small">4. How many teachers have gone for in-service training? (last year)</label><input class="form-control" data-field="teachersInService" value="${esc(a.teachersInService || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">5. Any innovative practices of teachers that helped students academically?</label><textarea class="form-control" rows="2" data-field="teacherInnovative" ${dis}>${esc(a.teacherInnovative || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">6. List the FLN activities going on in school:</label><textarea class="form-control" rows="2" data-field="flnActivities" ${dis}>${esc(a.flnActivities || "")}</textarea></div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">22. Report by the HoI / In-Charge</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">1. ACADEMIC</label><textarea class="form-control" rows="2" data-field="hoiAcademic" ${dis}>${esc(a.hoiAcademic || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">2. MAN-POWER</label><textarea class="form-control" rows="2" data-field="hoiManpower" ${dis}>${esc(a.hoiManpower || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">3. TEACHER</label><textarea class="form-control" rows="2" data-field="hoiTeacher" ${dis}>${esc(a.hoiTeacher || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">4. STUDENTS / PARENTS</label><textarea class="form-control" rows="2" data-field="hoiStudents" ${dis}>${esc(a.hoiStudents || "")}</textarea></div>
            <div class="col-12"><label class="form-label small">5. PHYSICAL INFRASTRUCTURE</label><textarea class="form-control" rows="2" data-field="hoiInfra" ${dis}>${esc(a.hoiInfra || "")}</textarea></div>
          </div>
        </div>`;
    }

    // STEP 9: Classroom Observation Tool (Multi-Section A–D; Date & Time FIRST, NO School Name!)
    if (stepIdx === 8) {
      const obsSub = state.activeObsSub || "A";
      const readDateTime = `${fmtDate(visit.scheduledDate)}${visit.checkInTime ? ` · ${visit.checkInTime.split(" ").slice(1).join(" ")}` : ` · ${nowLabel().split(" ").slice(1).join(" ")}`}`;
      const obsDesig = data.ROLE_LABELS[visit.officerRole] || "CRCC";

      let subBody = "";
      if (obsSub === "A") {
        subBody = `
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">Date &amp; Time <span class="text-muted">(Read-only)</span></label><input class="form-control bg-light" value="${esc(readDateTime)}" readonly disabled></div>
            <div class="col-md-3"><label class="form-label small">Class</label><input class="form-control" data-field="obsClass" value="${esc(a.obsClass || "")}" ${dis} placeholder="e.g., VII-A"></div>
            <div class="col-md-3"><label class="form-label small">Duration of Observation</label><input class="form-control" data-field="obsDuration" value="${esc(a.obsDuration || "40 mins")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Name of Teacher <span class="text-danger">*</span></label><input class="form-control" data-field="teacherName" value="${esc(a.teacherName || "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Subject Teacher Designation</label><input class="form-control" data-field="teacherDesignation" value="${esc(a.teacherDesignation || "")}" ${dis} placeholder="e.g., GT (Science) / PRT"></div>
            <div class="col-md-4"><label class="form-label small">Subject <span class="text-danger">*</span></label><input class="form-control" data-field="subject" value="${esc(a.subject || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Topic</label><input class="form-control" data-field="topic" value="${esc(a.topic || "")}" ${dis}></div>
            <div class="col-md-3"><label class="form-label small">Name of Observer <span class="text-muted">(Read-only)</span></label><input class="form-control bg-light" value="${esc(visit.officerName)}" readonly disabled></div>
            <div class="col-md-3"><label class="form-label small">Observer Designation <span class="text-muted">(Read-only)</span></label><input class="form-control bg-light" value="${esc(obsDesig)}" readonly disabled></div>
          </div>`;
      } else if (obsSub === "B") {
        subBody = `
          <div class="pdf-subcard">
            <div class="pdf-subcard-head">Pre-Class Preparation (A brief talk/chat before class with Subject Teacher)</div>
            <div class="pdf-subcard-body row g-3">
              <div class="col-md-4"><label class="form-label small">a) Number of students in the class</label><input type="number" min="0" class="form-control" data-field="obsStudentsCount" value="${esc(a.obsStudentsCount ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">b) Periods per week for the subject</label><input type="number" min="0" class="form-control" data-field="obsSubPeriods" value="${esc(a.obsSubPeriods ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">c) Workload of teacher (periods/week)</label><input type="number" min="0" class="form-control" data-field="obsWorkload" value="${esc(a.obsWorkload ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">d) Writes Teacher Diary / Lesson Plan?</label>${ynSelect("obsDiary", a.obsDiary, dis)}</div>
              <div class="col-md-8"><label class="form-label small">Observer's Input (If any)</label><textarea class="form-control" rows="2" data-field="obsPrePrepInput" ${dis}>${esc(a.obsPrePrepInput || "")}</textarea></div>
            </div>
          </div>
          <div class="pdf-subcard mb-0">
            <div class="pdf-subcard-head">Pre-Class Observation</div>
            <div class="pdf-subcard-body row g-3">
              <div class="col-md-6"><label class="form-label small">a) Lesson Plan well-structured with logical sequencing?</label>${ynSelect("lessonPlan", a.lessonPlan, dis, false, ["Adequate", "Some gaps in sequencing", "Inadequate"])}</div>
              <div class="col-md-6"><label class="form-label small">b) Learning Objective clear &amp; aligned with Learning Outcomes?</label>${ynSelect("loAligned", a.loAligned, dis, true, ["Yes", "Partially aligned", "No"])}</div>
              <div class="col-md-6"><label class="form-label small">c) Content preparation accurate, relevant &amp; contextualised?</label>${ynSelect("obsContentPrep", a.obsContentPrep, dis, false, ["Yes", "Significant gaps", "No"])}</div>
              <div class="col-md-6"><label class="form-label small">d) Teacher fully prepared for the class (readiness)?</label>${ynSelect("obsReadiness", a.obsReadiness, dis, false, ["Yes", "Some preparation incomplete", "No"])}</div>
              <div class="col-12"><label class="form-label small">Observer's Input (If any)</label><textarea class="form-control" rows="2" data-field="obsPreObsInput" ${dis}>${esc(a.obsPreObsInput || "")}</textarea></div>
            </div>
          </div>`;
      } else if (obsSub === "C") {
        subBody = `<div class="row g-3">${PED_FIELDS.map((pf) => `<div class="col-12"><fieldset><legend class="form-label small mb-1">${esc(pf.label)}</legend><div class="rating-group">${pf.opts.map((opt) => `<label class="rating-option"><input type="radio" name="ped_${pf.k}" value="${esc(opt)}" data-field="${pf.k}" ${a[pf.k] === opt ? "checked" : ""} ${dis}><span>${esc(opt)}</span></label>`).join("")}</div></fieldset></div>`).join("")}</div>`;
      } else {
        subBody = `
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">a) STRENGTH</label><textarea class="form-control" rows="4" data-field="obsStrength" ${dis}>${esc(a.obsStrength || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">b) WEAKNESS</label><textarea class="form-control" rows="4" data-field="obsWeakness" ${dis}>${esc(a.obsWeakness || "")}</textarea></div>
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

    // STEP 10: BRC/CRC Feedback, Site Photos & Submit
    return `
      <h2 class="h5 fw-bold mb-2">Suggestions, Site Photos &amp; Submit</h2>
      <div class="mb-3"><label class="form-label small">Suggestions and Feedback by the BRC / CRC</label><textarea class="form-control" rows="3" data-field="hoiRemarks" ${dis}>${esc(a.hoiRemarks || "")}</textarea></div>
      <div class="mb-3"><h3 class="h6 fw-bold mb-2">Site Photos (${(visit.photos || []).length})</h3>
        <div class="row g-2">${(visit.photos || []).map((p) => `<div class="col-12 col-sm-6 col-md-4"><div class="photo-thumb-card">
          ${p.dataUrl
            ? `<img src="${p.dataUrl}" alt="${esc(p.caption || p.section)}" class="w-100 d-block" style="height:150px;object-fit:cover;">`
            : `<div style="height:115px;background:${p.color};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:.5rem;text-align:center;"><i class="bi bi-camera-fill fs-3 opacity-75"></i><span style="font-size:.7rem;" class="fw-semibold">${esc(p.section)}</span></div>`}
          <div class="photo-thumb-meta"><div class="fw-semibold text-truncate">${esc(p.section)}</div>
          <div class="text-muted text-truncate">${esc(p.caption || "")}</div>
          <div class="text-success fw-semibold" style="font-size:.69rem;"><i class="bi bi-geo-alt-fill me-1"></i>${p.lat}, ${p.lng} · ${esc(p.acc || "±8m")}</div>
          <div class="d-flex justify-content-between align-items-center mt-1"><span class="text-muted">${esc(p.time)}</span>${!readOnly ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" data-del-photo="${p.id}" style="min-block-size:24px;"><i class="bi bi-trash"></i></button>` : ""}</div></div>
        </div></div>`).join("") || `<div class="col-12"><div class="alert alert-light border small text-muted mb-0">No photos added yet.</div></div>`}</div>
      </div>
      ${showHealth() ? `<div class="p-3 rounded-1 mb-3 border ${tlLive.level === "red" ? "bg-danger bg-opacity-10 border-danger" : tlLive.level === "yellow" ? "bg-warning bg-opacity-10 border-warning" : "bg-success bg-opacity-10 border-success"}">
        <div class="d-flex justify-content-between align-items-center mb-1"><span class="fw-bold small">Calculated School Status</span>${trafficBadge(tlLive.level)}</div>
        <ul class="small mb-0 ps-3">${tlLive.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      </div>` : ""}
      <div class="p-3 rounded-1 bg-light border"><div class="fw-semibold small mb-2">Submission Checklist</div>
        ${pendingItems.length === 0
          ? `<div class="small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Ready to submit.</div>`
          : `<ul class="list-group list-group-flush bg-transparent mb-0">
              ${pendingItems.map((it) => `<li class="list-group-item bg-transparent px-0 py-1 d-flex flex-wrap justify-content-between align-items-center gap-2 small">
                <span class="text-danger"><i class="bi bi-exclamation-circle me-1"></i>${esc(it.text)}</span>
                <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="min-block-size:26px;font-size:.73rem;" data-jump-step="${it.stepIdx}" ${it.obsSub ? `data-jump-obs="${it.obsSub}"` : ""}>Go to Step ${it.stepIdx + 1}${it.obsSub ? ` (${it.obsSub})` : ""} &rarr;</button>
              </li>`).join("")}
            </ul>`}
      </div>`;
  }

  // Official Printout HTML (School Monitoring Format FIRST, Classroom Observation SECOND — zero orphan splits, no duplicate (CRCC)!)
  function renderOfficialPrintHtml({ visit, school, mode, data, fmtDate, getDistrict, getBlock, getCRC }) {
    const filled = mode === "filled";
    const a = filled ? (visit.answers || {}) : {};
    const dist = getDistrict(school.districtId)?.name || "";
    const blk = getBlock(school.blockId)?.name || "";
    const crc = getCRC(school.crcCode)?.name || "";
    const roleLbl = data.ROLE_LABELS[visit.officerRole] || "CRCC";
    const officerFull = formatOfficer(visit.officerName, roleLbl);

    const fv = (val, minW = "100px") =>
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

    const printTableRows = (rows, cols, minRows) => {
      const rendered = (filled ? rows : []).map((r, i) =>
        `<tr><td style="text-align:center;">${i + 1}</td>${cols.map((c) => `<td>${esc(r[c] ?? "")}</td>`).join("")}</tr>`
      );
      for (let i = rendered.length; i < minRows; i++) {
        rendered.push(`<tr><td style="text-align:center;">${i + 1}</td>${cols.map(() => `<td style="height:16pt;">&nbsp;</td>`).join("")}</tr>`);
      }
      return rendered.join("");
    };

    const st = calcStaffTotals(a);
    const en = calcEnrolTotals(a);
    const ntTotal = Number(a.nt_reg || 0) + Number(a.nt_prob || 0);

    return `
      <!-- PAGE 1: School Monitoring Format (Sections 1–3) -->
      <div class="pf-page">
        <div class="pf-title-center">Education Department<br>Government of Sikkim</div>
        <div class="pf-subtitle-center">SCHOOL MONITORING FORMAT</div>

        <div class="pf-sec-head">1. General School Information:</div>
        <table class="pf-table">
          <tbody>
            <tr><th style="width:36%;">Name of School</th><td><strong>${esc(school.name)}</strong></td></tr>
            <tr><th>UDISE Number</th><td>${esc(school.udise)}</td></tr>
            <tr><th>Year of Establishment</th><td>${esc(school.estYear || "") || fv("", "100px")}</td></tr>
            <tr><th>Name of HoI / Incharge</th><td>${esc(school.hoi)}</td></tr>
            <tr><th>Contact Number</th><td>${esc(school.hoiPhone || "")}</td></tr>
            <tr><th>School Management (Govt./Govt.-Aided/Private)</th><td>${esc(school.mgmtType || "Government")}</td></tr>
            <tr><th>Name of Inspecting Officer &amp; Designation</th><td>${esc(officerFull)}</td></tr>
            <tr><th>Block / Cluster &amp; District</th><td>${esc(blk)} / ${esc(crc)} &amp; ${esc(dist)}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">2. Man-Power Status:</div>
        <div class="pf-line-field"><strong>i) Teaching Staff:</strong></div>
        <table class="pf-table">
          <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
          <tbody>
            ${STAFF_CATS.map(({ key, label }) => {
              const r = a[`st_${key}_reg`], p = a[`st_${key}_prob`], at = a[`st_${key}_att`];
              const tot = (isFilled(r) || isFilled(p)) ? Number(r || 0) + Number(p || 0) : "";
              return `<tr><td>${label}</td><td>${filled ? esc(r ?? "") : ""}</td><td>${filled ? esc(p ?? "") : ""}</td><td>${filled ? esc(tot) : ""}</td><td>${filled ? esc(at ?? "") : ""}</td></tr>`;
            }).join("")}
            <tr><th>Total</th><td>${filled && st.hasAny ? st.regSum : ""}</td><td>${filled && st.hasAny ? st.probSum : ""}</td><td><strong>${filled ? (st.hasAny ? st.total : esc(a.teachersActual ?? "")) : ""}</strong></td><td>${filled && st.hasAny ? st.attSum : ""}</td></tr>
          </tbody>
        </table>
        <div class="pf-line-field"><strong>ii) Non-Teaching Staff:</strong></div>
        <table class="pf-table">
          <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
          <tbody>
            <tr><td>Staff</td><td>${filled ? esc(a.nt_reg ?? "") : ""}</td><td>${filled ? esc(a.nt_prob ?? "") : ""}</td><td><strong>${filled ? (isFilled(a.nt_reg) || isFilled(a.nt_prob) ? ntTotal : esc(a.nonTeachingActual ?? "")) : ""}</strong></td><td>${filled ? esc(a.nt_att ?? "") : ""}</td></tr>
          </tbody>
        </table>
        <div class="pf-line-field">iii) Whether any instances of habitual unauthorized absence or irregular attendance of teachers/staff were observed? If yes, what administrative steps have been taken by HoI/Incharge?</div>
        <div class="pf-box-text">${filled ? esc(a.staffAbsenceNote || "") : ""}</div>

        <div class="pf-sec-head">3. Teacher-Guardian System Implementation:</div>
        <table class="pf-table">
          <thead><tr><th style="width:18%;">Implemented?</th><th>Details on progress of Teacher-Guardian System</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody><tr><td style="height:36pt;">${yn(a.teacherGuardian)}</td><td>${filled ? esc(a.tgProgress || "") : ""}</td><td>${filled ? esc(a.tgObservation || "") : ""}</td><td>${filled ? esc(a.tgSuggestions || "") : ""}</td></tr></tbody>
        </table>
      </div>

      <!-- PAGE 2: Sections 4–6 -->
      <div class="pf-page">
        <div class="pf-sec-head">4. Students Enrolment, Attendance Metrics &amp; Retention Interventions:</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th>Category</th><th>No. of Boys</th><th>No. of Girls</th><th>Total</th><th>CWSN (if any)</th><th>Students' attendance on day of visit</th></tr></thead>
          <tbody>
            ${ENROL_CATS.map(({ key, label }) => {
              const b = a[`en_${key}_b`], g = a[`en_${key}_g`], c = a[`en_${key}_cwsn`], at = a[`en_${key}_att`];
              const tot = (isFilled(b) || isFilled(g)) ? Number(b || 0) + Number(g || 0) : "";
              return `<tr><td>${label}</td><td>${filled ? esc(b ?? "") : ""}</td><td>${filled ? esc(g ?? "") : ""}</td><td>${filled ? esc(tot) : ""}</td><td>${filled ? esc(c ?? "") : ""}</td><td>${filled ? esc(at ?? "") : ""}</td></tr>`;
            }).join("")}
            <tr><th>Total</th><td>${filled && en.hasAny ? en.bSum : ""}</td><td>${filled && en.hasAny ? en.gSum : ""}</td><td><strong>${filled ? (en.hasAny ? en.total : esc(a.enrollmentActual ?? "")) : ""}</strong></td><td>${filled && en.hasAny ? en.cwsnSum : ""}</td><td><strong>${filled ? (en.hasAny ? en.attSum : esc(a.attendanceActual ?? "")) : ""}</strong></td></tr>
          </tbody>
        </table>
        <div class="pf-line-field">i) Has school identified any irregular students? If yes, what initiative has been taken?</div>
        <div class="pf-box-text" style="min-height:22pt;">${filled ? esc(a.irregularInitiative || "") : ""}</div>
        <div class="pf-line-field">ii) Has the school/teacher taken any initiatives to increase enrolment?</div>
        <div class="pf-box-text" style="min-height:20pt;">${filled ? esc(a.enrolmentInitiative || "") : ""}</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Initiative taken by the school/teacher</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody>${printTableRows(a.enrolInitiatives || [], ["initiative", "observation", "suggestions"], 2)}</tbody>
        </table>

        <div class="pf-sec-head">5. Dropout Tracking &amp; Direct Admissions:</div>
        <div class="pf-line-field">i) Any Drop outs (last year / current year)? If yes, give details.</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Name</th><th>Gender</th><th>Age</th><th>Class</th><th>Remarks</th></tr></thead>
          <tbody>${printTableRows(a.dropoutRows || [], ["name", "gender", "age", "cls", "remarks"], 3)}</tbody>
        </table>
        <div class="pf-line-field">ii) Out of School Children admitted / mainstreamed in age-appropriate classes (Current Academic Year):</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Name</th><th>Gender</th><th>Age</th><th>Class</th><th>Remarks</th></tr></thead>
          <tbody>${printTableRows(a.ooscRows || [], ["name", "gender", "age", "cls", "remarks"], 3)}</tbody>
        </table>
        <div class="pf-line-field">iii) Any initiative taken by the school to check drop-outs?</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:7%;">Sl. No.</th><th>Initiative taken by the school</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody>${printTableRows(a.dropoutInitiatives || [], ["initiative", "observation", "suggestions"], 2)}</tbody>
        </table>

        <div class="pf-sec-head">6. Institutional Governance &amp; Statutory Committees:</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th>Committee</th><th>SMC (Y/N)</th><th>SMDC (Y/N)</th><th>Any other</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody><tr><td>Constituted?</td><td>${yn(a.smcConstituted)}</td><td>${yn(a.smdcConstituted)}</td><td>${filled ? esc(a.smcOther || "") : ""}</td><td>${filled ? esc(a.smcObservation || "") : ""}</td><td>${filled ? esc(a.smcSuggestions || "") : ""}</td></tr></tbody>
        </table>
        <div class="pf-line-field">ii) Do the representation members of SMC/SMDC comply with RTE guidelines? ${yn(a.smcRte)}</div>
        <div class="pf-line-field">iii) How often are their meetings conducted? ${fv(a.smcFreq, "180px")}</div>
        <div class="pf-line-field">iv) Do they actively participate in school administrative / developmental tasks? ${yn(a.smcActivePart)}</div>
      </div>

      <!-- PAGE 3: Sections 7–8 -->
      <div class="pf-page">
        <div class="pf-sec-head">7. PM POSHAN REVIEW:</div>
        <div class="pf-line-field">PM Poshan In-Charge: ${fv(a.poshanIncharge, "220px")}</div>
        <table class="pf-table">
          <thead><tr><th style="width:46%;">Indicator</th><th style="width:24%;">Response</th><th>Remarks</th></tr></thead>
          <tbody>
            ${POSHAN_FIELDS.map((f) => `<tr><td>${f.label}</td><td>${f.type === "yn" ? yn(a[f.k]) : fv(a[f.k], "100px")}</td><td>${filled ? esc(a[`${f.k}_rem`] || "") : ""}</td></tr>`).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">8. Education Management Information System (EMMIS) Data Verification:</div>
        <div class="pf-line-field">EMMIS Data In-Charge: ${fv(a.emmisIncharge, "220px")}</div>
        <table class="pf-table">
          <thead><tr><th style="width:52%;">Item</th><th style="width:24%;">Response</th><th>Remarks</th></tr></thead>
          <tbody>
            ${EMMIS_FIELDS.map((f) => `<tr><td>${f.label}</td><td>${f.type === "yn" ? yn(a[f.k]) : fv(a[f.k], "100px")}</td><td>${filled ? esc(a[`${f.k}_rem`] || "") : ""}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>

      <!-- PAGE 4: Section 9 (ALL 27 Facility Indicators fit cleanly on 1 page!) -->
      <div class="pf-page">
        <div class="pf-sec-head">9. Physical Infrastructure &amp; Safety Audit:</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:50%;">Facility Indicator</th><th style="width:22%;">Status / Count</th><th>Remarks</th></tr></thead>
          <tbody>
            ${INFRA_ITEMS.map((item) => `<tr>
              <td>${item.label}</td>
              <td>${item.type === "yn" ? yn(a[item.k]) : (filled && isFilled(a[item.k]) ? `<strong>${esc(a[item.k])}</strong>` : "")}</td>
              <td>${filled ? esc(a[`${item.k}_rem`] || "") : ""}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>

      <!-- PAGE 5: Sections 10 & 11 TOGETHER (zero orphan split!) -->
      <div class="pf-page">
        <div class="pf-sec-head">10. Mandatory Wall Displays &amp; Public Information:</div>
        <div class="pf-line-field">Has the school displayed the following important emergency information on the school wall?</div>
        <table class="pf-table">
          <thead><tr><th style="width:54%;">Display Item</th><th style="width:22%;">Yes / No</th><th>Remarks</th></tr></thead>
          <tbody>${WALL_ITEMS.map((i) => `<tr><td>${i.label}</td><td>${yn(a[i.k])}</td><td>${filled ? esc(a[`${i.k}_rem`] || "") : ""}</td></tr>`).join("")}</tbody>
        </table>

        <div class="pf-sec-head" style="margin-top:14pt;">11. Compliance with National &amp; State Policy Guidelines:</div>
        <div class="pf-line-field">Has the school adopted and implemented all the guidelines directed by the Ministry / Department?</div>
        <table class="pf-table">
          <thead><tr><th style="width:54%;">Guideline</th><th style="width:22%;">Yes / No</th><th>Remarks</th></tr></thead>
          <tbody>${POLICY_ITEMS.map((i) => `<tr><td>${i.label}</td><td>${yn(a[i.k])}</td><td>${filled ? esc(a[`${i.k}_rem`] || "") : ""}</td></tr>`).join("")}</tbody>
        </table>
      </div>

      <!-- PAGE 6: Sections 12–20 -->
      <div class="pf-page">
        <div class="pf-sec-head">12. Continuous Professional Development (CPD) in the current year:</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:7%;">Sl.</th><th>Name of teacher attended training</th><th>Designation</th><th>Training Topic</th><th>Programme Duration</th></tr></thead>
          <tbody>${printTableRows(a.cpdTrainedRows || [], ["name", "desig", "topic", "duration"], 4)}</tbody>
        </table>

        <div class="pf-sec-head">13. Name of teachers who have not attended any training:</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:7%;">Sl.</th><th>Name of teacher</th><th>Designation</th><th>Remarks</th></tr></thead>
          <tbody>${printTableRows(a.cpdUntrainedRows || [], ["name", "desig", "remarks"], 3)}</tbody>
        </table>

        <div class="pf-line-field"><strong>14.</strong> In what manner is the school utilizing grants received from Samagra Shiksha? ${fv(a.grantUtil, "250px")}</div>
        <div class="pf-line-field"><strong>15.</strong> Does school prepare School Development Plan (SDP)? ${yn(a.sdpPrepared)}</div>
        <div class="pf-line-field"><strong>16.</strong> Does SMC/SMDC involve in drafting the SDP? ${yn(a.smcInSdp)}</div>
        <div class="pf-line-field"><strong>17.</strong> Have any other community members, NGOs, or CSR Programmes extended any help? ${fv(a.csrSupport, "200px")}</div>
        <div class="pf-line-field"><strong>18.</strong> Has the school uploaded the contributions in the Vidhyanjali Portal? ${yn(a.vidyanjaliUploaded)}</div>

        <div class="pf-sec-head">19. Government Scholarships &amp; Incentive Programs Awareness &amp; Coverage:</div>
        <table class="pf-table pf-table-compact">
          <thead><tr><th style="width:6%;">Sl.</th><th>Programmes</th><th style="width:18%;">Applicable Classes</th><th style="width:16%;">No. of Beneficiaries</th><th style="width:22%;">Material / Grant Distributed</th></tr></thead>
          <tbody>
            ${SCHOLARSHIP_ITEMS.map((s, i) => `<tr>
              <td style="text-align:center;">${i + 1}</td>
              <td>${esc(s.label)}</td>
              <td>${filled ? esc(a[`sch_${s.k}_cls`] || "") : ""}</td>
              <td>${filled ? esc(a[`sch_${s.k}_ben`] ?? "") : ""}</td>
              <td>${filled ? esc(a[`sch_${s.k}_mat`] || "") : ""}</td>
            </tr>`).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">20. Co-Curricular Clubs &amp; Students Activities (Yes / No):</div>
        <table class="pf-table pf-table-compact">
          <tbody>
            <tr><td>Eco Club: ${yn(a.clubEco)}</td><td>NSS / NCC Unit: ${yn(a.clubNss)}</td><td>Nasha Mukt Club: ${yn(a.clubNasha)}</td></tr>
            <tr><td>Prahari Club: ${yn(a.clubPrahari)}</td><td>Regular Yoga sessions: ${yn(a.clubYoga)}</td><td>School Safety Club: ${yn(a.clubSafety)}</td></tr>
            <tr><td>Health &amp; Wellness Club: ${yn(a.clubHealth)}</td><td>Red Ribbon Club: ${yn(a.clubRedRib)}</td><td>Any other Club: ${fv(a.clubOther, "70px")}</td></tr>
          </tbody>
        </table>
      </div>

      <!-- PAGE 7: Sections 21–22 + Signatures -->
      <div class="pf-page">
        <div class="pf-sec-head">21. Report on Teachers:</div>
        <table class="pf-table">
          <thead><tr><th style="width:52%;">Questions</th><th>Answers</th></tr></thead>
          <tbody>
            <tr><td>1. How many teachers are writing TC / preparing lesson plans?</td><td>${filled ? esc(a.teachersLessonPlans || "") : ""}</td></tr>
            <tr><td>2. Are teachers undergoing 50 hours of CPD as mandated by NEP 2020?</td><td>${filled ? esc(a.cpd50Hours || "") : ""}</td></tr>
            <tr><td>3. What is the present Pupil Teacher Ratio in the school?</td><td>${filled ? esc(a.ptrRatio || "") : ""}</td></tr>
            <tr><td>4. How many teachers have gone for in-service training? (last year)</td><td>${filled ? esc(a.teachersInService || "") : ""}</td></tr>
            <tr><td>5. Any innovative practices of teachers that helped students academically?</td><td>${filled ? esc(a.teacherInnovative || "") : ""}</td></tr>
            <tr><td>6. List the FLN activities going on in school:</td><td>${filled ? esc(a.flnActivities || "") : ""}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">22. Report by the HoI / In-Charge:</div>
        <table class="pf-table">
          <thead><tr><th style="width:26%;">AREAS</th><th>REPORT</th></tr></thead>
          <tbody>
            <tr><th>1. ACADEMIC</th><td style="height:36pt;">${filled ? esc(a.hoiAcademic || "") : ""}</td></tr>
            <tr><th>2. MAN-POWER</th><td style="height:36pt;">${filled ? esc(a.hoiManpower || "") : ""}</td></tr>
            <tr><th>3. TEACHER</th><td style="height:36pt;">${filled ? esc(a.hoiTeacher || "") : ""}</td></tr>
            <tr><th>4. STUDENTS / PARENTS</th><td style="height:36pt;">${filled ? esc(a.hoiStudents || "") : ""}</td></tr>
            <tr><th>5. PHYSICAL INFRASTRUCTURE</th><td style="height:36pt;">${filled ? esc(a.hoiInfra || "") : ""}</td></tr>
          </tbody>
        </table>

        <div class="pf-sec-head">Suggestions and Feedback by the BRC / CRC:</div>
        <div class="pf-box-text" style="min-height:70pt;">${filled ? esc(a.hoiRemarks || "") : ""}</div>

        <div class="pf-line-field">Date: <span class="pf-val">${esc(fmtDate(visit.scheduledDate))}</span></div>
        <div class="pf-sig-row-2">
          <div><div class="pf-sig-line">Signature of HOI</div><div>${esc(school.hoi)}</div></div>
          <div><div class="pf-sig-line">Signature of BRC / CRC</div><div>${esc(officerFull)}</div></div>
        </div>
      </div>

      <!-- PAGE 8: Classroom Observation Tool (A, B, Pre-Class) -->
      <div class="pf-page">
        <div class="pf-title-center">Classroom Observation Tool</div>
        <div class="pf-sec-head">A. BASIC INFORMATION:</div>
        <div class="pf-kv">
          <div>Date &amp; Time: <span class="pf-val">${esc(fmtDate(visit.scheduledDate))}</span> ${filled && visit.checkInTime ? `(${esc(visit.checkInTime)})` : ""}</div>
          <div>Name of School: <span class="pf-val">${esc(school.name)}</span></div>
          <div>Name of Teacher: ${fv(a.teacherName, "150px")}</div>
          <div>Designation: ${fv(a.teacherDesignation, "130px")}</div>
          <div>Subject: ${fv(a.subject, "130px")}</div>
          <div>Class: ${fv(a.obsClass, "80px")}</div>
          <div>Topic: ${fv(a.topic, "150px")}</div>
          <div>Duration of Observation: ${fv(a.obsDuration, "90px")}</div>
          <div>Name of Observer: <span class="pf-val">${esc(visit.officerName)}</span></div>
          <div>Designation: <span class="pf-val">${esc(roleLbl)}</span></div>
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
            <tr><td style="width:52%;">a) Whether the Lesson Plan is well-structured with logical sequencing?</td><td>${optsRow(["Adequate", "Some gaps in sequencing", "Inadequate"], a.lessonPlan)}</td></tr>
            <tr><td>b) Whether the Learning Objective is clear, measurable and aligned with Learning Outcomes?</td><td>${optsRow(["Yes", "Partially aligned", "No"], a.loAligned)}</td></tr>
            <tr><td>c) Whether the Content preparation is accurate, relevant and appropriately contextualised?</td><td>${optsRow(["Yes", "Significant gaps", "No"], a.obsContentPrep)}</td></tr>
            <tr><td>d) Whether the teacher is fully prepared for the class (readiness for classroom)?</td><td>${optsRow(["Yes", "Some preparation incomplete", "No"], a.obsReadiness)}</td></tr>
          </tbody>
        </table>
        <div class="pf-line-field">Observer's Input (If any):</div>
        <div class="pf-box-text">${filled ? esc(a.obsPreObsInput || "") : ""}</div>
      </div>

      <!-- PAGE 9: Classroom Pedagogy (C) & Post Classroom Discussion (D a–b) -->
      <div class="pf-page">
        <div class="pf-sec-head">C. CLASSROOM PEDAGOGY:</div>
        <table class="pf-table">
          <thead><tr><th style="width:30%;">Indicator</th><th>Observation Options</th></tr></thead>
          <tbody>
            ${PED_FIELDS.map((pf) => `<tr><td>${esc(pf.label)}</td><td>${optsRow(pf.opts, a[pf.k])}</td></tr>`).join("")}
          </tbody>
        </table>

        <div class="pf-sec-head">D. POST CLASSROOM DISCUSSION:</div>
        <div class="pf-line-field"><strong>a) STRENGTH:</strong></div>
        <div class="pf-box-text" style="min-height:55pt;">${filled ? esc(a.obsStrength || "") : ""}</div>
        <div class="pf-line-field"><strong>b) WEAKNESS:</strong></div>
        <div class="pf-box-text" style="min-height:55pt;">${filled ? esc(a.obsWeakness || "") : ""}</div>
      </div>

      <!-- PAGE 10: Post Classroom Discussion (c) + 3 Signatures -->
      <div class="pf-page">
        <div class="pf-sec-head">c) Any other suggestions / areas for further improvements:</div>
        <div class="pf-box-text" style="min-height:130pt;">${filled ? esc(a.obsSuggestions || "") : ""}</div>

        <div class="pf-sig-row">
          <div><div class="pf-sig-line">Sign. of Observer</div><div>${esc(officerFull)}</div></div>
          <div><div class="pf-sig-line">Sign. of Subject Teacher</div><div>${filled ? esc(a.teacherName || "") : ""}</div></div>
          <div><div class="pf-sig-line">Sign. of HoI</div><div>${esc(school.hoi)}</div></div>
        </div>
        <div class="pf-note-muted" style="margin-top:20pt;">Mode: ${filled ? "Filled Form" : "Blank Field Form (School details pre-filled)"} · Visit ID: ${esc(visit.id)}</div>
      </div>`;
  }

  window.EMMIS_SURVEY = {
    WIZARD_STEPS,
    OBS_SUB_META,
    calcStaffTotals,
    calcEnrolTotals,
    getStepCompletionStatus,
    getObsSubCompletionStatus,
    getSubmitBlockers,
    renderStepContent,
    renderOfficialPrintHtml
  };
})();
