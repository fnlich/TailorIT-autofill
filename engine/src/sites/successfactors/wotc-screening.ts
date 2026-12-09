import { FIELD_TYPE } from "../../constants/core-enums";
import { hasSuccessFactorsFieldValidationError } from "./field-validation";
export function isSuccessFactorsWotcScreeningAttestation(rule) {
  return rule.label.toLowerCase().replace(/\s+/g, " ").trim().replace(/[\s:*]+$/, "") === "i acknowledge that i have completed the wotc verification screening";
}
export function hasSuccessFactorsWotcScreeningSelection(rule) {
  if (rule.type !== FIELD_TYPE.SELECT) return false;
  const input = rule.$input;
  if (input?.tagName !== "INPUT" || input.type !== "text" || input.getAttribute("role") !== "combobox" || !input.isConnected || input.disabled || input.matches(":disabled") || !input.getClientRects().length || input.getAttribute("aria-disabled") === "true" || input.value !== "Yes" && input.value !== "No" || input.value !== input.title || !input.checkValidity() || hasSuccessFactorsFieldValidationError(input)) return false;
  const picklistCell = input.closest("#picklist_cust_WOTCAck")?.parentElement;
  if (picklistCell?.tagName !== "TD") return false;
  const hiddenInputs = picklistCell.querySelectorAll(':scope > input[type="hidden"][id="tor__fcust_WOTCAck"][name="tor__fcust_WOTCAck"]');
  return hiddenInputs.length === 1 && hiddenInputs[0].isConnected && !!hiddenInputs[0].value.trim();
}
