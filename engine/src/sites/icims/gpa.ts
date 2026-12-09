import { ICIMS_GPA_DESCRIPTION } from "../../constants/sites/icims";
export { ICIMS_GPA_DESCRIPTION };
export function isIcimsGpaLabel(label) {
  return /^(?:gpa|grade point average)(?:\s*\([^)]*\))?\s*[:*]?$/i.test(label.trim());
}
export function normalizeIcimsGpaValue(value) {
  const text = String(value ?? "").trim();
  const match = text.match(/^(?:GPA\s*[:=]?\s*)?(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/i);
  if (match && !(match[2] && (Number(match[2]) <= 0 || Number(match[1]) > Number(match[2])))) return match[1];
}
