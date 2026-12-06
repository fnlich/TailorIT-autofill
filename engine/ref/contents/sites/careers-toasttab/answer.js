var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeText(text) {
  return text.toLowerCase().replace(/[()]/g, "").replace(/\s+/g, " ").trim()
}
function normalizeCountryName(text) {
  return normalizeText(text).replace(/\+\d+/g, "").replace(/[^a-z0-9]+/g, " ").trim()
}
function findCountryCodeForAnswer(answer, countryOptions) {
  let normalizedAnswer = normalizeText(answer);
  if (!normalizedAnswer) return null;
  let exactMatches = countryOptions.filter(option => normalizeText(option.label) === normalizedAnswer);
  if (1 === exactMatches.length) return exactMatches[0].countryCode;
  let answerDialCode = normalizedAnswer.match(/\+\d+/)?.[0],
    answerCountryName = normalizeCountryName(normalizedAnswer);
  if (answerCountryName) {
    let nameMatches = countryOptions.filter(option => {
      let optionCountryName = normalizeCountryName(option.label),
        isNameMatch = optionCountryName === answerCountryName;
      return isNameMatch && (!answerDialCode || option.dialCode === answerDialCode)
    });
    return 1 === nameMatches.length ? nameMatches[0].countryCode : null
  }
  let dialCodeMatches = countryOptions.filter(option => option.dialCode === answerDialCode);
  return 1 === dialCodeMatches.length ? dialCodeMatches[0].countryCode : null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findCountryCodeForAnswer", () => findCountryCodeForAnswer)
