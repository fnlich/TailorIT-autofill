import { resolveNationalPhoneValue } from "../../core/phone-country-code/index";
export function formatAnswer(answer) {
  if (!answer?.regular) return answer;
  for (const fieldLabel of Object.keys(answer.regular)) {
    const normalizedLabel = fieldLabel.trim().toLowerCase();
    const isMobileField = (normalizedLabel === "mobile" || normalizedLabel === "mobile phone number" || normalizedLabel === "mobile number") && !normalizedLabel.includes("prefix");
    if (!isMobileField) continue;
    const rawValue = answer.regular[fieldLabel];
    const phoneValue = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    if (typeof phoneValue === "string" && phoneValue.trim()) answer.regular[fieldLabel] = resolveNationalPhoneValue(phoneValue, answer);
  }
  return answer;
}
