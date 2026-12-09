import { resolvePhoneCountryCodeAnswer, PHONE_COUNTRY_CODE_ANSWER_LABELS, getDialCodeDigits, normalizePhoneCountryText, extractPhoneCountryName, getCountryByIso2, resolveIso2FromCountryName, getPrimaryCountryByDialCode } from "../../core/phone-country-code/index";
function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}
function buildDialCodeVerifyText(dialCode, iso2) {
  return iso2 ? `${dialCode} ${iso2.toUpperCase()}` : "";
}
function createPhoneCountryTarget(search, dialCode, verify) {
  return {
    search,
    dialCode,
    verify,
    searchNorm: normalizeText(search),
    dialCodeNorm: normalizeText(dialCode),
    verifyNorm: verify ? normalizeText(verify) : undefined
  };
}
function getPhoneCountryCodeAnswer(regularAnswer) {
  return regularAnswer && resolvePhoneCountryCodeAnswer({
    regular: regularAnswer
  }, [...PHONE_COUNTRY_CODE_ANSWER_LABELS, "phoneCountryCode", "phone_country_code"]) || "";
}
function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}
function parsePhoneCountryAnswer(answer) {
  const dialCodeDigits = getDialCodeDigits(answer);
  const countryText = normalizePhoneCountryText(extractPhoneCountryName(answer)) || (dialCodeDigits ? "" : normalizePhoneCountryText(answer));
  if (countryText) {
    const country = getCountryByIso2(resolveIso2FromCountryName(countryText));
    return country ? dialCodeDigits && country.dialCode !== dialCodeDigits ? null : {
      country: country.name,
      dialCode: `+${country.dialCode}`,
      iso2: country.iso2
    } : dialCodeDigits ? {
      country: String(answer).replace(/\+\s*\d{1,4}/, "").replace(/\s+/g, " ").trim(),
      dialCode: `+${dialCodeDigits}`,
      iso2: ""
    } : null;
  }
  if (!dialCodeDigits || dialCodeDigits === "1") return null;
  const primaryCountry = getPrimaryCountryByDialCode(dialCodeDigits);
  return primaryCountry ? {
    country: primaryCountry.name,
    dialCode: `+${dialCodeDigits}`,
    iso2: primaryCountry.iso2
  } : {
    country: String(answer).trim(),
    dialCode: `+${dialCodeDigits}`,
    iso2: ""
  };
}
function buildTargetFromCountryName(countryName) {
  const iso2 = resolveIso2FromCountryName(normalizePhoneCountryText(countryName));
  if (!iso2) return null;
  const country = getCountryByIso2(iso2);
  if (!country) return null;
  const dialCode = `+${country.dialCode}`;
  return createPhoneCountryTarget(country.name, dialCode, buildDialCodeVerifyText(dialCode, country.iso2));
}
function resolvePlusOneTargetFromProfile(profile) {
  const profilePhoneCountryCode = toTrimmedString(profile.phoneCountryCode);
  const phoneCodeTarget = profilePhoneCountryCode ? buildTargetFromCountryName(profilePhoneCountryCode) : null;
  if (phoneCodeTarget?.dialCode === "+1") return phoneCodeTarget;
  const countryTarget = buildTargetFromCountryName(toTrimmedString(profile.country));
  return countryTarget?.dialCode === "+1" ? countryTarget : null;
}
export function resolveRipplingPhoneCountryTarget(answer, profile: Record<string, any> = {}) {
  const phoneCountryAnswer = getPhoneCountryCodeAnswer(answer);
  if (phoneCountryAnswer) {
    const parsedAnswer = parsePhoneCountryAnswer(phoneCountryAnswer);
    return parsedAnswer ? createPhoneCountryTarget(parsedAnswer.country, parsedAnswer.dialCode, buildDialCodeVerifyText(parsedAnswer.dialCode, parsedAnswer.iso2)) : normalizeText(phoneCountryAnswer) === "+1" ? resolvePlusOneTargetFromProfile(profile) : null;
  }
  const profilePhoneCountryCode = toTrimmedString(profile.phoneCountryCode);
  if (profilePhoneCountryCode) {
    const parsedProfileCode = parsePhoneCountryAnswer(profilePhoneCountryCode);
    return parsedProfileCode ? createPhoneCountryTarget(parsedProfileCode.country, parsedProfileCode.dialCode, buildDialCodeVerifyText(parsedProfileCode.dialCode, parsedProfileCode.iso2)) : normalizeText(profilePhoneCountryCode) === "+1" ? resolvePlusOneTargetFromProfile(profile) : null;
  }
  return buildTargetFromCountryName(toTrimmedString(profile.country));
}
function extractOptionCountryName(optionText) {
  const normalizedText = optionText.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const parts = normalizedText.split(/\s+-\s+/);
  return parts.length > 1 ? parts.slice(1).join(" - ").trim() : normalizedText.replace(/\+\s*\d+\s*[A-Z]{0,3}/i, "").trim();
}
export function getRipplingPhoneCodeOptionScore(optionText, target) {
  const normalizedOption = normalizeText(optionText);
  if (!normalizedOption.includes(target.dialCodeNorm)) return -1;
  const optionCountryName = normalizeText(extractOptionCountryName(optionText));
  return optionCountryName === target.searchNorm ? 500 : target.verifyNorm && normalizedOption.includes(target.verifyNorm) ? 400 : -1;
}
