import { checkpoint } from "../../fill/methods/cancellation";
import { waitForCondition } from "../../fill/methods/observer";
import { findVisiblePreAutofillElement } from "../../fill/pre-autofill-flow/dom";
import { APPLY_BUTTON_SELECTOR, PRIVACY_DIALOG_SELECTOR, CONSENT_CONTINUE_BUTTON_SELECTOR, APPLICATION_FORM_INPUT_SELECTOR } from "../../constants/sites/adp-workforcenow";
export async function enterAdpWorkforceNowApplication() {
  const applyButton = findVisiblePreAutofillElement(document, APPLY_BUTTON_SELECTOR);
  const privacyDialog = document.querySelector(PRIVACY_DIALOG_SELECTOR);
  if (!applyButton && !privacyDialog) return true;
  const initialUrl = window.location.href;
  const isSameUrl = () => window.location.href === initialUrl;
  const hasApplicationForm = () => !!findVisiblePreAutofillElement(document, APPLICATION_FORM_INPUT_SELECTOR);
  const findConsentButton = () => findVisiblePreAutofillElement(document, CONSENT_CONTINUE_BUTTON_SELECTOR);
  const waitOptions = {
    timeout: 10000,
    observeTarget: document.documentElement
  };
  checkpoint();
  if (!privacyDialog) applyButton?.click();
  await waitForCondition(() => !isSameUrl() || hasApplicationForm() || !!findConsentButton(), waitOptions);
  checkpoint();
  if (!isSameUrl()) return false;
  if (hasApplicationForm()) return true;
  const consentButton = findConsentButton();
  return !!consentButton && (consentButton.click(), await waitForCondition(() => !isSameUrl() || hasApplicationForm(), waitOptions), checkpoint(), isSameUrl() && hasApplicationForm());
}
