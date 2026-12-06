var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "enterAdpWorkforceNowApplication",
    () => enterAdpWorkforceNowApplication
  );
var _cancellation = require("~contents/methods/cancellation"),
  _observer = require("~contents/methods/observer"),
  _dom = require("~contents/pre-autofill-flow/dom");
let APPLY_BUTTON_SELECTOR = "button:is(#recruitment_jobDescription_apply, #recruitment_jobDescription_candidateApply):enabled:not([aria-disabled='true'])",
  PRIVACY_DIALOG_SELECTOR = "sdf-focus-pane#jdv_privacy_dailog[data-sdf-modal]",
  CONSENT_CONTINUE_BUTTON_SELECTOR = `${PRIVACY_DIALOG_SELECTOR} sdf-button[aria-label="Consent & Continue"]:not([disabled]):not([aria-disabled="true"])`,
  APPLICATION_FORM_INPUT_SELECTOR = ".login-form-container input:not([type='hidden']), .mdf-validated-field input:not([type='hidden'])";
async function enterAdpWorkforceNowApplication() {
  let applyButton = (0, _dom.findVisiblePreAutofillElement)(document, APPLY_BUTTON_SELECTOR),
    privacyDialog = document.querySelector(PRIVACY_DIALOG_SELECTOR);
  if (!applyButton && !privacyDialog) return true;
  let initialUrl = window.location.href,
    isSameUrl = () => window.location.href === initialUrl,
    hasApplicationForm = () => !!(0, _dom.findVisiblePreAutofillElement)(document, APPLICATION_FORM_INPUT_SELECTOR),
    findConsentButton = () => (0, _dom.findVisiblePreAutofillElement)(document, CONSENT_CONTINUE_BUTTON_SELECTOR),
    waitOptions = { timeout: 1e4, observeTarget: document.documentElement };
  if ((0, _cancellation.checkpoint)(),
    privacyDialog || applyButton?.click(),
    await (0, _observer.waitForCondition)(
      () => !isSameUrl() || hasApplicationForm() || !!findConsentButton(),
      waitOptions
    ),
    (0, _cancellation.checkpoint)(),
    !isSameUrl())
    return false;
  if (hasApplicationForm()) return true;
  let consentButton = findConsentButton();
  return !!consentButton
    && (consentButton.click(),
      await (0, _observer.waitForCondition)(() => !isSameUrl() || hasApplicationForm(), waitOptions),
      (0, _cancellation.checkpoint)(),
      isSameUrl() && hasApplicationForm())
}
