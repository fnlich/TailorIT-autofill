var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPaycomPhoneCountryDialCode",
    () => getPaycomPhoneCountryDialCode
  ),
  parcelHelpers.export(
    exports,
    "getPaycomPhoneCountryCodeSearchCandidates",
    () => getPaycomPhoneCountryCodeSearchCandidates
  ),
  parcelHelpers.export(
    exports,
    "findPaycomPhoneCountryOption",
    () => findPaycomPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "waitForPaycomPhoneCountryOption",
    () => waitForPaycomPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "isPaycomPhoneCountrySelectionMatch",
    () => isPaycomPhoneCountrySelectionMatch
  ),
  parcelHelpers.export(
    exports,
    "getPaycomPhoneCountryCodeSearchCandidatesForTests",
    () => getPaycomPhoneCountryCodeSearchCandidatesForTests
  ),
  parcelHelpers.export(
    exports,
    "findPaycomPhoneCountryOptionForTests",
    () => findPaycomPhoneCountryOptionForTests
  ),
  parcelHelpers.export(
    exports,
    "isPaycomPhoneCountrySelectionMatchForTests",
    () => isPaycomPhoneCountrySelectionMatchForTests
  ),
  parcelHelpers.export(
    exports,
    "waitForPaycomPhoneCountryOptionForTests",
    () => waitForPaycomPhoneCountryOptionForTests
  );
var _phoneCountryCode = require("~constants/phone-country-code"),
  _delay = require("~utils/delay");
let DEFAULT_TIMEOUT_MS = 2e3, DEFAULT_INTERVAL_MS = 50;
function normalizeText(value) {
  return Array.isArray(value) ? normalizeText(value[0]) : String(value ?? "").replace(/\s+/g, " ").trim()
}
function getPaycomPhoneCountryDialCode(value) {
  let normalizedValue = normalizeText(value),
    plusCodeMatch = normalizedValue.match(/\+\s*(\d{1,4})\b/);
  if (plusCodeMatch) return`+${plusCodeMatch[1]}`;
  let digitsOnlyMatch = normalizedValue.match(/^\s*(\d{1,4})\s*$/);
  return digitsOnlyMatch ? `+${digitsOnlyMatch[1]}` : ""
}
function getCountryNameForDialCode(dialCode) {
  if ("+1" === dialCode) return "United States of America";
  let matchedOption = (0, _phoneCountryCode.PHONE_COUNTRY_CODE_OPTIONS).find(option => option.value === dialCode);
  return matchedOption?.label.replace(matchedOption.value, "").trim() || ""
}
function getNorthAmericaCountryName(profileCountry, dialCode) {
  if ("+1" !== dialCode) return "";
  let normalizedCountry = normalizeText(profileCountry).toLowerCase();
  return "canada" === normalizedCountry || "ca" === normalizedCountry
    ? "Canada"
    : "united states" === normalizedCountry
      || "united states of america" === normalizedCountry
      || "usa" === normalizedCountry
      || "us" === normalizedCountry
      ? "United States of America"
      : ""
}
function extractCountryName(value, dialCode) {
  let withoutDialCode = dialCode ? value.replace(dialCode, "").replace(dialCode.replace("+", ""), "") : value;
  return withoutDialCode
    .replace(/[()+]/g, " ")
    .replace(/\b\d{1,4}\b/g, " ")
    .replace(/\s*\/\s*/g, " ")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function resolveCountryName(value, dialCode, profileCountry) {
  return extractCountryName(value, dialCode)
    || getNorthAmericaCountryName(profileCountry, dialCode)
    || getCountryNameForDialCode(dialCode)
}
function getCountryFlagTestId(countryName, dialCode) {
  if ("+1" !== dialCode) return "";
  let normalizedCountry = normalizeText(countryName).toLowerCase();
  return "canada" === normalizedCountry || "ca" === normalizedCountry
    ? "ca-countryflag"
    : normalizedCountry.includes("united states") || "usa" === normalizedCountry || "us" === normalizedCountry
      ? "us-countryflag"
      : ""
}
function getCountryListItemTestId(countryName) {
  let normalizedCountry = normalizeText(countryName).toLowerCase();
  return "canada" === normalizedCountry || "ca" === normalizedCountry
    ? "country-list-item-Canada"
    : normalizedCountry.includes("united states") || "usa" === normalizedCountry || "us" === normalizedCountry
      ? "country-list-item-United States of America (USA)"
      : ""
}
function pushUniqueCandidate(candidates, candidate) {
  let trimmedCandidate = candidate.trim();
  trimmedCandidate
    && !candidates.some(existing => existing.toLowerCase() === trimmedCandidate.toLowerCase())
    && candidates.push(trimmedCandidate)
}
function getPaycomPhoneCountryCodeSearchCandidates(value, profileCountry) {
  let normalizedValue = normalizeText(value);
  if (!normalizedValue) return [];
  let dialCode = getPaycomPhoneCountryDialCode(normalizedValue),
    countryName = dialCode ? resolveCountryName(normalizedValue, dialCode, profileCountry) : "",
    candidates = [];
  return pushUniqueCandidate(candidates, countryName),
    pushUniqueCandidate(candidates, normalizedValue),
    dialCode && (pushUniqueCandidate(candidates, dialCode),
      pushUniqueCandidate(candidates, dialCode.replace("+", ""))),
    candidates
}
function findPaycomPhoneCountryOption(options, value, profileCountry) {
  let normalizedValue = normalizeText(value),
    dialCode = getPaycomPhoneCountryDialCode(normalizedValue),
    countryName = resolveCountryName(normalizedValue, dialCode, profileCountry),
    countryNameLower = countryName.toLowerCase(),
    listItemTestId = getCountryListItemTestId(countryName);
  if (listItemTestId) {
    let testIdMatch = options.find(option => {
      if (option.getAttribute?.("data-testid") !== listItemTestId) return false;
      let optionText = normalizeText(option.textContent).toLowerCase();
      return !dialCode || optionText.includes(dialCode.toLowerCase())
    });
    if (testIdMatch) return testIdMatch
  }
  let rankedOptions = options
    .map((option, index) => {
      let optionText = normalizeText(option.textContent).toLowerCase(),
        matchesDialCode = !dialCode || optionText.includes(dialCode.toLowerCase()),
        matchesCountryName = countryNameLower && optionText.includes(countryNameLower.toLowerCase()),
        score = 0;
      return matchesDialCode && (score += 1),
        matchesCountryName && (score += 2),
        { option: option, index: index, score: score }
    })
    .filter(entry => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index);
  return rankedOptions[0]?.option || null
}
function isOptionMatchingValue(option, value, profileCountry) {
  let normalizedValue = normalizeText(value),
    dialCode = getPaycomPhoneCountryDialCode(normalizedValue),
    countryName = resolveCountryName(normalizedValue, dialCode, profileCountry).toLowerCase(),
    optionText = normalizeText(option.textContent).toLowerCase();
  return (!dialCode || !!optionText.includes(dialCode.toLowerCase())) && (!countryName || !!optionText.includes(countryName))
}
async function waitForPaycomPhoneCountryOption({
  getOptions: getOptions,
  value: value,
  profileCountry: profileCountry,
  timeoutMs: timeoutMs = DEFAULT_TIMEOUT_MS,
  intervalMs: intervalMs = DEFAULT_INTERVAL_MS
}) {
  let deadline = Date.now() + Math.max(timeoutMs, 0),
    pollIntervalMs = Math.max(intervalMs, 1);
  for (;;) {
    let option = findPaycomPhoneCountryOption(getOptions(), value, profileCountry);
    if (option && isOptionMatchingValue(option, value, profileCountry)) return option;
    let remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return null;
    await (0, _delay.delay)(Math.min(pollIntervalMs, remainingMs))
  }
}
function isPaycomPhoneCountrySelectionMatch(countryButton, value, profileCountry) {
  let normalizedValue = normalizeText(value),
    dialCode = getPaycomPhoneCountryDialCode(normalizedValue);
  if (!dialCode || !String(countryButton.textContent || "").includes(dialCode)) return false;
  let countryName = resolveCountryName(normalizedValue, dialCode, profileCountry),
    flagTestId = getCountryFlagTestId(countryName, dialCode);
  return !flagTestId || !!countryButton.querySelector(`[data-testid="${flagTestId}"]`)
}
let getPaycomPhoneCountryCodeSearchCandidatesForTests = getPaycomPhoneCountryCodeSearchCandidates,
  findPaycomPhoneCountryOptionForTests = findPaycomPhoneCountryOption,
  isPaycomPhoneCountrySelectionMatchForTests = isPaycomPhoneCountrySelectionMatch,
  waitForPaycomPhoneCountryOptionForTests = waitForPaycomPhoneCountryOption
