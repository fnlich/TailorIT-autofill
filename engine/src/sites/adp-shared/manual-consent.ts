import { FIELD_TYPE } from "../../constants/core-enums";
export function isOptionalAdpSmsConsentRule(rule) {
  if (rule.type !== FIELD_TYPE.CHECKBOX && rule.type !== FIELD_TYPE.RADIOGROUP || rule.required === true) return false;
  const input = rule.$input;
  if (!input) return false;
  const inputName = input.getAttribute?.("name");
  if (inputName === "_smsOptIn" || inputName === "smsOptIn") return true;
  const formGroup = input.closest?.("adp-form-group[data-name]");
  const groupName = formGroup?.getAttribute("data-name");
  return groupName === "smsOptIn" || groupName === "_smsOptIn";
}
