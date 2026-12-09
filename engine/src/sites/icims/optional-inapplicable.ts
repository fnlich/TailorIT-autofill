import { isEmptyValue } from "../../utils/lang";
export function isIcimsOptionalInapplicableAnswer(rule, answer) {
  if (rule.required !== false) return false;
  const answerValues = (Array.isArray(answer) ? answer.flat(1 / 0) : [answer]).filter(value => !isEmptyValue(value));
  return answerValues.length > 0 && answerValues.every(answerValue => typeof answerValue === "string" && /^(?:n\s*\/\s*a|not\s+applicable)\.?$/i.test(answerValue.trim()));
}
export function withIcimsOptionalAnswerPolicy(handlers) {
  return Object.fromEntries(Object.entries(handlers).map(([key, entry]) => [key, {
    ...entry,
    handler: (rule, answer) => !isIcimsOptionalInapplicableAnswer(rule, answer) && entry.handler(rule, answer)
  }]));
}
