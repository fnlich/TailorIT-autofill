var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeLabelText(label) {
  return String(label ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*\/\s*/g, " / ")
    .replace(
      /\s*\*\s*/g,
      ""
    )
    .trim()
    .toLowerCase()
}
function normalizeFieldLabel(label, options = {}) {
  let normalizedLabel = normalizeLabelText(label);
  return options.loose ? normalizedLabel.replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim() : normalizedLabel
}
function buildNormalizedFieldLabelSet(labels = [], options = {}) {
  return new Set(labels.map(label => normalizeFieldLabel(label, options)))
}
function formatFieldLabelForDisplay(label) {
  return String(label ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").replace(/(?:\s*\*)+\s*$/g, "").trim()
}
function isSameFieldLabel(firstLabel, secondLabel, options = {}) {
  let normalizedFirst = normalizeFieldLabel(firstLabel, options),
    normalizedSecond = normalizeFieldLabel(secondLabel, options);
  return !!normalizedFirst && normalizedFirst === normalizedSecond
}
function removeFieldLabelSpecialCharacters(label) {
  return normalizeFieldLabel(label, { loose: true }).replace(/\s/g, "")
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeFieldLabel", () => normalizeFieldLabel),
  parcelHelpers.export(
    exports,
    "buildNormalizedFieldLabelSet",
    () => buildNormalizedFieldLabelSet
  ),
  parcelHelpers.export(exports, "formatFieldLabelForDisplay", () => formatFieldLabelForDisplay),
  parcelHelpers.export(exports, "isSameFieldLabel", () => isSameFieldLabel),
  parcelHelpers.export(
    exports,
    "removeFieldLabelSpecialCharacters",
    () => removeFieldLabelSpecialCharacters
  )
