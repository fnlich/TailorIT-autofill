import { COUNTRY_RECORDS, getCountriesByDialCode } from "./data";
import { normalizePhoneCountryText, getDialCodeDigits, extractPhoneCountryName } from "./parse";
function findCountryByName(countries, normalizedName) {
  if (normalizedName) return countries.find(country => normalizePhoneCountryText(country.name) === normalizedName);
}
export function resolvePhoneCountryIso2({
  answer,
  addressCountryIso2,
  allowPriorityFallback = false,
  countries = COUNTRY_RECORDS
}: Record<string, any>) {
  const dialCode = getDialCodeDigits(answer);
  const countryName = normalizePhoneCountryText(extractPhoneCountryName(answer)) || (dialCode ? "" : normalizePhoneCountryText(answer));
  const nameMatch = findCountryByName(countries, countryName);
  if (nameMatch) return dialCode && nameMatch.dialCode !== dialCode ? "" : nameMatch.iso2;
  const addressCountry = addressCountryIso2 ? countries.find(country => country.iso2 === addressCountryIso2.trim().toLowerCase()) : undefined;
  if (addressCountry && (!dialCode || addressCountry.dialCode === dialCode)) return addressCountry.iso2;
  if (!allowPriorityFallback || !dialCode) return "";
  const dialCodeCountries = countries === COUNTRY_RECORDS ? getCountriesByDialCode(dialCode) : countries.filter(country => country.dialCode === dialCode).slice().sort((countryA, countryB) => (countryA.priority ?? Number.MAX_SAFE_INTEGER) - (countryB.priority ?? Number.MAX_SAFE_INTEGER) || countryA.iso2.localeCompare(countryB.iso2));
  return dialCodeCountries[0]?.iso2 ?? "";
}
