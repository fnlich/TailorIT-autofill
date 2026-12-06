var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_GPA_DESCRIPTION", () => ICIMS_GPA_DESCRIPTION),
  parcelHelpers.export(exports, "isIcimsGpaLabel", () => isIcimsGpaLabel),
  parcelHelpers.export(exports, "normalizeIcimsGpaValue", () => normalizeIcimsGpaValue);
let ICIMS_GPA_DESCRIPTION = "Return only the GPA as a number, e.g. 3.56. Do not include GPA labels, a denominator, grading scale, or explanatory text. Do not invent a GPA if unavailable.";
function isIcimsGpaLabel(label) {
  return /^(?:gpa|grade point average)(?:\s*\([^)]*\))?\s*[:*]?$/i.test(label.trim())
}
function normalizeIcimsGpaValue(value) {
  let text = String(value ?? "").trim(),
    match = text.match(/^(?:GPA\s*[:=]?\s*)?(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/i);
  if (match && !(match[2] && (0 >= Number(match[2]) || Number(match[1]) > Number(match[2])))) return match[1]
}
