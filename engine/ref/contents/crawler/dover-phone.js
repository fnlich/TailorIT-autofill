var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeLabel(label) {
  return String(label ?? "").replace(/[*\uff0a]\s*$/g, "").replace(/\s+/g, " ").trim().toLowerCase()  // \uff0a = full-width *
}
function isDoverPhoneField(label) {
  let normalizedLabel = normalizeLabel(label);
  return "phone" === normalizedLabel || "phone number" === normalizedLabel
}
function normalizeDoverPhoneValue(phoneValue) {
  if ("string" != typeof phoneValue) return phoneValue;
  let dialCodeMatch = phoneValue.match(/^\s*\(\+(\d{1,4})\)\s*(.+)$/);
  return dialCodeMatch ? `+${dialCodeMatch[1]} ${dialCodeMatch[2]}` : phoneValue
}
function applyDoverPhoneNormalization(userInfo) {
  for (let label of Object.keys(userInfo))
    isDoverPhoneField(label) && (userInfo[label] = normalizeDoverPhoneValue(userInfo[label]))
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isDoverPhoneField", () => isDoverPhoneField),
  parcelHelpers.export(exports, "normalizeDoverPhoneValue", () => normalizeDoverPhoneValue),
  parcelHelpers.export(
    exports,
    "applyDoverPhoneNormalization",
    () => applyDoverPhoneNormalization
  )
