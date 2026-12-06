var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getDateValueFromRecord", () => getDateValueFromRecord),
  parcelHelpers.export(exports, "createDateFillHandler", () => createDateFillHandler),
  parcelHelpers.export(exports, "isSkippableInput", () => isSkippableInput);
var _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer");
function getDateValueFromRecord(label, record) {
  let matchedValue;
  for (let key in record) if ((0, _answer.isMatched)(label, key)) {
    matchedValue = record[key];
    break
  }
  if (null == matchedValue || "" === matchedValue) throw new _filler.ValueError(`No matching field for label: ${label}`);
  if ("object" == typeof matchedValue
    && null !== matchedValue
    && !Array.isArray(matchedValue)
    && "[object Object]" === Object.prototype.toString.call(matchedValue)
    && ("start" in matchedValue || "end" in matchedValue))
    return matchedValue;
  let textValue = String(matchedValue).trim();
  if ("" === textValue || "[object Object]" === textValue)
    throw new _filler.ValueError(`Field for label '${label}' resulted in an empty or invalid value`);
  return textValue
}
function createDateFillHandler(dependencies) {
  let{
    fillInputTextField: fillInputTextField,
    updateFilledProgress: updateFilledProgress,
    updateMissedProgress: updateMissedProgress
  } = dependencies;
  return async(rule, record, shouldUpdateProgress = true) => {
    if (rule?.$input)
      try {
        let dateValue = getDateValueFromRecord(rule.label, record),
          isFilled = await fillInputTextField(rule.$input, dateValue);
        if (false === isFilled) return shouldUpdateProgress && updateMissedProgress(rule.label), false;
        return shouldUpdateProgress && updateFilledProgress(rule.label), true
      } catch (error) {
        error instanceof _filler.ValueError
          ? shouldUpdateProgress && updateMissedProgress(rule.label)
          : console.error("[gusto][DATE]", error)
      }
  }
}
let SKIPPABLE_INPUT_TYPES = ["hidden", "submit", "button", "reset", "file"];
function isSkippableInput(input) {
  let inputType = (input.type || "").toLowerCase();
  return !!SKIPPABLE_INPUT_TYPES.includes(inputType) || input.disabled
}
