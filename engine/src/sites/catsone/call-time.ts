import { CATSONE_CALL_TIME_DESCRIPTION } from "../../constants/sites/catsone";
export { CATSONE_CALL_TIME_DESCRIPTION };
export function isCatsoneCallTimeLabel(label) {
  return /^best time to call\s*[:*]?$/i.test(label.trim());
}
export function isCatsonePhoneNumberAnswer(answer) {
  const text = String(answer ?? "").trim();
  return /^[+\d\s().-]+$/.test(text) && text.replace(/\D/g, "").length >= 7;
}
