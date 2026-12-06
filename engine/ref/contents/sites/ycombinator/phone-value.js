var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveYCombinatorPhoneValue",
    () => resolveYCombinatorPhoneValue
  ),
  parcelHelpers.export(
    exports,
    "getYCombinatorPhoneCountrySearchTerms",
    () => getYCombinatorPhoneCountrySearchTerms
  ),
  parcelHelpers.export(
    exports,
    "findYCombinatorPhoneCountryOptionLabel",
    () => findYCombinatorPhoneCountryOptionLabel
  ),
  parcelHelpers.export(
    exports,
    "resolveYCombinatorPhoneCountryCodeValue",
    () => resolveYCombinatorPhoneCountryCodeValue
  );
var _phoneCountryCode = require("~core/phone-country-code"),
  _answer = require("./answer");
function resolveYCombinatorPhoneValue(phone, phoneCountryCode) {
  let trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return "";
  let localNumber = (0, _phoneCountryCode.stripPhoneCountryCodePrefix)(trimmedPhone, phoneCountryCode),
    { dialCode: dialCode } = (0, _phoneCountryCode.decomposePhone)(trimmedPhone, phoneCountryCode);
  return dialCode && "1" !== dialCode ? localNumber : (0, _answer.formatPhoneNumber)(localNumber)
}
function getYCombinatorPhoneCountrySearchTerms(countryCode) {
  let trimmedValue = String(countryCode ?? "").trim();
  if (!trimmedValue) return [];
  let dialDigits = (0, _phoneCountryCode.getDialCodeDigits)(trimmedValue),
    countryName = (0, _phoneCountryCode.extractPhoneCountryName)(trimmedValue) || (dialDigits ? "" : trimmedValue);
  return [countryName.trim(), dialDigits ? `+${dialDigits}` : ""].filter(Boolean)
}
let COUNTRY_OPTION_ALIASES = [{ countryName: "us canada", dialCode: "1", iso2: ["us", "ca"] }],
  DIAL_CODE_COUNTRY_NAMES = { 1: "us canada", 44: "united kingdom" };
function findUniqueCountryOptionLabel(optionLabels, countryName, dialCode) {
  let matchingLabels = optionLabels.filter(optionLabel => {
    let parsedOption = (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(optionLabel);
    return (0, _phoneCountryCode.normalizePhoneCountryText)(parsedOption.countryName) === countryName
      && (!dialCode || parsedOption.dialCode === dialCode)
  });
  return 1 === matchingLabels.length ? matchingLabels[0] : null
}
function findYCombinatorPhoneCountryOptionLabel(countryCode, optionLabels = []) {
  let trimmedValue = String(countryCode ?? "").trim();
  if (!trimmedValue || !optionLabels.length) return null;
  let matchedOption = (0, _phoneCountryCode.findPhoneCountryOption)(
    trimmedValue,
    optionLabels.map(label => (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(label, label)),
    { bareDialPolicy: "reject-shared" }
  );
  if (matchedOption?.element) return matchedOption.element;
  let dialDigits = (0, _phoneCountryCode.getDialCodeDigits)(trimmedValue),
    normalizedCountryName = (0, _phoneCountryCode.normalizePhoneCountryText)((0, _phoneCountryCode.extractPhoneCountryName)(trimmedValue) || (dialDigits ? "" : trimmedValue)),
    iso2 = normalizedCountryName ? (0, _phoneCountryCode.resolveIso2FromCountryName)(normalizedCountryName) : "";
  if (iso2)
    for (let alias of COUNTRY_OPTION_ALIASES) {
      if (dialDigits && alias.dialCode !== dialDigits || !alias.iso2.includes(iso2)) continue;
      let aliasLabel = findUniqueCountryOptionLabel(optionLabels, alias.countryName, alias.dialCode);
      if (aliasLabel) return aliasLabel
    }
  if (!normalizedCountryName && dialDigits) {
    let fallbackCountryName = DIAL_CODE_COUNTRY_NAMES[dialDigits];
    if (fallbackCountryName) return findUniqueCountryOptionLabel(optionLabels, fallbackCountryName, dialDigits)
  }
  return null
}
function resolveYCombinatorPhoneCountryCodeValue(value, options) {
  let trimmedValue = String(value ?? "").trim();
  if (!trimmedValue) return "";
  if (options?.length) {
    let matchedOption = (0, _phoneCountryCode.findPhoneCountryOption)(
      trimmedValue,
      options.map(option => (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(option, option))
    );
    if (matchedOption?.element) return matchedOption.element
  }
  return (0, _answer.formatPhoneCountryCodeValue)(trimmedValue, options)
}
