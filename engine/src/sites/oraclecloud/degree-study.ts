import { ORACLE_DEGREE_STUDY_OPTIONS } from "../../constants/sites/oraclecloud";
const normalizeText = text => text.replace(/[\u2019\u2018]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const toSingleString = value => {
  const single = Array.isArray(value) && value.length === 1 ? value[0] : value;
  return typeof single === "string" ? single.trim() : "";
};
export function getOracleDegreeStudyDegree(record, options) {
  let degree;
  if (!Array.isArray(options) || options.length !== ORACLE_DEGREE_STUDY_OPTIONS.length || !options.every(option => typeof option === "string")) return;
  const optionLabels = options;
  const normalizedOptions = optionLabels.map(normalizeText);
  if (new Set(normalizedOptions).size !== ORACLE_DEGREE_STUDY_OPTIONS.length || !ORACLE_DEGREE_STUDY_OPTIONS.every(expectedOption => normalizedOptions.includes(normalizeText(expectedOption)))) return;
  const rawDegree = toSingleString(record.rawDegree);
  if (!rawDegree || !toSingleString(record.rawSchool || record.School)) return;
  const degreeTitle = normalizeText(rawDegree.split(",")[0]);
  if (/\b(double|dual|joint)\b/.test(degreeTitle)) return;
  const bachelorCount = degreeTitle.match(/\bbachelor(?:'s|s)?\b/g)?.length || 0;
  const masterCount = degreeTitle.match(/\bmaster(?:'s|s)?\b/g)?.length || 0;
  const doctorCount = degreeTitle.match(/\bdoctor\b/g)?.length || 0;
  const phdCount = degreeTitle.match(/\bph\.?d\.?(?=\s|$|\))/g)?.length || 0;
  if (bachelorCount === 1 && masterCount === 0 && /^bachelor(?:'s|s)?\b/.test(degreeTitle) && !/\bdoctor\b|\bph\.?d\b/.test(degreeTitle)) degree = /\b(honou?rs|hons)\b/.test(degreeTitle) ? "Single with Honours" : "Single";else if (masterCount === 1 && bachelorCount === 0 && /^master(?:'s|s)?\b/.test(degreeTitle) && !/\bdoctor\b|\bph\.?d\b/.test(degreeTitle)) degree = "Masters";else if (/^(?:ph\.?d\.?(?:\s|$)|doctor of philosophy(?:\s|$))/.test(degreeTitle) && bachelorCount === 0 && masterCount === 0 && doctorCount + phdCount === 1) degree = "PhD";
  return degree ? optionLabels.find(optionLabel => normalizeText(optionLabel) === normalizeText(degree))?.trim() : undefined;
}
