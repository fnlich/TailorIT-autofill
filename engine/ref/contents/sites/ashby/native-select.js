var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function resolveAshbyNativeSelectOptionValue(answer, options) {
  let normalizedAnswer = normalizeOptionText(answer);
  if (!normalizedAnswer) return null;
  let enabledOptions = options.filter(option => !option.disabled && !option.hidden),
    matchingOptions = enabledOptions.filter(option => normalizeOptionText(option.value) === normalizedAnswer || normalizeOptionText(option.text) === normalizedAnswer);
  return 1 === matchingOptions.length ? matchingOptions[0].value : null
}
function normalizeOptionText(text) {
  return String(text ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveAshbyNativeSelectOptionValue",
    () => resolveAshbyNativeSelectOptionValue
  )
