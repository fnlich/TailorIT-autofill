import { FIELD_TYPE } from "../../constants/core-enums";
import { isSuccessFactorsTextCommitted } from "./field-validation";
export function isSuccessFactorsApplicantInput(rule) {
  const input = rule.$input;
  if (input?.tagName !== "INPUT" || input.type !== "text" || input.form?.id !== "careerform" || input.closest("#fieldsContainer")?.closest("form#careerform") !== input.form) return false;
  const normalizedLabel = rule.label.trim().replace(/^[\s*]+|[\s:*]+$/g, "").replace(/\s+/g, " ").toLowerCase();
  return rule.type === FIELD_TYPE.SELECT ? input.getAttribute("role") === "combobox" && !!input.closest("#picklist_cust_textOptIn") && normalizedLabel === "would you like to opt in to text messages?" : rule.type === FIELD_TYPE.TEXT && input.id === "tor__fdisclaimerAcknowledge" && input.name === input.id && !input.getAttribute("role") && normalizedLabel === "typed signature";
}
export function hasSuccessFactorsApplicantInput(rule) {
  if (!isSuccessFactorsApplicantInput(rule)) return false;
  const input = rule.$input;
  const inputValue = input.value;
  if (!inputValue.trim() || !input.getClientRects().length || input.getAttribute("aria-disabled") === "true" || !isSuccessFactorsTextCommitted(input, inputValue)) return false;
  if (rule.type !== FIELD_TYPE.SELECT) return true;
  if (inputValue !== "Yes" && inputValue !== "No" || inputValue !== input.title) return false;
  const picklistCell = input.closest("#picklist_cust_textOptIn")?.parentElement;
  if (picklistCell?.tagName !== "TD") return false;
  const hiddenInputs = picklistCell.querySelectorAll(':scope > input[type="hidden"][id="tor__fcust_textOptIn"][name="tor__fcust_textOptIn"]');
  return hiddenInputs.length === 1 && hiddenInputs[0].isConnected && !hiddenInputs[0].matches(":disabled") && hiddenInputs[0].form === input.form && !!hiddenInputs[0].value.trim();
}
