import { PHONE_COUNTRY_CODE_OPTIONS } from "../../constants/phone-country-code";
import { resolvePhoneAnswerText, findPhoneCountryOption, extractPhoneCountryName } from "../../core/phone-country-code/index";
import { PREFERRED_COUNTRY_BY_DIAL_CODE } from "../../constants/sites/recruiterflow";
export function normalizePhoneCountryCodeSource(source) {
  const sourceText = resolvePhoneAnswerText(source);
  if (!sourceText) return null;
  const countryName = sourceText.replace(/\(?\s*\+\d{1,4}\s*\)?/g, "").replace(/\s+/g, " ").trim();
  const dialCode = sourceText.match(/\+(\d{1,4})/)?.[1];
  if (dialCode) return countryName ? `${countryName} +${dialCode}` : `+${dialCode}`;
  const digits = sourceText.replace(/\D/g, "");
  return digits && digits.length <= 4 ? `+${digits}` : sourceText;
}
export function normalizeCountryText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function getPhoneCountryName(countryItem) {
  return countryItem.querySelector(".iti__country-name")?.textContent || countryItem.textContent || "";
}
export function getPhoneCountryDialCode(countryItem) {
  const dataDialCode = countryItem.getAttribute("data-dial-code") || "";
  if (dataDialCode) return dataDialCode.replace(/\D/g, "");
  const dialCodeText = countryItem.querySelector(".iti__dial-code")?.textContent || countryItem.textContent || "";
  return dialCodeText.match(/\+(\d{1,4})/)?.[1] || "";
}
function extractDialCode(text) {
  return String(text ?? "").match(/\+(\d{1,4})/)?.[1] || "";
}
function getCountryNameByDialCode(dialCode) {
  const digits = String(dialCode ?? "").replace(/\D/g, "");
  if (!digits) return "";
  const preferredCountry = PREFERRED_COUNTRY_BY_DIAL_CODE[digits];
  if (preferredCountry) return preferredCountry;
  const matchedOption = PHONE_COUNTRY_CODE_OPTIONS.find(option => option.value.replace(/\D/g, "") === digits);
  return matchedOption?.label.replace(/^\+\d+\s*/, "").trim() || "";
}
export function findRecruiterflowPhoneCountryOption(countryItems, phoneCountryAnswer) {
  if (!normalizeCountryText(phoneCountryAnswer)) return null;
  const matchedOption = findPhoneCountryOption(phoneCountryAnswer, countryItems.map(countryItem => ({
    countryName: getPhoneCountryName(countryItem).trim(),
    dialCode: getPhoneCountryDialCode(countryItem),
    iso2: countryItem.getAttribute("data-country-code") || "",
    element: countryItem
  })));
  if (matchedOption?.element) return matchedOption.element;
  if (extractPhoneCountryName(phoneCountryAnswer).trim()) return null;
  const dialCode = extractDialCode(phoneCountryAnswer);
  if (!dialCode) return null;
  const expectedCountryName = normalizeCountryText(getCountryNameByDialCode(dialCode));
  return expectedCountryName ? countryItems.find(countryItem => getPhoneCountryDialCode(countryItem) === dialCode && normalizeCountryText(getPhoneCountryName(countryItem)) === expectedCountryName) ?? null : null;
}
