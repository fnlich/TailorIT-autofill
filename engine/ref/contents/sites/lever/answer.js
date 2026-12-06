var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(
    exports,
    "createOperationHandlerFactory",
    () => createOperationHandlerFactory
  );
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _rulesContract = require("./rules-contract");
function formatAnswer(answers) {
  return answers.regular
    && (answers.regular[(0, _rulesContract.labels).dateFieldLabel()] = (0, _dayjsDefault.default)().format((0, _rulesContract.labels).dateFormat())),
    answers
}
function createOperationHandlerFactory(onSuccess, onFailure) {
  return function (fillOperation, options = { expectArray: false }) {
    return async(rule, answerRecord, shouldNotify = true) => {
      try {
        let value = (0, _answer.findValueInRecord)(rule.label, answerRecord),
          normalizedValue = options.expectArray ? (0, _answer.ensureArray)(value) : value;
        await fillOperation(rule, normalizedValue),
          shouldNotify && onSuccess(rule.label)
      } catch (error) {
        _filler.ValueError, shouldNotify && onFailure(rule.label)
      }
    }
  }
}
