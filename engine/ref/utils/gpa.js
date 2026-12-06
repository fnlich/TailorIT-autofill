var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeGpaValue(gpa) {
  let rawValue = Array.isArray(gpa) ? gpa.find(Boolean) : gpa,
    trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return "";
  let ratioMatch = trimmedValue.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (ratioMatch) {
    let gpaScore = Number(ratioMatch[1]),
      gpaScale = Number(ratioMatch[2]);
    return Number.isFinite(gpaScore) && Number.isFinite(gpaScale) && gpaScale > 0 && gpaScore <= gpaScale ? ratioMatch[1] : ""
  }
  let numberMatch = trimmedValue.match(/^(\d+(?:\.\d+)?)$/);
  return numberMatch ? numberMatch[1] : trimmedValue
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeGpaValue", () => normalizeGpaValue)
