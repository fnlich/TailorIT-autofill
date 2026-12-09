export function getSdfRadioButtonText(radioButton) {
  const normalizeText = text => typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  const labelText = normalizeText(radioButton.label) || normalizeText(radioButton.getAttribute("label")) || normalizeText(radioButton.getAttribute("aria-label"));
  if (labelText) return labelText;
  const labelledByText = (radioButton.getAttribute("aria-labelledby") || "").split(/\s+/).map(labelId => normalizeText(radioButton.ownerDocument.getElementById(labelId)?.textContent)).filter(Boolean).join(" ");
  if (labelledByText) return labelledByText;
  const shadowLabelText = normalizeText(radioButton.shadowRoot?.querySelector('[part="label"], label')?.textContent);
  if (shadowLabelText) return shadowLabelText;
  const clone = radioButton.cloneNode(true);
  clone.querySelectorAll('[slot="description"], .description, style, script').forEach(node => node.remove());
  return normalizeText(clone.textContent) || normalizeText(radioButton.getAttribute("value"));
}
export function isSdfRadioAvailable(radio) {
  if (radio.closest('[hidden], [aria-hidden="true"], [inert]') || radio.hasAttribute("disabled") || radio.getAttribute("aria-disabled") === "true") return false;
  const view = radio.ownerDocument.defaultView;
  for (let ancestor = radio; ancestor; ancestor = ancestor.parentElement) {
    const style = view?.getComputedStyle(ancestor);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
  }
  return true;
}
export function areAllSdfRadiosDisabled(radios) {
  return radios.length > 0 && radios.every(radio => radio.hasAttribute("disabled") || radio.getAttribute("aria-disabled") === "true");
}
export function getAvailableSdfRadios(radioGroup) {
  return Array.from(radioGroup.querySelectorAll("sdf-radio-button")).filter(isSdfRadioAvailable);
}
