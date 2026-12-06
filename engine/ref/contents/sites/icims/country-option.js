var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveIcimsCountryIdentity",
    () => resolveIcimsCountryIdentity
  ),
  parcelHelpers.export(exports, "matchesIcimsCountry", () => matchesIcimsCountry),
  parcelHelpers.export(
    exports,
    "findUniqueIcimsCountryOption",
    () => findUniqueIcimsCountryOption
  );
var _countryNameVariants = require("~core/phone-country-code/country-name-variants"),
  _data = require("~core/phone-country-code/data"),
  _parse = require("~core/phone-country-code/parse"),
  _siteNames = require("~core/phone-country-code/site-names"),
  _optionText = require("./option-text");
let COUNTRY_NAME_VARIANT_INDEX = (0, _countryNameVariants.buildCountryNameVariantIndex)([..._data.COUNTRY_RECORDS, ..._siteNames.SITE_COUNTRY_NAME_ENTRIES]);
function resolveIcimsCountryIdentity(countryText) {
  let normalizedText = (0, _optionText.normalizeIcimsOptionText)(countryText);
  return _data.getCountryByIso2(normalizedText)?.iso2
    || _data.getCountryByIso2(COUNTRY_NAME_VARIANT_INDEX.get(_parse.normalizePhoneCountryText(normalizedText)) || "")?.iso2
    || ""
}
function matchesIcimsCountry(optionTexts, countryValue) {
  let expectedIso2 = resolveIcimsCountryIdentity(countryValue),
    nonEmptyTexts = optionTexts.filter(optionText => !!optionText?.trim());
  return !!expectedIso2
    && nonEmptyTexts.length > 0
    && nonEmptyTexts.every(nonEmptyText => resolveIcimsCountryIdentity(nonEmptyText) === expectedIso2)
}
function findUniqueIcimsCountryOption(options, countryValue, getOptionTexts) {
  let matchingOptions = options.filter(option => matchesIcimsCountry(getOptionTexts(option), countryValue));
  return 1 === matchingOptions.length ? matchingOptions[0] : null
}
