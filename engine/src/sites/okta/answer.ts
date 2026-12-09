import { resolvePhoneFieldValue, resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { PHONE_FIELD_LABELS } from "../../constants/sites/shared";
function formatPhoneNumber(phone, countryCode) {
  const resolvedPhone = resolvePhoneFieldValue(phone, countryCode);
  const digits = resolvedPhone.replace(/\D/g, "");
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  if (digits.length === 10) {
    const areaCode = digits.substring(0, 3);
    const prefix = digits.substring(3, 6);
    const lineNumber = digits.substring(6, 10);
    return `(${areaCode}) ${prefix}-${lineNumber}`;
  }
  return resolvedPhone || phone;
}
export function formatAnswer(answer) {
  if (answer.regular) {
    for (const key of PHONE_FIELD_LABELS) if (answer.regular[key]) {
      const phoneValue = Array.isArray(answer.regular[key]) ? answer.regular[key][0] : answer.regular[key];
      if (phoneValue && typeof phoneValue === "string") answer.regular[key] = formatPhoneNumber(phoneValue, resolvePhoneCountryCodeAnswer(answer));
    }
  }
  return answer;
}
