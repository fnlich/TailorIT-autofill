import { UK_PHONE_VALIDATION_REGEX } from "../../constants/sites/oraclecloud";
const recoveredPhoneDigits = new WeakMap();
const isVisible = element => element.isConnected && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
const getPhoneCountryCode = phoneInput => phoneInput.closest(".input-row")?.querySelector("#country-codes-dropdownphoneNumber")?.value?.trim();
export async function recoverOraclePhoneValidation(waitUntil) {
  if (typeof document === "undefined" || !Array.from(document.querySelectorAll('[role="alert"]')).some(alertElement => isVisible(alertElement) && UK_PHONE_VALIDATION_REGEX.test(alertElement.textContent || ""))) return "none";
  const ukPhoneInputs = Array.from(document.querySelectorAll<HTMLInputElement>('.input-row input[type="tel"]')).filter(input => getPhoneCountryCode(input) === "+44");
  if (ukPhoneInputs.length !== 1) return "blocked";
  const phoneInput = ukPhoneInputs[0];
  if (/^0\d{10}$/.test(phoneInput.value.replace(/[\s()-]/g, ""))) return "none";
  if (!/^\d{10}$/.test(phoneInput.value.replace(/[\s()-]/g, ""))) return "blocked";
  const phoneDigits = phoneInput.value.replace(/\D/g, "");
  const inputRow = phoneInput.closest(".input-row");
  const isPhoneInputStable = () => phoneInput.isConnected && phoneInput.closest(".input-row") === inputRow && getPhoneCountryCode(phoneInput) === "+44" && !phoneInput.disabled && !phoneInput.readOnly;
  if (!isPhoneInputStable()) return "blocked";
  if (!isVisible(phoneInput)) {
    const personalInfoLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>("a.apply-flow-navigation-pages__link")).filter(link => isVisible(link) && link.textContent?.trim() === "1" && /^1\s+(personal info|contact information)$/i.test(link.getAttribute("aria-label") || ""));
    if (personalInfoLinks.length !== 1 || (personalInfoLinks[0].click(), !(await waitUntil(() => isPhoneInputStable() && isVisible(phoneInput))))) return "blocked";
  }
  return isPhoneInputStable() && isVisible(phoneInput) && phoneInput.value.replace(/\D/g, "") === phoneDigits ? (recoveredPhoneDigits.set(phoneInput, phoneDigits), "ready") : "blocked";
}
export function getOracleCorrectedPhoneValue(input, value) {
  if (!input || input.type !== "tel" || getPhoneCountryCode(input) !== "+44") return value;
  const recoveredDigits = recoveredPhoneDigits.get(input);
  const normalizedValue = String(value ?? "").replace(/[\s()-]/g, "");
  return recoveredDigits && (normalizedValue === recoveredDigits || normalizedValue === `+44${recoveredDigits}`) ? `0${recoveredDigits}` : value;
}
