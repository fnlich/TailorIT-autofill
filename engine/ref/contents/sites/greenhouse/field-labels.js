var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeGreenhouseFieldLabel",
    () => normalizeGreenhouseFieldLabel
  );
var _rulesContract = require("./rules-contract");
function cleanLabel(label) {
  return String(label ?? "").replace(/[*\uff0a]/g, "").trim().replace(/\s+/g, " ")  // \uff0a = full-width *
}
function normalizeLabelKey(label) {
  return cleanLabel(label).toLowerCase()
}
function normalizeGreenhouseFieldLabel({ rawLabel: rawLabel, inputId: inputId, inputAriaLabel: inputAriaLabel }) {
  let cleanedLabel = cleanLabel(rawLabel),
    normalizedInputId = String(inputId ?? "").trim().toLowerCase(),
    ariaLabelKey = normalizeLabelKey(inputAriaLabel),
    labelKey = normalizeLabelKey(cleanedLabel);
  for (let canonicalRule of (0, _rulesContract.fieldCanonicalRules)()) {
    let isIdMatch = canonicalRule.idRegExp?.test(normalizedInputId) ?? false;
    if (isIdMatch || canonicalRule.aliases.includes(labelKey) || canonicalRule.aliases.includes(ariaLabelKey)) return canonicalRule.canonical
  }
  return cleanedLabel
}
