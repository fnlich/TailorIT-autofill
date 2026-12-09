import data from "intl-tel-input/data";
import { countryTranslations as countryTranslationsFromEn } from "intl-tel-input/i18n/en";
const countryTranslations = countryTranslationsFromEn;
export const COUNTRY_RECORDS = data.map(country => ({
  iso2: country.iso2,
  dialCode: country.dialCode,
  name: countryTranslations[country.iso2] || country.name || "",
  priority: country.priority ?? Number.MAX_SAFE_INTEGER
})).filter(record => !!record.iso2 && !!record.dialCode && !!record.name);
const countryByIso2 = new Map();
const countriesByDialCode = new Map();
for (const record of COUNTRY_RECORDS) {
  countryByIso2.set(record.iso2, record);
  const dialCodeCountries = countriesByDialCode.get(record.dialCode);
  if (dialCodeCountries) dialCodeCountries.push(record);else countriesByDialCode.set(record.dialCode, [record]);
}
for (const countries of countriesByDialCode.values()) countries.sort((countryA, countryB) => countryA.priority - countryB.priority || countryA.iso2.localeCompare(countryB.iso2));
export function getCountryByIso2(iso2) {
  return countryByIso2.get(String(iso2 ?? "").trim().toLowerCase());
}
export function getCountriesByDialCode(dialCode) {
  return countriesByDialCode.get(String(dialCode ?? "").replace(/\D/g, "")) || [];
}
export const SHARED_DIAL_CODES = new Set(Array.from(countriesByDialCode.entries()).filter(([, countries]) => countries.length > 1).map(([dialCode]) => dialCode));
export function isSharedDialCode(dialCode) {
  return SHARED_DIAL_CODES.has(String(dialCode ?? "").replace(/\D/g, ""));
}
export function getPrimaryCountryByDialCode(dialCode) {
  return getCountriesByDialCode(dialCode)[0];
}
