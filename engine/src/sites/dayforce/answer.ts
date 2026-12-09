import { STATE_MAP } from "../../constants/general";
import { resolvePhoneCountrySource, toNationalPhoneValue, decomposePhone, getDialCodeDigits, PHONE_COUNTRY_CODE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { FLAG_EMOJI_PREFIX_REGEX, DIAL_CODE_PREFIX_REGEX, DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL, DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL, DAYFORCE_PHONE_COUNTRY_CODE_LABELS, DAYFORCE_PHONE_DIALING_CODE_LABELS, DAYFORCE_PHONE_NUMBER_LABELS, GENERIC_PHONE_NUMBER_LABEL, PHONE_NUMBER_TO_COUNTRY_CODE_LABEL, COUNTRY_ALIASES, STATE_PROVINCE_LABELS } from "../../constants/sites/dayforce";
import { UK_NATION_CODES, CANADIAN_PROVINCE_CODES } from "../../constants/sites/shared";
export { DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL };
export { DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL };
export function isDayforcePhoneCountryCodeLabel(label = "") {
  return DAYFORCE_PHONE_COUNTRY_CODE_LABELS.includes(label) || DAYFORCE_PHONE_DIALING_CODE_LABELS.includes(label);
}
export function getDayforcePhoneCountryCodeLabel(phoneNumberLabel = "") {
  return PHONE_NUMBER_TO_COUNTRY_CODE_LABEL[phoneNumberLabel] || "";
}
export function normalizeDayforceDropdownOptionText(optionText) {
  return (optionText || "").trim().replace(FLAG_EMOJI_PREFIX_REGEX, "").replace(DIAL_CODE_PREFIX_REGEX, "").trim();
}
function normalizeCountryKey(countryText) {
  const countryKey = normalizeDayforceDropdownOptionText(countryText).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
  return COUNTRY_ALIASES[countryKey] || countryKey;
}
function expandStateAbbreviation(stateValue, country) {
  if (Array.isArray(stateValue)) return stateValue.map(stateItem => expandStateAbbreviation(stateItem, country));
  if (typeof stateValue !== "string") return stateValue;
  const singleCountry = Array.isArray(country) && country.length === 1 ? country[0] : country;
  const countryKey = typeof singleCountry === "string" ? normalizeCountryKey(singleCountry) : "";
  const stateCode = stateValue.trim().toUpperCase();
  const hasMultipleCountries = Array.isArray(country) && country.length > 1;
  const canExpandState = !hasMultipleCountries && (!countryKey || countryKey === "canada" && CANADIAN_PROVINCE_CODES.has(stateCode) || ["uk", "gb", "gbr", "unitedkingdom", "greatbritain"].includes(countryKey) && UK_NATION_CODES.has(stateCode) || countryKey === "unitedstates" && !CANADIAN_PROVINCE_CODES.has(stateCode) && !UK_NATION_CODES.has(stateCode));
  const stateName = canExpandState ? STATE_MAP[stateCode] : undefined;
  return stateName || stateValue;
}
function isStateProvinceLabel(label = "") {
  const normalizedLabel = label.toLowerCase().replace(/\s+/g, "");
  return normalizedLabel === "state/province";
}
export function isDayforceCountryOptionMatched(optionText, answerText) {
  const optionCountryKey = normalizeCountryKey(optionText);
  const answerCountryKey = normalizeCountryKey(answerText);
  return !!optionCountryKey && !!answerCountryKey && optionCountryKey === answerCountryKey;
}
function isEmptyAnswer(answerValue) {
  return answerValue == null || (Array.isArray(answerValue) ? answerValue.every(isEmptyAnswer) : typeof answerValue === "string" && answerValue.trim() === "");
}
function getProfileCountry(profileData) {
  const country = profileData?.country ?? profileData?.Country ?? profileData?.COUNTRY;
  return typeof country === "string" ? country.trim() : "";
}
export function applyDayforceCountryFallbacks(regularAnswers, profileData) {
  const profileCountry = getProfileCountry(profileData);
  if (!profileCountry) return regularAnswers;
  for (const countryCodeLabel of (isEmptyAnswer(regularAnswers.Country) && (regularAnswers.Country = profileCountry), isEmptyAnswer(regularAnswers["Country dialing code"]) && (regularAnswers["Country dialing code"] = profileCountry), DAYFORCE_PHONE_COUNTRY_CODE_LABELS)) if (isEmptyAnswer(regularAnswers[countryCodeLabel])) regularAnswers[countryCodeLabel] = regularAnswers["Country dialing code"] || profileCountry;
  return regularAnswers;
}
export function isDayforceUploadComplete(fileName, uploadItemClassName) {
  if (!fileName?.trim()) return false;
  const className = uploadItemClassName || "";
  return !className.includes("ant-upload-list-item-uploading") && !className.includes("ant-upload-list-item-error");
}
export function isDayforceDropdownMatched(optionText, answerText, label = "", country?) {
  const normalizedOption = normalizeDayforceDropdownOptionText(optionText);
  const normalizedAnswer = normalizeDayforceDropdownOptionText(answerText);
  if (isStateProvinceLabel(label)) {
    const expectedState = expandStateAbbreviation(normalizedAnswer, country).toLowerCase().trim();
    return normalizedOption.toLowerCase().trim() === expectedState;
  }
  if (label === "Country" || isDayforcePhoneCountryCodeLabel(label) || label.includes("Phone Number")) return isDayforceCountryOptionMatched(normalizedOption, normalizedAnswer);
  const optionLower = normalizedOption.toLowerCase();
  const answerLower = normalizedAnswer.toLowerCase();
  return optionLower === answerLower || optionLower === "yes" && (answerLower === "true" || normalizedAnswer === "1") || optionLower === "no" && (answerLower === "false" || normalizedAnswer === "0");
}
function normalizeStateAnswers(regularAnswers, country) {
  for (const stateLabel of STATE_PROVINCE_LABELS) if (!isEmptyAnswer(regularAnswers[stateLabel])) regularAnswers[stateLabel] = expandStateAbbreviation(regularAnswers[stateLabel], country);
  if (isEmptyAnswer(regularAnswers.State)) return;
  regularAnswers.State = expandStateAbbreviation(regularAnswers.State, country);
  const hasStateProvinceAnswer = STATE_PROVINCE_LABELS.some(provinceLabel => !isEmptyAnswer(regularAnswers[provinceLabel]));
  if (!hasStateProvinceAnswer) {
    regularAnswers["State/Province"] = regularAnswers.State;
    regularAnswers["State / Province"] = regularAnswers.State;
  }
}
function normalizePhoneAnswers(regularAnswers, originalCountryCodes) {
  for (const phoneLabel of DAYFORCE_PHONE_NUMBER_LABELS) {
    const phoneValue = regularAnswers[phoneLabel];
    if (isEmptyAnswer(phoneValue)) continue;
    const countryCodeLabel = PHONE_NUMBER_TO_COUNTRY_CODE_LABEL[phoneLabel];
    const originalCountryCode = countryCodeLabel ? originalCountryCodes[countryCodeLabel] : undefined;
    const phoneCountrySource = resolvePhoneCountrySource(String(phoneValue), isEmptyAnswer(originalCountryCode) ? undefined : originalCountryCode, countryCodeLabel ? regularAnswers[countryCodeLabel] : undefined);
    const nationalPhone = phoneCountrySource ? toNationalPhoneValue(String(phoneValue), phoneCountrySource) : String(phoneValue);
    const phoneDigits = nationalPhone.replace(/\D/g, "");
    regularAnswers[phoneLabel] = phoneDigits.length >= 7 && phoneDigits.length <= 15 ? phoneDigits : "";
    const currentCountryCode = countryCodeLabel ? regularAnswers[countryCodeLabel] : undefined;
    const shouldReplaceCountryCode = isEmptyAnswer(currentCountryCode) || !decomposePhone(String(phoneValue), currentCountryCode).valid;
    if (countryCodeLabel && getDialCodeDigits(phoneCountrySource) && shouldReplaceCountryCode && phoneCountrySource !== currentCountryCode) regularAnswers[countryCodeLabel] = phoneCountrySource;
  }
}
function applyGenericPhoneFallbacks(regularAnswers) {
  const genericPhoneNumber = regularAnswers[GENERIC_PHONE_NUMBER_LABEL];
  const genericPhoneCountryCode = regularAnswers[PHONE_COUNTRY_CODE_LABEL];
  for (const phoneLabel of DAYFORCE_PHONE_NUMBER_LABELS) {
    if (isEmptyAnswer(regularAnswers[phoneLabel])) regularAnswers[phoneLabel] = genericPhoneNumber;
    const countryCodeLabel = PHONE_NUMBER_TO_COUNTRY_CODE_LABEL[phoneLabel];
    if (countryCodeLabel && isEmptyAnswer(regularAnswers[countryCodeLabel])) regularAnswers[countryCodeLabel] = genericPhoneCountryCode;
  }
}
export function prepareDayforceAnswerRequestRules(rules) {
  const countryCodeRules = rules.filter(rule => DAYFORCE_PHONE_COUNTRY_CODE_LABELS.includes(rule.label));
  const phoneNumberRules = rules.filter(rule => DAYFORCE_PHONE_NUMBER_LABELS.includes(rule.label));
  return countryCodeRules.length === 0 || phoneNumberRules.length === 0 ? rules : rules.map(rule => {
    if (DAYFORCE_PHONE_COUNTRY_CODE_LABELS.includes(rule.label)) {
      const options = rule.options;
      return {
        ...rule,
        description: Array.isArray(options) && options.length > 0 ? undefined : PHONE_COUNTRY_CODE_DESCRIPTION
      };
    }
    return DAYFORCE_PHONE_NUMBER_LABELS.includes(rule.label) ? {
      ...rule,
      description: LOCAL_PHONE_DESCRIPTION
    } : rule;
  });
}
export function formatAnswer(answer, context: Record<string, any> = {}) {
  const regularAnswers = {
    ...(answer.regular || {})
  };
  const country = isEmptyAnswer(regularAnswers.Country) ? getProfileCountry(context.profileData) || answer.country : regularAnswers.Country;
  normalizeStateAnswers(regularAnswers, country);
  applyGenericPhoneFallbacks(regularAnswers);
  const originalCountryCodes = Object.fromEntries(DAYFORCE_PHONE_COUNTRY_CODE_LABELS.map(countryCodeLabel => [countryCodeLabel, regularAnswers[countryCodeLabel]]));
  applyDayforceCountryFallbacks(regularAnswers, context.profileData);
  normalizePhoneAnswers(regularAnswers, originalCountryCodes);
  return {
    ...answer,
    regular: regularAnswers
  };
}
