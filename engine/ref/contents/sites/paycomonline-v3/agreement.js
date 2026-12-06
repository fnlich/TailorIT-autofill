var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PAYCOM_AGREEMENT_SELECTOR", () => PAYCOM_AGREEMENT_SELECTOR),
  parcelHelpers.export(exports, "isPaycomAgreementCheckbox", () => isPaycomAgreementCheckbox),
  parcelHelpers.export(exports, "readPaycomAgreementState", () => readPaycomAgreementState),
  parcelHelpers.export(exports, "getPaycomAgreementState", () => getPaycomAgreementState);
var _contactDialog = require("./contact-dialog");
let PAYCOM_AGREEMENT_SELECTOR = '[id*="CheckboxOuterID-authorization-acknowledge-disclosure-field"]';
function isPaycomAgreementCheckbox(element) {
  return element?.matches(PAYCOM_AGREEMENT_SELECTOR) === true
}
function readPaycomAgreementState(expectedButton) {
  let agreementButtons = Array.from(document.querySelectorAll(PAYCOM_AGREEMENT_SELECTOR))
    .filter(_contactDialog.isRenderedPaycomElement);
  if (1 !== agreementButtons.length) return null;
  let agreementButton = agreementButtons[0];
  if (expectedButton && agreementButton !== expectedButton) return null;
  let checkboxInputs = Array.from(agreementButton.querySelectorAll('input[type="checkbox"]'));
  if (!checkboxInputs.length && agreementButton.id.startsWith("CheckboxOuterID-")) {
    let inputId = agreementButton.id.slice(16),
      form = agreementButton.form ?? agreementButton.closest("form");
    checkboxInputs = Array.from(document.querySelectorAll('input[type="checkbox"]'))
      .filter(input => input.id === inputId && input.form === form)
  }
  if (checkboxInputs.length > 1) return null;
  let checkboxInput = checkboxInputs[0] ?? null;
  if (checkboxInput?.indeterminate) return null;
  let ariaCheckboxes = Array.from(new Set([
      ...agreementButton.hasAttribute("aria-checked") ? [agreementButton] : [],
      ...Array.from(agreementButton.querySelectorAll('[role="checkbox"][aria-checked]')),
      ...checkboxInput?.hasAttribute("aria-checked") ? [checkboxInput] : []
    ])),
    ariaCheckedValues = ariaCheckboxes.map(checkbox => checkbox.getAttribute("aria-checked"));
  if (ariaCheckedValues.some(ariaChecked => "true" !== ariaChecked && "false" !== ariaChecked)
    || !checkboxInput && 1 !== ariaCheckedValues.length
    || checkboxInput && ariaCheckedValues.some(ariaChecked => "true" === ariaChecked !== checkboxInput.checked))
    return null;
  let stateElement = checkboxInput ?? ariaCheckboxes[0],
    blockedAncestorSelector = '[inert], [hidden], [aria-disabled="true"], [aria-readonly="true"], fieldset[disabled]',
    canActivate = stateElement.isConnected
      && !stateElement.matches(":disabled")
      && !stateElement.readOnly
      && !stateElement.closest(blockedAncestorSelector)
      && !agreementButton.matches(":disabled")
      && !agreementButton.closest(blockedAncestorSelector);
  return {
    button: agreementButton,
    input: checkboxInput,
    checked: checkboxInput ? checkboxInput.checked : "true" === ariaCheckedValues[0],
    canActivate: canActivate
  }
}
let getPaycomAgreementState = readPaycomAgreementState
