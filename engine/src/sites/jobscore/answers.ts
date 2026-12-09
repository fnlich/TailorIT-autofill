import { applyCoverLetterTextToAnswer } from "../../fill/methods/cover-letter";
import { STATE_PROVINCE_ABBR_TO_FULL, COMPENSATION_RANGE_REGEX } from "../../constants/sites/jobscore";
export function formatAnswer(answer, coverLetter?) {
  return applyCoverLetterTextToAnswer(answer, coverLetter, ["Cover Letter", "Cover Letter:"]);
}
export { STATE_PROVINCE_ABBR_TO_FULL };
export const DEGREE_MAPPING = (() => {
  const degreeGroups = [[["bachelor's degree", "bachelor", "bachelors", "bachelor of laws"], "Bachelors"], [["master's degree", "master", "masters"], "Masters"], [["phd", "doctorate", "doctor of philosophy"], "PhD"], [["associate's degree", "associate", "associates"], "Associates"], [["some high school"], "Some High School"], [["some college"], "Some College"], [["some post graduate", "some postgraduate"], "Some Post Graduate"], [["high school"], "High School"], [["certification", "certificate"], "Certification"], [["vocational"], "Vocational"], [["professional", "md", "jd"], "Professional (MD, JD, etc.)"], [["postdoctorate", "post doctorate"], "Postdoctorate"]];
  return Object.fromEntries(degreeGroups.flatMap(([aliases, degreeValue]) => (aliases as any).map(alias => [alias, degreeValue])));
})();
export function resolveDegreeValue(degree) {
  const normalizedDegree = degree.toLowerCase().trim();
  if (!normalizedDegree) return degree;
  const exactMatch = DEGREE_MAPPING[normalizedDegree];
  if (exactMatch) return exactMatch;
  for (const [alias, degreeValue] of Object.entries(DEGREE_MAPPING)) if (normalizedDegree.includes(alias)) return degreeValue;
  return degree;
}
export function isDateSelectField(select, label, sectionText) {
  if (select.name === "position_start_date" || select.name === "position_end_date") return true;
  const isDateLabel = label.includes("start") || label.includes("end") || label.includes("year") || label.includes("graduation");
  const isEducationField = select.closest(".js-area-container.education") !== null || sectionText.includes("education") || sectionText.includes("degree");
  return !!(isDateLabel && isEducationField);
}
export function getStateProvinceCandidates(stateOrProvince) {
  const trimmed = stateOrProvince.trim();
  if (!trimmed) return [];
  const lowered = trimmed.toLowerCase();
  const candidates = new Set([trimmed]);
  const fullName = STATE_PROVINCE_ABBR_TO_FULL[lowered];
  for (const [abbreviation, name] of (fullName && (candidates.add(fullName), candidates.add(lowered), candidates.add(fullName.toLowerCase())), Object.entries(STATE_PROVINCE_ABBR_TO_FULL))) if (name.toLowerCase() === lowered) {
    candidates.add(name);
    candidates.add(abbreviation);
    break;
  }
  return Array.from(candidates);
}
export function cleanCompensationValue(value, label) {
  if (value == null) return "";
  const text = String(value).trim();
  if (!text) return "";
  const isRangeLabel = label != null && (label ?? "").trim().toLowerCase().includes("range");
  const isRangeValue = COMPENSATION_RANGE_REGEX.test(text);
  if (isRangeLabel || isRangeValue) return text;
  const withoutCurrency = text.replace(/^[\$\u20ac\u00a3]\s*/, "");
  const match = /^\+?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)([eE][+-]?\d+)?([kK])?$/.exec(withoutCurrency);
  if (!match) return "";
  const amount = Number(match[1].replace(/,/g, "") + (match[2] || "")) * (match[3] ? 1000 : 1);
  return Number.isFinite(amount) && amount >= 0 ? String(amount) : "";
}
export function isCompensationField(label) {
  const normalizedLabel = (label ?? "").trim().toLowerCase();
  return normalizedLabel.includes("desired compensation") || normalizedLabel.includes("salary are you seeking") || normalizedLabel.includes("desired base salary") || normalizedLabel.includes("desired salary range") || normalizedLabel.includes("compensation") && (normalizedLabel.includes("desired") || normalizedLabel.includes("expected"));
}
