var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ICIMS_REFERENCE_DESCRIPTION",
    () => ICIMS_REFERENCE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "isIcimsReferencePersonalLabel",
    () => isIcimsReferencePersonalLabel
  ),
  parcelHelpers.export(exports, "scopeIcimsReferenceLabel", () => scopeIcimsReferenceLabel);
let ICIMS_REFERENCE_DESCRIPTION = "This field is a third-party reference or recommender's identity, not the candidate's. Leave it empty unless explicitly supplied reference data exists. Never return candidate name, email, phone or employer.";
function isIcimsReferencePersonalLabel(label) {
  let normalizedLabel = label.replace(/[\u2019\u2018]/g, "'").replace(/\s+/g, " ").trim();
  return !!/^References \(\d+\) - /i.test(normalizedLabel)
    || /^(?:(?:professional|personal)\s+)?(?:reference|recommender)(?:'s)?\s+(?:(?:first|middle|last|full)\s+name|name|e-?mail(?:\s+address)?|(?:phone|telephone|mobile)(?:\s+number)?|company(?:\s+name)?|employer|job\s+title|title|relationship)\s*[:*]?$/i.test(normalizedLabel)
}
function scopeIcimsReferenceLabel(label, element) {
  let fieldset = element.closest("fieldset.iCIMS_CollectionGroup");
  if (!fieldset || !/^references\b/i.test(fieldset.querySelector("legend")?.textContent?.trim() || ""))
    return label;
  let referenceFieldsets = Array.from(element.ownerDocument.querySelectorAll("fieldset.iCIMS_CollectionGroup"))
    .filter(group => /^references\b/i.test(group.querySelector("legend")?.textContent?.trim() || ""));
  return`References (${referenceFieldsets.indexOf(fieldset) + 1}) - ${label}`
}
