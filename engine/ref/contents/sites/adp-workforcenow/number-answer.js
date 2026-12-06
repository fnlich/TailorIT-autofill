var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isAdpNumberInputAccepted",
    () => _fieldValidation.isAdpInputAccepted
  ),
  parcelHelpers.export(exports, "normalizeAdpNumberAnswer", () => normalizeAdpNumberAnswer);
var _fieldValidation = require("./field-validation");
let DECIMAL_NUMBER_SOURCE = "[+-]?(?:[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)",
  PLAIN_NUMBER_REGEX = RegExp(`^${DECIMAL_NUMBER_SOURCE}$`),
  THOUSANDS_SEPARATED_NUMBER_REGEX = /^[+-]?[1-9][0-9]{0,2}(?:,[0-9]{3})+(?:\.[0-9]+)?$/,
  YEARS_NUMBER_REGEX = RegExp(`^(${DECIMAL_NUMBER_SOURCE})\\s*(?:years?|yrs?)$`, "i");
function normalizeAdpNumberAnswer(answer, label) {
  if ("number" == typeof answer) return Number.isFinite(answer) ? String(answer) : null;
  if ("string" != typeof answer) return null;
  let trimmedAnswer = answer.trim();
  if (PLAIN_NUMBER_REGEX.test(trimmedAnswer) && Number.isFinite(Number(trimmedAnswer))) return trimmedAnswer;
  if (THOUSANDS_SEPARATED_NUMBER_REGEX.test(trimmedAnswer)) {
    let answerWithoutCommas = trimmedAnswer.replace(/,/g, "");
    if (Number.isFinite(Number(answerWithoutCommas))) return answerWithoutCommas
  }
  if (!/\byears?\b/i.test(label)) return null;
  let yearsMatch = YEARS_NUMBER_REGEX.exec(trimmedAnswer);
  return yearsMatch && Number.isFinite(Number(yearsMatch[1])) ? yearsMatch[1] : null
}
