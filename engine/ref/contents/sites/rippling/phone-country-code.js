var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveRipplingPhoneCountryTarget",
    () => resolveRipplingPhoneCountryTarget
  ),
  parcelHelpers.export(
    exports,
    "getRipplingPhoneCodeOptionScore",
    () => getRipplingPhoneCodeOptionScore
  );
var _phoneCountryCode = require("~core/phone-country-code");
function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim()
}
function buildDialCodeVerifyText(dialCode, iso2) {
  return iso2 ? `${dialCode} ${iso2.toUpperCase()}` : ""
}
function createPhoneCountryTarget(search, dialCode, verify) {
  return {
    search: search,
    dialCode: dialCode,
    verify: verify,
    searchNorm: normalizeText(search),
    dialCodeNorm: normalizeText(dialCode),
    verifyNorm: verify ? normalizeText(verify) : undefined
  }
}
function getPhoneCountryCodeAnswer(regularAnswer) {
  return regularAnswer
      && (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(
        { regular: regularAnswer },
        [..._phoneCountryCode.PHONE_COUNTRY_CODE_ANSWER_LABELS, "phoneCountryCode", "phone_country_code"]
      )
    || ""
}
function toTrimmedString(value) {
  return "string" == typeof value ? value.trim() : ""
}
function parsePhoneCountryAnswer(answer) {
  let dialCodeDigits = (0, _phoneCountryCode.getDialCodeDigits)(answer),
    countryText = (0, _phoneCountryCode.normalizePhoneCountryText)((0, _phoneCountryCode.extractPhoneCountryName)(answer))
      || (dialCodeDigits ? "" : (0, _phoneCountryCode.normalizePhoneCountryText)(answer));
  if (countryText) {
    let country = (0, _phoneCountryCode.getCountryByIso2)((0, _phoneCountryCode.resolveIso2FromCountryName)(countryText));
    return country
      ? dialCodeDigits && country.dialCode !== dialCodeDigits
        ? null
        : { country: country.name, dialCode: `+${country.dialCode}`, iso2: country.iso2 }
      : dialCodeDigits
        ? {
          country: String(answer).replace(/\+\s*\d{1,4}/, "").replace(/\s+/g, " ").trim(),
          dialCode: `+${dialCodeDigits}`,
          iso2: ""
        }
        : null
  }
  if (!dialCodeDigits || "1" === dialCodeDigits) return null;
  let primaryCountry = (0, _phoneCountryCode.getPrimaryCountryByDialCode)(dialCodeDigits);
  return primaryCountry
    ? {
      country: primaryCountry.name,
      dialCode: `+${dialCodeDigits}`,
      iso2: primaryCountry.iso2
    }
    : { country: String(answer).trim(), dialCode: `+${dialCodeDigits}`, iso2: "" }
}
function buildTargetFromCountryName(countryName) {
  let iso2 = (0, _phoneCountryCode.resolveIso2FromCountryName)((0, _phoneCountryCode.normalizePhoneCountryText)(countryName));
  if (!iso2) return null;
  let country = (0, _phoneCountryCode.getCountryByIso2)(iso2);
  if (!country) return null;
  let dialCode = `+${country.dialCode}`;
  return createPhoneCountryTarget(
    country.name,
    dialCode,
    buildDialCodeVerifyText(dialCode, country.iso2)
  )
}
function resolvePlusOneTargetFromProfile(profile) {
  let profilePhoneCountryCode = toTrimmedString(profile.phoneCountryCode),
    phoneCodeTarget = profilePhoneCountryCode ? buildTargetFromCountryName(profilePhoneCountryCode) : null;
  if (phoneCodeTarget?.dialCode === "+1") return phoneCodeTarget;
  let countryTarget = buildTargetFromCountryName(toTrimmedString(profile.country));
  return countryTarget?.dialCode === "+1" ? countryTarget : null
}
function resolveRipplingPhoneCountryTarget(answer, profile = {}) {
  let phoneCountryAnswer = getPhoneCountryCodeAnswer(answer);
  if (phoneCountryAnswer) {
    let parsedAnswer = parsePhoneCountryAnswer(phoneCountryAnswer);
    return parsedAnswer
      ? createPhoneCountryTarget(
        parsedAnswer.country,
        parsedAnswer.dialCode,
        buildDialCodeVerifyText(parsedAnswer.dialCode, parsedAnswer.iso2)
      )
      : "+1" === normalizeText(phoneCountryAnswer) ? resolvePlusOneTargetFromProfile(profile) : null
  }
  let profilePhoneCountryCode = toTrimmedString(profile.phoneCountryCode);
  if (profilePhoneCountryCode) {
    let parsedProfileCode = parsePhoneCountryAnswer(profilePhoneCountryCode);
    return parsedProfileCode
      ? createPhoneCountryTarget(
        parsedProfileCode.country,
        parsedProfileCode.dialCode,
        buildDialCodeVerifyText(parsedProfileCode.dialCode, parsedProfileCode.iso2)
      )
      : "+1" === normalizeText(profilePhoneCountryCode) ? resolvePlusOneTargetFromProfile(profile) : null
  }
  return buildTargetFromCountryName(toTrimmedString(profile.country))
}
function extractOptionCountryName(optionText) {
  let normalizedText = optionText.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim(),
    parts = normalizedText.split(/\s+-\s+/);
  return parts.length > 1 ? parts.slice(1).join(" - ").trim() : normalizedText.replace(/\+\s*\d+\s*[A-Z]{0,3}/i, "").trim()
}
function getRipplingPhoneCodeOptionScore(optionText, target) {
  let normalizedOption = normalizeText(optionText);
  if (!normalizedOption.includes(target.dialCodeNorm)) return -1;
  let optionCountryName = normalizeText(extractOptionCountryName(optionText));
  return optionCountryName === target.searchNorm
    ? 500
    : target.verifyNorm && normalizedOption.includes(target.verifyNorm) ? 400 : -1
}
