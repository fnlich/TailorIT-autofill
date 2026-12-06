var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PHONE_COUNTRY_CODE_LABEL", () => PHONE_COUNTRY_CODE_LABEL),
  parcelHelpers.export(
    exports,
    "PHONE_COUNTRY_CODE_ANSWER_LABELS",
    () => PHONE_COUNTRY_CODE_ANSWER_LABELS
  ),
  parcelHelpers.export(
    exports,
    "PHONE_COUNTRY_CODE_DESCRIPTION",
    () => PHONE_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "LOCAL_PHONE_DESCRIPTION", () => LOCAL_PHONE_DESCRIPTION),
  parcelHelpers.export(
    exports,
    "INTERNATIONAL_PHONE_DESCRIPTION",
    () => INTERNATIONAL_PHONE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "resolvePhoneAnswerText", () => resolvePhoneAnswerText),
  parcelHelpers.export(
    exports,
    "resolvePhoneCountryCodeAnswer",
    () => resolvePhoneCountryCodeAnswer
  );
var _parse = require("./parse");
let PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  PHONE_COUNTRY_CODE_ANSWER_LABELS = [PHONE_COUNTRY_CODE_LABEL, "Country Phone Code", "Phone Code"],
  PHONE_COUNTRY_CODE_DESCRIPTION = "Return the phone country calling code together with the country, formatted as `+<code> <English country name>`, for example `+86 China` or `+1 United States`. Always include the leading plus sign and the English country name. Do not return the code alone, the country alone, or a localized country name.",
  LOCAL_PHONE_DESCRIPTION = "Return only the national phone number, without the country calling code and without a leading plus sign, for example `15386665928` for China or `7347474488` for the United States. The phone country code is provided separately in its own field, so it must not be repeated here.",
  INTERNATIONAL_PHONE_DESCRIPTION = "Return the full international phone number in E.164 format, starting with a plus sign followed by the country calling code, for example `+8615386665928`. The leading plus sign is required; never return the country calling code as bare digits such as `8615386665928`.";
function resolvePhoneAnswerText(answer) {
  let candidates = Array.isArray(answer) ? answer : [answer],
    firstAnswer = candidates.find(candidate => ("string" == typeof candidate || "number" == typeof candidate && Number.isFinite(candidate)) && String(candidate).trim());
  return undefined === firstAnswer ? "" : String(firstAnswer).trim()
}
function resolvePhoneCountryCodeAnswer(answers, labels = PHONE_COUNTRY_CODE_ANSWER_LABELS) {
  let regularAnswers = answers?.regular;
  if (!regularAnswers) return;
  for (let label of labels) {
    let answerText = resolvePhoneAnswerText(regularAnswers[label]);
    if (answerText) return answerText
  }
  let normalizedLabels = new Set(labels.map(_parse.normalizePhoneCountryText)),
    matchedAnswers = new Set;
  for (let[key, value]of Object.entries(regularAnswers)) {
    if (!normalizedLabels.has((0, _parse.normalizePhoneCountryText)(key))) continue;
    let answerText = resolvePhoneAnswerText(value);
    answerText && matchedAnswers.add(answerText)
  }
  return 1 === matchedAnswers.size ? matchedAnswers.values().next().value : undefined
}
