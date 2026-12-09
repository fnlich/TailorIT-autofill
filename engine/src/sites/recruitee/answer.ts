import { resolvePhoneFieldValue } from "../../core/phone-country-code/index";
import { RECRUITEE_PHONE_COUNTRY_CODE_LABEL } from "./phone-country-code";
import { normalizeRecruiteeSalaryAnswer } from "./salary";
function resolvePhoneValue(value) {
  return resolvePhoneFieldValue(value) || value;
}
export function formatAnswer(answer, rules) {
  if (answer.regular) {
    const phoneNumberLabels = new Set((rules || []).filter(rule => rule.__recruiteePhoneField === "number").map(rule => rule.label));
    for (const label in answer.regular) {
      answer.regular[label] = normalizeRecruiteeSalaryAnswer(label, answer.regular[label]);
      const isPhoneLabel = /^(?:(?:emergency|secondary|alternate|alternative|contact|home|work|business|preferred|mobile|cell)(?: contact)?\s+)*(?:phone|telephone|mobile|cell)(?:\s+phone)?(?:\s+(?:number|no\.?))?(?:\s*\(optional\))?\s*\*?$/i.test(label.trim());
      if (label === RECRUITEE_PHONE_COUNTRY_CODE_LABEL || !phoneNumberLabels.has(label) && !isPhoneLabel) continue;
      const answerValue = answer.regular[label];
      const values = Array.isArray(answerValue) ? answerValue : [answerValue];
      const phoneValue = values.find(item => typeof item === "string" && item.trim());
      if (typeof phoneValue === "string") answer.regular[label] = phoneNumberLabels.has(label) ? phoneValue : resolvePhoneValue(phoneValue);
    }
  }
  return answer;
}
