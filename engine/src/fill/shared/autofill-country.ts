import { DEFAULT_AUTOFILL_COUNTRY } from "../../constants/fill/shared";
export { DEFAULT_AUTOFILL_COUNTRY };
export function resolveAutofillCountry(country, fallbackCountry = DEFAULT_AUTOFILL_COUNTRY) {
  if (typeof country === "string") {
    const trimmedCountry = country.trim();
    if (trimmedCountry) return trimmedCountry;
  }
  return fallbackCountry;
}
export function hasExplicitAutofillCountry(country) {
  return typeof country === "string" && !!country.trim();
}
