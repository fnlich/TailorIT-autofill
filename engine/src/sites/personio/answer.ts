import { resolvePhoneFieldValue } from "../../core/phone-country-code/index";
export function formatPhoneNumber(phoneNumber, countryCodeAnswer) {
  const resolvedPhone = resolvePhoneFieldValue(phoneNumber, countryCodeAnswer);
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  const digits = resolvedPhone.replace(/\D/g, "");
  if (digits.length === 10) {
    const areaCode = digits.substring(0, 3);
    const exchangeCode = digits.substring(3, 6);
    const lineNumber = digits.substring(6, 10);
    return `+1 ${areaCode} ${exchangeCode} ${lineNumber}`;
  }
  return resolvedPhone || phoneNumber;
}
