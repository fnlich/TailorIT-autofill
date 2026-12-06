var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getSdfRadioButtonText(radioButton) {
  let normalizeText = text => "string" == typeof text ? text.replace(/\s+/g, " ").trim() : "",
    labelText = normalizeText(radioButton.label)
      || normalizeText(radioButton.getAttribute("label"))
      || normalizeText(radioButton.getAttribute("aria-label"));
  if (labelText) return labelText;
  let labelledByText = (radioButton.getAttribute("aria-labelledby") || "")
    .split(/\s+/)
    .map(labelId => normalizeText(radioButton.ownerDocument.getElementById(labelId)?.textContent))
    .filter(Boolean)
    .join(" ");
  if (labelledByText) return labelledByText;
  let shadowLabelText = normalizeText(radioButton.shadowRoot?.querySelector('[part="label"], label')?.textContent);
  if (shadowLabelText) return shadowLabelText;
  let clone = radioButton.cloneNode(true);
  return clone.querySelectorAll('[slot="description"], .description, style, script')
    .forEach(node => node.remove()),
    normalizeText(clone.textContent) || normalizeText(radioButton.getAttribute("value"))
}
function isSdfRadioAvailable(radio) {
  if (radio.closest('[hidden], [aria-hidden="true"], [inert]')
    || radio.hasAttribute("disabled")
    || "true" === radio.getAttribute("aria-disabled"))
    return false;
  let view = radio.ownerDocument.defaultView;
  for (let ancestor = radio; ancestor; ancestor = ancestor.parentElement) {
    let style = view?.getComputedStyle(ancestor);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false
  }
  return true
}
function areAllSdfRadiosDisabled(radios) {
  return radios.length > 0
    && radios.every(radio => radio.hasAttribute("disabled") || "true" === radio.getAttribute("aria-disabled"))
}
function getAvailableSdfRadios(radioGroup) {
  return Array.from(radioGroup.querySelectorAll("sdf-radio-button")).filter(isSdfRadioAvailable)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getSdfRadioButtonText", () => getSdfRadioButtonText),
  parcelHelpers.export(exports, "isSdfRadioAvailable", () => isSdfRadioAvailable),
  parcelHelpers.export(exports, "areAllSdfRadiosDisabled", () => areAllSdfRadiosDisabled),
  parcelHelpers.export(exports, "getAvailableSdfRadios", () => getAvailableSdfRadios)
