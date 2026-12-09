import { normalizePhoneCountryText } from "./parse";
import { PHONE_COUNTRY_CODE_LABEL, PHONE_COUNTRY_CODE_ANSWER_LABELS, PHONE_COUNTRY_CODE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION, INTERNATIONAL_PHONE_DESCRIPTION } from "../../constants/core";
export { PHONE_COUNTRY_CODE_LABEL };
export { PHONE_COUNTRY_CODE_ANSWER_LABELS };
export { PHONE_COUNTRY_CODE_DESCRIPTION };
export { LOCAL_PHONE_DESCRIPTION };
export { INTERNATIONAL_PHONE_DESCRIPTION };
export function resolvePhoneAnswerText(answer) {
  const candidates = Array.isArray(answer) ? answer : [answer];
  const firstAnswer = candidates.find(candidate => (typeof candidate === "string" || typeof candidate === "number" && Number.isFinite(candidate)) && String(candidate).trim());
  return firstAnswer === undefined ? "" : String(firstAnswer).trim();
}
export function resolvePhoneCountryCodeAnswer(answers, labels = PHONE_COUNTRY_CODE_ANSWER_LABELS) {
  const regularAnswers = answers?.regular;
  if (!regularAnswers) return;
  for (const label of labels) {
    const answerText = resolvePhoneAnswerText(regularAnswers[label]);
    if (answerText) return answerText;
  }
  const normalizedLabels = new Set(labels.map(normalizePhoneCountryText));
  const matchedAnswers = new Set();
  for (const [key, value] of Object.entries(regularAnswers)) {
    if (!normalizedLabels.has(normalizePhoneCountryText(key))) continue;
    const answerText = resolvePhoneAnswerText(value);
    if (answerText) matchedAnswers.add(answerText);
  }
  return matchedAnswers.size === 1 ? matchedAnswers.values().next().value : undefined;
}
