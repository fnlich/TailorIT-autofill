var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isCatsoneSalaryLabel(label) {
  return /^(salary desired|desired salary|expected salary|salary expectation(?:s)?)$/i.test(label.replace(/\s+/g, " ").trim())
}
function getCatsoneSalaryAmount(answer) {
  let value = Array.isArray(answer) ? answer[0] : answer;
  if ("string" != typeof value && "number" != typeof value) return null;
  let amountText = String(value).trim().replace(/^(?:USD\s*|\$\s*)/i, "");
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amountText) ? amountText.replace(/,/g, "") : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isCatsoneSalaryLabel", () => isCatsoneSalaryLabel),
  parcelHelpers.export(exports, "getCatsoneSalaryAmount", () => getCatsoneSalaryAmount)
