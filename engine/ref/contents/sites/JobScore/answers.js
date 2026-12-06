var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(
    exports,
    "STATE_PROVINCE_ABBR_TO_FULL",
    () => STATE_PROVINCE_ABBR_TO_FULL
  ),
  parcelHelpers.export(exports, "DEGREE_MAPPING", () => DEGREE_MAPPING),
  parcelHelpers.export(exports, "resolveDegreeValue", () => resolveDegreeValue),
  parcelHelpers.export(exports, "isDateSelectField", () => isDateSelectField),
  parcelHelpers.export(exports, "getStateProvinceCandidates", () => getStateProvinceCandidates),
  parcelHelpers.export(exports, "cleanCompensationValue", () => cleanCompensationValue),
  parcelHelpers.export(exports, "isCompensationField", () => isCompensationField);
var _coverLetter = require("~contents/methods/cover-letter");
function formatAnswer(answer, coverLetter) {
  return (0, _coverLetter.applyCoverLetterTextToAnswer)(
    answer,
    coverLetter,
    ["Cover Letter", "Cover Letter:"]
  )
}
let STATE_PROVINCE_ABBR_TO_FULL = {
    al: "Alabama",
    ak: "Alaska",
    az: "Arizona",
    ar: "Arkansas",
    ca: "California",
    co: "Colorado",
    ct: "Connecticut",
    de: "Delaware",
    fl: "Florida",
    ga: "Georgia",
    hi: "Hawaii",
    id: "Idaho",
    il: "Illinois",
    in: "Indiana",
    ia: "Iowa",
    ks: "Kansas",
    ky: "Kentucky",
    la: "Louisiana",
    me: "Maine",
    md: "Maryland",
    ma: "Massachusetts",
    mi: "Michigan",
    mn: "Minnesota",
    ms: "Mississippi",
    mo: "Missouri",
    mt: "Montana",
    ne: "Nebraska",
    nv: "Nevada",
    nh: "New Hampshire",
    nj: "New Jersey",
    nm: "New Mexico",
    ny: "New York",
    nc: "North Carolina",
    nd: "North Dakota",
    oh: "Ohio",
    ok: "Oklahoma",
    or: "Oregon",
    pa: "Pennsylvania",
    ri: "Rhode Island",
    sc: "South Carolina",
    sd: "South Dakota",
    tn: "Tennessee",
    tx: "Texas",
    ut: "Utah",
    vt: "Vermont",
    va: "Virginia",
    wa: "Washington",
    wv: "West Virginia",
    wi: "Wisconsin",
    wy: "Wyoming",
    dc: "District of Columbia",
    ab: "Alberta",
    bc: "British Columbia",
    mb: "Manitoba",
    nb: "New Brunswick",
    nl: "Newfoundland and Labrador",
    ns: "Nova Scotia",
    nt: "Northwest Territories",
    nu: "Nunavut",
    on: "Ontario",
    pe: "Prince Edward Island",
    qc: "Quebec",
    sk: "Saskatchewan",
    yt: "Yukon"
  },
  DEGREE_MAPPING = (() => {
    let degreeGroups = [
      [["bachelor's degree", "bachelor", "bachelors", "bachelor of laws"], "Bachelors"],
      [["master's degree", "master", "masters"], "Masters"],
      [["phd", "doctorate", "doctor of philosophy"], "PhD"],
      [["associate's degree", "associate", "associates"], "Associates"],
      [["some high school"], "Some High School"],
      [["some college"], "Some College"],
      [["some post graduate", "some postgraduate"], "Some Post Graduate"],
      [["high school"], "High School"],
      [["certification", "certificate"], "Certification"],
      [["vocational"], "Vocational"],
      [["professional", "md", "jd"], "Professional (MD, JD, etc.)"],
      [["postdoctorate", "post doctorate"], "Postdoctorate"]
    ];
    return Object.fromEntries(degreeGroups.flatMap(([aliases, degreeValue]) => aliases.map(alias => [alias, degreeValue])))
  })();
function resolveDegreeValue(degree) {
  let normalizedDegree = degree.toLowerCase().trim();
  if (!normalizedDegree) return degree;
  let exactMatch = DEGREE_MAPPING[normalizedDegree];
  if (exactMatch) return exactMatch;
  for (let[alias, degreeValue]of Object.entries(DEGREE_MAPPING))
    if (normalizedDegree.includes(alias)) return degreeValue;
  return degree
}
function isDateSelectField(select, label, sectionText) {
  if ("position_start_date" === select.name || "position_end_date" === select.name) return true;
  let isDateLabel = label.includes("start") || label.includes("end") || label.includes("year") || label.includes("graduation"),
    isEducationField = null !== select.closest(".js-area-container.education")
      || sectionText.includes("education")
      || sectionText.includes("degree");
  return !!(isDateLabel && isEducationField)
}
function getStateProvinceCandidates(stateOrProvince) {
  let trimmed = stateOrProvince.trim();
  if (!trimmed) return [];
  let lowered = trimmed.toLowerCase(),
    candidates = new Set([trimmed]),
    fullName = STATE_PROVINCE_ABBR_TO_FULL[lowered];
  for (let[abbreviation, name]of (fullName && (candidates.add(fullName),
    candidates.add(lowered),
    candidates.add(fullName.toLowerCase())),
    Object.entries(STATE_PROVINCE_ABBR_TO_FULL)))
    if (name.toLowerCase() === lowered) {
      candidates.add(name), candidates.add(abbreviation);
      break
    }
  return Array.from(candidates)
}
let COMPENSATION_RANGE_REGEX = /[\d,.\$kK]+\s*[-~\u2013\u2014toTO]\s*[\d,.\$kK]+/i;
function cleanCompensationValue(value, label) {
  if (null == value) return "";
  let text = String(value).trim();
  if (!text) return "";
  let isRangeLabel = null != label && (label ?? "").trim().toLowerCase().includes("range"),
    isRangeValue = COMPENSATION_RANGE_REGEX.test(text);
  if (isRangeLabel || isRangeValue) return text;
  let withoutCurrency = text.replace(/^[\$\u20ac\u00a3]\s*/, ""),
    match = /^\+?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)([eE][+-]?\d+)?([kK])?$/.exec(withoutCurrency);
  if (!match) return "";
  let amount = Number(match[1].replace(/,/g, "") + (match[2] || "")) * (match[3] ? 1e3 : 1);
  return Number.isFinite(amount) && amount >= 0 ? String(amount) : ""
}
function isCompensationField(label) {
  let normalizedLabel = (label ?? "").trim().toLowerCase();
  return normalizedLabel.includes("desired compensation")
    || normalizedLabel.includes("salary are you seeking")
    || normalizedLabel.includes("desired base salary")
    || normalizedLabel.includes("desired salary range")
    || normalizedLabel.includes("compensation")
      && (normalizedLabel.includes("desired") || normalizedLabel.includes("expected"))
}
