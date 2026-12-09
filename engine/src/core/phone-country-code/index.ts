export { INTERNATIONAL_PHONE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION, PHONE_COUNTRY_CODE_ANSWER_LABELS, PHONE_COUNTRY_CODE_DESCRIPTION, PHONE_COUNTRY_CODE_LABEL, resolvePhoneAnswerText, resolvePhoneCountryCodeAnswer } from "./answer";
export { getCountryByIso2, getPrimaryCountryByDialCode, isSharedDialCode, SHARED_DIAL_CODES } from "./data";
export { dedupePhoneCountryOptions, findPhoneCountryOption, findPhoneCountryOptionElement, formatPhoneCountryOptionLabel, parsePhoneCountryOptionLabel, resolveIso2FromCountryName } from "./match";
export { resolveNationalPhoneValue } from "./national-value";
export { decomposePhone, resolveDualControlPhoneValue, resolvePhoneCountrySource, resolvePhoneFieldValue, stripPhoneCountryCodePrefix, toInternationalPhoneValue, toNationalPhoneValue } from "./number";
export { extractPhoneCountryName, formatPhoneCountryCode, getDialCodeDigits, normalizePhoneCountryCode, normalizePhoneCountryCodeWithName, normalizePhoneCountryText, withPhoneCountryCodeOption } from "./parse";
export { resolvePhoneCountryIso2 } from "./resolve";
export { stripDialCodePrefix } from "./strip";
