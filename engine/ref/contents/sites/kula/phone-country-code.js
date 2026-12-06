var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "KULA_PHONE_COUNTRY_CODE_LABEL",
    () => KULA_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(exports, "KULA_PHONE_LABEL", () => KULA_PHONE_LABEL),
  parcelHelpers.export(
    exports,
    "KULA_LOCAL_PHONE_DESCRIPTION",
    () => KULA_LOCAL_PHONE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "getKulaPhoneContainer", () => getKulaPhoneContainer),
  parcelHelpers.export(exports, "getKulaPhoneCountryButton", () => getKulaPhoneCountryButton),
  parcelHelpers.export(
    exports,
    "normalizeKulaCountryOptionText",
    () => normalizeKulaCountryOptionText
  ),
  parcelHelpers.export(
    exports,
    "extractKulaPhoneCountryOptions",
    () => extractKulaPhoneCountryOptions
  ),
  parcelHelpers.export(
    exports,
    "getKulaSelectedPhoneCountry",
    () => getKulaSelectedPhoneCountry
  ),
  parcelHelpers.export(exports, "fillKulaPhoneCountryCode", () => fillKulaPhoneCountryCode);
var _delay = require("~utils/delay"),
  _phoneCountryCode = require("~core/phone-country-code");
let KULA_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  KULA_PHONE_LABEL = "Phone",
  KULA_LOCAL_PHONE_DESCRIPTION = _phoneCountryCode.LOCAL_PHONE_DESCRIPTION;
function getKulaPhoneContainer(input) {
  return "input" !== input.tagName.toLowerCase() || "tel" !== input.type || "phone" !== input.id
    ? null
    : input.closest('[data-test-id="phone"]')
}
function getKulaPhoneCountryButton(input) {
  return getKulaPhoneContainer(input)?.querySelector('button[aria-haspopup="listbox"]') ?? null
}
function normalizeKulaCountryOptionText(optionElement) {
  let spans = Array.from(optionElement.querySelectorAll("span")),
    countryName = (spans.at(-2)?.textContent || "").replace(/\s+/g, " ").trim(),
    dialCode = (spans.at(-1)?.textContent || "").replace(/\s+/g, " ").trim();
  return countryName && /^\+\d/.test(dialCode)
    ? `${countryName} ${dialCode}`
    : (optionElement.textContent || "").replace(/\s+/g, " ").trim().replace(/^[^\p{L}\p{N}+]+/u, "")
}
function getCountriesListbox() {
  return document.querySelector('[role="listbox"][aria-label="Countries"]')
}
function closeCountryDropdown(countryButton) {
  "true" === countryButton.getAttribute("aria-expanded") && countryButton.click()
}
async function extractKulaPhoneCountryOptions(countryButton) {
  let wasExpanded = "true" === countryButton.getAttribute("aria-expanded");
  wasExpanded || (countryButton.click(), await (0, _delay.delay)(150));
  let optionTexts = Array
    .from(getCountriesListbox()?.querySelectorAll('[role="option"]') || [])
    .map(normalizeKulaCountryOptionText)
    .filter(Boolean);
  return wasExpanded
    || "true" !== countryButton.getAttribute("aria-expanded")
    || (closeCountryDropdown(countryButton),
      await (0, _delay.delay)(50)),
    Array.from(new Set(optionTexts))
}
function getKulaSelectedPhoneCountry(countryButton) {
  let countryName = (countryButton.getAttribute("aria-label") || "").match(/Currently\s+(.+)$/i)?.[1]?.trim(),
    dialCode = (countryButton.textContent || "").match(/\+\d[\d\s-]*/)?.[0]?.trim();
  return [countryName, dialCode].filter(Boolean).join(" ")
}
function parseCountryOptionText(text) {
  let normalizedText = text.replace(/\s+/g, " ").trim().replace(/^[^\p{L}\p{N}+]+/u, ""),
    dialCode = normalizedText.match(/\+\d+/)?.[0] || "",
    country = normalizedText.replace(dialCode, "").replace(/[()]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return { country: country, dialCode: dialCode }
}
function findMatchingCountryOption(options, targetValue) {
  let target = parseCountryOptionText(targetValue);
  if (!target.country && !target.dialCode) return null;
  let parsedOptions = options.map(option => ({
    option: option,
    value: parseCountryOptionText(normalizeKulaCountryOptionText(option))
  }));
  if (target.country)
    return parsedOptions.find(({ value: parsedValue }) => parsedValue.country === target.country && (!target.dialCode || parsedValue.dialCode === target.dialCode))?.option
      || null;
  let dialCodeMatches = parsedOptions.filter(({ value: parsedValue }) => parsedValue.dialCode === target.dialCode);
  return 1 === dialCodeMatches.length ? dialCodeMatches[0].option : null
}
async function fillKulaPhoneCountryCode(countryButton, value) {
  if (!countryButton || !value.trim()) return false;
  "true" !== countryButton.getAttribute("aria-expanded") && (countryButton.click(), await (0, _delay.delay)(150));
  let listbox = getCountriesListbox(),
    options = Array.from(listbox?.querySelectorAll('[role="option"]') || []),
    matchedOption = findMatchingCountryOption(options, value);
  if (!matchedOption) return closeCountryDropdown(countryButton), false;
  let expectedCountry = parseCountryOptionText(normalizeKulaCountryOptionText(matchedOption));
  matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    matchedOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  for (let attempt = 0; attempt < 10; attempt++) {
    let selectedCountry = parseCountryOptionText(getKulaSelectedPhoneCountry(countryButton));
    if (selectedCountry.country === expectedCountry.country && selectedCountry.dialCode === expectedCountry.dialCode) return true;
    await (0, _delay.delay)(50)
  }
  return closeCountryDropdown(countryButton), false
}
