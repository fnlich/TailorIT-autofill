var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code"),
  _coverLetter = require("~contents/methods/cover-letter");
function formatPhoneNumber(phone, countryCodeAnswer) {
  let resolvedPhone = (0, _phoneCountryCode.resolvePhoneFieldValue)(phone, countryCodeAnswer),
    digits = resolvedPhone.replace(/\D/g, "");
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  if (10 === digits.length) {
    let areaCode = digits.substring(0, 3),
      prefix = digits.substring(3, 6),
      lineNumber = digits.substring(6, 10);
    return`(${areaCode}) ${prefix}-${lineNumber}`
  }
  return resolvedPhone || phone
}
function formatAnswer(answer, coverLetter) {
  let formattedAnswer = (0, _coverLetter.applyCoverLetterTextToAnswer)(
    answer,
    coverLetter,
    ["Cover Letter", "Cover letter"]
  );
  if (formattedAnswer.regular) {
    let phoneFieldLabels = ["Phone"];
    for (let phoneLabel of phoneFieldLabels)
      if (formattedAnswer.regular[phoneLabel]) {
        let phoneValue = Array.isArray(formattedAnswer.regular[phoneLabel])
          ? formattedAnswer.regular[phoneLabel][0]
          : formattedAnswer.regular[phoneLabel];
        phoneValue
          && "string" == typeof phoneValue
          && (formattedAnswer.regular[phoneLabel] = formatPhoneNumber(
            phoneValue,
            (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(formattedAnswer)
          ))
      }
  }
  let coverLetterText = (0, _coverLetter.formatCoverLetterMarkdownAsText)(coverLetter?.markdown);
  if (!coverLetterText) return formattedAnswer;
  let regularAnswers = { ...formattedAnswer.regular ?? {} };
  return regularAnswers["Cover Letter"]
    || regularAnswers["Cover letter"]
    || (regularAnswers["Cover Letter"] = coverLetterText),
    { ...formattedAnswer, regular: regularAnswers }
}
