var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isPaylocitySalaryEndpoint(rule) {
  return ["info.minimumDesiredSalary", "info.maximumDesiredSalary"].includes(rule.$input?.id || "")
    || /^(?:Minimum|Maximum) Desired Salary$/i.test(rule.label)
}
function getPaylocitySalaryAmount(value) {
  if (Array.isArray(value)) {
    if (1 !== value.length) return null;
    value = value[0]
  }
  if ("string" != typeof value && "number" != typeof value) return null;
  let amount = String(value).trim();
  return /^\d+(?:\.\d+)?$/.test(amount) && Number.isFinite(Number(amount)) ? amount : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isPaylocitySalaryEndpoint", () => isPaylocitySalaryEndpoint),
  parcelHelpers.export(exports, "getPaylocitySalaryAmount", () => getPaylocitySalaryAmount)
