import { resolvePhoneCountryCodeAnswer } from "./answer";
import { toNationalPhoneValue } from "./number";
export function resolveNationalPhoneValue(phoneValue, answers, countryCodeLabels?) {
  return toNationalPhoneValue(phoneValue, resolvePhoneCountryCodeAnswer(answers, countryCodeLabels));
}
