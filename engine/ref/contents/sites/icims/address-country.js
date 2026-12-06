var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveIcimsAutofillCountry",
    () => resolveIcimsAutofillCountry
  ),
  parcelHelpers.export(exports, "resolveIcimsAddressCountry", () => resolveIcimsAddressCountry);
var _constants = require("~constants"),
  _countryNameVariants = require("~core/phone-country-code/country-name-variants"),
  _data = require("~core/phone-country-code/data"),
  _match = require("~core/phone-country-code/match"),
  _parse = require("~core/phone-country-code/parse"),
  _siteNames = require("~core/phone-country-code/site-names");
let MISSING_COUNTRY = { status: "missing", country: "" },
  INVALID_COUNTRY = { status: "invalid", country: "" },
  COUNTRY_NAME_VARIANT_INDEX = (0, _countryNameVariants.buildCountryNameVariantIndex)([..._data.COUNTRY_RECORDS, ..._siteNames.SITE_COUNTRY_NAME_ENTRIES]),
  NORMALIZED_STATE_NAMES = new Set(Object.values(_constants.STATE_MAP).map(_parse.normalizePhoneCountryText));
function asRecord(value) {
  return null === value || "object" != typeof value || Array.isArray(value) ? undefined : value
}
function resolveCountryValue(countryValue) {
  if (null == countryValue) return MISSING_COUNTRY;
  if (Array.isArray(countryValue)) {
    if (0 === countryValue.length) return MISSING_COUNTRY;
    if (1 !== countryValue.length) return INVALID_COUNTRY;
    if (null == (countryValue = countryValue[0])) return MISSING_COUNTRY
  }
  if ("string" != typeof countryValue) return INVALID_COUNTRY;
  let countryText = countryValue.replace(/\s+/g, " ").trim();
  if (!countryText) return MISSING_COUNTRY;
  let countryRecord = (0, _data.getCountryByIso2)(countryText)
    ?? (0, _data.getCountryByIso2)((0, _match.resolveIso2FromCountryName)(countryText));
  return countryRecord ? { status: "resolved", country: countryRecord.name } : INVALID_COUNTRY
}
function resolveCountryFromLocation(location) {
  if ("string" != typeof location) return MISSING_COUNTRY;
  let lastSegment = location.split(/[,;\uff0c\uff1b]/).at(-1)?.trim() ?? "",  // \uff0c = full-width ,, \uff1b = full-width ;
    normalizedSegment = (0, _parse.normalizePhoneCountryText)(lastSegment);
  if (normalizedSegment.replace(/[^a-z]/g, "").length <= 3 || NORMALIZED_STATE_NAMES.has(normalizedSegment)) return MISSING_COUNTRY;
  let countryRecord = (0, _data.getCountryByIso2)(COUNTRY_NAME_VARIANT_INDEX.get(normalizedSegment) ?? "");
  return countryRecord ? { status: "resolved", country: countryRecord.name } : MISSING_COUNTRY
}
function resolveProfileCountry(profile) {
  let profileRecord = asRecord(profile);
  if (!profileRecord) return MISSING_COUNTRY;
  let personalInfo = asRecord(profileRecord.personalInfo);
  for (let countryCandidate of [asRecord(profileRecord.location)?.country, profileRecord.country, personalInfo?.country]) {
    let resolution = resolveCountryValue(countryCandidate);
    if ("missing" !== resolution.status) return resolution
  }
  return resolveCountryFromLocation(personalInfo?.location)
}
function resolveIcimsAutofillCountry(profile) {
  return resolveProfileCountry(profile).country
}
function resolveIcimsAddressCountry(answers, profile) {
  let profileResolution = resolveProfileCountry(profile);
  if ("missing" !== profileResolution.status) return profileResolution.country;
  let answersRecord = asRecord(answers),
    answerResolution = resolveCountryValue(answersRecord?.country);
  if ("missing" !== answerResolution.status) return answerResolution.country;
  let regularAnswers = asRecord(answersRecord?.regular),
    regularResolutions = [resolveCountryValue(regularAnswers?.Country), resolveCountryValue(regularAnswers?.country)];
  if (regularResolutions.some(resolution => "invalid" === resolution.status)) return "";
  let resolvedCountries = new Set(regularResolutions.filter(resolution => "resolved" === resolution.status)
    .map(resolution => resolution.country));
  return 1 === resolvedCountries.size ? [...resolvedCountries][0] : ""
}
