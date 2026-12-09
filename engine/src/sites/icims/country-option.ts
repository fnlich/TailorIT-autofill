import { buildCountryNameVariantIndex } from "../../core/phone-country-code/country-name-variants";
import { COUNTRY_RECORDS, getCountryByIso2 } from "../../core/phone-country-code/data";
import { normalizePhoneCountryText } from "../../core/phone-country-code/parse";
import { SITE_COUNTRY_NAME_ENTRIES } from "../../core/phone-country-code/site-names";
import { normalizeIcimsOptionText } from "./option-text";
const COUNTRY_NAME_VARIANT_INDEX = buildCountryNameVariantIndex([...COUNTRY_RECORDS, ...SITE_COUNTRY_NAME_ENTRIES]);
export function resolveIcimsCountryIdentity(countryText) {
  const normalizedText = normalizeIcimsOptionText(countryText);
  return getCountryByIso2(normalizedText)?.iso2 || getCountryByIso2(COUNTRY_NAME_VARIANT_INDEX.get(normalizePhoneCountryText(normalizedText)) || "")?.iso2 || "";
}
export function matchesIcimsCountry(optionTexts, countryValue) {
  const expectedIso2 = resolveIcimsCountryIdentity(countryValue);
  const nonEmptyTexts = optionTexts.filter(optionText => !!optionText?.trim());
  return !!expectedIso2 && nonEmptyTexts.length > 0 && nonEmptyTexts.every(nonEmptyText => resolveIcimsCountryIdentity(nonEmptyText) === expectedIso2);
}
export function findUniqueIcimsCountryOption(options, countryValue, getOptionTexts) {
  const matchingOptions = options.filter(option => matchesIcimsCountry(getOptionTexts(option), countryValue));
  return matchingOptions.length === 1 ? matchingOptions[0] : null;
}
