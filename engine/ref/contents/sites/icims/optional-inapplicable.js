var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isIcimsOptionalInapplicableAnswer",
    () => isIcimsOptionalInapplicableAnswer
  ),
  parcelHelpers.export(
    exports,
    "withIcimsOptionalAnswerPolicy",
    () => withIcimsOptionalAnswerPolicy
  );
var _lang = require("~utils/lang");
function isIcimsOptionalInapplicableAnswer(rule, answer) {
  if (false !== rule.required) return false;
  let answerValues = (Array.isArray(answer) ? answer.flat(1 / 0) : [answer]).filter(value => !(0, _lang.isEmptyValue)(value));
  return answerValues.length > 0
    && answerValues.every(answerValue => "string" == typeof answerValue && /^(?:n\s*\/\s*a|not\s+applicable)\.?$/i.test(answerValue.trim()))
}
function withIcimsOptionalAnswerPolicy(handlers) {
  return Object.fromEntries(Object.entries(handlers)
    .map(([key, entry]) => [
      key,
      {
        ...entry,
        handler: (rule, answer) => !isIcimsOptionalInapplicableAnswer(rule, answer) && entry.handler(rule, answer)
      }
    ]))
}
