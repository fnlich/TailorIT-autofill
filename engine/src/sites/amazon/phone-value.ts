import { resolvePhoneCountrySource, resolveDualControlPhoneValue } from "../../core/phone-country-code/index";
export function resolveAmazonPhoneCountrySource(phoneValue, countryCodeSource) {
  return resolvePhoneCountrySource(phoneValue, countryCodeSource);
}
export function resolveAmazonPhoneValue(phoneValue, countrySource) {
  return resolveDualControlPhoneValue(phoneValue, countrySource);
}
