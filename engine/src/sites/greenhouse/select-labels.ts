import { country, phone } from "./rules-contract";
export function normalizeGreenhouseSelectRuleLabel(label, container) {
  return country.labelTexts().includes(label.toLowerCase()) ? container.closest(phone.countryContainer()) || container.closest(phone.inputFieldset()) ? country.phoneCountryCodeCanonicalLabel() : null : label;
}
