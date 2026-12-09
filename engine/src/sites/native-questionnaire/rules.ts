import { FIELD_TYPE } from "../../constants/core-enums";
export function visible(element) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden" && !element.closest('[hidden], [aria-hidden="true"]');
}
export function hasValue(rule) {
  return rule.type === FIELD_TYPE.RADIOGROUP || rule.type === FIELD_TYPE.CHECKBOX ? !!rule.$checkboxs?.some(checkbox => checkbox.checked) : !!rule.$input?.value?.trim();
}
