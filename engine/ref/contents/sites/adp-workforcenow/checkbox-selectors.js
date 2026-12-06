var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PREFERRED_NAME_CHECKBOX_SELECTORS",
    () => PREFERRED_NAME_CHECKBOX_SELECTORS
  ),
  parcelHelpers.export(
    exports,
    "SMS_CONSENT_CHECKBOX_SELECTORS",
    () => SMS_CONSENT_CHECKBOX_SELECTORS
  ),
  parcelHelpers.export(exports, "getAdpSmsConsentLabel", () => getAdpSmsConsentLabel),
  parcelHelpers.export(exports, "getAdpSmsConsentCaption", () => getAdpSmsConsentCaption),
  parcelHelpers.export(exports, "findAdpSmsConsentFallback", () => findAdpSmsConsentFallback),
  parcelHelpers.export(exports, "isAdpSmsConsentFallback", () => isAdpSmsConsentFallback),
  parcelHelpers.export(exports, "findAdpSmsConsent", () => findAdpSmsConsent);
let PREFERRED_NAME_CHECKBOX_SELECTORS = ["#usePreferredName input[type='checkbox']", 'input[name="usePreferredName"][type="checkbox"]'],
  SMS_CONSENT_CHECKBOX_SELECTORS = ["#consentCheckBox input[type='checkbox']", 'input[name="consentCheckBox"][type="checkbox"]'],
  SMS_CONSENT_FALLBACK_SELECTOR = ".personal-info-consent input[type='checkbox']";
function getAdpSmsConsentLabel(checkbox) {
  return checkbox.labels?.[0] || checkbox.closest(".vdl-checkbox")?.querySelector("label")
}
function getAdpSmsConsentCaption(checkbox) {
  return getAdpSmsConsentLabel(checkbox)?.textContent?.trim() || checkbox.getAttribute("aria-label") || ""
}
function findAdpSmsConsentFallback(root) {
  if (root.querySelector(SMS_CONSENT_CHECKBOX_SELECTORS.join(", "))) return;
  let candidates = Array.from(root.querySelectorAll(SMS_CONSENT_FALLBACK_SELECTOR))
    .filter(checkbox => /\b(?:sms|text[-\s]+messag(?:es?|ing))\b/i.test(getAdpSmsConsentCaption(checkbox)));
  if (1 === candidates.length) return candidates[0]
}
function isAdpSmsConsentFallback(checkbox) {
  return checkbox.matches(SMS_CONSENT_FALLBACK_SELECTOR) && findAdpSmsConsentFallback(checkbox.ownerDocument) === checkbox
}
function findAdpSmsConsent(root) {
  return root.querySelector(SMS_CONSENT_CHECKBOX_SELECTORS.join(", ")) || findAdpSmsConsentFallback(root)
}
