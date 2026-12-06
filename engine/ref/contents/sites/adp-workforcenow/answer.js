var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL",
    () => ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "ADP_WORKFORCENOW_PHONE_NUMBER_LABELS",
    () => ADP_WORKFORCENOW_PHONE_NUMBER_LABELS
  ),
  parcelHelpers.export(
    exports,
    "normalizeAdpWorkforceNowPhoneLabel",
    () => normalizeAdpWorkforceNowPhoneLabel
  ),
  parcelHelpers.export(
    exports,
    "getAdpWorkforceNowPhoneCountryCodeLabel",
    () => getAdpWorkforceNowPhoneCountryCodeLabel
  ),
  parcelHelpers.export(
    exports,
    "isAdpWorkforceNowPhoneNumberLabel",
    () => isAdpWorkforceNowPhoneNumberLabel
  ),
  parcelHelpers.export(
    exports,
    "isAdpWorkforceNowPhoneCountryCodeLabel",
    () => isAdpWorkforceNowPhoneCountryCodeLabel
  ),
  parcelHelpers.export(
    exports,
    "isAdpWorkforceNowPhoneValueCommitted",
    () => isAdpWorkforceNowPhoneValueCommitted
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code"),
  _answerAliases = require("../adp-shared/answer-aliases");
let ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL = {
    "Mobile Number": "Mobile Country Code",
    "Home Phone Number": "Home Phone Country Code"
  },
  ADP_WORKFORCENOW_PHONE_NUMBER_LABELS = Object.keys(ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL),
  FALLBACK_PHONE_NUMBER_LABELS = ["Phone Number", "Mobile Number"],
  FALLBACK_PHONE_COUNTRY_CODE_LABELS = ["Phone Country Code", "Mobile Country Code"];
function normalizeAdpWorkforceNowPhoneLabel(label) {
  return String(label ?? "").replace(/\*+/g, "").replace(/\s+is invalid\s*$/i, "").replace(/\s+/g, " ").trim()
}
function getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel) {
  return ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL[normalizeAdpWorkforceNowPhoneLabel(phoneLabel)] ?? null
}
function isAdpWorkforceNowPhoneNumberLabel(label) {
  return ADP_WORKFORCENOW_PHONE_NUMBER_LABELS.includes(normalizeAdpWorkforceNowPhoneLabel(label))
}
function isAdpWorkforceNowPhoneCountryCodeLabel(label) {
  return Object.values(ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL)
    .includes(String(label ?? "").trim())
}
function isAdpWorkforceNowPhoneValueCommitted(currentValue, expectedValue) {
  let expectedDigits = String(expectedValue ?? "").replace(/\D/g, ""),
    currentDigits = String(currentValue ?? "").replace(/\D/g, "");
  return expectedDigits.length >= 7 && currentDigits.endsWith(expectedDigits)
}
function resolveFirstPhoneAnswer(answers, labels) {
  for (let label of labels) {
    let phoneText = (0, _phoneCountryCode.resolvePhoneAnswerText)(answers[label]);
    if (phoneText) return phoneText
  }
  return ""
}
function normalizePhoneAnswers(answers) {
  let fallbackPhoneNumber = resolveFirstPhoneAnswer(answers, FALLBACK_PHONE_NUMBER_LABELS),
    fallbackCountryCode = resolveFirstPhoneAnswer(answers, FALLBACK_PHONE_COUNTRY_CODE_LABELS);
  for (let phoneLabel of ADP_WORKFORCENOW_PHONE_NUMBER_LABELS) {
    let countryCodeLabel = getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel),
      hasExplicitHomePhone = "Home Phone Number" === phoneLabel && Object.hasOwn(answers, phoneLabel),
      phoneNumber = hasExplicitHomePhone
        ? (0, _phoneCountryCode.resolvePhoneAnswerText)(answers[phoneLabel])
        : (0, _phoneCountryCode.resolvePhoneAnswerText)(answers[phoneLabel]) || fallbackPhoneNumber,
      countryCode = countryCodeLabel && (0, _phoneCountryCode.resolvePhoneAnswerText)(answers[countryCodeLabel]) || fallbackCountryCode;
    phoneNumber && (answers[phoneLabel] = (0, _phoneCountryCode.resolveDualControlPhoneValue)(phoneNumber, countryCode)),
      countryCodeLabel && countryCode && (answers[countryCodeLabel] = countryCode)
  }
}
function formatAnswer(answer) {
  return answer.regular && normalizePhoneAnswers(answer.regular),
    (0, _answerAliases.addAdpHistoryAnswerAliases)(answer),
    answer
}
