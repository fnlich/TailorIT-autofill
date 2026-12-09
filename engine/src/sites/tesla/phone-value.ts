import { resolvePhoneCountrySource, resolveDualControlPhoneValue, parsePhoneCountryOptionLabel } from "../../core/phone-country-code/index";
export function resolveTeslaPhoneCountrySource(phoneValue, phoneCountryCodeAnswer, country) {
  return resolvePhoneCountrySource(phoneValue, phoneCountryCodeAnswer, country);
}
export function resolveTeslaPhoneValue(phoneValue, phoneCountrySource) {
  return resolveDualControlPhoneValue(phoneValue, phoneCountrySource);
}
export function parseTeslaPhoneCountryOption(optionElement) {
  const iso2 = (optionElement.getAttribute("data-tds-value") || "").trim();
  const optionText = (optionElement.textContent || "").replace(/\s+/g, " ").trim();
  const countryLabel = iso2 && optionText.toUpperCase().startsWith(iso2.toUpperCase()) ? optionText.slice(iso2.length).trim() : optionText;
  return {
    ...parsePhoneCountryOptionLabel(countryLabel || optionElement.getAttribute("data-tds-label"), optionElement),
    iso2: iso2.toLowerCase()
  };
}
