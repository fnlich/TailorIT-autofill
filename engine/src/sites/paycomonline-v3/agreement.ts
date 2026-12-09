import { isRenderedPaycomElement } from "./contact-dialog";
import { PAYCOM_AGREEMENT_SELECTOR, BLOCKED_ANCESTOR_SELECTOR } from "../../constants/sites/paycomonline-v3";
export { PAYCOM_AGREEMENT_SELECTOR };
export function isPaycomAgreementCheckbox(element) {
  return element?.matches(PAYCOM_AGREEMENT_SELECTOR) === true;
}
export function readPaycomAgreementState(expectedButton?) {
  const agreementButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(PAYCOM_AGREEMENT_SELECTOR)).filter(isRenderedPaycomElement);
  if (agreementButtons.length !== 1) return null;
  const agreementButton = agreementButtons[0];
  if (expectedButton && agreementButton !== expectedButton) return null;
  let checkboxInputs = Array.from(agreementButton.querySelectorAll('input[type="checkbox"]'));
  if (!checkboxInputs.length && agreementButton.id.startsWith("CheckboxOuterID-")) {
    const inputId = agreementButton.id.slice(16);
    const form = agreementButton.form ?? agreementButton.closest("form");
    checkboxInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).filter(input => input.id === inputId && input.form === form);
  }
  if (checkboxInputs.length > 1) return null;
  const checkboxInput = (checkboxInputs[0] ?? null) as HTMLInputElement;
  if (checkboxInput?.indeterminate) return null;
  const ariaCheckboxes = Array.from(new Set([...(agreementButton.hasAttribute("aria-checked") ? [agreementButton] : []), ...Array.from(agreementButton.querySelectorAll('[role="checkbox"][aria-checked]')), ...(checkboxInput?.hasAttribute("aria-checked") ? [checkboxInput] : [])]));
  const ariaCheckedValues = ariaCheckboxes.map(checkbox => checkbox.getAttribute("aria-checked"));
  if (ariaCheckedValues.some(ariaChecked => ariaChecked !== "true" && ariaChecked !== "false") || !checkboxInput && ariaCheckedValues.length !== 1 || checkboxInput && ariaCheckedValues.some(ariaChecked => ariaChecked === "true" !== checkboxInput.checked)) return null;
  const stateElement = (checkboxInput ?? ariaCheckboxes[0]) as any;
  const canActivate = stateElement.isConnected && !stateElement.matches(":disabled") && !stateElement.readOnly && !stateElement.closest(BLOCKED_ANCESTOR_SELECTOR) && !agreementButton.matches(":disabled") && !agreementButton.closest(BLOCKED_ANCESTOR_SELECTOR);
  return {
    button: agreementButton,
    input: checkboxInput,
    checked: checkboxInput ? checkboxInput.checked : ariaCheckedValues[0] === "true",
    canActivate
  };
}
export const getPaycomAgreementState = readPaycomAgreementState;
