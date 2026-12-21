/* ============================================================================
   EMMIS SMM Prototype — Multi-Year Sikkim Mock Dataset & Dynamic Form Schema
   Phase 1 Prototype: Online-only (offline mode deferred), Cluster-only scheduling,
   Academic Year-wise viewing (2024-25, 2025-26, 2026-27).
   ============================================================================ */

window.EMMIS_DATA = (function () {
  const ACADEMIC_YEARS = [
    { id: "2026-27", label: "2026-27 (Current)", start: "2026-03-01", end: "2027-02-28", isCurrent: true },
    { id: "2025-26", label: "2025-26 (Archived)", start: "2025-03-01", end: "2026-02-28", isCurrent: false },
    { id: "2024-25", label: "2024-25 (Archived)", start: "2024-03-01", end: "2025-02-28", isCurrent: false }
  ];

  const DISTRICTS = [
    { id: 1, name: "Gangtok", ceo: "Shri K. Tshering (CEO Gangtok)", diet: "DIET Gangtok" },
    { id: 2, name: "Gyalshing", ceo: "Smt. P. Bhutia (CEO Gyalshing)", diet: "DIET Gyalshing" },
    { id: 3, name: "Mangan", ceo: "Shri T. Lepcha (CEO Mangan)", diet: "DIET Mangan" },
    { id: 4, name: "Namchi", ceo: "Smt. D. Rai (CEO Namchi)", diet: "DIET Namchi" },
    { id: 5, name: "Pakyong", ceo: "Shri R. Sharma (CEO Pakyong)", diet: "DIET Pakyong" },
    { id: 6, name: "Soreng", ceo: "Smt. S. Gurung (CEO Soreng)", diet: "DIET Soreng" }
  ];

  const BLOCKS = [
    { id: 101, districtId: 1, name: "Nandok BAC", officer: "Shri B. Tamang (DD)" },
    { id: 102, districtId: 2, name: "Dentam BAC", officer: "Smt. M. Subba (AD)" },
    { id: 103, districtId: 3, name: "Chungthang BAC", officer: "Shri N. Lachenpa (AD)" },
    { id: 104, districtId: 3, name: "Mangan BAC", officer: "Smt. L. Sherpa (AD)" },
    { id: 105, districtId: 4, name: "NAMCHI BAC", officer: "Shri S. Pradhan (DD)" },
    { id: 106, districtId: 5, name: "Rhenock BAC", officer: "Smt. A. Chettri (DD)" },
    { id: 107, districtId: 6, name: "Soreng BAC", officer: "Shri P. Limboo (AD)" }
  ];

  const CRCS = [
    { code: "ES21A0000059", name: "PM SHRI GSSS, Dentam", districtId: 2, blockId: 102, crcc: "Shri R. Subba (CRCC)", deptEdnCount: 12, totalCount: 14 },
    { code: "ES23A0001114", name: "PM SHRI Sir Tashi Namgyal GSSS", districtId: 1, blockId: 101, crcc: "Smt. T. Wangchuk (CRCC)", deptEdnCount: 4, totalCount: 19 },
    { code: "ES23A0001294", name: "Lt Lopen T.T. Lachenpa GSS, Lachen", districtId: 3, blockId: 103, crcc: "Shri D. Lachenpa (CRCC)", deptEdnCount: 1, totalCount: 1 },
    { code: "ES23A0000619", name: "GSS, Singhik", districtId: 3, blockId: 104, crcc: "Smt. C. Lepcha (CRCC)", deptEdnCount: 0, totalCount: 2 },
    { code: "ES23A0000626", name: "PM SHRI GSSS, Mangan", districtId: 3, blockId: 104, crcc: "Shri K. Lepcha (CRCC)", deptEdnCount: 0, totalCount: 3 },
    { code: "ES23A0001141", name: "GSS, Rong", districtId: 4, blockId: 105, crcc: "Smt. P. Rai (CRCC)", deptEdnCount: 1, totalCount: 1 },
    { code: "ES23A0000501", name: "PM SHRI GSSS, Rhenock Pakyong", districtId: 5, blockId: 106, crcc: "Shri M. Gautam (CRCC)", deptEdnCount: 0, totalCount: 4 },
    { code: "ES21A0000192", name: "GSSS, Bariakhop", districtId: 6, blockId: 107, crcc: "Smt. N. Gurung (CRCC)", deptEdnCount: 1, totalCount: 4 }
  ];

  // Master school records (year-specific status is derived dynamically from visits!)
  const SCHOOLS = [
    {
      code: "ES21A0000059", udise: "11020100101", name: "PM SHRI GSSS, Dentam",
      districtId: 2, blockId: 102, crcCode: "ES21A0000059",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Shri H.P. Sharma", hoiPhone: "98320-11201", lat: 27.2584, lng: 88.1322, hasGIS: true,
      emmis: { teachers: 26, nonTeaching: 6, enrollment: 412, attendanceToday: 386, fireExtinguishers: 10, boysToilet: 4, girlsToilet: 5, computers: 22, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES21A0000060", udise: "11020100102", name: "GPS Dentam Bazar",
      districtId: 2, blockId: 102, crcCode: "ES21A0000059",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Smt. B. Rai", hoiPhone: "98320-11202", lat: 27.2551, lng: 88.1290, hasGIS: true,
      emmis: { teachers: 14, nonTeaching: 2, enrollment: 138, attendanceToday: 112, fireExtinguishers: 10, boysToilet: 2, girlsToilet: 2, computers: 4, cwsnToilet: false, drinkingWater: false, smcFormed: true, sdpPrepared: false }
    },
    {
      code: "ES21A0000061", udise: "11020100103", name: "JHS Hee-Bermiok",
      districtId: 2, blockId: 102, crcCode: "ES21A0000059",
      mgmtType: "Government", mgmtName: "Department of Education", category: "JHS", stage: "Middle (VI-VIII)",
      hoi: "Shri D. Limboo", hoiPhone: "98320-11203", lat: 27.2698, lng: 88.1631, hasGIS: true,
      emmis: { teachers: 11, nonTeaching: 2, enrollment: 164, attendanceToday: 158, fireExtinguishers: 4, boysToilet: 2, girlsToilet: 2, computers: 6, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES21A0000062", udise: "11020100104", name: "GPS Uttarey Upper",
      districtId: 2, blockId: 102, crcCode: "ES21A0000059",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Smt. K. Sherpa", hoiPhone: "98320-11204", lat: null, lng: null, hasGIS: false,
      emmis: { teachers: 6, nonTeaching: 1, enrollment: 58, attendanceToday: 51, fireExtinguishers: 2, boysToilet: 1, girlsToilet: 1, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES21A0000063", udise: "11020100105", name: "Sikkim Valley Academy (Pvt)",
      districtId: 2, blockId: 102, crcCode: "ES21A0000059",
      mgmtType: "Private Unaided", mgmtName: "Private Unaided (Recognized)", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Shri R. Chhetri", hoiPhone: "98320-11205", lat: 27.2569, lng: 88.1365, hasGIS: true,
      emmis: { teachers: 18, nonTeaching: 4, enrollment: 290, attendanceToday: 278, fireExtinguishers: 8, boysToilet: 3, girlsToilet: 3, computers: 14, cwsnToilet: true, drinkingWater: true, smcFormed: false, sdpPrepared: true }
    },
    {
      code: "ES23A0001114", udise: "11010100201", name: "PM SHRI Sir Tashi Namgyal GSSS",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Smt. N. Bhutia", hoiPhone: "98320-22101", lat: 27.3389, lng: 88.6138, hasGIS: true,
      emmis: { teachers: 48, nonTeaching: 12, enrollment: 912, attendanceToday: 874, fireExtinguishers: 18, boysToilet: 8, girlsToilet: 9, computers: 45, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001115", udise: "11010100202", name: "GPS Nandok Lower",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Shri G. Tamang", hoiPhone: "98320-22102", lat: 27.2794, lng: 88.6192, hasGIS: true,
      emmis: { teachers: 8, nonTeaching: 1, enrollment: 96, attendanceToday: 82, fireExtinguishers: 4, boysToilet: 2, girlsToilet: 2, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001116", udise: "11010100203", name: "JHS Sichey",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "JHS", stage: "Middle (VI-VIII)",
      hoi: "Smt. S. Pradhan", hoiPhone: "98320-22103", lat: 27.3264, lng: 88.6095, hasGIS: true,
      emmis: { teachers: 12, nonTeaching: 2, enrollment: 185, attendanceToday: 131, fireExtinguishers: 6, boysToilet: 2, girlsToilet: 2, computers: 8, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: false }
    },
    {
      code: "ES23A0001294", udise: "11040100301", name: "Lt Lopen T.T. Lachenpa GSS, Lachen",
      districtId: 3, blockId: 103, crcCode: "ES23A0001294",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Shri T. Lachenpa", hoiPhone: "98320-33101", lat: 27.7289, lng: 88.5542, hasGIS: true,
      emmis: { teachers: 16, nonTeaching: 3, enrollment: 142, attendanceToday: 126, fireExtinguishers: 5, boysToilet: 2, girlsToilet: 2, computers: 10, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0000619", udise: "11040100302", name: "GSS, Singhik",
      districtId: 3, blockId: 104, crcCode: "ES23A0000619",
      mgmtType: "Government", mgmtName: "Other Govt / Verify Label", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Smt. D. Lepcha", hoiPhone: "98320-33201", lat: 27.5190, lng: 88.5450, hasGIS: true,
      emmis: { teachers: 15, nonTeaching: 3, enrollment: 198, attendanceToday: 185, fireExtinguishers: 6, boysToilet: 3, girlsToilet: 3, computers: 12, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0000626", udise: "11040100303", name: "PM SHRI GSSS, Mangan",
      districtId: 3, blockId: 104, crcCode: "ES23A0000626",
      mgmtType: "Government", mgmtName: "Other Govt / Verify Label", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Shri R.K. Rai", hoiPhone: "98320-33202", lat: 27.5096, lng: 88.5293, hasGIS: true,
      emmis: { teachers: 31, nonTeaching: 7, enrollment: 520, attendanceToday: 492, fireExtinguishers: 12, boysToilet: 5, girlsToilet: 6, computers: 24, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001141", udise: "11030100401", name: "GSS, Rong",
      districtId: 4, blockId: 105, crcCode: "ES23A0001141",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Shri V. Pradhan", hoiPhone: "98320-44101", lat: 27.1695, lng: 88.3621, hasGIS: true,
      emmis: { teachers: 13, nonTeaching: 2, enrollment: 174, attendanceToday: 158, fireExtinguishers: 5, boysToilet: 2, girlsToilet: 2, computers: 8, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0000501", udise: "11050100501", name: "PM SHRI GSSS, Rhenock Pakyong",
      districtId: 5, blockId: 106, crcCode: "ES23A0000501",
      mgmtType: "Government", mgmtName: "Other Govt / Verify Label", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Smt. A. Sharma", hoiPhone: "98320-55101", lat: 27.1755, lng: 88.6416, hasGIS: true,
      emmis: { teachers: 28, nonTeaching: 6, enrollment: 495, attendanceToday: 382, fireExtinguishers: 10, boysToilet: 4, girlsToilet: 4, computers: 20, cwsnToilet: true, drinkingWater: false, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES21A0000192", udise: "11060100601", name: "GSSS, Bariakhop",
      districtId: 6, blockId: 107, crcCode: "ES21A0000192",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Shri K. Gurung", hoiPhone: "98320-66101", lat: 27.1450, lng: 88.2030, hasGIS: true,
      emmis: { teachers: 24, nonTeaching: 5, enrollment: 388, attendanceToday: 370, fireExtinguishers: 8, boysToilet: 4, girlsToilet: 4, computers: 16, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    }
  ];

  // Multi-year Visits (2026-27 Current + 2025-26 Archived + 2024-25 Archived)
  const INITIAL_VISITS = [
    // ---------------- 2026-27 (CURRENT SESSION) ----------------
    {
      id: "VIS-2627-0101", schoolCode: "ES21A0000060", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-21", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Draft (Checked-In)", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2552, checkInLng: 88.1292, checkInDistanceM: 22,
      checkInTime: "2026-12-21 10:12 AM", trafficLight: "red",
      photos: [
        { id: "PH-1", section: "Sec 9 · Safety & Infra", lat: 27.2552, lng: 88.1291, acc: "8m", time: "2026-12-21 10:34 AM", caption: "Fire extinguisher rack (4 cylinders expired)", color: "#b42318" },
        { id: "PH-2", section: "Sec 7 · PM POSHAN Kitchen", lat: 27.2553, lng: 88.1293, acc: "11m", time: "2026-12-21 10:48 AM", caption: "Kitchen shed hygiene & displayed menu board", color: "#00a28a" }
      ],
      answers: {
        teacherName: "Smt. Sunita Rai", subject: "Mathematics", topic: "Fractions & Number Sense", obsClass: "Class IV",
        obsDuration: "40 mins", studentsPresent: 26, lessonPlan: "Adequate", loAligned: "Partially aligned",
        contentReady: "Yes", intro: "Engaging and connects prior knowledge", clarity: "Clear and Accurate",
        questioning: "Uses mostly recall questions", interaction: "Regular interaction (two-way)",
        participation: "Majority participation", teachingAid: "Limited Use", timeMgmt: "Well managed",
        differentiated: "Same for all", autonomy: "Limited independence", assessment: "Regular with in classroom teaching",
        obsStrength: "Warm rapport with Class IV learners; students responded confidently during oral fraction activity.",
        obsWeakness: "", obsSuggestions: "",
        teachersActual: 12, nonTeachingActual: 2, enrollmentActual: 138, attendanceActual: 109,
        fireExtinguishersActual: 6, drinkingWaterActual: "No", cwsnToiletActual: "No",
        kitchenShed: "Yes", mealAsMenu: "Yes", mealQuality: "Good", tithiBhojCount: 3,
        emmisAttTally: "No", emmisProfileUpgraded: "Yes", emmisStaffUpgraded: "No",
        wallLOChart: "Yes", wallEmergencyPlan: "No", wallManoDarpan: "No",
        tofeiFollowed: "Yes", pocsoAwareness: "Yes", fireDrillDone: "No",
        cpd50Hours: "Yes (9/12 teachers)", sdpPrepared: "No", vidyanjaliUploaded: "No",
        hoiRemarks: ""
      },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0102", schoolCode: "ES21A0000059", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-23", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, checkInLat: null, checkInLng: null, checkInDistanceM: null, checkInTime: null,
      trafficLight: null, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0103", schoolCode: "ES21A0000062", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-10", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Overdue", visitType: "Regular Monitoring",
      checkedIn: false, checkInLat: null, checkInLng: null, checkInDistanceM: null, checkInTime: null,
      trafficLight: null, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0104", schoolCode: "ES21A0000061", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-03", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2699, checkInLng: 88.1630, checkInDistanceM: 15, checkInTime: "2026-12-03 09:45 AM",
      trafficLight: "green",
      photos: [{ id: "PH-3", section: "Sec 9 · Safety & Infra", lat: 27.2699, lng: 88.1630, acc: "7m", time: "2026-12-03 10:15 AM", caption: "Smart classroom & clean drinking water station", color: "#147a3f" }],
      answers: {
        teacherName: "Shri Arjun Thapa", subject: "Science", topic: "Light & Reflection", obsClass: "Class VII",
        obsStrength: "Effective use of iRISE hands-on mirror kit; high student engagement.",
        obsWeakness: "Include more open-ended HOTS questions at lesson wrap-up.",
        teachersActual: 11, fireExtinguishersActual: 4, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes"
      },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0105", schoolCode: "ES21A0000059", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-08-18", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2585, checkInLng: 88.1321, checkInDistanceM: 18, checkInTime: "2026-08-18 10:02 AM",
      trafficLight: "yellow",
      photos: [],
      answers: { teacherName: "Shri P. Basnett", subject: "English", obsClass: "Class X", teachersActual: 25, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes", obsStrength: "Structured lesson plan." },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0106", schoolCode: "ES23A0001116", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-14", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3263, checkInLng: 88.6094, checkInDistanceM: 18, checkInTime: "2026-12-14 10:05 AM",
      trafficLight: "red",
      photos: [{ id: "PH-4", section: "Sec 10 · Wall Displays", lat: 27.3263, lng: 88.6094, acc: "9m", time: "2026-12-14 11:02 AM", caption: "Emergency evacuation plan missing on main corridor wall", color: "#b42318" }],
      answers: { teacherName: "Smt. Pema Ongmu", subject: "English", topic: "Reading Comprehension", obsClass: "Class VI", obsStrength: "Clear blackboard organization.", obsWeakness: "Limited peer reading & questioning.", teachersActual: 10, fireExtinguishersActual: 3, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0107", schoolCode: "ES23A0001114", visitNo: 3, session: "2026-27",
      scheduledDate: "2026-12-08", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3388, checkInLng: 88.6137, checkInDistanceM: 14, checkInTime: "2026-12-08 09:50 AM",
      trafficLight: "green",
      photos: [], answers: { teacherName: "Shri Karma Bhutia", subject: "Physics", topic: "Optics Lab", obsClass: "Class XI", teachersActual: 48, fireExtinguishersActual: 18, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0108", schoolCode: "ES23A0001115", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-11-11", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2793, checkInLng: 88.6190, checkInDistanceM: 25, checkInTime: "2026-11-11 10:15 AM",
      trafficLight: "yellow",
      photos: [], answers: { teacherName: "Smt. K. Tamang", subject: "EVS", obsClass: "Class III", teachersActual: 8, fireExtinguishersActual: 4, drinkingWaterActual: "Yes", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0109", schoolCode: "ES23A0000501", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-12", officerName: "Shri M. Gautam (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1756, checkInLng: 88.6415, checkInDistanceM: 19, checkInTime: "2026-12-12 10:20 AM",
      trafficLight: "red",
      photos: [], answers: { teachersActual: 25, fireExtinguishersActual: 7, drinkingWaterActual: "No", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0110", schoolCode: "ES23A0001294", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-26", officerName: "Shri D. Lachenpa (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0111", schoolCode: "ES23A0001141", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-24", officerName: "Smt. P. Rai (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0112", schoolCode: "ES21A0000192", visitNo: 3, session: "2026-27",
      scheduledDate: "2026-12-09", officerName: "Smt. N. Gurung (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1451, checkInLng: 88.2032, checkInDistanceM: 21, checkInTime: "2026-12-09 10:02 AM",
      trafficLight: "green",
      photos: [], answers: { teachersActual: 24, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },

    // ---------------- 2025-26 (ARCHIVED SESSION) ----------------
    {
      id: "VIS-2526-001", schoolCode: "ES21A0000059", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-14", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2584, checkInLng: 88.1322, checkInDistanceM: 12, checkInTime: "2026-01-14 10:00 AM",
      trafficLight: "green",
      photos: [], answers: { teacherName: "Shri P. Basnett", subject: "Maths", obsClass: "Class IX", obsStrength: "Strong peer group activity.", teachersActual: 26, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-002", schoolCode: "ES21A0000060", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-22", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2551, checkInLng: 88.1290, checkInDistanceM: 16, checkInTime: "2026-01-22 10:15 AM",
      trafficLight: "yellow",
      photos: [], answers: { teacherName: "Smt. Sunita Rai", subject: "Maths", obsClass: "Class III", obsStrength: "Consistent teacher diary.", teachersActual: 14, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2526-003", schoolCode: "ES21A0000061", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-28", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2698, checkInLng: 88.1631, checkInDistanceM: 14, checkInTime: "2026-01-28 09:50 AM",
      trafficLight: "green",
      photos: [], answers: { teacherName: "Shri Arjun Thapa", subject: "Science", obsClass: "Class VIII", teachersActual: 11, fireExtinguishersActual: 4, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-004", schoolCode: "ES23A0001114", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-19", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3389, checkInLng: 88.6138, checkInDistanceM: 11, checkInTime: "2026-01-19 10:05 AM",
      trafficLight: "green",
      photos: [], answers: { teachersActual: 48, fireExtinguishersActual: 18, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-005", schoolCode: "ES23A0001116", visitNo: 2, session: "2025-26",
      scheduledDate: "2025-11-18", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3264, checkInLng: 88.6095, checkInDistanceM: 20, checkInTime: "2025-11-18 10:30 AM",
      trafficLight: "yellow",
      photos: [], answers: { teachersActual: 12, fireExtinguishersActual: 5, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-006", schoolCode: "ES23A0000501", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-02-04", officerName: "Shri M. Gautam (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1755, checkInLng: 88.6416, checkInDistanceM: 15, checkInTime: "2026-02-04 10:12 AM",
      trafficLight: "yellow",
      photos: [], answers: { teachersActual: 28, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-007", schoolCode: "ES21A0000192", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-29", officerName: "Smt. N. Gurung (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1450, checkInLng: 88.2030, checkInDistanceM: 17, checkInTime: "2026-01-29 10:00 AM",
      trafficLight: "green",
      photos: [], answers: { teachersActual: 24, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },

    // ---------------- 2024-25 (ARCHIVED SESSION) ----------------
    {
      id: "VIS-2425-001", schoolCode: "ES21A0000059", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-11-12", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2584, checkInLng: 88.1322, checkInDistanceM: 22, checkInTime: "2024-11-12 10:20 AM",
      trafficLight: "yellow",
      photos: [], answers: { teachersActual: 24, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2425-002", schoolCode: "ES21A0000060", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-10-16", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2551, checkInLng: 88.1290, checkInDistanceM: 19, checkInTime: "2024-10-16 10:40 AM",
      trafficLight: "red",
      photos: [], answers: { teachersActual: 11, fireExtinguishersActual: 4, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2425-003", schoolCode: "ES21A0000061", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-12-02", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2698, checkInLng: 88.1631, checkInDistanceM: 18, checkInTime: "2024-12-02 10:15 AM",
      trafficLight: "yellow",
      photos: [], answers: { teachersActual: 10, fireExtinguishersActual: 3, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2425-004", schoolCode: "ES23A0001114", visitNo: 3, session: "2024-25",
      scheduledDate: "2025-01-15", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3389, checkInLng: 88.6138, checkInDistanceM: 13, checkInTime: "2025-01-15 09:55 AM",
      trafficLight: "green",
      photos: [], answers: { teachersActual: 47, fireExtinguishersActual: 16, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2425-005", schoolCode: "ES23A0000501", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-11-26", officerName: "Shri M. Gautam (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1755, checkInLng: 88.6416, checkInDistanceM: 21, checkInTime: "2024-11-26 10:10 AM",
      trafficLight: "red",
      photos: [], answers: { teachersActual: 24, fireExtinguishersActual: 6, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    }
  ];

  // Multi-year ATT / ATR / ANTR records
  const INITIAL_ATTS = [
    // 2026-27
    {
      id: "ATT-2627-001", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES21A0000060",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Safe drinking water pipeline damaged; students bringing bottles from home.",
      recommendedAction: "Restore water pipeline immediately and submit photo proof.",
      owner: "HoI (Smt. B. Rai) + Block Engineer", dueDate: "2026-12-18",
      status: "Overdue (ANTR)", atrRemarks: "", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2627-002", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES21A0000060",
      category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert",
      issue: "Fire extinguishers: EMMIS shows 10 owned, ground visit verified 6 functional (4 expired).",
      recommendedAction: "Refill/replace 4 expired extinguishers. Do NOT overwrite EMMIS asset count.",
      owner: "HoI (Smt. B. Rai)", dueDate: "2026-12-30",
      status: "Pending", atrRemarks: "Quotation requested from vendor.", escalated: false, isMismatch: true,
      mismatchField: "NoOfFireExtinguishers", emmisVal: 10, groundVal: 6
    },
    {
      id: "ATT-2627-003", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES21A0000060",
      category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert",
      issue: "Teaching staff count mismatch: EMMIS Employee Registry shows 14, ground reality is 12.",
      recommendedAction: "Update 2 transferred teachers' exit orders in EMMIS Employee Module.",
      owner: "EMMIS Data In-Charge / Block Admin", dueDate: "2026-12-28",
      status: "Pending", atrRemarks: "", escalated: false, isMismatch: true,
      mismatchField: "TeachingStaff", emmisVal: 14, groundVal: 12
    },
    {
      id: "ATT-2627-004", session: "2026-27", visitId: "VIS-2627-0106", schoolCode: "ES23A0001116",
      category: "Mandatory Wall Displays", severity: "Yellow", type: "Ground Finding",
      issue: "Emergency Evacuation Plan, Mano-Darpan & Tele-Manas helplines missing from corridor wall.",
      recommendedAction: "Paint/mount compliant display boards as per Gazette guidelines.",
      owner: "HoI (Smt. S. Pradhan)", dueDate: "2026-12-16",
      status: "Overdue (ANTR)", atrRemarks: "", escalated: false, isMismatch: false
    },
    {
      id: "ATT-2627-005", session: "2026-27", visitId: "VIS-2627-0109", schoolCode: "ES23A0000501",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Water supply tank leak affecting mid-day meal & toilets.",
      recommendedAction: "Repair overhead tank under Samagra Shiksha maintenance grant.",
      owner: "HoI (Smt. A. Sharma) & CEO Pakyong", dueDate: "2026-12-24",
      status: "In Progress", atrRemarks: "Plumber engaged; tank sealant applied, testing tomorrow.", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2627-006", session: "2026-27", visitId: "VIS-2627-0104", schoolCode: "ES21A0000061",
      category: "Pedagogy / CPD", severity: "Green", type: "Mentoring Follow-Up",
      issue: "Encourage more higher-order questioning (HOTS) during Science wrap-up.",
      recommendedAction: "DIET Gyalshing to share model lesson-plan bank during next cluster meeting.",
      owner: "CRCC (Shri R. Subba)", dueDate: "2027-01-15",
      status: "Closed", atrRemarks: "Shared in Cluster Meeting dated 12 Dec 2026.", escalated: false, isMismatch: false
    },
    // 2025-26 Archived ATTs
    {
      id: "ATT-2526-001", session: "2025-26", visitId: "VIS-2526-002", schoolCode: "ES21A0000060",
      category: "Safety & Infrastructure", severity: "Yellow", type: "Ground Finding",
      issue: "2 fire extinguishers required refilling before annual audit.",
      recommendedAction: "Refill extinguishers via Samagra Shiksha grant.",
      owner: "HoI (Smt. B. Rai)", dueDate: "2026-02-15",
      status: "Closed", atrRemarks: "Refilled & pressure-checked on 10 Feb 2026.", escalated: false, isMismatch: false
    },
    {
      id: "ATT-2526-002", session: "2025-26", visitId: "VIS-2526-005", schoolCode: "ES23A0001116",
      category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert",
      issue: "CWSN student count differed from EMMIS enrollment sheet.",
      recommendedAction: "Verify medical certificates & update SIS.",
      owner: "EMMIS Data In-Charge", dueDate: "2025-12-20",
      status: "Closed", atrRemarks: "Updated in EMMIS SIS portal on 18 Dec 2025.", escalated: false, isMismatch: true,
      mismatchField: "CWSNEnrollment", emmisVal: 5, groundVal: 7
    },
    // 2024-25 Archived ATTs
    {
      id: "ATT-2425-001", session: "2024-25", visitId: "VIS-2425-002", schoolCode: "ES21A0000060",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "No drinking water filtration unit installed.",
      recommendedAction: "Install RO unit via PHE / Block fund.",
      owner: "CEO Gyalshing & HoI", dueDate: "2025-01-31",
      status: "Closed", atrRemarks: "Water filter installed in Jan 2025.", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2425-002", session: "2024-25", visitId: "VIS-2425-005", schoolCode: "ES23A0000501",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Girls' toilet door locks broken and water tap missing.",
      recommendedAction: "Urgent repair from school maintenance grant.",
      owner: "HoI (Smt. A. Sharma)", dueDate: "2025-01-15",
      status: "Closed", atrRemarks: "Repaired and verified in Feb 2025.", escalated: true, isMismatch: false
    }
  ];

  // Dynamic Form Schema
  const INITIAL_DYNAMIC_FIELDS = [
    { id: "cf_cmsnp", form: "School Monitoring", section: "Sec 11 · Policy & Initiatives", label: "Is CMSNP (Chief Minister's Special Numeracy Programme) active in Classes I–III?", type: "select", options: ["Yes", "Partially", "No", "N/A"], required: false, photoRequired: false, active: true },
    { id: "cf_irise", form: "School Monitoring", section: "Sec 11 · Policy & Initiatives", label: "Are iRISE Science kits being used weekly in Middle/Secondary labs?", type: "select", options: ["Yes", "Sometimes", "No", "N/A"], required: false, photoRequired: false, active: true },
    { id: "cf_vidyapravesh", form: "School Monitoring", section: "Sec 11 · Policy & Initiatives", label: "Vidya Pravesh (90-day play module) records verified for Grade I?", type: "select", options: ["Yes", "No", "N/A"], required: false, photoRequired: true, active: true }
  ];

  const ROLE_LABELS = {
    hq: "State / HQ (PME & VSK)",
    admin: "IT Cell / Admin",
    district: "District (CEO / DIET)",
    block: "Block (AD / DD / BRC)",
    crc: "Cluster (CRCC / BRCC / AEO)",
    hoi: "School Head (HoI)",
    teacher: "Subject Teacher"
  };

  // Explicit "schedule" permission is CLUSTER-ONLY!
  const PERMISSION_MODULES = [
    { key: "dashboard", label: "Dashboard & Drill-Down" },
    { key: "schools", label: "School Directory & GIS" },
    { key: "schedule", label: "Create / Manage Visit Schedules (Cluster Only)" },
    { key: "visits", label: "Conduct / Edit Survey & Check-In" },
    { key: "att", label: "ATT / ATR / ANTR Action Tracking" },
    { key: "reports", label: "Analytical Reports & Year-wise Comparison" },
    { key: "config", label: "Global Config (Year, Radius, Target)" },
    { key: "formBuilder", label: "Dynamic Form Builder" },
    { key: "permissions", label: "Permission Matrix & Users" }
  ];

  const INITIAL_PERMISSIONS = {
    hq:       { dashboard: ["view","export"], schools: ["view"], schedule: [], visits: ["view"], att: ["view","escalate"], reports: ["view","export"], config: [], formBuilder: [], permissions: [] },
    admin:    { dashboard: ["view","export"], schools: ["view","edit"], schedule: [], visits: ["view"], att: ["view","escalate"], reports: ["view","export"], config: ["view","edit"], formBuilder: ["view","edit"], permissions: ["view","edit"] },
    district: { dashboard: ["view","export"], schools: ["view"], schedule: [], visits: ["view"], att: ["view","escalate","close"], reports: ["view","export"], config: ["view"], formBuilder: [], permissions: [] },
    block:    { dashboard: ["view","export"], schools: ["view"], schedule: [], visits: ["view"], att: ["view","create","escalate","close"], reports: ["view","export"], config: ["view"], formBuilder: [], permissions: [] },
    crc:      { dashboard: ["view"], schools: ["view"], schedule: ["view","create","edit"], visits: ["view","create","edit"], att: ["view","create"], reports: ["view","export"], config: [], formBuilder: [], permissions: [] },
    hoi:      { dashboard: ["view"], schools: ["view"], schedule: [], visits: ["view"], att: ["view","updateATR"], reports: ["view"], config: [], formBuilder: [], permissions: [] },
    teacher:  { dashboard: ["view"], schools: [], schedule: [], visits: ["view"], att: [], reports: [], config: [], formBuilder: [], permissions: [] }
  };

  const SRS_QUESTIONS = [
    { id: 1, topic: "Official Form Lock", q: "Are the Classroom Observation Tool + 22-section School Monitoring Format final, or will SCERT issue programme-specific versions?", status: "Open", owner: "SCERT & HQ" },
    { id: 2, topic: "Visit Count Alignment", q: "Confirm min 3 visits/school/academic year (Gazette) vs 'Quarterly' (draft).", status: "Open", owner: "Education Dept." },
    { id: 3, topic: "Cluster-Only Scheduling", q: "Confirm ONLY Cluster (CRCC) creates visit schedules; Block/District/HQ view schedules & compliance read-only.", status: "Proposed", owner: "Education Dept." },
    { id: 4, topic: "Academic Year Archiving", q: "Confirm previous academic years (e.g., 2024-25, 2025-26) remain read-only once closed.", status: "Proposed", owner: "PME & IT Cell" },
    { id: 5, topic: "Traffic-Light Scoring Rules", q: "Exact thresholds for Green / Yellow / Red (e.g., which single safety failures trigger immediate Red)?", status: "Open", owner: "PME & SCERT" },
    { id: 6, topic: "Mandatory Campus Photos", q: "Which sections require live geo-tagged photos? Child-safeguarding guidance on student faces?", status: "Open", owner: "HQ / Legal" },
    { id: 7, topic: "Geo-Fence Radius & Missing GIS", q: "Approve 150m–250m tolerance for hilly valleys + 1-time pin-capture workflow for schools missing Lat/Lon?", status: "Open", owner: "IT Cell" },
    { id: 8, topic: "EMMIS Data Sync Policy", q: "Confirm NO auto-overwrite of EMMIS master data; use Mismatch Flag + Auto-ATT instead (e.g., 10 owned vs 6 functional extinguishers).", status: "Proposed", owner: "IT Cell & PME" },
    { id: 9, topic: "Phase 1 Online-Only vs Phase 2 Offline", q: "Offline sync deferred for Prototype Phase 1. Confirm if field connectivity requires offline mode before statewide rollout.", status: "Proposed", owner: "IT Cell / Dept." },
    { id: 10, topic: "CRC/BRC/AEO User Accounts", q: "Where do CRCC/BRCC/AEO logins live? Support multi-role users (e.g., Senior Teacher who is also CRCC)?", status: "Open", owner: "IT Cell" },
    { id: 11, topic: "APAR & Teacher Visibility", q: "Can subject teachers view Classroom Observation feedback immediately? Is APAR integration Phase 1 or Phase 2?", status: "Open", owner: "Administration" },
    { id: 12, topic: "Runtime & Audit Readiness", q: "Approve .NET 10 LTS (not EOL .NET 8) for the new microservice before the mandatory 3rd-party security audit.", status: "Recommended", owner: "IT Cell / Vendor" }
  ];

  const CLUSTER_WORKLOAD = [
    { district: "Gyalshing", block: "Dentam BAC", crc: "PM SHRI GSSS, Dentam", code: "ES21A0000059", deptEdn: 12, other: 2, missingGIS: 1, note: "MAX Dept of Edn cluster" },
    { district: "Gangtok", block: "Nandok BAC", crc: "PM SHRI Sir Tashi Namgyal GSSS", code: "ES23A0001114", deptEdn: 4, other: 15, missingGIS: 0, note: "MAX All-Managements cluster" },
    { district: "Pakyong", block: "Rhenock BAC", crc: "PM SHRI GSSS, Rhenock Pakyong", code: "ES23A0000501", deptEdn: 0, other: 4, missingGIS: 0, note: "Check management label (0 Dept of Edn!)" },
    { district: "Mangan", block: "Mangan BAC", crc: "PM SHRI GSSS, Mangan", code: "ES23A0000626", deptEdn: 0, other: 3, missingGIS: 0, note: "Check management label (0 Dept of Edn!)" },
    { district: "Mangan", block: "Mangan BAC", crc: "GSS, Singhik", code: "ES23A0000619", deptEdn: 0, other: 2, missingGIS: 0, note: "Check management label (0 Dept of Edn!)" },
    { district: "Soreng", block: "Soreng BAC", crc: "GSSS, Bariakhop", code: "ES21A0000192", deptEdn: 1, other: 3, missingGIS: 0, note: "Non-zero min tie (Dept of Edn)" },
    { district: "Mangan", block: "Passingdang BAC", crc: "GSS, Tingvong", code: "ES23A0000804", deptEdn: 1, other: 1, missingGIS: 0, note: "Non-zero min tie (Dept of Edn)" },
    { district: "Mangan", block: "Chungthang BAC", crc: "Lt Lopen T.T. Lachenpa GSS, Lachen", code: "ES23A0001294", deptEdn: 1, other: 0, missingGIS: 0, note: "MIN cluster overall (1 school)" },
    { district: "Namchi", block: "NAMCHI BAC", crc: "GSS, Rong", code: "ES23A0001141", deptEdn: 1, other: 0, missingGIS: 0, note: "MIN cluster overall (1 school)" }
  ];

  return {
    ACADEMIC_YEARS,
    DISTRICTS,
    BLOCKS,
    CRCS,
    SCHOOLS,
    INITIAL_VISITS,
    INITIAL_ATTS,
    INITIAL_DYNAMIC_FIELDS,
    ROLE_LABELS,
    PERMISSION_MODULES,
    INITIAL_PERMISSIONS,
    SRS_QUESTIONS,
    CLUSTER_WORKLOAD
  };
})();
