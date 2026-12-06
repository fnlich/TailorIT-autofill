var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getTeamtailorPhoneCountryOptionLabel",
    () => getTeamtailorPhoneCountryOptionLabel
  ),
  parcelHelpers.export(
    exports,
    "getTeamtailorPhoneCountryOptionElements",
    () => getTeamtailorPhoneCountryOptionElements
  ),
  parcelHelpers.export(
    exports,
    "getTeamtailorPhoneCountryOptions",
    () => getTeamtailorPhoneCountryOptions
  ),
  parcelHelpers.export(
    exports,
    "findTeamtailorPhoneCountryOption",
    () => findTeamtailorPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "getSelectedTeamtailorPhoneCountryLabel",
    () => getSelectedTeamtailorPhoneCountryLabel
  );
var _phoneCountryCode = require("~core/phone-country-code");
let OPTION_SELECTOR = 'li[role="option"], li.iti__country';
function normalizeWhitespace(text) {
  return text.replace(/\s+/g, " ").trim()
}
function normalizeDialCode(text) {
  let digits = text.replace(/\D/g, "");
  return digits ? `+${digits}` : normalizeWhitespace(text)
}
function getTeamtailorPhoneCountryOptionLabel(option) {
  let countryName = normalizeWhitespace(option.querySelector(".iti__country-name")?.textContent || ""),
    dialCode = normalizeDialCode(option.querySelector(".iti__dial-code")?.textContent || option.getAttribute("data-dial-code") || "");
  if (countryName && dialCode) return`${countryName} ${dialCode}`;
  let labelDiv = option.querySelector("div");
  return normalizeWhitespace(labelDiv?.textContent || option.textContent || "")
}
function getTeamtailorPhoneCountryOptionElements(dropdown) {
  if (!dropdown) return [];
  let listOptions = Array.from(dropdown.querySelectorAll(OPTION_SELECTOR));
  return listOptions.length > 0
    ? listOptions
    : Array
      .from(dropdown.querySelectorAll("button"))
      .filter(button => !button.classList?.contains("iti__search-clear"))
      .filter(button => getTeamtailorPhoneCountryOptionLabel(button))
}
function getTeamtailorPhoneCountryOptions(dropdown) {
  return Array.from(new Set(getTeamtailorPhoneCountryOptionElements(dropdown)
    .map(getTeamtailorPhoneCountryOptionLabel)
    .filter(Boolean)))
}
function findTeamtailorPhoneCountryOption(dropdown, targetCountry) {
  let optionElements = getTeamtailorPhoneCountryOptionElements(dropdown);
  if (!optionElements.length) return null;
  let matchedOption = (0, _phoneCountryCode.findPhoneCountryOption)(
    targetCountry,
    optionElements.map(element => (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(
      getTeamtailorPhoneCountryOptionLabel(element),
      element
    )),
    { bareDialPolicy: "reject-shared" }
  );
  return matchedOption?.element ?? null
}
function getSelectedTeamtailorPhoneCountryLabel(trigger) {
  let dropdown = trigger.nextElementSibling,
    selectedOption = dropdown?.querySelector('li[role="option"][aria-selected="true"], li.iti__country.iti__active, button[aria-selected="true"], button.selected'),
    selectedLabel = selectedOption ? getTeamtailorPhoneCountryOptionLabel(selectedOption) : "";
  if (selectedLabel) return selectedLabel;
  let ariaLabel = trigger.getAttribute?.("aria-label") || "",
    selectedText = ariaLabel.match(/selected\s+(.+)$/i)?.[1] || "";
  return selectedText
    ? normalizeWhitespace(selectedText).replace(/\s*\((\+\d+)\)$/, " $1")
    : normalizeWhitespace(trigger.textContent || "")
}
