import { PREFERRED_NAME_CHECKBOX_SELECTORS, SMS_CONSENT_CHECKBOX_SELECTORS, SMS_CONSENT_FALLBACK_SELECTOR } from "../../constants/sites/adp-workforcenow";
export { PREFERRED_NAME_CHECKBOX_SELECTORS };
export { SMS_CONSENT_CHECKBOX_SELECTORS };
export function getAdpSmsConsentLabel(checkbox) {
  return checkbox.labels?.[0] || checkbox.closest(".vdl-checkbox")?.querySelector("label");
}
export function getAdpSmsConsentCaption(checkbox) {
  return getAdpSmsConsentLabel(checkbox)?.textContent?.trim() || checkbox.getAttribute("aria-label") || "";
}
export function findAdpSmsConsentFallback(root) {
  if (root.querySelector(SMS_CONSENT_CHECKBOX_SELECTORS.join(", "))) return;
  const candidates = Array.from(root.querySelectorAll(SMS_CONSENT_FALLBACK_SELECTOR)).filter(checkbox => /\b(?:sms|text[-\s]+messag(?:es?|ing))\b/i.test(getAdpSmsConsentCaption(checkbox)));
  if (candidates.length === 1) return candidates[0];
}
export function isAdpSmsConsentFallback(checkbox) {
  return checkbox.matches(SMS_CONSENT_FALLBACK_SELECTOR) && findAdpSmsConsentFallback(checkbox.ownerDocument) === checkbox;
}
export function findAdpSmsConsent(root) {
  return root.querySelector(SMS_CONSENT_CHECKBOX_SELECTORS.join(", ")) || findAdpSmsConsentFallback(root);
}
