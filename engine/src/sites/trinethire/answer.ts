import { resolvePhoneFieldValue, resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { PHONE_LABELS } from "../../constants/sites/trinethire";
function formatPhoneNumber(phoneNumber, countryCode) {
  const resolvedPhone = resolvePhoneFieldValue(phoneNumber, countryCode);
  const digits = resolvedPhone.replace(/\D/g, "");
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  if (digits.length === 10) {
    const areaCode = digits.substring(0, 3);
    const exchangeCode = digits.substring(3, 6);
    const lineNumber = digits.substring(6, 10);
    return `(${areaCode}) ${exchangeCode}-${lineNumber}`;
  }
  return resolvedPhone || phoneNumber;
}
function extractCityName(cityAnswer) {
  const cityText = Array.isArray(cityAnswer) ? String(cityAnswer[0] ?? "").trim() : String(cityAnswer ?? "").trim();
  return cityText ? cityText.split(",")[0]?.trim() || cityText : "";
}
export function formatAnswer(answers) {
  if (answers.regular) {
    for (const label of PHONE_LABELS) if (answers.regular[label]) {
      const phoneValue = Array.isArray(answers.regular[label]) ? answers.regular[label][0] : answers.regular[label];
      if (phoneValue && typeof phoneValue === "string") answers.regular[label] = formatPhoneNumber(phoneValue, resolvePhoneCountryCodeAnswer(answers));
    }
    const city = extractCityName(answers.regular.City);
    if (city) answers.regular.City = city;
  }
  return answers;
}
