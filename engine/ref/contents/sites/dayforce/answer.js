var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL",
    () => DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL",
    () => DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "isDayforcePhoneCountryCodeLabel",
    () => isDayforcePhoneCountryCodeLabel
  ),
  parcelHelpers.export(
    exports,
    "getDayforcePhoneCountryCodeLabel",
    () => getDayforcePhoneCountryCodeLabel
  ),
  parcelHelpers.export(
    exports,
    "normalizeDayforceDropdownOptionText",
    () => normalizeDayforceDropdownOptionText
  ),
  parcelHelpers.export(
    exports,
    "isDayforceCountryOptionMatched",
    () => isDayforceCountryOptionMatched
  ),
  parcelHelpers.export(
    exports,
    "applyDayforceCountryFallbacks",
    () => applyDayforceCountryFallbacks
  ),
  parcelHelpers.export(exports, "isDayforceUploadComplete", () => isDayforceUploadComplete),
  parcelHelpers.export(exports, "isDayforceDropdownMatched", () => isDayforceDropdownMatched),
  parcelHelpers.export(
    exports,
    "prepareDayforceAnswerRequestRules",
    () => prepareDayforceAnswerRequestRules
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _constants = require("~constants"),
  _phoneCountryCode = require("~core/phone-country-code");
let FLAG_EMOJI_PREFIX_REGEX = /^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u,
  DIAL_CODE_PREFIX_REGEX = /^\+\d{1,4}\s+/,
  DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL = "Home Phone Country Code",
  DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL = "Mobile Country Code",
  DAYFORCE_PHONE_COUNTRY_CODE_LABELS = [DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL, DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL],
  COUNTRY_DIALING_CODE_LABEL = "Country dialing code",
  DAYFORCE_PHONE_DIALING_CODE_LABELS = [
    `Home Phone Number ${COUNTRY_DIALING_CODE_LABEL}`,
    `Mobile Phone Number ${COUNTRY_DIALING_CODE_LABEL}`
  ],
  DAYFORCE_PHONE_NUMBER_LABELS = ["Home Phone Number", "Mobile Phone Number"],
  GENERIC_PHONE_NUMBER_LABEL = "Phone Number",
  GENERIC_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  PHONE_NUMBER_TO_COUNTRY_CODE_LABEL = {
    "Home Phone Number": DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL,
    "Mobile Phone Number": DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL
  };
function isDayforcePhoneCountryCodeLabel(label = "") {
  return DAYFORCE_PHONE_COUNTRY_CODE_LABELS.includes(label) || DAYFORCE_PHONE_DIALING_CODE_LABELS.includes(label)
}
function getDayforcePhoneCountryCodeLabel(phoneNumberLabel = "") {
  return PHONE_NUMBER_TO_COUNTRY_CODE_LABEL[phoneNumberLabel] || ""
}
let COUNTRY_ALIASES = {
  ca: "canada",
  can: "canada",
  canada: "canada",
  unitedstates: "unitedstates",
  unitedstatesamerica: "unitedstates",
  unitedstatesofamerica: "unitedstates",
  us: "unitedstates",
  usa: "unitedstates"
};
function normalizeDayforceDropdownOptionText(optionText) {
  return (optionText || "")
    .trim()
    .replace(FLAG_EMOJI_PREFIX_REGEX, "")
    .replace(
      DIAL_CODE_PREFIX_REGEX,
      ""
    )
    .trim()
}
function normalizeCountryKey(countryText) {
  let countryKey = normalizeDayforceDropdownOptionText(countryText)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(
      /[^a-z0-9]+/g,
      ""
    );
  return COUNTRY_ALIASES[countryKey] || countryKey
}
let CANADA_PROVINCE_CODES = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "ON", "PE", "QC", "SK", "NT", "NU", "YT"]),
  UK_REGION_CODES = new Set(["ENG", "NIR", "SCT", "WLS"]);
function expandStateAbbreviation(stateValue, country) {
  if (Array.isArray(stateValue)) return stateValue.map(stateItem => expandStateAbbreviation(stateItem, country));
  if ("string" != typeof stateValue) return stateValue;
  let singleCountry = Array.isArray(country) && 1 === country.length ? country[0] : country,
    countryKey = "string" == typeof singleCountry ? normalizeCountryKey(singleCountry) : "",
    stateCode = stateValue.trim().toUpperCase(),
    hasMultipleCountries = Array.isArray(country) && country.length > 1,
    canExpandState = !hasMultipleCountries
      && (!countryKey
        || "canada" === countryKey && CANADA_PROVINCE_CODES.has(stateCode)
        || ["uk", "gb", "gbr", "unitedkingdom", "greatbritain"].includes(countryKey) && UK_REGION_CODES.has(stateCode)
        || "unitedstates" === countryKey && !CANADA_PROVINCE_CODES.has(stateCode) && !UK_REGION_CODES.has(stateCode)),
    stateName = canExpandState ? _constants.STATE_MAP[stateCode] : undefined;
  return stateName || stateValue
}
function isStateProvinceLabel(label = "") {
  let normalizedLabel = label.toLowerCase().replace(/\s+/g, "");
  return "state/province" === normalizedLabel
}
function isDayforceCountryOptionMatched(optionText, answerText) {
  let optionCountryKey = normalizeCountryKey(optionText),
    answerCountryKey = normalizeCountryKey(answerText);
  return !!optionCountryKey && !!answerCountryKey && optionCountryKey === answerCountryKey
}
function isEmptyAnswer(answerValue) {
  return null == answerValue
    || (Array.isArray(answerValue)
      ? answerValue.every(isEmptyAnswer)
      : "string" == typeof answerValue && "" === answerValue.trim())
}
function getProfileCountry(profileData) {
  let country = profileData?.country ?? profileData?.Country ?? profileData?.COUNTRY;
  return "string" == typeof country ? country.trim() : ""
}
function applyDayforceCountryFallbacks(regularAnswers, profileData) {
  let profileCountry = getProfileCountry(profileData);
  if (!profileCountry) return regularAnswers;
  for (let countryCodeLabel of (isEmptyAnswer(regularAnswers.Country) && (regularAnswers.Country = profileCountry),
    isEmptyAnswer(regularAnswers["Country dialing code"]) && (regularAnswers["Country dialing code"] = profileCountry),
    DAYFORCE_PHONE_COUNTRY_CODE_LABELS))
    isEmptyAnswer(regularAnswers[countryCodeLabel])
      && (regularAnswers[countryCodeLabel] = regularAnswers["Country dialing code"] || profileCountry);
  return regularAnswers
}
function isDayforceUploadComplete(fileName, uploadItemClassName) {
  if (!fileName?.trim()) return false;
  let className = uploadItemClassName || "";
  return !className.includes("ant-upload-list-item-uploading") && !className.includes("ant-upload-list-item-error")
}
function isDayforceDropdownMatched(optionText, answerText, label = "", country) {
  let normalizedOption = normalizeDayforceDropdownOptionText(optionText),
    normalizedAnswer = normalizeDayforceDropdownOptionText(answerText);
  if (isStateProvinceLabel(label)) {
    let expectedState = expandStateAbbreviation(normalizedAnswer, country).toLowerCase().trim();
    return normalizedOption.toLowerCase().trim() === expectedState
  }
  if ("Country" === label || isDayforcePhoneCountryCodeLabel(label) || label.includes("Phone Number")) return isDayforceCountryOptionMatched(normalizedOption, normalizedAnswer);
  let optionLower = normalizedOption.toLowerCase(),
    answerLower = normalizedAnswer.toLowerCase();
  return optionLower === answerLower
    || "yes" === optionLower && ("true" === answerLower || "1" === normalizedAnswer)
    || "no" === optionLower && ("false" === answerLower || "0" === normalizedAnswer)
}
function normalizeStateAnswers(regularAnswers, country) {
  let stateProvinceLabels = ["State/Province", "State / Province"];
  for (let stateLabel of stateProvinceLabels)
    isEmptyAnswer(regularAnswers[stateLabel])
      || (regularAnswers[stateLabel] = expandStateAbbreviation(regularAnswers[stateLabel], country));
  if (isEmptyAnswer(regularAnswers.State)) return;
  regularAnswers.State = expandStateAbbreviation(regularAnswers.State, country);
  let hasStateProvinceAnswer = stateProvinceLabels.some(provinceLabel => !isEmptyAnswer(regularAnswers[provinceLabel]));
  hasStateProvinceAnswer
    || (regularAnswers["State/Province"] = regularAnswers.State,
      regularAnswers["State / Province"] = regularAnswers.State)
}
function normalizePhoneAnswers(regularAnswers, originalCountryCodes) {
  for (let phoneLabel of DAYFORCE_PHONE_NUMBER_LABELS) {
    let phoneValue = regularAnswers[phoneLabel];
    if (isEmptyAnswer(phoneValue)) continue;
    let countryCodeLabel = PHONE_NUMBER_TO_COUNTRY_CODE_LABEL[phoneLabel],
      originalCountryCode = countryCodeLabel ? originalCountryCodes[countryCodeLabel] : undefined,
      phoneCountrySource = (0, _phoneCountryCode.resolvePhoneCountrySource)(
        String(phoneValue),
        isEmptyAnswer(originalCountryCode) ? undefined : originalCountryCode,
        countryCodeLabel ? regularAnswers[countryCodeLabel] : undefined
      ),
      nationalPhone = phoneCountrySource
        ? (0, _phoneCountryCode.toNationalPhoneValue)(String(phoneValue), phoneCountrySource)
        : String(phoneValue),
      phoneDigits = nationalPhone.replace(/\D/g, "");
    regularAnswers[phoneLabel] = phoneDigits.length >= 7 && phoneDigits.length <= 15 ? phoneDigits : "";
    let currentCountryCode = countryCodeLabel ? regularAnswers[countryCodeLabel] : undefined,
      shouldReplaceCountryCode = isEmptyAnswer(currentCountryCode)
        || !(0, _phoneCountryCode.decomposePhone)(String(phoneValue), currentCountryCode).valid;
    countryCodeLabel
      && (0, _phoneCountryCode.getDialCodeDigits)(phoneCountrySource)
      && shouldReplaceCountryCode
      && phoneCountrySource !== currentCountryCode
      && (regularAnswers[countryCodeLabel] = phoneCountrySource)
  }
}
function applyGenericPhoneFallbacks(regularAnswers) {
  let genericPhoneNumber = regularAnswers[GENERIC_PHONE_NUMBER_LABEL],
    genericPhoneCountryCode = regularAnswers[GENERIC_PHONE_COUNTRY_CODE_LABEL];
  for (let phoneLabel of DAYFORCE_PHONE_NUMBER_LABELS) {
    isEmptyAnswer(regularAnswers[phoneLabel]) && (regularAnswers[phoneLabel] = genericPhoneNumber);
    let countryCodeLabel = PHONE_NUMBER_TO_COUNTRY_CODE_LABEL[phoneLabel];
    countryCodeLabel
      && isEmptyAnswer(regularAnswers[countryCodeLabel])
      && (regularAnswers[countryCodeLabel] = genericPhoneCountryCode)
  }
}
function prepareDayforceAnswerRequestRules(rules) {
  let countryCodeRules = rules.filter(rule => DAYFORCE_PHONE_COUNTRY_CODE_LABELS.includes(rule.label)),
    phoneNumberRules = rules.filter(rule => DAYFORCE_PHONE_NUMBER_LABELS.includes(rule.label));
  return 0 === countryCodeRules.length || 0 === phoneNumberRules.length
    ? rules
    : rules.map(rule => {
      if (DAYFORCE_PHONE_COUNTRY_CODE_LABELS.includes(rule.label)) {
        let options = rule.options;
        return {
          ...rule,
          description: Array.isArray(options) && options.length > 0 ? undefined : _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION
        }
      }
      return DAYFORCE_PHONE_NUMBER_LABELS.includes(rule.label)
        ? { ...rule, description: _phoneCountryCode.LOCAL_PHONE_DESCRIPTION }
        : rule
    })
}
function formatAnswer(answer, context = {}) {
  let regularAnswers = { ...answer.regular || {} },
    country = isEmptyAnswer(regularAnswers.Country)
      ? getProfileCountry(context.profileData) || answer.country
      : regularAnswers.Country;
  normalizeStateAnswers(regularAnswers, country),
    applyGenericPhoneFallbacks(regularAnswers);
  let originalCountryCodes = Object.fromEntries(DAYFORCE_PHONE_COUNTRY_CODE_LABELS.map(countryCodeLabel => [countryCodeLabel, regularAnswers[countryCodeLabel]]));
  return applyDayforceCountryFallbacks(regularAnswers, context.profileData),
    normalizePhoneAnswers(regularAnswers, originalCountryCodes),
    { ...answer, regular: regularAnswers }
}
