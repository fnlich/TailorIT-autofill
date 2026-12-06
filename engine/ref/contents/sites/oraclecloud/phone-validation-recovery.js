var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "recoverOraclePhoneValidation",
    () => recoverOraclePhoneValidation
  ),
  parcelHelpers.export(
    exports,
    "getOracleCorrectedPhoneValue",
    () => getOracleCorrectedPhoneValue
  );
let recoveredPhoneDigits = new WeakMap,
  UK_PHONE_VALIDATION_REGEX = /UK phone numbers should start with 0 or \(0\) followed by another 10 digits/i,
  isVisible = element => element.isConnected && element.getClientRects().length > 0 && "hidden" !== getComputedStyle(element).visibility,
  getPhoneCountryCode = phoneInput => phoneInput.closest(".input-row")?.querySelector("#country-codes-dropdownphoneNumber")?.value?.trim();
async function recoverOraclePhoneValidation(waitUntil) {
  if ("undefined" == typeof document
    || !Array.from(document.querySelectorAll('[role="alert"]'))
      .some(alertElement => isVisible(alertElement) && UK_PHONE_VALIDATION_REGEX.test(alertElement.textContent || "")))
    return "none";
  let ukPhoneInputs = Array.from(document.querySelectorAll('.input-row input[type="tel"]'))
    .filter(input => "+44" === getPhoneCountryCode(input));
  if (1 !== ukPhoneInputs.length) return "blocked";
  let phoneInput = ukPhoneInputs[0];
  if (/^0\d{10}$/.test(phoneInput.value.replace(/[\s()-]/g, ""))) return "none";
  if (!/^\d{10}$/.test(phoneInput.value.replace(/[\s()-]/g, ""))) return "blocked";
  let phoneDigits = phoneInput.value.replace(/\D/g, ""),
    inputRow = phoneInput.closest(".input-row"),
    isPhoneInputStable = () => phoneInput.isConnected
      && phoneInput.closest(".input-row") === inputRow
      && "+44" === getPhoneCountryCode(phoneInput)
      && !phoneInput.disabled
      && !phoneInput.readOnly;
  if (!isPhoneInputStable()) return "blocked";
  if (!isVisible(phoneInput)) {
    let personalInfoLinks = Array.from(document.querySelectorAll("a.apply-flow-navigation-pages__link"))
      .filter(link => isVisible(link)
        && link.textContent?.trim() === "1"
        && /^1\s+(personal info|contact information)$/i.test(link.getAttribute("aria-label") || ""));
    if (1 !== personalInfoLinks.length
      || (personalInfoLinks[0].click(),
        !await waitUntil(() => isPhoneInputStable() && isVisible(phoneInput)))) return "blocked"
  }
  return isPhoneInputStable() && isVisible(phoneInput) && phoneInput.value.replace(/\D/g, "") === phoneDigits
    ? (recoveredPhoneDigits.set(phoneInput, phoneDigits), "ready")
    : "blocked"
}
function getOracleCorrectedPhoneValue(input, value) {
  if (!input || "tel" !== input.type || "+44" !== getPhoneCountryCode(input)) return value;
  let recoveredDigits = recoveredPhoneDigits.get(input),
    normalizedValue = String(value ?? "").replace(/[\s()-]/g, "");
  return recoveredDigits && (normalizedValue === recoveredDigits || normalizedValue === `+44${recoveredDigits}`)
    ? `0${recoveredDigits}`
    : value
}
