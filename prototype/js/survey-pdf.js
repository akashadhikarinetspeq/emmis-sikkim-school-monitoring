/* ============================================================================
   EMMIS — Complete PDF-Aligned School Monitoring Format & Classroom Observation
   Single source of truth for Website Form (Steps 1–10), Pill Status Colors,
   Optional Remarks, Dynamic Repeating Tables (bottom Add Row + 1 default row),
   and Official Printout / Web Preview (Filled & Blank modes).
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

  const WIZARD_STEPS = [
    { id: "prep",     label: "1. Check-In & General Info" },
    { id: "manpower", label: "2. Man-Power & Teacher-Guardian" },
    { id: "enrol",    label: "3. Enrolment, Dropouts & SMC" },
    { id: "poshan",   label: "4. PM POSHAN & EMMIS" },
    { id: "infra",    label: "5. Infra & Safety" },
    { id: "wall",     label: "6. Wall Displays & Policy" },
    { id: "cpd",      label: "7. CPD, Grants, Schemes & Clubs" },
    { id: "teachers", label: "8. Teachers, HoI & Feedback" },
    { id: "obs",      label: "9. Classroom Observation" },
    { id: "summary",  label: "10. Photos, Preview & Submit" }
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

  // Section 7: PM POSHAN REVIEW (exact PDF question text & field types!)
  const POSHAN_FIELDS = [
    { k: "kitchenShed",        label: "Kitchen shed available", type: "yn", photoCat: "PM POSHAN Kitchen & Menu Board" },
    { k: "menuDisplayed",      label: "Has school displayed menu?", type: "yn" },
    { k: "mealAsMenu",         label: "Was the meal prepared as per displayed menu on the day of visit?", type: "yn" },
    { k: "mealStudentsCount",  label: "No. of students taking meal", type: "number" },
    { k: "adequateUtensils",   label: "Has school adequate serving utensils?", type: "yn" },
    { k: "kitchenCondition",   label: "How is the condition of kitchen shed?", type: "textarea", noRemarkBtn: true },
    { k: "diningHall",         label: "Does school have dining hall?", type: "yn" },
    { k: "mealQuality",        label: "How were the food quality and taste of meal on the day of visit?", type: "textarea", noRemarkBtn: true, live: true, ph: "e.g., Good / Average / Poor — describe quality & taste" },
    { k: "kitchenCleanliness", label: "How was the cleanliness and hygiene of kitchen?", type: "textarea", noRemarkBtn: true },
    { k: "tithiBhojCount",     label: "Number of Tithi Bhoj provided till date", type: "number" },
    { k: "poshanIssues",       label: "Any issues related to PM POSHAN?", type: "textarea", noRemarkBtn: true, ph: "Leave blank if no issues, otherwise describe here..." }
  ];

  // Section 8: EMMIS Data Verification (exact PDF question text & field types!)
  const EMMIS_FIELDS = [
    { k: "emmisSessionCfg",        label: "Academic session configuration completed?", type: "yn" },
    { k: "emmisAttTally",          label: "Physical students/teachers attendance tally with EMMIS Portal Logs?", type: "yn", live: true },
    { k: "emmisBasicProfile",      label: "General School basic Profile upgraded?", type: "yn" },
    { k: "emmisSchoolInfraUp",     label: "Has the school Infrastructure detail been upgraded?", type: "yn" },
    { k: "emmisInfraUpgraded",     label: "Physical Infrastructure details upgraded?", type: "yn" },
    { k: "emmisStaffUpgraded",     label: "Staff Profile & Employee data upgraded?", type: "yn" },
    { k: "emmisStudentRegistry",   label: "Student Registry & Personal details upgraded?", type: "yn" },
    { k: "emmisProgressCards",     label: "Student Academic Progress Cards uploaded?", type: "yn" },
    { k: "emmisTransfersResolved", label: "Students' transfers & Pending registrations resolved?", type: "yn" },
    { k: "emmisAnyOther",          label: "Any other", type: "textarea", noRemarkBtn: true, ph: "Enter any other EMMIS verification details..." }
  ];

  // Section 9: Physical Infrastructure & Safety Audit (ALL 27 items, optional Add Remark toggle)
  const INFRA_ITEMS = [
    { k: "facHoiRoom",              label: "Separate room for HoI", type: "yn" },
    { k: "facStaffRoom",            label: "Staff room for teachers", type: "yn" },
    { k: "facAdequateClass",        label: "Adequate class rooms", type: "yn" },
    { k: "facLibrary",              label: "Library room with books / Reading Corner", type: "yn" },
    { k: "facSciLab",               label: "Science Laboratory room", type: "yn" },
    { k: "facIctLab",               label: "ICT Lab / Atal Tinkering Lab / Digital Library room", type: "yn" },
    { k: "drinkingWaterActual",     label: "Safe Drinking Water Facility", type: "yn", req: true, live: true, photoCat: "Safe Drinking Water Facility" },
    { k: "facHandWash",             label: "Functional Hand Wash Basins", type: "yn" },
    { k: "facFurniture",            label: "Adequate furniture", type: "yn" },
    { k: "facHall",                 label: "Hall / Auditorium", type: "yn" },
    { k: "boysToiletActual",        label: "No. of separate Boys Toilet", type: "number", emmisKey: "boysToilet" },
    { k: "girlsToiletActual",       label: "No. of separate Girls Toilet", type: "number", emmisKey: "girlsToilet" },
    { k: "cwsnToiletActual",        label: "CWSN-Friendly Accessible Toilets & Ramps", type: "yn", live: true, photoCat: "CWSN-Friendly Toilet & Ramps" },
    { k: "facPlayground",           label: "Playground / Sports Facility", type: "yn" },
    { k: "facBoundary",             label: "Boundary Wall / Fencing", type: "yn" },
    { k: "facElectricity",          label: "Permanent / Temporary Electricity Connection", type: "select", opts: ["Permanent", "Temporary", "No"] },
    { k: "sanitaryMachine",         label: "Sanitary Napkin Vending and incinerator machine", type: "select", opts: ["Yes", "No", "N/A"], photoCat: "Sanitary Vending & Incinerator" },
    { k: "facSmartClass",           label: "Functional Smart Classroom", type: "yn" },
    { k: "facCwsnRoom",             label: "Resource room for CWSN", type: "yn" },
    { k: "computersActual",         label: "No. of functional computer / Laptop", type: "number", emmisKey: "computers" },
    { k: "firstAid",                label: "Sick Room / First Aid Box available", type: "yn" },
    { k: "fireExtinguishersActual", label: "No. of Functional Fire Extinguisher", type: "number", req: true, live: true, emmisKey: "fireExtinguishers", photoCat: "Fire Extinguisher" },
    { k: "facSportsMat",            label: "Adequate sports materials", type: "yn" },
    { k: "facLandReg",              label: "School Land Registered / Under process", type: "select", opts: ["Registered", "Under process", "No"] },
    { k: "facRainWater",            label: "Rain water harvesting structure", type: "yn" },
    { k: "facKitchenGarden",        label: "Functional Kitchen garden", type: "yn" },
    { k: "facDisplayBoard",         label: "Display Board for School, Teachers, & Students Achievements", type: "yn" }
  ];

  // Section 10: Mandatory Wall Displays (ALL 9 items)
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

  // Section 11: Compliance with National & State Policy Guidelines (ALL 6 items)
  const POLICY_ITEMS = [
    { k: "policyEbsb",       label: "Ek Bharat Shrestha Bharat" },
    { k: "tofeiFollowed",    label: "ToFEI guidelines" },
    { k: "policyNasha",      label: "Nasha Mukt Vidyalaya Abhiyaan Guidelines" },
    { k: "pocsoAwareness",   label: "POCSO & COPTA-2003 Awareness Guidelines" },
    { k: "fireDrillDone",    label: "Disaster Management — Mock drill", live: true, photoCat: "Policy & Safety Drill" },
    { k: "policyFridayFire", label: "Friday Safety Fire" }
  ];

  // Section 19: Scholarships & Incentive Programs (ALL 7 items)
  const SCHOLARSHIP_ITEMS = [
    { k: "hcm",     label: "HCM Merit Scholarship" },
    { k: "prerna",  label: "Prerna Merit Scholarship" },
    { k: "expo",    label: "Exposure Tour" },
    { k: "kala",    label: "Kala Utsav" },
    { k: "nmms",    label: "NMMS Scholarship" },
    { k: "inspire", label: "Inspire & Manak Award" },
    { k: "other",   label: "Any other Schemes" }
  ];

  // Section 20: Co-Curricular Clubs (ALL 9 items)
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

  // Classroom Observation Pedagogy Indicators (a–k)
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

  // Photo-required category summary list for Step 1 walkthrough
  const REQUIRED_PHOTO_GUIDE = [
    "PM POSHAN Kitchen & Menu Board",
    "Safe Drinking Water Facility",
    "CWSN-Friendly Toilet & Ramps",
    "Sanitary Vending & Incinerator",
    "Fire Extinguisher",
    "Mandatory Wall Displays",
    "Policy & Safety Drill"
  ];

  function calcStaffTotals(a) {
    let regSum = 0, probSum = 0, attSum = 0, hasAny = false;
    let hasAttOverflow = false;
    STAFF_CATS.forEach(({ key }) => {
      const r = a[`st_${key}_reg`], p = a[`st_${key}_prob`], at = a[`st_${key}_att`];
      if (isFilled(r) || isFilled(p) || isFilled(at)) hasAny = true;
      const rowTot = Number(r || 0) + Number(p || 0);
      if (isFilled(at) && Number(at) > rowTot) hasAttOverflow = true;
      regSum += Number(r || 0);
      probSum += Number(p || 0);
      attSum += Number(at || 0);
    });
    return { hasAny, regSum, probSum, total: regSum + probSum, attSum, hasAttOverflow };
  }

  function calcEnrolTotals(a) {
    let bSum = 0, gSum = 0, cwsnSum = 0, attSum = 0, hasAny = false;
    let hasAttOverflow = false;
    ENROL_CATS.forEach(({ key }) => {
      const b = a[`en_${key}_b`], g = a[`en_${key}_g`], c = a[`en_${key}_cwsn`], at = a[`en_${key}_att`];
      if (isFilled(b) || isFilled(g) || isFilled(c) || isFilled(at)) hasAny = true;
      const rowTot = Number(b || 0) + Number(g || 0);
      if (isFilled(at) && Number(at) > rowTot) hasAttOverflow = true;
      bSum += Number(b || 0);
      gSum += Number(g || 0);
      cwsnSum += Number(c || 0);
      attSum += Number(at || 0);
    });
    return { hasAny, bSum, gSum, total: bSum + gSum, cwsnSum, attSum, hasAttOverflow };
  }

  // Ensures 1 blank row is open by default on repeating tables
  function ensureDefaultRow(a, key) {
    if (!Array.isArray(a[key])) a[key] = [{}];
    return a[key];
  }

  function hasNonEmptyRow(a, key) {
    if (!Array.isArray(a[key])) return false;
    return a[key].some((r) => r && Object.values(r).some((v) => isFilled(v)));
  }

  // Derived Yes/No from whether dependent form fields are filled (no redundant Yes/No!)
  function isTgImplemented(a) {
    return isFilled(a.tgProgress) || isFilled(a.tgObservation) || isFilled(a.tgSuggestions);
  }

  function renderDynamicTable(listKey, title, cols, rows, dis) {
    return `
      <div class="mb-2">
        <div class="fw-semibold small text-dark mb-2">${title}</div>
        <div class="pdf-entry-table-wrap mb-2">
          <table class="pdf-entry-table">
            <thead>
              <tr>
                <th style="width:42px;text-align:center;">Sl.</th>
                ${cols.map((c) => `<th>${c.label}</th>`).join("")}
                ${dis ? "" : `<th style="width:46px;text-align:center;">Del</th>`}
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map((row, idx) => `
                <tr>
                  <td class="mob-card-title text-center small text-muted"><span class="fw-bold text-primary">#${idx + 1}</span></td>
                  ${cols.map((c) => `<td data-label="${esc(c.label)}" class="${cols.length <= 3 || c.full || c.type === "textarea" ? "mob-full" : ""}">
                    ${c.type === "select"
                      ? `<select class="form-select" data-row-key="${listKey}" data-row-idx="${idx}" data-row-col="${c.key}" ${dis}>
                          <option value="">—</option>
                          ${c.opts.map((o) => `<option value="${esc(o)}" ${row[c.key] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}
                        </select>`
                      : c.type === "textarea"
                        ? `<textarea class="form-control auto-grow" rows="1" data-row-key="${listKey}" data-row-idx="${idx}" data-row-col="${c.key}" ${dis} placeholder="${esc(c.ph || "")}">${esc(row[c.key] ?? "")}</textarea>`
                        : `<input type="${c.type || "text"}" class="form-control" data-row-key="${listKey}" data-row-idx="${idx}" data-row-col="${c.key}" value="${esc(row[c.key] ?? "")}" ${dis} placeholder="${esc(c.ph || "")}">`}
                  </td>`).join("")}
                  ${dis ? "" : `<td class="mob-del-cell text-center"><button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-del-row="${listKey}" data-row-idx="${idx}" style="min-block-size:28px;font-size:.73rem;" aria-label="Remove row"><i class="bi bi-trash me-1"></i><span class="d-md-none">Remove</span></button></td>`}
                </tr>`).join("") : `<tr class="pdf-empty-row"><td colspan="${cols.length + (dis ? 1 : 2)}" class="text-center text-muted small py-2">No entries added.</td></tr>`}
            </tbody>
          </table>
        </div>
        ${dis ? "" : `<div class="d-flex justify-content-end">
          <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2" style="min-block-size:30px;font-size:.76rem;" data-add-row="${listKey}">
            <i class="bi bi-plus-circle me-1"></i>Add Row
          </button>
        </div>`}
      </div>`;
  }

  function statusFromKeys(a, allKeys, reqKeys = []) {
    const filledCount = allKeys.filter((k) => isFilled(a[k])).length;
    if (filledCount === 0) return "empty";
    if (filledCount >= allKeys.length) return "done";
    if (reqKeys.length > 0 && reqKeys.every((k) => isFilled(a[k]))) return "req-done";
    return "partial";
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
        const st = calcStaffTotals(a);
        const keys = ["nt_reg", "nt_prob", "nt_att", "staffAbsenceNote", "tgProgress", "tgObservation", "tgSuggestions"];
        STAFF_CATS.forEach(({ key }) => keys.push(`st_${key}_reg`, `st_${key}_prob`, `st_${key}_att`));
        const res = statusFromKeys(a, keys, []);
        if (st.hasAny && res === "partial") return "req-done";
        return res;
      }
      case 2: {
        const keys = ["irregularInitiative", "smcConstituted", "smdcConstituted", "smcOther", "smcObservation", "smcSuggestions", "smcRte", "smcFreq", "smcActivePart"];
        ENROL_CATS.forEach(({ key }) => keys.push(`en_${key}_b`, `en_${key}_g`, `en_${key}_cwsn`, `en_${key}_att`));
        const st = statusFromKeys(a, keys, []);
        if (st === "empty" && (hasNonEmptyRow(a, "enrolInitiatives") || hasNonEmptyRow(a, "dropoutRows") || hasNonEmptyRow(a, "ooscRows") || hasNonEmptyRow(a, "dropoutInitiatives"))) return "partial";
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
        if (st === "empty" && (hasNonEmptyRow(a, "cpdTrainedRows") || hasNonEmptyRow(a, "cpdUntrainedRows"))) return "partial";
        return st;
      }
      case 7:
        return statusFromKeys(a, ["teachersLessonPlans", "cpd50Hours", "ptrRatio", "teachersInService", "teacherInnovative", "flnActivities", "hoiAcademic", "hoiManpower", "hoiTeacher", "hoiStudents", "hoiInfra", "hoiRemarks"], []);
      case 8:
        return statusFromKeys(a, [
          "obsClass", "obsDuration", "teacherName", "teacherDesignation", "subject", "topic",
          "obsStudentsCount", "obsSubPeriods", "obsWorkload", "obsDiary", "lessonPlan", "loAligned", "obsContentPrep", "obsReadiness",
          ...PED_FIELDS.map((p) => p.k), "obsStrength", "obsWeakness", "obsSuggestions"
        ], ["teacherName", "subject"]);
      case 9: {
        const hasPhotos = (visit.photos || []).length > 0;
        const hasRating = isFilled(a.manualTrafficLight) || isFilled(visit.trafficLight);
        if (visit.status === "Submitted" || (hasPhotos && hasRating)) return "done";
        if (hasPhotos || hasRating || isFilled(a.trafficLightRemark)) return "partial";
        return "empty";
      }
      default: return "empty";
    }
  }

  function getSubmitBlockers(visit) {
    const a = visit.answers || {}, errs = [];
    if (!visit.checkedIn) errs.push({ text: "Complete On-Campus Check-In (Step 1).", stepIdx: 0 });
    const st = calcStaffTotals(a);
    if (!st.hasAny && !isFilled(a.teachersActual)) errs.push({ text: "Enter Teaching Staff counts (Step 2).", stepIdx: 1 });
    if (st.hasAttOverflow) errs.push({ text: "Teaching Staff attendance cannot exceed row Total (Step 2).", stepIdx: 1 });
    const ntTot = Number(a.nt_reg || 0) + Number(a.nt_prob || 0);
    if (isFilled(a.nt_att) && Number(a.nt_att) > ntTot) errs.push({ text: "Non-Teaching Staff attendance cannot exceed Total (Step 2).", stepIdx: 1 });
    const en = calcEnrolTotals(a);
    if (en.hasAttOverflow) errs.push({ text: "Student attendance cannot exceed row Total (Step 3).", stepIdx: 2 });
    if (!isFilled(a.drinkingWaterActual)) errs.push({ text: "Select Safe Drinking Water Facility status (Step 5).", stepIdx: 4 });
    if (!isFilled(a.fireExtinguishersActual)) errs.push({ text: "Enter No. of Functional Fire Extinguishers (Step 5).", stepIdx: 4 });
    if (!isFilled(a.teacherName)) errs.push({ text: "Enter Subject Teacher Name (Step 9 · Section A).", stepIdx: 8, obsSub: "A" });
    if (!isFilled(a.subject)) errs.push({ text: "Enter Subject (Step 9 · Section A).", stepIdx: 8, obsSub: "A" });
    if ((visit.photos || []).length === 0) errs.push({ text: "Capture at least 1 geo-tagged site photo (Step 10).", stepIdx: 9 });
    if (!isFilled(a.manualTrafficLight) && !isFilled(visit.trafficLight)) errs.push({ text: "Mark the school status as Green, Yellow, or Red (Step 10).", stepIdx: 9 });
    return errs;
  }

  function ynSelect(field, val, dis, live = false, opts = ["Yes", "No"]) {
    return `<select class="form-select form-select-sm" data-field="${field}" ${live ? 'data-live-refresh="1"' : ""} ${dis}>
      <option value="">Select...</option>
      ${opts.map((o) => `<option value="${esc(o)}" ${val === o ? "selected" : ""}>${esc(o)}</option>`).join("")}
    </select>`;
  }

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

  // Question row with optional collapsible "+ Add Remark" button
  // Rule: if a remark already has text, ALWAYS show it with NO hide option!
  function renderQRow({ field, label, type, opts, live, req, emmisVal, isFireMismatch, photoCat, ph, noRemarkBtn }, visit, a, dis, openRemarks) {
    const remKey = `${field}_rem`;
    const remVal = a[remKey] || "";
    const hasRemText = isFilled(remVal);
    const remOpen = !noRemarkBtn && (hasRemText || (openRemarks && openRemarks[field]));
    const showRemToggle = !noRemarkBtn && !dis && !hasRemText;
    const isTextarea = type === "textarea";

    let controlHtml = "";
    if (type === "yn") controlHtml = ynSelect(field, a[field], dis, !!live);
    else if (type === "select") controlHtml = ynSelect(field, a[field], dis, !!live, opts);
    else if (type === "number") controlHtml = `<input type="number" min="0" class="form-control form-control-sm" data-field="${field}" ${live ? 'data-live-refresh="1"' : ""} value="${esc(a[field] ?? "")}" ${dis} placeholder="Count">`;
    else if (isTextarea) controlHtml = `<textarea class="form-control form-control-sm auto-grow" rows="1" data-field="${field}" ${live ? 'data-live-refresh="1"' : ""} ${dis} placeholder="${esc(ph || "Write your answer...")}">${esc(a[field] ?? "")}</textarea>`;
    else controlHtml = `<input type="text" class="form-control form-control-sm" data-field="${field}" value="${esc(a[field] ?? "")}" ${dis} placeholder="${esc(ph || "")}">`;

    return `
      <div class="pdf-q-row ${isTextarea ? "pdf-q-full" : ""}">
        <div class="small text-dark">
          ${label}${req ? ' <span class="text-danger">*</span>' : ""}
          ${emmisVal !== null && emmisVal !== undefined ? `<span class="badge text-bg-light border text-muted ms-1" style="font-size:.66rem;">EMMIS: ${emmisVal}</span>` : ""}
          ${isFireMismatch ? `<div class="text-danger fw-semibold" style="font-size:.72rem;"><i class="bi bi-exclamation-triangle-fill me-1"></i>Mismatch with EMMIS (${emmisVal})</div>` : ""}
          ${inlinePhotoChip(visit, photoCat, dis)}
          ${showRemToggle ? `<div class="mt-1"><button type="button" class="remark-toggle-btn" data-toggle-rem="${field}"><i class="bi ${remOpen ? "bi-chevron-up" : "bi-chat-left-text"}"></i>${remOpen ? "Hide Remark" : "Add Remark"}</button></div>` : ""}
        </div>
        <div>${controlHtml}</div>
        ${remOpen ? `<div class="pdf-q-remark-wrap">
          <textarea class="form-control form-control-sm auto-grow" rows="1" data-field="${remKey}" data-rem-parent="${field}" ${dis} placeholder="Add remark for: ${esc(label)}">${esc(remVal)}</textarea>
        </div>` : ""}
      </div>`;
  }

  function renderStepContent(ctx) {
    const { stepIdx, visit, school, a, readOnly, tlLive, pendingItems, state, data, fmtDate, nowLabel, showHealth, trafficBadge, stepPillIcon, previousOpenATTs, getDistrict, getBlock, getCRC } = ctx;
    const dis = readOnly ? "disabled" : "";
    const openRemarks = state.openRemarks || {};
    const roleLbl = data.ROLE_LABELS[visit.officerRole] || "CRCC";
    const officerLabel = formatOfficer(visit.officerName, roleLbl);

    // STEP 1: Check-In, General Info & Walkthrough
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

        <!-- Compact Walkthrough: What's inside, What to prepare, Where geo-tagged photos are needed -->
        <div class="walkthrough-box mb-3 small">
          <div class="fw-bold text-dark mb-2"><i class="bi bi-compass me-1 text-primary"></i>Before You Begin — Quick Walkthrough</div>
          <div class="row g-3">
            <div class="col-md-4">
              <div class="fw-semibold text-primary mb-1">What This Form Contains</div>
              <ul class="mb-0 ps-3 text-secondary" style="line-height:1.45;">
                <li>Man-Power &amp; Teacher-Guardian</li>
                <li>Enrolment, Dropouts &amp; SMC/SMDC</li>
                <li>PM POSHAN &amp; EMMIS Verification</li>
                <li>Infra, Wall Displays &amp; Policy</li>
                <li>CPD, Grants, Schemes &amp; Clubs</li>
                <li>Teachers, HoI Report &amp; Feedback</li>
                <li>Classroom Observation (A–D)</li>
              </ul>
            </div>
            <div class="col-md-4">
              <div class="fw-semibold text-primary mb-1">Keep Ready Before Filling</div>
              <ul class="mb-0 ps-3 text-secondary" style="line-height:1.45;">
                <li>Staff &amp; student attendance registers</li>
                <li>PM POSHAN kitchen &amp; menu details</li>
                <li>EMMIS portal update status</li>
                <li>Dropout / OOSC &amp; SMC/SMDC records</li>
                <li>CPD training list &amp; SDP copy</li>
                <li>Scholarship &amp; club counts</li>
              </ul>
            </div>
            <div class="col-md-4">
              <div class="fw-semibold text-success mb-1"><i class="bi bi-geo-alt-fill me-1"></i>Geo-Tagged Photos Needed</div>
              <div class="d-flex flex-wrap gap-1">
                ${REQUIRED_PHOTO_GUIDE.map((g) => `<span class="badge bg-white text-dark border fw-normal" style="font-size:.69rem;">${esc(g)}</span>`).join("")}
              </div>
              <div class="text-muted mt-1" style="font-size:.7rem;">Capture all geo-tagged photos while on campus.</div>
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
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <h3 class="h6 fw-bold mb-0"><i class="bi bi-list-check text-primary me-1"></i>Follow-Up Verification — School Actions Due Till Today (${previousOpenATTs.length})</h3>
          <span class="text-muted" style="font-size:.72rem;">Verified-closed items are hidden on future visits unless re-opened.</span>
        </div>
        ${previousOpenATTs.length ? `<div class="d-flex flex-column gap-2">
          ${previousOpenATTs.map((x) => {
            const isClosed = x.status === "Closed";
            const isVerified = !!x.crcVerified;
            const statusCls = isClosed ? "text-bg-success" : x.status === "Overdue (ANTR)" ? "text-bg-danger" : x.status === "In Progress" ? "text-bg-info text-white" : "text-bg-warning text-dark";
            return `<div class="p-2 p-md-3 rounded-2 border ${isVerified ? "bg-success bg-opacity-10 border-success" : isClosed ? "bg-warning bg-opacity-10 border-warning" : "bg-white"}">
              <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                <div class="min-w-0 flex-grow-1">
                  <div class="d-flex flex-wrap align-items-center gap-1 mb-1">
                    <span class="badge ${statusCls}" style="font-size:.66rem;">${esc(x.status)}</span>
                    ${x.isMismatch ? `<span class="badge text-bg-warning text-dark" style="font-size:.65rem;">EMMIS Mismatch</span>` : ""}
                    ${isVerified ? `<span class="badge text-bg-success" style="font-size:.65rem;"><i class="bi bi-patch-check-fill me-1"></i>Verified Done (${esc(fmtDate(x.crcVerifiedDate || ""))})</span>` : ""}
                    <span class="text-muted small" style="font-size:.72rem;">${esc(x.id)} · Due: ${esc(fmtDate(x.dueDate))}</span>
                  </div>
                  <div class="small fw-semibold text-dark">${esc(x.issue)}</div>
                  ${x.atrRemarks ? `<div class="text-success small mt-1" style="font-size:.74rem;"><strong>School ATR:</strong> ${esc(x.atrRemarks)}</div>` : ""}
                  ${x.reopenRemark ? `<div class="text-danger small mt-1" style="font-size:.74rem;"><strong>Re-opened Remark:</strong> ${esc(x.reopenRemark)}</div>` : ""}
                  ${x.atrProofDataUrl ? `<div class="mt-2 d-flex align-items-center gap-2"><img src="${x.atrProofDataUrl}" alt="ATR proof" style="width:52px;height:38px;object-fit:cover;border-radius:3px;border:1px solid #cbd5e1;"><span class="small text-muted">${esc(x.atrProofName || "Proof attached")}</span></div>` : (x.atrProofName ? `<div class="mt-1 small text-primary"><i class="bi bi-paperclip me-1"></i>${esc(x.atrProofName)}</div>` : "")}
                </div>
                ${!readOnly ? `<div class="d-flex flex-wrap gap-1 flex-shrink-0">
                  <button type="button" class="btn btn-sm ${isVerified ? "btn-success" : "btn-outline-success"}" style="min-block-size:30px;font-size:.73rem;" data-act-verify="${esc(x.id)}" ${isVerified ? "disabled" : ""}><i class="bi bi-check2-circle me-1"></i>${isVerified ? "Verified" : "Verify Done"}</button>
                  <button type="button" class="btn btn-sm btn-outline-danger" style="min-block-size:30px;font-size:.73rem;" data-act-reopen="${esc(x.id)}"><i class="bi bi-arrow-counterclockwise me-1"></i>${isClosed ? "Re-open" : "Keep Open / Remark"}</button>
                </div>` : ""}
              </div>
            </div>`;
          }).join("")}
        </div>` : `<div class="alert alert-light border small text-success mb-0"><i class="bi bi-check-circle-fill me-1"></i>No pending or unverified closed actions due on or before today.</div>`}`}`;
    }

    // STEP 2: Man-Power Status (i, ii, iii) & Teacher-Guardian System (no Yes/No dropdown!)
    if (stepIdx === 1) {
      const st = calcStaffTotals(a);
      const ntTotal = Number(a.nt_reg || 0) + Number(a.nt_prob || 0);
      const ntOverflow = isFilled(a.nt_att) && Number(a.nt_att) > ntTotal;
      const tMismatch = st.hasAny && st.total !== school.emmis.teachers;
      return `
        <h2 class="h5 fw-bold mb-2">Man-Power Status &amp; Teacher-Guardian System</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">2. Man-Power Status</div>
          <div class="pdf-subcard-body">
            <div class="fw-semibold small text-dark mb-2">i) Teaching Staff <span class="text-muted fw-normal">(EMMIS Total: <strong>${school.emmis.teachers}</strong>)</span></div>
            <div class="pdf-entry-table-wrap mb-2">
              <table class="pdf-entry-table">
                <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
                <tbody>
                  ${STAFF_CATS.map(({ key, label }) => {
                    const rowSum = Number(a[`st_${key}_reg`] || 0) + Number(a[`st_${key}_prob`] || 0);
                    const attVal = a[`st_${key}_att`];
                    const rowOver = isFilled(attVal) && Number(attVal) > rowSum;
                    return `<tr>
                      <td class="mob-card-title fw-semibold px-2">${label}</td>
                      <td data-label="Regular"><input type="number" min="0" class="form-control" data-field="st_${key}_reg" data-live-refresh="1" value="${esc(a[`st_${key}_reg`] ?? "")}" ${dis}></td>
                      <td data-label="Probationary"><input type="number" min="0" class="form-control" data-field="st_${key}_prob" data-live-refresh="1" value="${esc(a[`st_${key}_prob`] ?? "")}" ${dis}></td>
                      <td data-label="Total" class="mob-inline-stat text-center fw-semibold">${isFilled(a[`st_${key}_reg`]) || isFilled(a[`st_${key}_prob`]) ? rowSum : "—"}</td>
                      <td data-label="Attendance on day of visit">
                        <input type="number" min="0" max="${rowSum}" class="form-control ${rowOver ? "is-invalid" : ""}" data-field="st_${key}_att" data-live-refresh="1" data-max-total="${rowSum}" value="${esc(attVal ?? "")}" ${dis}>
                        ${rowOver ? `<div class="text-danger" style="font-size:.69rem;">Cannot exceed ${rowSum}</div>` : ""}
                      </td>
                    </tr>`;
                  }).join("")}
                  <tr class="total-row">
                    <td class="mob-card-title">Total (Auto-calculated)</td>
                    <td data-label="Regular" class="mob-inline-stat text-center">${st.hasAny ? st.regSum : "—"}</td>
                    <td data-label="Probationary" class="mob-inline-stat text-center">${st.hasAny ? st.probSum : "—"}</td>
                    <td data-label="Total" class="mob-inline-stat text-center">${st.hasAny ? st.total : "—"}</td>
                    <td data-label="Attendance on day of visit" class="mob-inline-stat text-center">${st.hasAny ? st.attSum : "—"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            ${tMismatch ? `<div class="mismatch-alert mb-3"><i class="bi bi-exclamation-triangle-fill me-1"></i><strong>EMMIS Conflict:</strong> EMMIS shows <strong>${school.emmis.teachers}</strong> teaching staff, but the entered total is <strong>${st.total}</strong>.</div>` : ""}

            <hr class="my-3">
            <div class="fw-semibold small text-dark mb-2">ii) Non-Teaching Staff <span class="text-muted fw-normal">(EMMIS Total: <strong>${school.emmis.nonTeaching}</strong>)</span></div>
            <div class="pdf-entry-table-wrap mb-3">
              <table class="pdf-entry-table">
                <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
                <tbody>
                  <tr>
                    <td class="mob-card-title fw-semibold px-2">Staff</td>
                    <td data-label="Regular"><input type="number" min="0" class="form-control" data-field="nt_reg" data-live-refresh="1" value="${esc(a.nt_reg ?? "")}" ${dis}></td>
                    <td data-label="Probationary"><input type="number" min="0" class="form-control" data-field="nt_prob" data-live-refresh="1" value="${esc(a.nt_prob ?? "")}" ${dis}></td>
                    <td data-label="Total" class="mob-inline-stat text-center fw-semibold">${isFilled(a.nt_reg) || isFilled(a.nt_prob) ? ntTotal : "—"}</td>
                    <td data-label="Attendance on day of visit">
                      <input type="number" min="0" max="${ntTotal}" class="form-control ${ntOverflow ? "is-invalid" : ""}" data-field="nt_att" data-live-refresh="1" data-max-total="${ntTotal}" value="${esc(a.nt_att ?? "")}" ${dis}>
                      ${ntOverflow ? `<div class="text-danger" style="font-size:.69rem;">Cannot exceed ${ntTotal}</div>` : ""}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <hr class="my-3">
            <div class="fw-semibold small text-dark mb-1">iii) Attendance Remarks</div>
            <label class="form-label small text-muted">Whether any instances of habitual unauthorized absence or irregular attendance of teachers/staff were observed? If yes, what administrative steps have been taken by HoI/Incharge?</label>
            <textarea class="form-control auto-grow" rows="2" data-field="staffAbsenceNote" ${dis} placeholder="Enter details and administrative steps taken (if any)...">${esc(a.staffAbsenceNote || "")}</textarea>
          </div>
        </div>

        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">3. Teacher-Guardian System Implementation</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-12 small d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span><strong>i) Whether the Teacher-Guardian System has been implemented in school?</strong> <span class="text-muted">(Fill below if implemented)</span></span>
              <span class="badge ${isTgImplemented(a) ? "text-bg-success" : "text-bg-light border text-muted"}">${isTgImplemented(a) ? "Marked: Yes (Details filled)" : "Not filled"}</span>
            </div>
            <div class="col-12"><label class="form-label small">Details on progress of Teacher-Guardian System</label><textarea class="form-control auto-grow" rows="2" data-field="tgProgress" ${dis}>${esc(a.tgProgress || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Observation</label><textarea class="form-control auto-grow" rows="2" data-field="tgObservation" ${dis}>${esc(a.tgObservation || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Suggestions</label><textarea class="form-control auto-grow" rows="2" data-field="tgSuggestions" ${dis}>${esc(a.tgSuggestions || "")}</textarea></div>
          </div>
        </div>`;
    }

    // STEP 3: Enrolment (Sec 4), Dropouts (Sec 5) & Governance/SMC (Sec 6)
    if (stepIdx === 2) {
      const en = calcEnrolTotals(a);
      const enrolInitRows = ensureDefaultRow(a, "enrolInitiatives");
      const dropoutRows = ensureDefaultRow(a, "dropoutRows");
      const ooscRows = ensureDefaultRow(a, "ooscRows");
      const dropoutInitRows = ensureDefaultRow(a, "dropoutInitiatives");

      return `
        <h2 class="h5 fw-bold mb-2">Enrolment, Dropouts &amp; Statutory Committees</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">4. Students Enrolment, Attendance Metrics &amp; Retention Interventions</div>
          <div class="pdf-subcard-body">
            <div class="pdf-entry-table-wrap mb-3">
              <table class="pdf-entry-table">
                <thead><tr><th>Category</th><th>No. of Boys</th><th>No. of Girls</th><th>Total</th><th>CWSN (if any)</th><th>Students' attendance on day of visit</th></tr></thead>
                <tbody>
                  ${ENROL_CATS.map(({ key, label }) => {
                    const rowSum = Number(a[`en_${key}_b`] || 0) + Number(a[`en_${key}_g`] || 0);
                    const attVal = a[`en_${key}_att`];
                    const rowOver = isFilled(attVal) && Number(attVal) > rowSum;
                    return `<tr>
                      <td class="mob-card-title fw-semibold px-2">${label}</td>
                      <td data-label="No. of Boys"><input type="number" min="0" class="form-control" data-field="en_${key}_b" data-live-refresh="1" value="${esc(a[`en_${key}_b`] ?? "")}" ${dis}></td>
                      <td data-label="No. of Girls"><input type="number" min="0" class="form-control" data-field="en_${key}_g" data-live-refresh="1" value="${esc(a[`en_${key}_g`] ?? "")}" ${dis}></td>
                      <td data-label="Total" class="mob-inline-stat text-center fw-semibold">${isFilled(a[`en_${key}_b`]) || isFilled(a[`en_${key}_g`]) ? rowSum : "—"}</td>
                      <td data-label="CWSN (if any)"><input type="number" min="0" class="form-control" data-field="en_${key}_cwsn" data-live-refresh="1" value="${esc(a[`en_${key}_cwsn`] ?? "")}" ${dis}></td>
                      <td data-label="Attendance on day of visit" class="mob-full">
                        <input type="number" min="0" max="${rowSum}" class="form-control ${rowOver ? "is-invalid" : ""}" data-field="en_${key}_att" data-live-refresh="1" data-max-total="${rowSum}" value="${esc(attVal ?? "")}" ${dis}>
                        ${rowOver ? `<div class="text-danger" style="font-size:.69rem;">Cannot exceed ${rowSum}</div>` : ""}
                      </td>
                    </tr>`;
                  }).join("")}
                  <tr class="total-row">
                    <td class="mob-card-title">Total <span class="text-muted fw-normal">(EMMIS: ${school.emmis.enrollment})</span></td>
                    <td data-label="Boys" class="mob-inline-stat text-center">${en.hasAny ? en.bSum : "—"}</td>
                    <td data-label="Girls" class="mob-inline-stat text-center">${en.hasAny ? en.gSum : "—"}</td>
                    <td data-label="Total" class="mob-inline-stat text-center">${en.hasAny ? en.total : "—"}</td>
                    <td data-label="CWSN" class="mob-inline-stat text-center">${en.hasAny ? en.cwsnSum : "—"}</td>
                    <td data-label="Attendance on day of visit" class="mob-inline-stat mob-full text-center">${en.hasAny ? en.attSum : "—"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="mb-3"><label class="form-label small">i) Has school identified any irregular students? If yes, what initiative has been taken by the school/teachers?</label><textarea class="form-control auto-grow" rows="2" data-field="irregularInitiative" ${dis}>${esc(a.irregularInitiative || "")}</textarea></div>
            ${renderDynamicTable("enrolInitiatives", "ii) Has the school/teacher taken any initiatives to increase the enrolment? (Fill below if yes)", [
              { key: "initiative", label: "Initiative taken by the school/teacher", type: "textarea" },
              { key: "observation", label: "Observation", type: "textarea" },
              { key: "suggestions", label: "Suggestions", type: "textarea" }
            ], enrolInitRows, dis)}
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
              { key: "remarks", label: "Remarks", type: "textarea", full: true }
            ], dropoutRows, dis)}
            <hr class="my-3">
            ${renderDynamicTable("ooscRows", "ii) Number of Out of School Children admitted in age-appropriate classroom or mainstreamed in age-appropriate classes (current academic year)", [
              { key: "name", label: "Name" },
              { key: "gender", label: "Gender", type: "select", opts: ["Boy", "Girl", "Other"] },
              { key: "age", label: "Age", type: "number" },
              { key: "cls", label: "Class" },
              { key: "remarks", label: "Remarks", type: "textarea", full: true }
            ], ooscRows, dis)}
            <hr class="my-3">
            ${renderDynamicTable("dropoutInitiatives", "iii) Any initiative taken by the school to check drop-outs?", [
              { key: "initiative", label: "Initiative taken by the school", type: "textarea" },
              { key: "observation", label: "Observation", type: "textarea" },
              { key: "suggestions", label: "Suggestions", type: "textarea" }
            ], dropoutInitRows, dis)}
          </div>
        </div>

        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">6. Institutional Governance &amp; Statutory Committees</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-12 small fw-semibold text-dark pb-0 mb-0">i) Has the school constituted the following committees?</div>
            <div class="col-6 col-md-3"><label class="form-label small">SMC</label>${ynSelect("smcConstituted", a.smcConstituted, dis)}</div>
            <div class="col-6 col-md-3"><label class="form-label small">SMDC</label>${ynSelect("smdcConstituted", a.smdcConstituted, dis)}</div>
            <div class="col-md-6"><label class="form-label small">Any other</label><textarea class="form-control form-control-sm auto-grow" rows="1" data-field="smcOther" ${dis}>${esc(a.smcOther || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Observation</label><textarea class="form-control auto-grow" rows="2" data-field="smcObservation" ${dis}>${esc(a.smcObservation || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">Suggestions</label><textarea class="form-control auto-grow" rows="2" data-field="smcSuggestions" ${dis}>${esc(a.smcSuggestions || "")}</textarea></div>
            <div class="col-12"><label class="form-label small">ii) Do the representation members of SMC/SMDC are as per the RTE guidelines?</label><div style="max-width:200px;">${ynSelect("smcRte", a.smcRte, dis)}</div></div>
            <div class="col-12"><label class="form-label small">iii) How often their meeting conducted?</label><input class="form-control form-control-sm" data-field="smcFreq" value="${esc(a.smcFreq || "")}" ${dis} placeholder="e.g., Monthly / Quarterly"></div>
            <div class="col-12"><label class="form-label small">iv) Do they take active participation in school administrative developmental task?</label><div class="d-flex flex-wrap gap-2"><div style="min-width:150px;">${ynSelect("smcActivePart", a.smcActivePart, dis)}</div><textarea class="form-control form-control-sm auto-grow flex-grow-1" rows="1" data-field="smcActiveNote" ${dis} placeholder="Remarks (optional)">${esc(a.smcActiveNote || "")}</textarea></div></div>
          </div>
        </div>`;
    }

    // STEP 4: PM POSHAN Review (Sec 7) & EMMIS Data Verification (Sec 8)
    if (stepIdx === 3) {
      return `
        <h2 class="h5 fw-bold mb-2">PM POSHAN Review &amp; EMMIS Data Verification</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">7. PM POSHAN Review</div>
          <div class="pdf-subcard-body">
            <div class="mb-2" style="max-width:380px;">
              <label class="form-label small">PM Poshan In-Charge</label>
              <input class="form-control form-control-sm" data-field="poshanIncharge" value="${esc(a.poshanIncharge || "")}" ${dis}>
            </div>
            ${POSHAN_FIELDS.map((f) => renderQRow({ field: f.k, ...f }, visit, a, dis, openRemarks)).join("")}
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">8. Education Management Information System (EMMIS) Data Verification</div>
          <div class="pdf-subcard-body">
            <div class="mb-2" style="max-width:380px;">
              <label class="form-label small">EMMIS Data In-Charge</label>
              <input class="form-control form-control-sm" data-field="emmisIncharge" value="${esc(a.emmisIncharge || "")}" ${dis}>
            </div>
            ${EMMIS_FIELDS.map((f) => renderQRow({ field: f.k, ...f }, visit, a, dis, openRemarks)).join("")}
          </div>
        </div>`;
    }

    // STEP 5: Physical Infrastructure & Safety Audit (Sec 9 — ALL 27 items, optional Add Remark)
    if (stepIdx === 4) {
      return `
        <h2 class="h5 fw-bold mb-2">9. Physical Infrastructure &amp; Safety Audit</h2>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">All Facility Indicators (27 items)</div>
          <div class="pdf-subcard-body">
            ${INFRA_ITEMS.map((item) => {
              const emmisVal = item.emmisKey ? school.emmis[item.emmisKey] : null;
              const isFireMismatch = item.k === "fireExtinguishersActual" && isFilled(a.fireExtinguishersActual) && Number(a.fireExtinguishersActual) < school.emmis.fireExtinguishers;
              return renderQRow({ field: item.k, ...item, emmisVal, isFireMismatch }, visit, a, dis, openRemarks);
            }).join("")}
          </div>
        </div>`;
    }

    // STEP 6: Wall Displays (Sec 10) & Policy Guidelines (Sec 11) — optional Add Remark
    if (stepIdx === 5) {
      return `
        <h2 class="h5 fw-bold mb-2">Mandatory Wall Displays &amp; Policy Guidelines</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">10. Mandatory Wall Displays &amp; Public Information</div>
          <div class="pdf-subcard-body">
            ${WALL_ITEMS.map((item) => renderQRow({ field: item.k, label: item.label, type: "yn", live: item.live, photoCat: item.photoCat }, visit, a, dis, openRemarks)).join("")}
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">11. Compliance with National &amp; State Policy Guidelines</div>
          <div class="pdf-subcard-body">
            ${POLICY_ITEMS.map((item) => renderQRow({ field: item.k, label: item.label, type: "yn", live: item.live, photoCat: item.photoCat }, visit, a, dis, openRemarks)).join("")}
          </div>
        </div>`;
    }

    // STEP 7: CPD (Sec 12 combined!), Grants/SDP/Community/Vidyanjali (14 -> 15 -> 16 -> 17 -> 18!), Schemes (19), Clubs (20)
    if (stepIdx === 6) {
      const cpdTrained = ensureDefaultRow(a, "cpdTrainedRows");
      const cpdUntrained = ensureDefaultRow(a, "cpdUntrainedRows");
      return `
        <h2 class="h5 fw-bold mb-2">CPD, Grants, Scholarships &amp; Co-Curricular Clubs</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">12. Continuous Professional Development (CPD) in the current year</div>
          <div class="pdf-subcard-body">
            ${renderDynamicTable("cpdTrainedRows", "i) Teachers who attended training", [
              { key: "name", label: "Name of teacher attended training" },
              { key: "desig", label: "Designation" },
              { key: "topic", label: "Training Topic", type: "textarea" },
              { key: "duration", label: "Programme Duration" }
            ], cpdTrained, dis)}
            <hr class="my-3">
            ${renderDynamicTable("cpdUntrainedRows", "ii) Teachers who have not attended any training", [
              { key: "name", label: "Name of teacher" },
              { key: "desig", label: "Designation" },
              { key: "remarks", label: "Remarks", type: "textarea" }
            ], cpdUntrained, dis)}
          </div>
        </div>

        <div class="pdf-subcard">
          <div class="pdf-subcard-head">14–18. Grants, School Development Plan (SDP), Community &amp; Vidyanjali</div>
          <div class="pdf-subcard-body d-flex flex-column gap-3">
            <div>
              <label class="form-label small"><strong>14.</strong> In what manner the school is utilizing the grants received from Samagra Shiksha?</label>
              <textarea class="form-control auto-grow" rows="2" data-field="grantUtil" ${dis}>${esc(a.grantUtil || "")}</textarea>
            </div>
            <div class="row g-3">
              <div class="col-md-6">
                <label class="form-label small"><strong>15.</strong> Does school prepare School Development Plan (SDP)?</label>
                ${ynSelect("sdpPrepared", a.sdpPrepared, dis, true)}
              </div>
              <div class="col-md-6">
                <label class="form-label small"><strong>16.</strong> Does SMC/SMDC involve in drafting the SDP?</label>
                ${ynSelect("smcInSdp", a.smcInSdp, dis)}
              </div>
            </div>
            <div>
              <label class="form-label small"><strong>17.</strong> Have any other community members, NGOs, or CSR Programmes extended any help to school?</label>
              <textarea class="form-control auto-grow" rows="2" data-field="csrSupport" ${dis} placeholder="Specify details if any...">${esc(a.csrSupport || "")}</textarea>
            </div>
            <div style="max-width:340px;">
              <label class="form-label small"><strong>18.</strong> Has the school uploaded the contributions in the Vidyanjali Portal?</label>
              ${ynSelect("vidyanjaliUploaded", a.vidyanjaliUploaded, dis)}
            </div>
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
                    <td data-label="Material / Grant Distributed" class="mob-full"><textarea class="form-control auto-grow" rows="1" data-field="sch_${s.k}_mat" ${dis}>${esc(a[`sch_${s.k}_mat`] || "")}</textarea></td>
                  </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">20. Co-Curricular Clubs &amp; Students Activities</div>
          <div class="pdf-subcard-body row g-2">
            ${CLUB_ITEMS.map((c) => `<div class="col-6 col-md-4"><label class="form-label small mb-1">${esc(c.label)}</label>${ynSelect(c.k, a[c.k], dis)}</div>`).join("")}
            <div class="col-md-4"><label class="form-label small mb-1">Any other Club</label><input class="form-control form-control-sm" data-field="clubOther" value="${esc(a.clubOther || "")}" ${dis} placeholder="Specify name..."></div>
          </div>
        </div>`;
    }

    // STEP 8: Report on Teachers (Sec 21), HoI Report (Sec 22), AND Suggestions & Feedback by BRC/CRC!
    if (stepIdx === 7) {
      const st = calcStaffTotals(a);
      const en = calcEnrolTotals(a);
      const effTeachers = st.hasAny ? st.total : Number(a.teachersActual || 0);
      const effEnrol = en.hasAny ? en.total : Number(a.enrollmentActual || 0);
      const autoPtr = (effTeachers > 0 && effEnrol > 0) ? `Approx. ${Math.round(effEnrol / effTeachers)} : 1` : "";
      return `
        <h2 class="h5 fw-bold mb-2">Report on Teachers, HoI &amp; BRC/CRC Feedback</h2>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">21. Report on Teachers</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">1. How many teachers are writing TC / preparing lesson plans?</label><input class="form-control" data-field="teachersLessonPlans" value="${esc(a.teachersLessonPlans || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">2. Are teachers undergoing 50 hours of CPD as mandated by NEP 2020?</label><input class="form-control" data-field="cpd50Hours" value="${esc(a.cpd50Hours || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">3. What is the present Pupil Teacher Ratio in the school? ${autoPtr ? `<span class="text-muted">(${autoPtr})</span>` : ""}</label><input class="form-control" data-field="ptrRatio" value="${esc(a.ptrRatio || "")}" ${dis} placeholder="${esc(autoPtr || "e.g., 18 : 1")}"></div>
            <div class="col-md-6"><label class="form-label small">4. How many teachers have gone for in-service training? (last year)</label><input class="form-control" data-field="teachersInService" value="${esc(a.teachersInService || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">5. Any innovative practices of the teacher that has helped the students academically?</label><textarea class="form-control auto-grow" rows="2" data-field="teacherInnovative" ${dis}>${esc(a.teacherInnovative || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">6. List the FLN activities which are going on in school:</label><textarea class="form-control auto-grow" rows="2" data-field="flnActivities" ${dis}>${esc(a.flnActivities || "")}</textarea></div>
          </div>
        </div>
        <div class="pdf-subcard">
          <div class="pdf-subcard-head">22. Report by the HoI / In-Charge</div>
          <div class="pdf-subcard-body row g-3">
            <div class="col-md-6"><label class="form-label small">1. ACADEMIC</label><textarea class="form-control auto-grow" rows="2" data-field="hoiAcademic" ${dis}>${esc(a.hoiAcademic || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">2. MAN-POWER</label><textarea class="form-control auto-grow" rows="2" data-field="hoiManpower" ${dis}>${esc(a.hoiManpower || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">3. TEACHER</label><textarea class="form-control auto-grow" rows="2" data-field="hoiTeacher" ${dis}>${esc(a.hoiTeacher || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">4. STUDENTS / PARENTS</label><textarea class="form-control auto-grow" rows="2" data-field="hoiStudents" ${dis}>${esc(a.hoiStudents || "")}</textarea></div>
            <div class="col-12"><label class="form-label small">5. PHYSICAL INFRASTRUCTURE</label><textarea class="form-control auto-grow" rows="2" data-field="hoiInfra" ${dis}>${esc(a.hoiInfra || "")}</textarea></div>
          </div>
        </div>
        <div class="pdf-subcard mb-0">
          <div class="pdf-subcard-head">Suggestions and Feedback by the BRC / CRC</div>
          <div class="pdf-subcard-body">
            <textarea class="form-control auto-grow" rows="3" data-field="hoiRemarks" ${dis} placeholder="Enter overall suggestions and feedback by the BRC / CRC...">${esc(a.hoiRemarks || "")}</textarea>
          </div>
        </div>`;
    }

    // STEP 9: Classroom Observation Tool (A -> B -> C -> D; Date & Time FIRST, NO School Name)
    if (stepIdx === 8) {
      const obsSub = state.activeObsSub || "A";
      const readDateTime = `${fmtDate(visit.scheduledDate)}${visit.checkInTime ? ` · ${visit.checkInTime.split(" ").slice(1).join(" ")}` : ` · ${nowLabel().split(" ").slice(1).join(" ")}`}`;

      let subBody = "";
      if (obsSub === "A") {
        subBody = `
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">Date &amp; Time</label><input class="form-control bg-light" value="${esc(readDateTime)}" readonly disabled></div>
            <div class="col-md-3"><label class="form-label small">Class</label><input class="form-control" data-field="obsClass" value="${esc(a.obsClass || "")}" ${dis} placeholder="e.g., VII-A"></div>
            <div class="col-md-3"><label class="form-label small">Duration of Observation</label><input class="form-control" data-field="obsDuration" value="${esc(a.obsDuration || "40 mins")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Name of Teacher <span class="text-danger">*</span></label><input class="form-control" data-field="teacherName" value="${esc(a.teacherName || "")}" ${dis}></div>
            <div class="col-md-4"><label class="form-label small">Designation</label><input class="form-control" data-field="teacherDesignation" value="${esc(a.teacherDesignation || "")}" ${dis} placeholder="e.g., GT (Science) / PRT"></div>
            <div class="col-md-4"><label class="form-label small">Subject <span class="text-danger">*</span></label><input class="form-control" data-field="subject" value="${esc(a.subject || "")}" ${dis}></div>
            <div class="col-md-6"><label class="form-label small">Topic</label><input class="form-control" data-field="topic" value="${esc(a.topic || "")}" ${dis}></div>
            <div class="col-md-3"><label class="form-label small">Name of Observer</label><input class="form-control bg-light" value="${esc(visit.officerName)}" readonly disabled></div>
            <div class="col-md-3"><label class="form-label small">Designation</label><input class="form-control bg-light" value="${esc(roleLbl)}" readonly disabled></div>
          </div>`;
      } else if (obsSub === "B") {
        subBody = `
          <div class="pdf-subcard">
            <div class="pdf-subcard-head">Pre-Class Preparation (A brief talk/chat before class with Subject Teacher)</div>
            <div class="pdf-subcard-body row g-3">
              <div class="col-md-4"><label class="form-label small">a) Number of students in the class</label><input type="number" min="0" class="form-control" data-field="obsStudentsCount" value="${esc(a.obsStudentsCount ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">b) Number of periods per week for the subject</label><input type="number" min="0" class="form-control" data-field="obsSubPeriods" value="${esc(a.obsSubPeriods ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">c) Workload of the teacher (total periods/week)</label><input type="number" min="0" class="form-control" data-field="obsWorkload" value="${esc(a.obsWorkload ?? "")}" ${dis}></div>
              <div class="col-md-4"><label class="form-label small">d) Whether the teacher writes Teacher Diary or prepares Lesson Plan?</label>${ynSelect("obsDiary", a.obsDiary, dis)}</div>
              <div class="col-md-8"><label class="form-label small">Observer's Input (If any)</label><textarea class="form-control auto-grow" rows="2" data-field="obsPrePrepInput" ${dis}>${esc(a.obsPrePrepInput || "")}</textarea></div>
            </div>
          </div>
          <div class="pdf-subcard mb-0">
            <div class="pdf-subcard-head">Pre-Class Observation</div>
            <div class="pdf-subcard-body row g-3">
              <div class="col-md-6"><label class="form-label small">a) Whether the Lesson Plan is well-structured with logical sequencing?</label>${ynSelect("lessonPlan", a.lessonPlan, dis, false, ["Adequate", "Some gaps in sequencing", "Inadequate"])}</div>
              <div class="col-md-6"><label class="form-label small">b) Whether the Learning Objective is clear, measurable and aligned with Learning Outcomes?</label>${ynSelect("loAligned", a.loAligned, dis, true, ["Yes", "Partially aligned", "No"])}</div>
              <div class="col-md-6"><label class="form-label small">c) Whether the Content preparation is accurate, relevant and appropriately contextualised?</label>${ynSelect("obsContentPrep", a.obsContentPrep, dis, false, ["Yes", "Significant gaps", "No"])}</div>
              <div class="col-md-6"><label class="form-label small">d) Whether the teacher is fully prepared for the class (readiness)?</label>${ynSelect("obsReadiness", a.obsReadiness, dis, false, ["Yes", "Some preparation incomplete", "No"])}</div>
              <div class="col-12"><label class="form-label small">Observer's Input (If any)</label><textarea class="form-control auto-grow" rows="2" data-field="obsPreObsInput" ${dis}>${esc(a.obsPreObsInput || "")}</textarea></div>
            </div>
          </div>`;
      } else if (obsSub === "C") {
        subBody = `<div class="row g-3">${PED_FIELDS.map((pf) => `<div class="col-12"><fieldset><legend class="form-label small mb-1">${esc(pf.label)}</legend><div class="rating-group">${pf.opts.map((opt) => `<label class="rating-option"><input type="radio" name="ped_${pf.k}" value="${esc(opt)}" data-field="${pf.k}" ${a[pf.k] === opt ? "checked" : ""} ${dis}><span>${esc(opt)}</span></label>`).join("")}</div></fieldset></div>`).join("")}</div>`;
      } else {
        subBody = `
          <div class="row g-3">
            <div class="col-md-6"><label class="form-label small">a) STRENGTH</label><textarea class="form-control auto-grow" rows="3" data-field="obsStrength" ${dis}>${esc(a.obsStrength || "")}</textarea></div>
            <div class="col-md-6"><label class="form-label small">b) WEAKNESS</label><textarea class="form-control auto-grow" rows="3" data-field="obsWeakness" ${dis}>${esc(a.obsWeakness || "")}</textarea></div>
            <div class="col-12"><label class="form-label small">c) Any other suggestions / areas for further improvements</label><textarea class="form-control auto-grow" rows="3" data-field="obsSuggestions" ${dis}>${esc(a.obsSuggestions || "")}</textarea></div>
          </div>`;
      }

      return `
        <h2 class="h5 fw-bold mb-1">Classroom Observation Tool</h2>
        <div class="text-muted mb-2" style="font-size:.74rem;">Sub-sections A–D use the same status colors shown in the legend above (Green = Fully Filled, Purple = Only Required Filled, Amber = Partially Filled, Gray = Not Filled, Blue = Active).</div>
        <div class="obs-subtabs" id="obsSubStrip" role="tablist" aria-label="Classroom Observation sections">
          ${OBS_SUB_META.map((m) => {
            const comp = getObsSubCompletionStatus(m.key, visit);
            const isAct = obsSub === m.key;
            return `<button type="button" class="obs-subtab ${comp} ${isAct ? "active" : ""}" data-obs-sub="${m.key}">${stepPillIcon(comp)}<span>${esc(m.label)}</span></button>`;
          }).join("")}
        </div>
        ${subBody}`;
    }

    // STEP 10: Site Photos, Preview Before Submit & Verification Checklist
    return `
      <h2 class="h5 fw-bold mb-2">Site Photos, Full Preview &amp; Submit</h2>
      <div class="mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <h3 class="h6 fw-bold mb-0">Geo-Tagged Site Photos (${(visit.photos || []).length})</h3>
          <div class="d-flex flex-wrap gap-2">
            ${(visit.photos || []).length > 0 ? `<button type="button" class="btn btn-sm btn-outline-primary" id="btnDownloadAllPhotos"><i class="bi bi-download me-1"></i> Download All Photos</button>` : ""}
            ${!readOnly ? `<button type="button" class="btn btn-sm btn-outline-success" data-take-photo-cat=""><i class="bi bi-plus-lg me-1"></i><i class="bi bi-camera me-1"></i> Photo</button>` : ""}
          </div>
        </div>
        <div class="row g-2">${(visit.photos || []).map((p) => `<div class="col-12 col-sm-6 col-md-4"><div class="photo-thumb-card">
          ${p.dataUrl
            ? `<img src="${p.dataUrl}" alt="${esc(p.caption || p.section)}" class="w-100 d-block" style="height:150px;object-fit:cover;">`
            : `<div style="height:115px;background:${p.color};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:.5rem;text-align:center;"><i class="bi bi-camera-fill fs-3 opacity-75"></i><span style="font-size:.7rem;" class="fw-semibold">${esc(p.section)}</span></div>`}
          <div class="photo-thumb-meta"><div class="fw-semibold text-truncate">${esc(p.section)}</div>
          <div class="text-muted text-truncate">${esc(p.caption || "")}</div>
          <div class="text-success fw-semibold" style="font-size:.69rem;"><i class="bi bi-geo-alt-fill me-1"></i>${p.lat}, ${p.lng} · ${esc(p.acc || "±8m")}</div>
          <div class="d-flex justify-content-between align-items-center mt-1 gap-2">
            <span class="text-muted">${esc(p.time)}</span>
            <div class="d-flex align-items-center gap-2">
              <button type="button" class="btn btn-sm btn-link text-primary p-0" data-dl-photo="${p.id}" title="Download photo" style="min-block-size:24px;"><i class="bi bi-download"></i></button>
              ${!readOnly ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" data-del-photo="${p.id}" title="Delete photo" style="min-block-size:24px;"><i class="bi bi-trash"></i></button>` : ""}
            </div>
          </div></div>
        </div></div>`).join("") || `<div class="col-12"><div class="alert alert-light border small text-muted mb-0">No photos added yet. Capture at least one geo-tagged photo before submitting.</div></div>`}</div>
      </div>

      ${(() => {
        const defs = (ctx.data && ctx.data.TRAFFIC_LIGHT_DEFS) || [
          { level: "green", label: "Green", shortTitle: "Good Practice / No Intervention Required", description: "School is functioning well with no major gaps requiring external intervention." },
          { level: "yellow", label: "Yellow", shortTitle: "Improvement Required / School-Level Action", description: "Minor gaps or EMMIS data mismatches that the school can resolve." },
          { level: "red", label: "Red", shortTitle: "Critical Issue / Higher-Level Intervention", description: "Urgent issues requiring Block, District, or State-level intervention." }
        ];
        const chosenTL = a.manualTrafficLight || visit.trafficLight || "";
        const tlRemark = a.trafficLightRemark ?? visit.trafficLightRemark ?? "";
        const suggested = tlLive?.level || "yellow";
        const colorMap = {
          green:  { bg: "#ecfdf3", border: "#16a34a", dot: "#16a34a", text: "#14532d" },
          yellow: { bg: "#fffbeb", border: "#d97706", dot: "#f59e0b", text: "#78350f" },
          red:    { bg: "#fef2f2", border: "#dc2626", dot: "#dc2626", text: "#7f1d1d" }
        };
        return `
        <div class="pdf-subcard mb-3">
          <div class="pdf-subcard-head d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span><i class="bi bi-stoplights me-1"></i>Overall School Status Classification (Green / Yellow / Red) <span class="text-danger">*</span></span>
            <span class="badge text-bg-light border text-dark fw-normal" style="font-size:.71rem;">System suggests: <strong class="text-capitalize">${esc(suggested)}</strong></span>
          </div>
          <div class="pdf-subcard-body">
            ${(tlLive?.reasons || []).length ? `<div class="small text-muted mb-2"><strong>Auto-check notes:</strong> ${tlLive.reasons.map((r) => esc(r)).join(" · ")}</div>` : ""}
            <div class="row g-2 mb-3">
              ${defs.map((d) => {
                const c = colorMap[d.level] || colorMap.yellow;
                const active = chosenTL === d.level;
                return `<div class="col-12 col-md-4">
                  <label class="tl-select-card w-100 h-100 p-2 p-md-3 rounded-2 border ${active ? "is-selected" : ""}" style="cursor:${dis ? "default" : "pointer"};border-color:${active ? c.border : "#d5dde8"} !important;border-width:${active ? "2px" : "1px"} !important;background:${active ? c.bg : "#fff"};display:block;">
                    <div class="d-flex align-items-start gap-2">
                      <input type="radio" class="form-check-input mt-1 flex-shrink-0" name="manualTrafficLight" value="${d.level}" data-field="manualTrafficLight" data-live-refresh="1" ${active ? "checked" : ""} ${dis}>
                      <div>
                        <div class="fw-bold small d-flex align-items-center gap-1" style="color:${c.text};">
                          <span style="width:10px;height:10px;border-radius:50%;background:${c.dot};display:inline-block;"></span>
                          ${esc(d.label)} — ${esc(d.shortTitle)}
                        </div>
                        <div class="text-muted mt-1" style="font-size:.74rem;line-height:1.38;">${esc(d.description)}</div>
                      </div>
                    </div>
                  </label>
                </div>`;
              }).join("")}
            </div>
            <div>
              <label class="form-label small fw-semibold mb-1" for="tlRemarkInput">Status Remark <span class="text-muted fw-normal">(optional — reason for marking Green / Yellow / Red)</span></label>
              <textarea id="tlRemarkInput" class="form-control auto-grow" rows="2" data-field="trafficLightRemark" ${dis} placeholder="Add brief supporting observation or reason (optional)...">${esc(tlRemark)}</textarea>
            </div>
          </div>
        </div>`;
      })()}

      <div class="p-3 rounded-1 bg-light border mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div class="fw-semibold small">Submission Checklist</div>
          <button type="button" class="btn btn-sm btn-primary" id="btnOpenWebPreview">
            <i class="bi bi-eye me-1"></i> Preview Full Form (Verify Details)
          </button>
        </div>
        ${pendingItems.length === 0
          ? `<div class="small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>All required items completed. Please preview the full form before submitting.</div>`
          : `<ul class="list-group list-group-flush bg-transparent mb-0">
              ${pendingItems.map((it) => `<li class="list-group-item bg-transparent px-0 py-1 d-flex flex-wrap justify-content-between align-items-center gap-2 small">
                <span class="text-danger"><i class="bi bi-exclamation-circle me-1"></i>${esc(it.text)}</span>
                <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="min-block-size:26px;font-size:.73rem;" data-jump-step="${it.stepIdx}" ${it.obsSub ? `data-jump-obs="${it.obsSub}"` : ""}>Go to Step ${it.stepIdx + 1}${it.obsSub ? ` (${it.obsSub})` : ""} &rarr;</button>
              </li>`).join("")}
            </ul>`}
      </div>`;
  }

  // Official Print / Web Preview HTML (cleanly reflects ALL fixes & exact PDF wording!)
  function renderOfficialPrintHtml({ visit, school, mode, data, fmtDate, getDistrict, getBlock, getCRC, blockValidation }) {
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
      const valid = filled ? (rows || []).filter((r) => r && Object.values(r).some((v) => isFilled(v))) : [];
      const rendered = valid.map((r, i) =>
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
    const tgYes = filled && isTgImplemented(a);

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
            <tr><th>Total</th><td>${filled && st.hasAny ? st.regSum : ""}</td><td>${filled && st.hasAny ? st.probSum : ""}</td><td><strong>${filled && st.hasAny ? st.total : ""}</strong></td><td>${filled && st.hasAny ? st.attSum : ""}</td></tr>
          </tbody>
        </table>
        <div class="pf-line-field"><strong>ii) Non-Teaching Staff:</strong></div>
        <table class="pf-table">
          <thead><tr><th>Category</th><th>Regular</th><th>Probationary</th><th>Total</th><th>Attendance on day of visit</th></tr></thead>
          <tbody>
            <tr><td>Staff</td><td>${filled ? esc(a.nt_reg ?? "") : ""}</td><td>${filled ? esc(a.nt_prob ?? "") : ""}</td><td><strong>${filled && (isFilled(a.nt_reg) || isFilled(a.nt_prob)) ? ntTotal : ""}</strong></td><td>${filled ? esc(a.nt_att ?? "") : ""}</td></tr>
          </tbody>
        </table>
        <div class="pf-line-field"><strong>iii) Attendance Remarks:</strong> Whether any instances of habitual unauthorized absence or irregular attendance of teachers/staff were observed? If yes, what administrative steps have been taken by HoI/Incharge?</div>
        <div class="pf-box-text">${filled ? esc(a.staffAbsenceNote || "") : ""}</div>

        <div class="pf-sec-head">3. Teacher-Guardian System Implementation:</div>
        <div class="pf-line-field">i) Whether the Teacher-Guardian System has been implemented in school? ${filled ? (tgYes ? "&#9745; Yes &nbsp; &#9744; No" : "&#9744; Yes &nbsp; &#9744; No") : "&#9744; Yes &nbsp; &#9744; No"}</div>
        <table class="pf-table">
          <thead><tr><th>Details on progress of Teacher-Guardian System</th><th>Observation</th><th>Suggestions</th></tr></thead>
          <tbody><tr><td style="height:36pt;">${filled ? esc(a.tgProgress || "") : ""}</td><td>${filled ? esc(a.tgObservation || "") : ""}</td><td>${filled ? esc(a.tgSuggestions || "") : ""}</td></tr></tbody>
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
            <tr><th>Total</th><td>${filled && en.hasAny ? en.bSum : ""}</td><td>${filled && en.hasAny ? en.gSum : ""}</td><td><strong>${filled && en.hasAny ? en.total : ""}</strong></td><td>${filled && en.hasAny ? en.cwsnSum : ""}</td><td><strong>${filled && en.hasAny ? en.attSum : ""}</strong></td></tr>
          </tbody>
        </table>
        <div class="pf-line-field">i) Has school identified any irregular students? If yes, what initiative has been taken?</div>
        <div class="pf-box-text" style="min-height:22pt;">${filled ? esc(a.irregularInitiative || "") : ""}</div>
        <div class="pf-line-field">ii) Has the school/teacher taken any initiatives to increase the enrolment?</div>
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
        <div class="pf-line-field">ii) Number of Out of School Children admitted in age-appropriate classroom or mainstreamed in age-appropriate classes (current academic year):</div>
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
        <div class="pf-line-field">ii) Do the representation members of SMC/SMDC are as per the RTE guidelines? ${yn(a.smcRte)}</div>
        <div class="pf-line-field">iii) How often their meeting conducted? ${fv(a.smcFreq, "180px")}</div>
        <div class="pf-line-field">iv) Do they take active participation in school administrative developmental task? ${yn(a.smcActivePart)} ${filled && isFilled(a.smcActiveNote) ? `— ${esc(a.smcActiveNote)}` : ""}</div>
      </div>

      <!-- PAGE 3: Sections 7–8 -->
      <div class="pf-page">
        <div class="pf-sec-head">7. PM POSHAN REVIEW:</div>
        <div class="pf-line-field">PM Poshan In-Charge: ${fv(a.poshanIncharge, "220px")}</div>
        <table class="pf-table">
          <thead><tr><th style="width:48%;">Indicator</th><th style="width:24%;">Response</th><th>Remarks</th></tr></thead>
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

      <!-- PAGE 4: Section 9 (ALL 27 rows fit cleanly on 1 page) -->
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

      <!-- PAGE 5: Sections 10 & 11 TOGETHER -->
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

        <div class="pf-line-field"><strong>14.</strong> In what manner the school is utilizing the grants received from Samagra Shiksha? ${fv(a.grantUtil, "250px")}</div>
        <div class="pf-line-field"><strong>15.</strong> Does school prepare School Development Plan (SDP)? ${yn(a.sdpPrepared)}</div>
        <div class="pf-line-field"><strong>16.</strong> Does SMC/SMDC involve in drafting the SDP? ${yn(a.smcInSdp)}</div>
        <div class="pf-line-field"><strong>17.</strong> Have any other community members, NGOs, or CSR Programmes extended any help to school? ${fv(a.csrSupport, "200px")}</div>
        <div class="pf-line-field"><strong>18.</strong> Has the school uploaded the contributions in the Vidyanjali Portal? ${yn(a.vidyanjaliUploaded)}</div>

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

      <!-- PAGE 7: Sections 21–22 + Feedback + Signatures -->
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
        <div class="pf-box-text" style="min-height:54pt;">${filled ? esc(a.hoiRemarks || "") : ""}</div>

        ${(() => {
          const tl = filled ? (a.manualTrafficLight || visit.trafficLight || "") : "";
          const tlRem = filled ? (a.trafficLightRemark ?? visit.trafficLightRemark ?? "") : "";
          const defs = (data && data.TRAFFIC_LIGHT_DEFS) || [];
          return `
          <div class="pf-sec-head">Overall School Status Classification (Traffic-Light Mechanism):</div>
          <table class="pf-table pf-table-compact">
            <tbody>
              <tr>
                ${defs.map((d) => `<td style="width:33.3%;"><strong>${filled && tl === d.level ? "&#9745;" : "&#9744;"} ${esc(d.label)}</strong> — ${esc(d.shortTitle)}<div style="font-size:7pt;color:#444;margin-top:2pt;">${esc(d.description)}</div></td>`).join("")}
              </tr>
              <tr><td colspan="3"><strong>Status Remark (optional):</strong> ${filled ? esc(tlRem) : ""}</td></tr>
            </tbody>
          </table>`;
        })()}

        ${filled && blockValidation ? `
        <div class="pf-sec-head">Block Officer Surprise Visit &amp; Validation Feedback (Separate Record):</div>
        <table class="pf-table pf-table-compact">
          <tbody>
            <tr><th style="width:28%;">Block Officer &amp; Date</th><td>${esc(blockValidation.officerName)} · ${esc(fmtDate(blockValidation.visitDate))} (GPS ${esc(blockValidation.checkInDistanceM)}m)</td></tr>
            <tr><th>Validation Verdict</th><td><strong>${esc(blockValidation.validationStatus)}</strong> · Block Rating: <strong style="text-transform:uppercase;">${esc(blockValidation.trafficLight)}</strong></td></tr>
            <tr><th>Block Status Remark</th><td>${esc(blockValidation.trafficLightRemark || "—")}</td></tr>
            <tr><th>Feedback to CRCC</th><td>${esc(blockValidation.feedbackToCrc || "—")}</td></tr>
            <tr><th>Overall Survey Feedback</th><td>${esc(blockValidation.overallFeedback || "—")}</td></tr>
          </tbody>
        </table>` : ""}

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
      </div>
      ${filled && (visit.photos || []).length > 0 ? `
      <!-- APPENDIX: Geo-Tagged Site Photographs (included in Web Preview & Printout) -->
      <div class="pf-page">
        <div class="pf-title-center">Geo-Tagged Site Photographs</div>
        <div class="pf-subtitle-center">${esc(school.name)} (UDISE: ${esc(school.udise)}) · ${esc(fmtDate(visit.scheduledDate))}</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10pt;">
          ${(visit.photos || []).map((p, idx) => `
            <div style="border:1px solid #000;break-inside:avoid;page-break-inside:avoid;">
              ${p.dataUrl
                ? `<img src="${p.dataUrl}" alt="${esc(p.section)}" style="width:100%;height:165pt;object-fit:cover;display:block;">`
                : `<div style="height:120pt;background:${p.color || "#346cb0"};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10pt;text-align:center;padding:8pt;">${esc(p.section)}</div>`}
              <div style="padding:4pt 6pt;font-size:8pt;border-top:1px solid #000;background:#fafafa;">
                <div><strong>${idx + 1}. ${esc(p.section)}</strong></div>
                <div>${esc(p.caption || "")}</div>
                <div>GPS: ${esc(p.lat)}, ${esc(p.lng)} (${esc(p.acc || "±8m")}) · ${esc(p.time)}</div>
              </div>
            </div>`).join("")}
        </div>
      </div>` : ""}`;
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
