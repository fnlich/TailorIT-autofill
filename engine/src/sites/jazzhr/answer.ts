import { resolvePhoneFieldValue, resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { applyCoverLetterTextToAnswer, formatCoverLetterMarkdownAsText } from "../../fill/methods/cover-letter";
import { PHONE_FIELD_LABELS } from "../../constants/sites/shared";
function formatPhoneNumber(phone, countryCodeAnswer) {
  const resolvedPhone = resolvePhoneFieldValue(phone, countryCodeAnswer);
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
export function formatAnswer(answer, coverLetter?) {
  const formattedAnswer = applyCoverLetterTextToAnswer(answer, coverLetter, ["Cover Letter", "Cover letter"]);
  if (formattedAnswer.regular) {
    for (const phoneLabel of PHONE_FIELD_LABELS) if (formattedAnswer.regular[phoneLabel]) {
      const phoneValue = Array.isArray(formattedAnswer.regular[phoneLabel]) ? formattedAnswer.regular[phoneLabel][0] : formattedAnswer.regular[phoneLabel];
      if (phoneValue && typeof phoneValue === "string") formattedAnswer.regular[phoneLabel] = formatPhoneNumber(phoneValue, resolvePhoneCountryCodeAnswer(formattedAnswer));
    }
  }
  const coverLetterText = formatCoverLetterMarkdownAsText(coverLetter?.markdown);
  if (!coverLetterText) return formattedAnswer;
  const regularAnswers = {
    ...(formattedAnswer.regular ?? {})
  };
  if (!(regularAnswers["Cover Letter"] || regularAnswers["Cover letter"])) regularAnswers["Cover Letter"] = coverLetterText;
  return {
    ...formattedAnswer,
    regular: regularAnswers
  };
}
