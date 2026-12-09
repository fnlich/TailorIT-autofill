import { FIELD_TYPE } from "../../constants/core-enums";
import { isWorkdayInputSelected } from "./rules";
import { agreements } from "./rules-contract";
export function isWorkdayAgreementInput(input) {
  return agreements.checkboxNames().includes(input.name) || agreements.checkboxAutomationIds().includes(input.getAttribute?.("data-automation-id") ?? "");
}
export function getWorkdayAgreementState(field) {
  return field.type === FIELD_TYPE.CHECKBOX && "$checkboxs" in field && field.$checkboxs.length === 1 && isWorkdayAgreementInput(field.$checkboxs[0]) ? field.$checkboxs.every(isWorkdayInputSelected) : null;
}
