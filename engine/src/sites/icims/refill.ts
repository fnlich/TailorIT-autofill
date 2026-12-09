import { findValueInRecord } from "../../fill/methods/answer";
import { ValueError } from "../../fill/shared/filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { hasIcimsCommittedSelect } from "./committed-progress";
import { isIcimsOptionalInapplicableAnswer } from "./optional-inapplicable";
import { isIcimsPlaceholderSelectOptionText } from "./utils";
export function partitionIcimsTextRefillRules(rules, record) {
  const fillRules = [];
  const preservedRules = [];
  for (const rule of rules) {
    const input = rule.$input;
    if (rule.type === FIELD_TYPE.SELECT_ORIGINAL && input?.tagName === "SELECT" && hasIcimsCommittedSelect(input) && !isIcimsOptionalInapplicableAnswer(rule, input.selectedOptions[0]?.text)) {
      preservedRules.push(rule);
      continue;
    }
    const isCommittedEmailEntrySelect = rule.type === FIELD_TYPE.SELECT_ORIGINAL && input?.matches?.("form#enterEmailForm select") && !isIcimsPlaceholderSelectOptionText(input.selectedOptions?.[0]?.text);
    if (typeof input?.value === "string" && input.value.trim()) {
      let answer;
      let isMissingAnswer = false;
      try {
        answer = findValueInRecord(rule.label, record);
      } catch (error) {
        if (!(error instanceof ValueError)) throw error;
        isMissingAnswer = true;
      }
      const select = input.tagName === "SELECT" ? input : undefined;
      const selectedOption = select?.selectedOptions?.[0];
      const hasSelectedChoice = rule.type === FIELD_TYPE.SELECT_ORIGINAL && selectedOption && !isIcimsPlaceholderSelectOptionText(selectedOption.text);
      const isAnswerInapplicable = isIcimsOptionalInapplicableAnswer(rule, answer);
      const isCurrentValueInapplicable = isIcimsOptionalInapplicableAnswer(rule, selectedOption?.text ?? input.value);
      if (!isCurrentValueInapplicable && (isMissingAnswer && (rule.type === FIELD_TYPE.TEXT || isCommittedEmailEntrySelect) || isAnswerInapplicable && (rule.type === FIELD_TYPE.TEXT || hasSelectedChoice))) {
        preservedRules.push(rule);
        continue;
      }
    }
    fillRules.push(rule);
  }
  console.info(`[IcimsRefill] ${JSON.stringify({
    reason: "preserve-existing-choice-or-text-without-replacement",
    preservedCount: preservedRules.length,
    fillCount: fillRules.length
  })}`);
  return {
    fill: fillRules,
    preserved: preservedRules
  };
}
