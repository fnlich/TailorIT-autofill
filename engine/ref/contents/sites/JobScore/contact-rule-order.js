var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeLabel(text) {
  return String(text ?? "").toLowerCase().replace(/[:*]/g, "").replace(/\s+/g, " ").trim()
}
function getRuleSignature(rule) {
  let input = rule.$input;
  return normalizeLabel([rule.label, input?.id, input?.name, input?.getAttribute?.("id"), input?.getAttribute?.("name")].join(" "))
}
function isCountryRule(rule) {
  let signature = getRuleSignature(rule);
  return /\bcountry\b/.test(signature) && !/\bstate\b/.test(signature) && !/\bprovince\b/.test(signature)
}
function isStateRule(rule) {
  let signature = getRuleSignature(rule);
  return /\bstate\b/.test(signature) || /\bprovince\b/.test(signature) || /\bhome_state\b/.test(signature)
}
function isCityRule(rule) {
  let signature = getRuleSignature(rule);
  return /\bcity\b/.test(signature) || /\bhome_city\b/.test(signature)
}
function getContactRulePriority(rule) {
  return isCountryRule(rule) ? 0 : isStateRule(rule) ? 1 : 2
}
function orderJobScoreContactRules(rules) {
  return rules
    .map((rule, index) => ({ index: index, priority: getContactRulePriority(rule), rule: rule }))
    .sort((left, right) => left.priority - right.priority || left.index - right.index)
    .map(({ rule: rule }) => rule)
}
function getJobScoreLocationRetryRules(rules) {
  return orderJobScoreContactRules(rules.filter(rule => isStateRule(rule) || isCityRule(rule)))
}
function isBlankAnswer(value) {
  return null == value
    || "string" == typeof value && "" === value.trim()
    || Array.isArray(value) && value.every(item => "" === String(item ?? "").trim())
}
function applyJobScoreLocationFallbacks(regularAnswers, autofillInfo) {
  let result = { ...regularAnswers },
    location = autofillInfo?.location ?? {};
  for (let[label, fallbackValue]of [
    ["City:", location.city ?? autofillInfo?.city],
    ["State or Province:", location.state ?? autofillInfo?.state]
  ]) {
    let existingKey = Object.keys(result).find(key => normalizeLabel(key) === normalizeLabel(label)),
      fallbackText = String(fallbackValue ?? "").trim();
    fallbackText && (!existingKey || isBlankAnswer(result[existingKey])) && (result[existingKey || label] = fallbackText)
  }
  return result
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "orderJobScoreContactRules", () => orderJobScoreContactRules),
  parcelHelpers.export(
    exports,
    "getJobScoreLocationRetryRules",
    () => getJobScoreLocationRetryRules
  ),
  parcelHelpers.export(
    exports,
    "applyJobScoreLocationFallbacks",
    () => applyJobScoreLocationFallbacks
  )
