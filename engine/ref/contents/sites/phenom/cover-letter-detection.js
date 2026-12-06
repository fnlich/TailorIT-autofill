var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeText(text) {
  return text?.trim().toLowerCase() || ""
}
function shouldScheduleCoverLetterCheckForAction({ text: text, id: id, ariaLabel: ariaLabel }) {
  let normalizedText = normalizeText(text),
    normalizedId = normalizeText(id),
    normalizedAriaLabel = normalizeText(ariaLabel);
  return "next" === normalizedId
    || "continue" === normalizedText
    || "next" === normalizedText
    || "apply" === normalizedText
    || "i accept" === normalizedText
    || "continue" === normalizedAriaLabel
    || "next" === normalizedAriaLabel
    || "apply" === normalizedAriaLabel
    || "i accept" === normalizedAriaLabel
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldScheduleCoverLetterCheckForAction",
    () => shouldScheduleCoverLetterCheckForAction
  )
