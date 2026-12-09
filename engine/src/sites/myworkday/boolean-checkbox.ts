import { FIELD_TYPE } from "../../constants/core-enums";
const committedBooleanCheckboxes = new WeakMap();
export function prepareWorkdayBooleanCheckbox(rule, targetChecked) {
  if (rule.$checkboxs.length !== 1) return null;
  const checkbox = rule.$checkboxs[0];
  if (checkbox.type !== "checkbox") return null;
  const initialOwnerDocument = checkbox.ownerDocument;
  const initialForm = checkbox.form;
  const initialId = checkbox.id;
  const initialName = checkbox.name;
  const initialLabel = rule.label;
  const initialOptionsJson = JSON.stringify(rule.options ?? []);
  const isCurrent = () => rule.$checkboxs.length === 1 && rule.$checkboxs[0] === checkbox && checkbox.isConnected && checkbox.ownerDocument === initialOwnerDocument && checkbox.form === initialForm && checkbox.type === "checkbox" && checkbox.id === initialId && checkbox.name === initialName && rule.label === initialLabel && JSON.stringify(rule.options ?? []) === initialOptionsJson && !checkbox.disabled && !checkbox.matches(":disabled") && !checkbox.readOnly && checkbox.getAttribute("aria-disabled") !== "true";
  const hasValue = () => {
    if (!isCurrent() || rule.required && !checkbox.checked || checkbox.getAttribute("aria-invalid") === "true" || checkbox.getAttribute("data-ti-workday-forced-checkbox") === "true" || !checkbox.checkValidity()) return false;
    for (const element of [checkbox, checkbox.parentElement]) {
      const ariaChecked = element?.getAttribute("aria-checked");
      if (ariaChecked != null && ariaChecked !== String(checkbox.checked)) return false;
    }
    return true;
  };
  return {
    isCurrent,
    hasValue,
    matchesTarget: () => hasValue() && checkbox.checked === targetChecked
  };
}
export function forgetCommittedWorkdayBooleanCheckbox(rule) {
  committedBooleanCheckboxes.delete(rule);
}
export function rememberCommittedWorkdayBooleanCheckbox(rule, checkboxState) {
  committedBooleanCheckboxes.set(rule, checkboxState);
}
export function hasCommittedWorkdayBooleanValue(rule) {
  if (rule.type === FIELD_TYPE.CHECKBOX) return committedBooleanCheckboxes.get(rule)?.hasValue();
}
