var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeComeetLabelText(text) {
  return (text || "").replace(/\s+/g, " ").replace(/\s+\*+\s*$/, "").trim()
}
function isComeetRequiredField(input, labelElement) {
  if (input?.hasAttribute("required")
    || input?.getAttribute?.("aria-required") === "true"
    || labelElement?.querySelector("span.required-asterisk")
    || labelElement?.querySelector(".required-asterisk")?.textContent?.includes("*"))
    return true;
  let labelText = labelElement?.textContent?.trim() || "";
  return /^(?:required)$/i.test(labelText) || /\(\s*required\s*\)\s*$/i.test(labelText) || /\*\s*$/.test(labelText)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeComeetLabelText", () => normalizeComeetLabelText),
  parcelHelpers.export(exports, "isComeetRequiredField", () => isComeetRequiredField)
