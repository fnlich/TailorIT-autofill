var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "RECRUITEE_PHONE_COUNTRY_CODE_LABEL",
    () => RECRUITEE_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "RECRUITEE_LOCAL_PHONE_DESCRIPTION",
    () => RECRUITEE_LOCAL_PHONE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "normalizeRecruiteePhoneText",
    () => normalizeRecruiteePhoneText
  ),
  parcelHelpers.export(exports, "getRecruiteeDialCode", () => getRecruiteeDialCode),
  parcelHelpers.export(
    exports,
    "formatRecruiteePhoneCountryOption",
    () => formatRecruiteePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "findRecruiteePhoneCountryOption",
    () => findRecruiteePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "resolveRecruiteePhoneCountryCode",
    () => resolveRecruiteePhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "readRecruiteeNationalNumber",
    () => readRecruiteeNationalNumber
  ),
  parcelHelpers.export(exports, "formatRecruiteePhoneValue", () => formatRecruiteePhoneValue);
let RECRUITEE_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  RECRUITEE_LOCAL_PHONE_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.";
function normalizeRecruiteePhoneText(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")
}
function getRecruiteeDialCode(value) {
  let trimmed = value.trim();
  return /^\d{1,4}$/.test(trimmed) ? trimmed : trimmed.match(/\+\s*(\d{1,4})(?!\d)/)?.[1] || ""
}
function formatRecruiteePhoneCountryOption(option) {
  let dialCode = getRecruiteeDialCode(option.dialCode);
  return [option.countryName.trim(), dialCode ? `+${dialCode}` : ""].filter(Boolean).join(" ")
}
function findRecruiteePhoneCountryOption(answer, options) {
  let dialCode = getRecruiteeDialCode(answer),
    normalizedCountry = /^\s*\d{1,4}\s*$/.test(answer) ? "" : normalizeRecruiteePhoneText(answer.replace(/\+\s*\d{1,4}(?!\d)/, ""));
  if (!dialCode && !normalizedCountry) return null;
  if (normalizedCountry)
    return options.find(option => {
        let isNameMatch = normalizeRecruiteePhoneText(option.countryName) === normalizedCountry,
          optionDialCode = getRecruiteeDialCode(option.dialCode);
        return isNameMatch && (!dialCode || optionDialCode === dialCode)
      })
      || null;
  let dialCodeMatches = options.filter(option => getRecruiteeDialCode(option.dialCode) === dialCode);
  return 1 === dialCodeMatches.length ? dialCodeMatches[0] : null
}
function resolveRecruiteePhoneCountryCode(answer) {
  let rawValue = answer?.regular?.[RECRUITEE_PHONE_COUNTRY_CODE_LABEL],
    values = Array.isArray(rawValue) ? rawValue : [rawValue],
    countryCode = values.find(value => String(value ?? "").trim());
  return undefined === countryCode ? undefined : String(countryCode).trim()
}
function readRecruiteeNationalNumber(phoneNumber, countryCode) {
  let digits = phoneNumber.replace(/\D/g, ""),
    dialCode = countryCode ? getRecruiteeDialCode(countryCode) : "";
  if (!dialCode) return digits;
  let dialCodePrefix = RegExp(`^\\s*\\+\\s*${dialCode}`);
  return dialCodePrefix.test(phoneNumber) ? digits.slice(dialCode.length) : digits
}
function formatRecruiteePhoneValue(phoneNumber, countryCode) {
  let dialCode = countryCode ? getRecruiteeDialCode(countryCode) : "";
  return dialCode ? `+${dialCode}${readRecruiteeNationalNumber(phoneNumber, countryCode)}` : phoneNumber
}
