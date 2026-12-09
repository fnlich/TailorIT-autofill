export { isAdpInputAccepted as isAdpNumberInputAccepted } from "./field-validation";
import { PLAIN_NUMBER_REGEX, THOUSANDS_SEPARATED_NUMBER_REGEX, YEARS_NUMBER_REGEX } from "../../constants/sites/adp-workforcenow";
export function normalizeAdpNumberAnswer(answer, label) {
  if (typeof answer === "number") return Number.isFinite(answer) ? String(answer) : null;
  if (typeof answer !== "string") return null;
  const trimmedAnswer = answer.trim();
  if (PLAIN_NUMBER_REGEX.test(trimmedAnswer) && Number.isFinite(Number(trimmedAnswer))) return trimmedAnswer;
  if (THOUSANDS_SEPARATED_NUMBER_REGEX.test(trimmedAnswer)) {
    const answerWithoutCommas = trimmedAnswer.replace(/,/g, "");
    if (Number.isFinite(Number(answerWithoutCommas))) return answerWithoutCommas;
  }
  if (!/\byears?\b/i.test(label)) return null;
  const yearsMatch = YEARS_NUMBER_REGEX.exec(trimmedAnswer);
  return yearsMatch && Number.isFinite(Number(yearsMatch[1])) ? yearsMatch[1] : null;
}
