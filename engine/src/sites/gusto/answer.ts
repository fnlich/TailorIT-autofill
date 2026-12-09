import { ValueError } from "../../fill/shared/filler";
import { isMatched } from "../../fill/methods/answer";
import { SKIPPABLE_INPUT_TYPES } from "../../constants/sites/shared";
export function getDateValueFromRecord(label, record) {
  let matchedValue;
  for (const key in record) if (isMatched(label, key)) {
    matchedValue = record[key];
    break;
  }
  if (matchedValue == null || matchedValue === "") throw new ValueError(`No matching field for label: ${label}`);
  if (typeof matchedValue === "object" && matchedValue !== null && !Array.isArray(matchedValue) && Object.prototype.toString.call(matchedValue) === "[object Object]" && ("start" in matchedValue || "end" in matchedValue)) return matchedValue;
  const textValue = String(matchedValue).trim();
  if (textValue === "" || textValue === "[object Object]") throw new ValueError(`Field for label '${label}' resulted in an empty or invalid value`);
  return textValue;
}
export function createDateFillHandler(dependencies) {
  const {
    fillInputTextField,
    updateFilledProgress,
    updateMissedProgress
  } = dependencies;
  return async (rule, record, shouldUpdateProgress = true) => {
    if (rule?.$input) try {
      const dateValue = getDateValueFromRecord(rule.label, record);
      const isFilled = await fillInputTextField(rule.$input, dateValue);
      if (isFilled === false) {
        if (shouldUpdateProgress) updateMissedProgress(rule.label);
        return false;
      }
      if (shouldUpdateProgress) updateFilledProgress(rule.label);
      return true;
    } catch (error) {
      if (error instanceof ValueError) {
        if (shouldUpdateProgress) updateMissedProgress(rule.label);
      } else console.error("[gusto][DATE]", error);
    }
  };
}
export function isSkippableInput(input) {
  const inputType = (input.type || "").toLowerCase();
  return !!SKIPPABLE_INPUT_TYPES.includes(inputType) || input.disabled;
}
