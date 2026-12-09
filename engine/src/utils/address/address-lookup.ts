import { COUNTRY_OPTIONS } from "../../constants/country";
import { COUNTRY_ALIASES } from "../../constants/utils";
const stripDiacritics = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const normalizeCountryInput = countryInput => {
  const trimmedInput = (countryInput ?? "").trim();
  if (!trimmedInput) return "";
  const normalizedInput = stripDiacritics(trimmedInput).toLowerCase();
  const aliasedCountry = COUNTRY_ALIASES[normalizedInput];
  const lookupKey = aliasedCountry ? aliasedCountry.toLowerCase() : normalizedInput;
  const matchedOption = COUNTRY_OPTIONS.find(option => {
    const optionValue = stripDiacritics(option.value).toLowerCase();
    const optionLabel = stripDiacritics(option.label).toLowerCase();
    return optionValue === lookupKey || optionLabel === lookupKey;
  });
  return matchedOption?.value ?? "";
};
