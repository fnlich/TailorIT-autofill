import { PHONE_COUNTRY_CODE_OPTIONS } from "../../constants/phone-country-code";
import { delay } from "../../utils/delay";
import { DEFAULT_TIMEOUT_MS, DEFAULT_INTERVAL_MS } from "../../constants/sites/paycomonline-v3";
function normalizeText(value) {
  return Array.isArray(value) ? normalizeText(value[0]) : String(value ?? "").replace(/\s+/g, " ").trim();
}
export function getPaycomPhoneCountryDialCode(value) {
  const normalizedValue = normalizeText(value);
  const plusCodeMatch = normalizedValue.match(/\+\s*(\d{1,4})\b/);
  if (plusCodeMatch) return `+${plusCodeMatch[1]}`;
  const digitsOnlyMatch = normalizedValue.match(/^\s*(\d{1,4})\s*$/);
  return digitsOnlyMatch ? `+${digitsOnlyMatch[1]}` : "";
}
function getCountryNameForDialCode(dialCode) {
  if (dialCode === "+1") return "United States of America";
  const matchedOption = PHONE_COUNTRY_CODE_OPTIONS.find(option => option.value === dialCode);
  return matchedOption?.label.replace(matchedOption.value, "").trim() || "";
}
function getNorthAmericaCountryName(profileCountry, dialCode) {
  if (dialCode !== "+1") return "";
  const normalizedCountry = normalizeText(profileCountry).toLowerCase();
  return normalizedCountry === "canada" || normalizedCountry === "ca" ? "Canada" : normalizedCountry === "united states" || normalizedCountry === "united states of america" || normalizedCountry === "usa" || normalizedCountry === "us" ? "United States of America" : "";
}
function extractCountryName(value, dialCode) {
  const withoutDialCode = dialCode ? value.replace(dialCode, "").replace(dialCode.replace("+", ""), "") : value;
  return withoutDialCode.replace(/[()+]/g, " ").replace(/\b\d{1,4}\b/g, " ").replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim();
}
function resolveCountryName(value, dialCode, profileCountry) {
  return extractCountryName(value, dialCode) || getNorthAmericaCountryName(profileCountry, dialCode) || getCountryNameForDialCode(dialCode);
}
function getCountryFlagTestId(countryName, dialCode) {
  if (dialCode !== "+1") return "";
  const normalizedCountry = normalizeText(countryName).toLowerCase();
  return normalizedCountry === "canada" || normalizedCountry === "ca" ? "ca-countryflag" : normalizedCountry.includes("united states") || normalizedCountry === "usa" || normalizedCountry === "us" ? "us-countryflag" : "";
}
function getCountryListItemTestId(countryName) {
  const normalizedCountry = normalizeText(countryName).toLowerCase();
  return normalizedCountry === "canada" || normalizedCountry === "ca" ? "country-list-item-Canada" : normalizedCountry.includes("united states") || normalizedCountry === "usa" || normalizedCountry === "us" ? "country-list-item-United States of America (USA)" : "";
}
function pushUniqueCandidate(candidates, candidate) {
  const trimmedCandidate = candidate.trim();
  if (trimmedCandidate && !candidates.some(existing => existing.toLowerCase() === trimmedCandidate.toLowerCase())) candidates.push(trimmedCandidate);
}
export function getPaycomPhoneCountryCodeSearchCandidates(value, profileCountry) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return [];
  const dialCode = getPaycomPhoneCountryDialCode(normalizedValue);
  const countryName = dialCode ? resolveCountryName(normalizedValue, dialCode, profileCountry) : "";
  const candidates = [];
  pushUniqueCandidate(candidates, countryName);
  pushUniqueCandidate(candidates, normalizedValue);
  if (dialCode) {
    pushUniqueCandidate(candidates, dialCode);
    pushUniqueCandidate(candidates, dialCode.replace("+", ""));
  }
  return candidates;
}
export function findPaycomPhoneCountryOption(options, value, profileCountry) {
  const normalizedValue = normalizeText(value);
  const dialCode = getPaycomPhoneCountryDialCode(normalizedValue);
  const countryName = resolveCountryName(normalizedValue, dialCode, profileCountry);
  const countryNameLower = countryName.toLowerCase();
  const listItemTestId = getCountryListItemTestId(countryName);
  if (listItemTestId) {
    const testIdMatch = options.find(option => {
      if (option.getAttribute?.("data-testid") !== listItemTestId) return false;
      const optionText = normalizeText(option.textContent).toLowerCase();
      return !dialCode || optionText.includes(dialCode.toLowerCase());
    });
    if (testIdMatch) return testIdMatch;
  }
  const rankedOptions = options.map((option, index) => {
    const optionText = normalizeText(option.textContent).toLowerCase();
    const matchesDialCode = !dialCode || optionText.includes(dialCode.toLowerCase());
    const matchesCountryName = countryNameLower && optionText.includes(countryNameLower.toLowerCase());
    let score = 0;
    if (matchesDialCode) score += 1;
    if (matchesCountryName) score += 2;
    return {
      option,
      index,
      score
    };
  }).filter(entry => entry.score > 0).sort((left, right) => right.score - left.score || left.index - right.index);
  return rankedOptions[0]?.option || null;
}
function isOptionMatchingValue(option, value, profileCountry) {
  const normalizedValue = normalizeText(value);
  const dialCode = getPaycomPhoneCountryDialCode(normalizedValue);
  const countryName = resolveCountryName(normalizedValue, dialCode, profileCountry).toLowerCase();
  const optionText = normalizeText(option.textContent).toLowerCase();
  return (!dialCode || !!optionText.includes(dialCode.toLowerCase())) && (!countryName || !!optionText.includes(countryName));
}
export async function waitForPaycomPhoneCountryOption({
  getOptions,
  value,
  profileCountry,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  intervalMs = DEFAULT_INTERVAL_MS
}) {
  const deadline = Date.now() + Math.max(timeoutMs, 0);
  const pollIntervalMs = Math.max(intervalMs, 1);
  for (;;) {
    const option = findPaycomPhoneCountryOption(getOptions(), value, profileCountry);
    if (option && isOptionMatchingValue(option, value, profileCountry)) return option;
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return null;
    await delay(Math.min(pollIntervalMs, remainingMs));
  }
}
export function isPaycomPhoneCountrySelectionMatch(countryButton, value, profileCountry) {
  const normalizedValue = normalizeText(value);
  const dialCode = getPaycomPhoneCountryDialCode(normalizedValue);
  if (!dialCode || !String(countryButton.textContent || "").includes(dialCode)) return false;
  const countryName = resolveCountryName(normalizedValue, dialCode, profileCountry);
  const flagTestId = getCountryFlagTestId(countryName, dialCode);
  return !flagTestId || !!countryButton.querySelector(`[data-testid="${flagTestId}"]`);
}
export const getPaycomPhoneCountryCodeSearchCandidatesForTests = getPaycomPhoneCountryCodeSearchCandidates;
export const findPaycomPhoneCountryOptionForTests = findPaycomPhoneCountryOption;
export const isPaycomPhoneCountrySelectionMatchForTests = isPaycomPhoneCountrySelectionMatch;
export const waitForPaycomPhoneCountryOptionForTests = waitForPaycomPhoneCountryOption;
