import { STATE_MAP } from "../../constants/general";
import { buildCountryNameVariantIndex } from "../../core/phone-country-code/country-name-variants";
import { COUNTRY_RECORDS, getCountryByIso2 } from "../../core/phone-country-code/data";
import { resolveIso2FromCountryName } from "../../core/phone-country-code/match";
import { normalizePhoneCountryText } from "../../core/phone-country-code/parse";
import { SITE_COUNTRY_NAME_ENTRIES } from "../../core/phone-country-code/site-names";
import { MISSING_COUNTRY, INVALID_COUNTRY } from "../../constants/sites/icims";
const COUNTRY_NAME_VARIANT_INDEX = buildCountryNameVariantIndex([...COUNTRY_RECORDS, ...SITE_COUNTRY_NAME_ENTRIES]);
const NORMALIZED_STATE_NAMES = new Set(Object.values(STATE_MAP).map(normalizePhoneCountryText));
function asRecord(value) {
  return value === null || typeof value !== "object" || Array.isArray(value) ? undefined : value;
}
function resolveCountryValue(countryValue) {
  if (countryValue == null) return MISSING_COUNTRY;
  if (Array.isArray(countryValue)) {
    if (countryValue.length === 0) return MISSING_COUNTRY;
    if (countryValue.length !== 1) return INVALID_COUNTRY;
    if ((countryValue = countryValue[0]) == null) return MISSING_COUNTRY;
  }
  if (typeof countryValue !== "string") return INVALID_COUNTRY;
  const countryText = countryValue.replace(/\s+/g, " ").trim();
  if (!countryText) return MISSING_COUNTRY;
  const countryRecord = getCountryByIso2(countryText) ?? getCountryByIso2(resolveIso2FromCountryName(countryText));
  return countryRecord ? {
    status: "resolved",
    country: countryRecord.name
  } : INVALID_COUNTRY;
}
function resolveCountryFromLocation(location) {
  if (typeof location !== "string") return MISSING_COUNTRY;
  const lastSegment = location.split(/[,;\uff0c\uff1b]/).at(-1)?.trim() ?? "";
  const
  // \uff0c = full-width ,, \uff1b = full-width ;
  normalizedSegment = normalizePhoneCountryText(lastSegment);
  if (normalizedSegment.replace(/[^a-z]/g, "").length <= 3 || NORMALIZED_STATE_NAMES.has(normalizedSegment)) return MISSING_COUNTRY;
  const countryRecord = getCountryByIso2(COUNTRY_NAME_VARIANT_INDEX.get(normalizedSegment) ?? "");
  return countryRecord ? {
    status: "resolved",
    country: countryRecord.name
  } : MISSING_COUNTRY;
}
function resolveProfileCountry(profile) {
  const profileRecord = asRecord(profile);
  if (!profileRecord) return MISSING_COUNTRY;
  const personalInfo = asRecord(profileRecord.personalInfo);
  for (const countryCandidate of [asRecord(profileRecord.location)?.country, profileRecord.country, personalInfo?.country]) {
    const resolution = resolveCountryValue(countryCandidate);
    if (resolution.status !== "missing") return resolution;
  }
  return resolveCountryFromLocation(personalInfo?.location);
}
export function resolveIcimsAutofillCountry(profile) {
  return resolveProfileCountry(profile).country;
}
export function resolveIcimsAddressCountry(answers, profile) {
  const profileResolution = resolveProfileCountry(profile);
  if (profileResolution.status !== "missing") return profileResolution.country;
  const answersRecord = asRecord(answers);
  const answerResolution = resolveCountryValue(answersRecord?.country);
  if (answerResolution.status !== "missing") return answerResolution.country;
  const regularAnswers = asRecord(answersRecord?.regular);
  const regularResolutions = [resolveCountryValue(regularAnswers?.Country), resolveCountryValue(regularAnswers?.country)];
  if (regularResolutions.some(resolution => resolution.status === "invalid")) return "";
  const resolvedCountries = new Set(regularResolutions.filter(resolution => resolution.status === "resolved").map(resolution => resolution.country));
  return resolvedCountries.size === 1 ? [...resolvedCountries][0] : "";
}
