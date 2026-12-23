/* ============================================================================
   EMMIS — School Academic & Administrative Monitoring Framework
   Clean End-User Dataset (5 Stakeholders, Default District: Gangtok)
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
    { id: 108, districtId: 1, name: "Martam BAC", officer: "Smt. K. Bhutia (AD)" },
    { id: 102, districtId: 2, name: "Dentam BAC", officer: "Smt. M. Subba (AD)" },
    { id: 103, districtId: 3, name: "Chungthang BAC", officer: "Shri N. Lachenpa (AD)" },
    { id: 104, districtId: 3, name: "Mangan BAC", officer: "Smt. L. Sherpa (AD)" },
    { id: 105, districtId: 4, name: "NAMCHI BAC", officer: "Shri S. Pradhan (DD)" },
    { id: 106, districtId: 5, name: "Rhenock BAC", officer: "Smt. A. Chettri (DD)" },
    { id: 107, districtId: 6, name: "Soreng BAC", officer: "Shri P. Limboo (AD)" }
  ];

  const CRCS = [
    { code: "ES23A0001114", name: "PM SHRI Sir Tashi Namgyal GSSS", districtId: 1, blockId: 101, crcc: "Smt. T. Wangchuk (CRCC)", deptEdnCount: 4, totalCount: 19 },
    { code: "ES23A0001190", name: "GSS, Ranipool", districtId: 1, blockId: 101, crcc: "Shri R. Rai (CRCC)", deptEdnCount: 3, totalCount: 6 },
    { code: "ES23A0001195", name: "PM SHRI GSSS, Martam", districtId: 1, blockId: 108, crcc: "Smt. P. Sherpa (CRCC)", deptEdnCount: 3, totalCount: 5 },
    { code: "ES21A0000059", name: "PM SHRI GSSS, Dentam", districtId: 2, blockId: 102, crcc: "Shri R. Subba (CRCC)", deptEdnCount: 12, totalCount: 14 },
    { code: "ES23A0001294", name: "Lt Lopen T.T. Lachenpa GSS, Lachen", districtId: 3, blockId: 103, crcc: "Shri D. Lachenpa (CRCC)", deptEdnCount: 1, totalCount: 1 },
    { code: "ES23A0000619", name: "GSS, Singhik", districtId: 3, blockId: 104, crcc: "Smt. C. Lepcha (CRCC)", deptEdnCount: 0, totalCount: 2 },
    { code: "ES23A0000626", name: "PM SHRI GSSS, Mangan", districtId: 3, blockId: 104, crcc: "Shri K. Lepcha (CRCC)", deptEdnCount: 0, totalCount: 3 },
    { code: "ES23A0001141", name: "GSS, Rong", districtId: 4, blockId: 105, crcc: "Smt. P. Rai (CRCC)", deptEdnCount: 1, totalCount: 1 },
    { code: "ES23A0000501", name: "PM SHRI GSSS, Rhenock Pakyong", districtId: 5, blockId: 106, crcc: "Shri M. Gautam (CRCC)", deptEdnCount: 0, totalCount: 4 },
    { code: "ES21A0000192", name: "GSSS, Bariakhop", districtId: 6, blockId: 107, crcc: "Smt. N. Gurung (CRCC)", deptEdnCount: 1, totalCount: 4 }
  ];

  // Official Sikkim Gazette Notification (No. 480/Adm/Edn, dated 05/09/2026) — Traffic-Light Definitions
  const TRAFFIC_LIGHT_DEFS = [
    {
      level: "green",
      label: "Green",
      shortTitle: "Good Practice / No Intervention Required",
      description: "School is functioning well across academic, manpower, safety, and hygiene indicators with no major gaps requiring external intervention."
    },
    {
      level: "yellow",
      label: "Yellow",
      shortTitle: "Improvement Required / School-Level Action",
      description: "Minor gaps, maintenance needs, or EMMIS data mismatches identified that the HoI and school team can resolve at the school level."
    },
    {
      level: "red",
      label: "Red",
      shortTitle: "Critical Issue / Block, District or State-Level Intervention",
      description: "Urgent issues (e.g., unsafe drinking water, poor meal quality, severe staff shortage, or critical safety risks) requiring higher-authority intervention."
    }
  ];

  const SCHOOLS = [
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
      code: "ES23A0001117", udise: "11010100204", name: "GPS Burtuk Upper",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Smt. M. Lepcha", hoiPhone: "98320-22104", lat: null, lng: null, hasGIS: false,
      emmis: { teachers: 7, nonTeaching: 1, enrollment: 74, attendanceToday: 66, fireExtinguishers: 3, boysToilet: 1, girlsToilet: 1, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001118", udise: "11010100205", name: "GPS Chandmari",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Shri R. Pradhan", hoiPhone: "98320-22105", lat: 27.3340, lng: 88.6225, hasGIS: true,
      emmis: { teachers: 9, nonTeaching: 1, enrollment: 110, attendanceToday: 99, fireExtinguishers: 4, boysToilet: 2, girlsToilet: 2, computers: 3, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001119", udise: "11010100206", name: "JHS Development Area",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "JHS", stage: "Middle (VI-VIII)",
      hoi: "Smt. L. Sherpa", hoiPhone: "98320-22106", lat: 27.3292, lng: 88.6130, hasGIS: true,
      emmis: { teachers: 13, nonTeaching: 2, enrollment: 192, attendanceToday: 174, fireExtinguishers: 6, boysToilet: 2, girlsToilet: 3, computers: 10, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001120", udise: "11010100207", name: "GSS Deorali",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Shri P. Rai", hoiPhone: "98320-22107", lat: 27.3145, lng: 88.6042, hasGIS: true,
      emmis: { teachers: 21, nonTeaching: 4, enrollment: 328, attendanceToday: 301, fireExtinguishers: 8, boysToilet: 3, girlsToilet: 4, computers: 16, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001121", udise: "11010100208", name: "GPS Tadong Bazar",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Smt. K. Gurung", hoiPhone: "98320-22108", lat: 27.3102, lng: 88.6010, hasGIS: true,
      emmis: { teachers: 8, nonTeaching: 1, enrollment: 92, attendanceToday: 85, fireExtinguishers: 3, boysToilet: 1, girlsToilet: 2, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001122", udise: "11010100209", name: "JHS Bojoghari",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "JHS", stage: "Middle (VI-VIII)",
      hoi: "Shri T. Bhutia", hoiPhone: "98320-22109", lat: 27.3452, lng: 88.6184, hasGIS: true,
      emmis: { teachers: 11, nonTeaching: 2, enrollment: 158, attendanceToday: 141, fireExtinguishers: 5, boysToilet: 2, girlsToilet: 2, computers: 6, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001123", udise: "11010100210", name: "GPS Arithang",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Smt. P. Chettri", hoiPhone: "98320-22110", lat: 27.3248, lng: 88.6112, hasGIS: true,
      emmis: { teachers: 7, nonTeaching: 1, enrollment: 80, attendanceToday: 73, fireExtinguishers: 3, boysToilet: 1, girlsToilet: 1, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001124", udise: "11010100211", name: "GSSS Enchey",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Shri D. Dorjee", hoiPhone: "98320-22111", lat: 27.3358, lng: 88.6201, hasGIS: true,
      emmis: { teachers: 34, nonTeaching: 8, enrollment: 615, attendanceToday: 582, fireExtinguishers: 14, boysToilet: 5, girlsToilet: 6, computers: 30, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001125", udise: "11010100212", name: "GSS Syari",
      districtId: 1, blockId: 101, crcCode: "ES23A0001114",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Smt. A. Subba", hoiPhone: "98320-22112", lat: 27.3220, lng: 88.6075, hasGIS: true,
      emmis: { teachers: 22, nonTeaching: 5, enrollment: 410, attendanceToday: 392, fireExtinguishers: 10, boysToilet: 4, girlsToilet: 4, computers: 20, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    // Gangtok -> Nandok BAC -> 2nd Cluster: GSS, Ranipool
    {
      code: "ES23A0001190", udise: "11010100301", name: "GSS, Ranipool",
      districtId: 1, blockId: 101, crcCode: "ES23A0001190",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Shri S. Lepcha", hoiPhone: "98320-22301", lat: 27.2876, lng: 88.5872, hasGIS: true,
      emmis: { teachers: 19, nonTeaching: 4, enrollment: 315, attendanceToday: 294, fireExtinguishers: 8, boysToilet: 3, girlsToilet: 4, computers: 14, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001191", udise: "11010100302", name: "GPS 6th Mile",
      districtId: 1, blockId: 101, crcCode: "ES23A0001190",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Smt. B. Tamang", hoiPhone: "98320-22302", lat: 27.2990, lng: 88.5945, hasGIS: true,
      emmis: { teachers: 7, nonTeaching: 1, enrollment: 84, attendanceToday: 75, fireExtinguishers: 3, boysToilet: 1, girlsToilet: 1, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: false }
    },
    {
      code: "ES23A0001192", udise: "11010100303", name: "JHS Marchak",
      districtId: 1, blockId: 101, crcCode: "ES23A0001190",
      mgmtType: "Government", mgmtName: "Department of Education", category: "JHS", stage: "Middle (VI-VIII)",
      hoi: "Shri H. Chettri", hoiPhone: "98320-22303", lat: 27.2742, lng: 88.5818, hasGIS: true,
      emmis: { teachers: 10, nonTeaching: 2, enrollment: 148, attendanceToday: 132, fireExtinguishers: 4, boysToilet: 2, girlsToilet: 2, computers: 6, cwsnToilet: false, drinkingWater: false, smcFormed: true, sdpPrepared: true }
    },
    // Gangtok -> 2nd Block: Martam BAC -> PM SHRI GSSS, Martam
    {
      code: "ES23A0001195", udise: "11010200101", name: "PM SHRI GSSS, Martam",
      districtId: 1, blockId: 108, crcCode: "ES23A0001195",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
      hoi: "Smt. D. Bhutia", hoiPhone: "98320-22401", lat: 27.2650, lng: 88.5450, hasGIS: true,
      emmis: { teachers: 26, nonTeaching: 5, enrollment: 440, attendanceToday: 412, fireExtinguishers: 10, boysToilet: 4, girlsToilet: 4, computers: 20, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001196", udise: "11010200102", name: "GPS Nazitam",
      districtId: 1, blockId: 108, crcCode: "ES23A0001195",
      mgmtType: "Government", mgmtName: "Department of Education", category: "PS", stage: "Foundational & Prep (Pre-V)",
      hoi: "Shri T. Sherpa", hoiPhone: "98320-22402", lat: 27.2610, lng: 88.5390, hasGIS: true,
      emmis: { teachers: 6, nonTeaching: 1, enrollment: 72, attendanceToday: 65, fireExtinguishers: 2, boysToilet: 1, girlsToilet: 1, computers: 2, cwsnToilet: false, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0001197", udise: "11010200103", name: "JHS Song",
      districtId: 1, blockId: 108, crcCode: "ES23A0001195",
      mgmtType: "Government", mgmtName: "Department of Education", category: "JHS", stage: "Middle (VI-VIII)",
      hoi: "Smt. R. Gurung", hoiPhone: "98320-22403", lat: 27.2715, lng: 88.5290, hasGIS: true,
      emmis: { teachers: 11, nonTeaching: 2, enrollment: 154, attendanceToday: 141, fireExtinguishers: 5, boysToilet: 2, girlsToilet: 2, computers: 8, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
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
      code: "ES21A0000063", udise: "11020100105", name: "GSS Hee-Yangthang",
      districtId: 2, blockId: 102, crcCode: "ES21A0000059",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Shri R. Chhetri", hoiPhone: "98320-11205", lat: 27.2569, lng: 88.1365, hasGIS: true,
      emmis: { teachers: 18, nonTeaching: 4, enrollment: 290, attendanceToday: 278, fireExtinguishers: 8, boysToilet: 3, girlsToilet: 3, computers: 14, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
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
      mgmtType: "Government", mgmtName: "Department of Education", category: "SS", stage: "Secondary (IX-XII)",
      hoi: "Smt. D. Lepcha", hoiPhone: "98320-33201", lat: 27.5190, lng: 88.5450, hasGIS: true,
      emmis: { teachers: 15, nonTeaching: 3, enrollment: 198, attendanceToday: 185, fireExtinguishers: 6, boysToilet: 3, girlsToilet: 3, computers: 12, cwsnToilet: true, drinkingWater: true, smcFormed: true, sdpPrepared: true }
    },
    {
      code: "ES23A0000626", udise: "11040100303", name: "PM SHRI GSSS, Mangan",
      districtId: 3, blockId: 104, crcCode: "ES23A0000626",
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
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
      mgmtType: "Government", mgmtName: "Department of Education", category: "SSS", stage: "Secondary (IX-XII)",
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

  const INITIAL_VISITS = [
    // 2026-27 (Current) — Gangtok highlighted first
    {
      id: "VIS-2627-0101", schoolCode: "ES23A0001116", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-22", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, checkInLat: null, checkInLng: null, checkInDistanceM: null,
      checkInTime: null, trafficLight: null,
      photos: [],
      answers: {},
      customAnswers: {}
    },
    {
      id: "VIS-2627-0102", schoolCode: "ES23A0001114", visitNo: 3, session: "2026-27",
      scheduledDate: "2026-12-08", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3388, checkInLng: 88.6137, checkInDistanceM: 14, checkInTime: "2026-12-08 09:50 AM",
      trafficLight: "green",
      trafficLightRemark: "Smart classrooms, science lab, drinking water, and teacher diaries all maintained well.",
      photos: [{ id: "PH-3", section: "Safe Drinking Water Facility", lat: 27.3388, lng: 88.6137, acc: "7m", time: "2026-12-08 10:15 AM", caption: "Smart classroom & drinking water facility", color: "#147a3f" }],
      answers: { teacherName: "Shri Karma Bhutia", subject: "Physics", topic: "Optics Lab", obsClass: "Class XI", teachersActual: 48, fireExtinguishersActual: 18, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes", obsStrength: "Strong hands-on lab demonstration." },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0103", schoolCode: "ES23A0001115", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-26", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0104", schoolCode: "ES23A0001117", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-10", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Overdue", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0112", schoolCode: "ES23A0001118", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-23", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0113", schoolCode: "ES23A0001119", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-15", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Pending Submit", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3292, checkInLng: 88.6130, checkInDistanceM: 12, checkInTime: "15/12/2026 10:18 AM",
      trafficLight: "yellow",
      photos: [{ id: "PH-113", section: "Sec 9 · Safety & Infra", lat: 27.3292, lng: 88.6130, acc: "7m", time: "15/12/2026 10:42 AM", caption: "Corridor safety board updated", color: "#0179a8" }],
      answers: {
        teacherName: "Shri R. Limboo", subject: "Science", obsClass: "Class VII",
        teachersActual: 13, fireExtinguishersActual: 5, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes",
        obsStrength: "Clear group activity."
      },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0114", schoolCode: "ES23A0001120", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-05", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3145, checkInLng: 88.6042, checkInDistanceM: 16, checkInTime: "05/12/2026 09:58 AM",
      trafficLight: "yellow",
      trafficLightRemark: "Minor teaching staff mismatch (20 vs 21 in EMMIS); HoI instructed to update records.",
      photos: [],
      answers: { teacherName: "Smt. K. Rai", subject: "English", obsClass: "Class X", teachersActual: 20, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0115", schoolCode: "ES23A0001121", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-04", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3102, checkInLng: 88.6010, checkInDistanceM: 14, checkInTime: "04/12/2026 10:05 AM",
      trafficLight: "green", photos: [],
      answers: { teacherName: "Smt. N. Lepcha", subject: "EVS", obsClass: "Class III", teachersActual: 8, fireExtinguishersActual: 3, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0116", schoolCode: "ES23A0001122", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-28", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0117", schoolCode: "ES23A0001124", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-02", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3358, checkInLng: 88.6201, checkInDistanceM: 11, checkInTime: "02/12/2026 09:50 AM",
      trafficLight: "green", photos: [],
      answers: { teacherName: "Shri B. Subba", subject: "Maths", obsClass: "Class XI", teachersActual: 34, fireExtinguishersActual: 14, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0118", schoolCode: "ES23A0001114", visitNo: 3, session: "2026-27",
      scheduledDate: "2026-11-12", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3388, checkInLng: 88.6137, checkInDistanceM: 15, checkInTime: "12/11/2026 10:02 AM",
      trafficLight: "yellow", photos: [],
      answers: { teacherName: "Shri D. Tamang", subject: "History", obsClass: "Class XII", teachersActual: 47, fireExtinguishersActual: 18, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0119", schoolCode: "ES23A0001114", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-08-18", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3388, checkInLng: 88.6137, checkInDistanceM: 13, checkInTime: "18/08/2026 10:15 AM",
      trafficLight: "green", photos: [],
      answers: { teacherName: "Smt. R. Gurung", subject: "Biology", obsClass: "Class XI", teachersActual: 48, fireExtinguishersActual: 18, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0120", schoolCode: "ES23A0001114", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-06-10", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3388, checkInLng: 88.6137, checkInDistanceM: 17, checkInTime: "10/06/2026 09:55 AM",
      trafficLight: "yellow", photos: [],
      answers: { teacherName: "Shri K. Sharma", subject: "English", obsClass: "Class X", teachersActual: 48, fireExtinguishersActual: 16, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" },
      customAnswers: {}
    },
    {
      id: "VIS-2627-0105", schoolCode: "ES21A0000060", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-14", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2552, checkInLng: 88.1292, checkInDistanceM: 22, checkInTime: "2026-12-14 10:12 AM",
      trafficLight: "red",
      photos: [], answers: { teacherName: "Smt. Sunita Rai", subject: "Maths", obsClass: "Class IV", teachersActual: 12, fireExtinguishersActual: 6, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0106", schoolCode: "ES21A0000061", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-03", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2699, checkInLng: 88.1630, checkInDistanceM: 15, checkInTime: "2026-12-03 09:45 AM",
      trafficLight: "green",
      photos: [], answers: { teacherName: "Shri Arjun Thapa", subject: "Science", obsClass: "Class VII", teachersActual: 11, fireExtinguishersActual: 4, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0107", schoolCode: "ES21A0000059", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-11-18", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2585, checkInLng: 88.1321, checkInDistanceM: 18, checkInTime: "2026-11-18 10:02 AM",
      trafficLight: "yellow",
      photos: [], answers: { teacherName: "Shri P. Basnett", subject: "English", obsClass: "Class X", teachersActual: 25, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0108", schoolCode: "ES23A0000501", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-12", officerName: "Shri M. Gautam (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1756, checkInLng: 88.6415, checkInDistanceM: 19, checkInTime: "2026-12-12 10:20 AM",
      trafficLight: "red",
      photos: [], answers: { teachersActual: 25, fireExtinguishersActual: 7, drinkingWaterActual: "No", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0109", schoolCode: "ES23A0001294", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-27", officerName: "Shri D. Lachenpa (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0110", schoolCode: "ES23A0001141", visitNo: 2, session: "2026-27",
      scheduledDate: "2026-12-28", officerName: "Smt. P. Rai (CRCC)", officerRole: "crc",
      status: "Scheduled", visitType: "Regular Monitoring",
      checkedIn: false, photos: [], answers: {}, customAnswers: {}
    },
    {
      id: "VIS-2627-0111", schoolCode: "ES21A0000192", visitNo: 3, session: "2026-27",
      scheduledDate: "2026-12-09", officerName: "Smt. N. Gurung (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1451, checkInLng: 88.2032, checkInDistanceM: 21, checkInTime: "2026-12-09 10:02 AM",
      trafficLight: "green",
      photos: [], answers: { teachersActual: 24, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    // Gangtok -> Nandok BAC -> Ranipool Cluster visits
    {
      id: "VIS-2627-0130", schoolCode: "ES23A0001190", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-07", officerName: "Shri R. Rai (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2877, checkInLng: 88.5873, checkInDistanceM: 15, checkInTime: "07/12/2026 10:00 AM",
      trafficLight: "green",
      trafficLightRemark: "Clean premises, regular assemblies, and updated EMMIS registers.",
      photos: [], answers: { teacherName: "Shri A. Gurung", subject: "Maths", obsClass: "Class IX", teachersActual: 19, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0131", schoolCode: "ES23A0001192", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-11", officerName: "Shri R. Rai (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2743, checkInLng: 88.5819, checkInDistanceM: 18, checkInTime: "11/12/2026 10:22 AM",
      trafficLight: "red",
      trafficLightRemark: "Safe drinking water tap non-functional; requires urgent Block Engineering intervention.",
      photos: [], answers: { teacherName: "Smt. M. Rai", subject: "Science", obsClass: "Class VI", teachersActual: 10, fireExtinguishersActual: 4, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    },
    // Gangtok -> Martam BAC -> Martam Cluster visits
    {
      id: "VIS-2627-0135", schoolCode: "ES23A0001195", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-06", officerName: "Smt. P. Sherpa (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2651, checkInLng: 88.5451, checkInDistanceM: 12, checkInTime: "06/12/2026 09:50 AM",
      trafficLight: "green",
      trafficLightRemark: "Strong PM POSHAN kitchen hygiene and active eco club.",
      photos: [], answers: { teacherName: "Shri K. Lepcha", subject: "Physics", obsClass: "Class XII", teachersActual: 26, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2627-0136", schoolCode: "ES23A0001196", visitNo: 1, session: "2026-27",
      scheduledDate: "2026-12-13", officerName: "Smt. P. Sherpa (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2611, checkInLng: 88.5392, checkInDistanceM: 14, checkInTime: "13/12/2026 10:15 AM",
      trafficLight: "yellow",
      trafficLightRemark: "CWSN ramp minor repair needed; HoI assured completion within 2 weeks.",
      photos: [], answers: { teacherName: "Smt. L. Chettri", subject: "EVS", obsClass: "Class IV", teachersActual: 6, fireExtinguishersActual: 2, drinkingWaterActual: "Yes", cwsnToiletActual: "No" }, customAnswers: {}
    },

    // 2025-26 (Archived)
    {
      id: "VIS-2526-001", schoolCode: "ES23A0001114", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-19", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3389, checkInLng: 88.6138, checkInDistanceM: 11, checkInTime: "2026-01-19 10:05 AM",
      trafficLight: "green", photos: [], answers: { teachersActual: 48, fireExtinguishersActual: 18, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-002", schoolCode: "ES23A0001116", visitNo: 2, session: "2025-26",
      scheduledDate: "2025-11-18", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3264, checkInLng: 88.6095, checkInDistanceM: 20, checkInTime: "2025-11-18 10:30 AM",
      trafficLight: "yellow", photos: [], answers: { teachersActual: 12, fireExtinguishersActual: 5, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-003", schoolCode: "ES23A0001115", visitNo: 2, session: "2025-26",
      scheduledDate: "2026-01-08", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2794, checkInLng: 88.6192, checkInDistanceM: 15, checkInTime: "2026-01-08 10:10 AM",
      trafficLight: "yellow", photos: [], answers: { teachersActual: 8, fireExtinguishersActual: 4, drinkingWaterActual: "Yes", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2526-004", schoolCode: "ES21A0000059", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-14", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2584, checkInLng: 88.1322, checkInDistanceM: 12, checkInTime: "2026-01-14 10:00 AM",
      trafficLight: "green", photos: [], answers: { teachersActual: 26, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2526-005", schoolCode: "ES21A0000060", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-01-22", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2551, checkInLng: 88.1290, checkInDistanceM: 16, checkInTime: "2026-01-22 10:15 AM",
      trafficLight: "yellow", photos: [], answers: { teachersActual: 14, fireExtinguishersActual: 8, drinkingWaterActual: "Yes", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2526-006", schoolCode: "ES23A0000501", visitNo: 3, session: "2025-26",
      scheduledDate: "2026-02-04", officerName: "Shri M. Gautam (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1755, checkInLng: 88.6416, checkInDistanceM: 15, checkInTime: "2026-02-04 10:12 AM",
      trafficLight: "yellow", photos: [], answers: { teachersActual: 28, fireExtinguishersActual: 10, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },

    // 2024-25 (Archived)
    {
      id: "VIS-2425-001", schoolCode: "ES23A0001114", visitNo: 3, session: "2024-25",
      scheduledDate: "2025-01-15", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3389, checkInLng: 88.6138, checkInDistanceM: 13, checkInTime: "2025-01-15 09:55 AM",
      trafficLight: "green", photos: [], answers: { teachersActual: 47, fireExtinguishersActual: 16, drinkingWaterActual: "Yes", cwsnToiletActual: "Yes" }, customAnswers: {}
    },
    {
      id: "VIS-2425-002", schoolCode: "ES23A0001116", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-11-12", officerName: "Smt. T. Wangchuk (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.3264, checkInLng: 88.6095, checkInDistanceM: 19, checkInTime: "2024-11-12 10:25 AM",
      trafficLight: "red", photos: [], answers: { teachersActual: 11, fireExtinguishersActual: 4, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2425-003", schoolCode: "ES21A0000060", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-10-16", officerName: "Shri R. Subba (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.2551, checkInLng: 88.1290, checkInDistanceM: 19, checkInTime: "2024-10-16 10:40 AM",
      trafficLight: "red", photos: [], answers: { teachersActual: 11, fireExtinguishersActual: 4, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    },
    {
      id: "VIS-2425-004", schoolCode: "ES23A0000501", visitNo: 2, session: "2024-25",
      scheduledDate: "2024-11-26", officerName: "Shri M. Gautam (CRCC)", officerRole: "crc",
      status: "Submitted", visitType: "Regular Monitoring",
      checkedIn: true, checkInLat: 27.1755, checkInLng: 88.6416, checkInDistanceM: 21, checkInTime: "2024-11-26 10:10 AM",
      trafficLight: "red", photos: [], answers: { teachersActual: 24, fireExtinguishersActual: 6, drinkingWaterActual: "No", cwsnToiletActual: "No" }, customAnswers: {}
    }
  ];

  const INITIAL_ATTS = [
    // 2026-27
    {
      id: "ATT-2627-001", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES23A0001116",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Safe drinking water pipeline damaged; temporary arrangement in place.",
      recommendedAction: "Restore water pipeline immediately and submit confirmation.",
      ownerRole: "school", owner: "School (Smt. S. Pradhan)", dueDate: "2026-12-20",
      status: "Overdue (ANTR)", atrRemarks: "", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2627-002", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES23A0001116",
      category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert",
      issue: "Fire extinguishers: EMMIS shows 6 owned, ground visit verified 4 functional (2 expired).",
      recommendedAction: "Refill/replace 2 expired extinguishers and verify inventory.",
      ownerRole: "school", owner: "School (Smt. S. Pradhan)", dueDate: "2026-12-30",
      status: "Pending", atrRemarks: "Quotation requested from vendor.", escalated: false, isMismatch: true,
      mismatchField: "Fire Extinguishers", emmisVal: 6, groundVal: 4
    },
    {
      id: "ATT-2627-003", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES23A0001116",
      category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert",
      issue: "Teaching staff count mismatch: EMMIS shows 12, ground reality is 10.",
      recommendedAction: "Update 2 transferred teachers' records in EMMIS.",
      ownerRole: "school", owner: "School (Smt. S. Pradhan)", dueDate: "2026-12-22",
      status: "Pending", atrRemarks: "", escalated: false, isMismatch: true,
      mismatchField: "Teaching Staff", emmisVal: 12, groundVal: 10
    },
    {
      id: "ATT-2627-009", session: "2026-27", visitId: "VIS-2627-0101", schoolCode: "ES23A0001116",
      category: "Mandatory Wall Displays", severity: "Yellow", type: "Ground Finding",
      issue: "Emergency contact numbers & Mano-Darpan helpline board faded.",
      recommendedAction: "Repaint/replace wall display board and close with photo proof.",
      ownerRole: "school", owner: "School (Smt. S. Pradhan)", dueDate: "2026-12-19",
      status: "Closed", atrRemarks: "Repainted emergency contact board at main corridor.", escalated: false, isMismatch: false,
      crcVerified: false, blockVerified: false
    },
    {
      id: "ATT-2627-004", session: "2026-27", visitId: "VIS-2627-0102", schoolCode: "ES23A0001114",
      category: "Pedagogy / CPD", severity: "Green", type: "Mentoring Follow-Up",
      issue: "Share Physics lab demonstration video with cluster peer teachers.",
      recommendedAction: "Present during next cluster meeting.",
      ownerRole: "crc", owner: "Cluster (CRCC)", dueDate: "2027-01-15",
      status: "Closed", atrRemarks: "Shared during cluster review meeting.", escalated: false, isMismatch: false
    },
    {
      id: "ATT-2627-007", session: "2026-27", visitId: "VIS-2627-0114", schoolCode: "ES23A0001120",
      category: "Block Surprise Visit", severity: "Red", type: "Ground Finding",
      issue: "Re-verify fire extinguisher expiry dates & water purifier repair during next cluster visit.",
      recommendedAction: "Confirm refill invoices & upload geo-tagged photo of operational purifier.",
      ownerRole: "crc", owner: "Cluster (CRCC)", dueDate: "2026-12-29",
      status: "Pending", atrRemarks: "", escalated: false, isMismatch: false
    },
    {
      id: "ATT-2627-005", session: "2026-27", visitId: "VIS-2627-0105", schoolCode: "ES21A0000060",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Drinking water supply disrupted.",
      recommendedAction: "Coordinate repair with District Office & Engineering Wing.",
      ownerRole: "district", owner: "District (Gyalshing)", dueDate: "2026-12-18",
      status: "Overdue (ANTR)", atrRemarks: "", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2627-008", session: "2026-27", visitId: "VIS-2627-0114", schoolCode: "ES23A0001120",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Sanction emergency maintenance fund for Gangtok water filtration replacement.",
      recommendedAction: "Review estimate submitted by Block Officer and release grant.",
      ownerRole: "district", owner: "District (Gangtok)", dueDate: "2026-12-30",
      status: "Pending", atrRemarks: "", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2627-006", session: "2026-27", visitId: "VIS-2627-0108", schoolCode: "ES23A0000501",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Overhead water tank leak affecting mid-day meal & toilets.",
      recommendedAction: "Approve state-level Samagra Shiksha repair allocation.",
      ownerRole: "hq", owner: "Department / HQ", dueDate: "2026-12-26",
      status: "In Progress", atrRemarks: "Sealant applied; state review scheduled.", escalated: true, isMismatch: false
    },

    // 2025-26
    {
      id: "ATT-2526-001", session: "2025-26", visitId: "VIS-2526-002", schoolCode: "ES23A0001116",
      category: "EMMIS Data Mismatch", severity: "Yellow", type: "EMMIS Mismatch Alert",
      issue: "CWSN student count differed from EMMIS record.",
      recommendedAction: "Verify certificates and update student records.",
      ownerRole: "school", owner: "School (Smt. S. Pradhan)", dueDate: "2025-12-20",
      status: "Closed", atrRemarks: "Updated in EMMIS on 18 Dec 2025.", escalated: false, isMismatch: true,
      mismatchField: "CWSN Students", emmisVal: 5, groundVal: 7
    },
    {
      id: "ATT-2526-002", session: "2025-26", visitId: "VIS-2526-005", schoolCode: "ES21A0000060",
      category: "Safety & Infrastructure", severity: "Yellow", type: "Ground Finding",
      issue: "2 fire extinguishers required refilling before annual review.",
      recommendedAction: "Refill extinguishers via Samagra Shiksha grant.",
      ownerRole: "school", owner: "School (Smt. B. Rai)", dueDate: "2026-02-15",
      status: "Closed", atrRemarks: "Refilled on 10 Feb 2026.", escalated: false, isMismatch: false
    },

    // 2024-25
    {
      id: "ATT-2425-001", session: "2024-25", visitId: "VIS-2425-002", schoolCode: "ES23A0001116",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Water filtration unit required installation.",
      recommendedAction: "Install RO unit from District fund.",
      ownerRole: "district", owner: "District (Gangtok)", dueDate: "2025-01-31",
      status: "Closed", atrRemarks: "Installed and operational in Jan 2025.", escalated: true, isMismatch: false
    },
    {
      id: "ATT-2425-002", session: "2024-25", visitId: "VIS-2425-004", schoolCode: "ES23A0000501",
      category: "Safety & Infrastructure", severity: "Red", type: "Ground Finding",
      issue: "Girls' toilet door locks damaged.",
      recommendedAction: "Repair immediately using school maintenance grant.",
      ownerRole: "school", owner: "School (Smt. A. Sharma)", dueDate: "2025-01-15",
      status: "Closed", atrRemarks: "Repaired in Feb 2025.", escalated: true, isMismatch: false
    }
  ];

  const INITIAL_DYNAMIC_FIELDS = [
    { id: "cf_cmsnp", form: "School Monitoring", section: "Sec 11 · Policy & Initiatives", label: "Is CMSNP (Chief Minister's Special Numeracy Programme) active in Classes I–III?", type: "select", options: ["Yes", "Partially", "No", "N/A"], required: false, photoRequired: false, active: true },
    { id: "cf_irise", form: "School Monitoring", section: "Sec 11 · Policy & Initiatives", label: "Are iRISE Science kits being used weekly in Middle/Secondary labs?", type: "select", options: ["Yes", "Sometimes", "No", "N/A"], required: false, photoRequired: false, active: true },
    { id: "cf_vidyapravesh", form: "School Monitoring", section: "Sec 11 · Policy & Initiatives", label: "Vidya Pravesh (90-day play module) records verified for Grade I?", type: "select", options: ["Yes", "No", "N/A"], required: false, photoRequired: true, active: true }
  ];

  // Exactly 5 stakeholders
  const ROLE_LABELS = {
    hq: "HQ",
    district: "District",
    block: "Block",
    crc: "CRCC",
    school: "School Admin / Operator"
  };

  // Standardized Responsible Roles for Action Tracking (ATT / ATR / ANTR)
  const RESPONSIBLE_ROLES = [
    { key: "school", label: "School (HoI / Operator)" },
    { key: "crc", label: "Cluster (CRCC)" },
    { key: "block", label: "Block Office" },
    { key: "district", label: "District (CEO Office)" },
    { key: "hq", label: "Department / HQ" }
  ];

  const PERMISSION_MODULES = [
    { key: "dashboard", label: "Dashboard" },
    { key: "schools", label: "Schools & GIS" },
    { key: "schedule", label: "Create Visit Schedules (CRCC Only)" },
    { key: "visits", label: "Conduct / Edit Survey & Check-In" },
    { key: "att", label: "ATT / ATR / ANTR Action Tracking" },
    { key: "reports", label: "Reports & Year-Wise Trends" },
    { key: "config", label: "Global Settings" },
    { key: "formBuilder", label: "Form Builder" },
    { key: "permissions", label: "Permission Matrix" }
  ];

  const INITIAL_BLOCK_VALIDATIONS = [
    {
      id: "BV-2627-001",
      session: "2026-27",
      crcVisitId: "VIS-2627-0102",
      schoolCode: "ES23A0001114",
      blockId: 101,
      officerName: "Shri B. Tamang (DD)",
      visitDate: "2026-12-16",
      checkInTime: "16/12/2026 11:10 AM",
      checkInLat: 27.3389,
      checkInLng: 88.6138,
      checkInDistanceM: 18,
      crcOfficerName: "Smt. T. Wangchuk (CRCC)",
      crcTrafficLight: "green",
      validationStatus: "Fully Verified / Accurate",
      trafficLight: "green",
      trafficLightRemark: "Verified during surprise visit; lab setup, teacher attendance, and drinking water match CRCC report.",
      feedbackToCrc: "Excellent, thorough classroom observation and accurate EMMIS verification. Continue mentoring peer schools in the cluster.",
      overallFeedback: "School is maintaining exemplary academic standards and clean campus infrastructure. Share best practices at the next Block Review Meeting.",
      createdAt: "16/12/2026 12:05 PM"
    },
    {
      id: "BV-2627-002",
      session: "2026-27",
      crcVisitId: "VIS-2627-0114",
      schoolCode: "ES23A0001120",
      blockId: 101,
      officerName: "Shri B. Tamang (DD)",
      visitDate: "2026-12-18",
      checkInTime: "18/12/2026 10:35 AM",
      checkInLat: 27.3146,
      checkInLng: 88.6043,
      checkInDistanceM: 24,
      crcOfficerName: "Smt. T. Wangchuk (CRCC)",
      crcTrafficLight: "yellow",
      validationStatus: "Discrepancy Found (Needs Revision)",
      trafficLight: "red",
      trafficLightRemark: "2 fire extinguishers found expired & drinking water filter stopped working — escalated to Red for immediate Block support.",
      feedbackToCrc: "Please re-check physical fire extinguisher expiry dates and drinking water filtration unit during every visit, not only count availability.",
      overallFeedback: "Staff mismatch confirmed (20 actual vs 21 EMMIS). Urgent repair initiated for water purifier; extinguishers scheduled for refill.",
      createdAt: "18/12/2026 11:45 AM"
    }
  ];

  const INITIAL_PERMISSIONS = {
    hq:       { dashboard: ["view","export"], schools: ["view","edit"], schedule: [], visits: ["view"], att: ["view","create","updateATR","escalate","close"], reports: ["view","export"], config: [], formBuilder: [], permissions: [] },
    district: { dashboard: ["view","export"], schools: ["view"], schedule: [], visits: ["view"], att: ["view","create","updateATR","escalate","close"], reports: ["view","export"], config: [], formBuilder: [], permissions: [] },
    block:    { dashboard: ["view","export"], schools: ["view"], schedule: [], visits: ["view","validate"], att: ["view","create","updateATR","escalate","close"], reports: ["view","export"], config: [], formBuilder: [], permissions: [] },
    crc:      { dashboard: ["view"], schools: ["view"], schedule: ["view","create","edit"], visits: ["view","create","edit"], att: ["view","create","updateATR","close","escalate"], reports: ["view","export"], config: [], formBuilder: [], permissions: [] },
    school:   { dashboard: ["view"], schools: ["view"], schedule: [], visits: ["view"], att: ["view","create","updateATR","close"], reports: ["view"], config: [], formBuilder: [], permissions: [] }
  };

  const CLUSTER_WORKLOAD = [
    { district: "Gangtok", block: "Nandok BAC", crc: "PM SHRI Sir Tashi Namgyal GSSS", code: "ES23A0001114", deptEdn: 4, other: 15, note: "Max overall (19 schools)" },
    { district: "Gyalshing", block: "Dentam BAC", crc: "PM SHRI GSSS, Dentam", code: "ES21A0000059", deptEdn: 12, other: 2, note: "Max Dept of Edn (12 schools)" },
    { district: "Pakyong", block: "Rhenock BAC", crc: "PM SHRI GSSS, Rhenock Pakyong", code: "ES23A0000501", deptEdn: 0, other: 4, note: "Verify management label" },
    { district: "Mangan", block: "Mangan BAC", crc: "PM SHRI GSSS, Mangan", code: "ES23A0000626", deptEdn: 0, other: 3, note: "Verify management label" },
    { district: "Mangan", block: "Mangan BAC", crc: "GSS, Singhik", code: "ES23A0000619", deptEdn: 0, other: 2, note: "Verify management label" },
    { district: "Soreng", block: "Soreng BAC", crc: "GSSS, Bariakhop", code: "ES21A0000192", deptEdn: 1, other: 3, note: "Achievable" },
    { district: "Mangan", block: "Passingdang BAC", crc: "GSS, Tingvong", code: "ES23A0000804", deptEdn: 1, other: 1, note: "Achievable" },
    { district: "Mangan", block: "Chungthang BAC", crc: "Lt Lopen T.T. Lachenpa GSS, Lachen", code: "ES23A0001294", deptEdn: 1, other: 0, note: "Smallest cluster (1 school)" },
    { district: "Namchi", block: "NAMCHI BAC", crc: "GSS, Rong", code: "ES23A0001141", deptEdn: 1, other: 0, note: "Smallest cluster (1 school)" }
  ];

  // Default Gangtok cluster member schools already use ES23A0001114 as Cluster Head
  // Today's simulated date for Conduct / Resume UX = 2026-12-22
  const TODAY_STR = "2026-12-22";

  return {
    TODAY_STR,
    ACADEMIC_YEARS,
    DISTRICTS,
    BLOCKS,
    CRCS,
    SCHOOLS,
    INITIAL_VISITS,
    INITIAL_ATTS,
    INITIAL_BLOCK_VALIDATIONS,
    TRAFFIC_LIGHT_DEFS,
    INITIAL_DYNAMIC_FIELDS,
    ROLE_LABELS,
    RESPONSIBLE_ROLES,
    PERMISSION_MODULES,
    INITIAL_PERMISSIONS,
    CLUSTER_WORKLOAD
  };
})();
