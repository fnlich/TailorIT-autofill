import dayjs from "dayjs";
import { ValueError } from "../../fill/shared/filler";
import { findValueInRecord, ensureArray } from "../../fill/methods/answer";
import { labels } from "./rules-contract";
export function formatAnswer(answers) {
  if (answers.regular) answers.regular[labels.dateFieldLabel()] = dayjs().format(labels.dateFormat());
  return answers;
}
export function createOperationHandlerFactory(onSuccess, onFailure) {
  return function (fillOperation, options = {
    expectArray: false
  }) {
    return async (rule, answerRecord, shouldNotify = true) => {
      try {
        const value = findValueInRecord(rule.label, answerRecord);
        const normalizedValue = options.expectArray ? ensureArray(value) : value;
        await fillOperation(rule, normalizedValue);
        if (shouldNotify) onSuccess(rule.label);
      } catch (error) {
        ValueError;
        if (shouldNotify) onFailure(rule.label);
      }
    };
  };
}
