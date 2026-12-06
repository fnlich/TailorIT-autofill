var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getOracleDegreeStudyDegree", () => getOracleDegreeStudyDegree);
let ORACLE_DEGREE_STUDY_OPTIONS = ["Double", "Double with Honours", "Masters", "Other", "PhD", "Single", "Single with Honours"],
  normalizeText = text => text.replace(/[\u2019\u2018]/g, "'").replace(/\s+/g, " ").trim().toLowerCase(),
  toSingleString = value => {
    let single = Array.isArray(value) && 1 === value.length ? value[0] : value;
    return "string" == typeof single ? single.trim() : ""
  };
function getOracleDegreeStudyDegree(record, options) {
  let degree;
  if (!Array.isArray(options)
    || options.length !== ORACLE_DEGREE_STUDY_OPTIONS.length
    || !options.every(option => "string" == typeof option)) return;
  let optionLabels = options,
    normalizedOptions = optionLabels.map(normalizeText);
  if (new Set(normalizedOptions).size !== ORACLE_DEGREE_STUDY_OPTIONS.length
    || !ORACLE_DEGREE_STUDY_OPTIONS.every(expectedOption => normalizedOptions.includes(normalizeText(expectedOption)))) return;
  let rawDegree = toSingleString(record.rawDegree);
  if (!rawDegree || !toSingleString(record.rawSchool || record.School)) return;
  let degreeTitle = normalizeText(rawDegree.split(",")[0]);
  if (/\b(double|dual|joint)\b/.test(degreeTitle)) return;
  let bachelorCount = degreeTitle.match(/\bbachelor(?:'s|s)?\b/g)?.length || 0,
    masterCount = degreeTitle.match(/\bmaster(?:'s|s)?\b/g)?.length || 0,
    doctorCount = degreeTitle.match(/\bdoctor\b/g)?.length || 0,
    phdCount = degreeTitle.match(/\bph\.?d\.?(?=\s|$|\))/g)?.length || 0;
  return 1 === bachelorCount
    && 0 === masterCount
    && /^bachelor(?:'s|s)?\b/.test(degreeTitle)
    && !/\bdoctor\b|\bph\.?d\b/.test(degreeTitle)
    ? degree = /\b(honou?rs|hons)\b/.test(degreeTitle) ? "Single with Honours" : "Single"
    : 1 === masterCount
      && 0 === bachelorCount
      && /^master(?:'s|s)?\b/.test(degreeTitle)
      && !/\bdoctor\b|\bph\.?d\b/.test(degreeTitle)
      ? degree = "Masters"
      : /^(?:ph\.?d\.?(?:\s|$)|doctor of philosophy(?:\s|$))/.test(degreeTitle)
        && 0 === bachelorCount
        && 0 === masterCount
        && doctorCount + phdCount === 1
        && (degree = "PhD"),
    degree ? optionLabels.find(optionLabel => normalizeText(optionLabel) === normalizeText(degree))?.trim() : undefined
}
