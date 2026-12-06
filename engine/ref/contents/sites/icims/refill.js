var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "partitionIcimsTextRefillRules",
    () => partitionIcimsTextRefillRules
  );
var _answer = require("~contents/methods/answer"),
  _filler = require("~contents/shared/filler"),
  _enums = require("~core/enums"),
  _committedProgress = require("./committed-progress"),
  _optionalInapplicable = require("./optional-inapplicable"),
  _utils = require("./utils");
function partitionIcimsTextRefillRules(rules, record) {
  let fillRules = [], preservedRules = [];
  for (let rule of rules) {
    let input = rule.$input;
    if (rule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL
      && input?.tagName === "SELECT"
      && (0, _committedProgress.hasIcimsCommittedSelect)(input)
      && !(0, _optionalInapplicable.isIcimsOptionalInapplicableAnswer)(
        rule,
        input.selectedOptions[0]?.text
      )) {
      preservedRules.push(rule);
      continue
    }
    let isCommittedEmailEntrySelect = rule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL
      && input?.matches?.("form#enterEmailForm select")
      && !(0, _utils.isIcimsPlaceholderSelectOptionText)(input.selectedOptions?.[0]?.text);
    if ("string" == typeof input?.value && input.value.trim()) {
      let answer;
      let isMissingAnswer = false;
      try {
        answer = (0, _answer.findValueInRecord)(rule.label, record)
      } catch (error) {
        if (!(error instanceof _filler.ValueError)) throw error;
        isMissingAnswer = true
      }
      let select = "SELECT" === input.tagName ? input : undefined,
        selectedOption = select?.selectedOptions?.[0],
        hasSelectedChoice = rule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL
          && selectedOption
          && !(0, _utils.isIcimsPlaceholderSelectOptionText)(selectedOption.text),
        isAnswerInapplicable = (0, _optionalInapplicable.isIcimsOptionalInapplicableAnswer)(rule, answer),
        isCurrentValueInapplicable = (0, _optionalInapplicable.isIcimsOptionalInapplicableAnswer)(
          rule,
          selectedOption?.text ?? input.value
        );
      if (!isCurrentValueInapplicable
        && (isMissingAnswer && (rule.type === _enums.FIELD_TYPE.TEXT || isCommittedEmailEntrySelect)
          || isAnswerInapplicable && (rule.type === _enums.FIELD_TYPE.TEXT || hasSelectedChoice))) {
        preservedRules.push(rule);
        continue
      }
    }
    fillRules.push(rule)
  }
  return console.info(`[IcimsRefill] ${JSON.stringify({
    reason: "preserve-existing-choice-or-text-without-replacement",
    preservedCount: preservedRules.length,
    fillCount: fillRules.length
  })}`),
    { fill: fillRules, preserved: preservedRules }
}
