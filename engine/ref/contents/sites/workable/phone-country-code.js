var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "WORKABLE_PHONE_COUNTRY_CODE_LABEL",
    () => WORKABLE_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION",
    () => WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "resolveWorkablePhoneCountryCode",
    () => resolveWorkablePhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "parseWorkablePhoneCountryOption",
    () => parseWorkablePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "formatWorkablePhoneCountryOption",
    () => formatWorkablePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "getWorkablePhoneCountryOptionElements",
    () => getWorkablePhoneCountryOptionElements
  ),
  parcelHelpers.export(
    exports,
    "getWorkablePhoneCountryDropdown",
    () => getWorkablePhoneCountryDropdown
  ),
  parcelHelpers.export(
    exports,
    "getWorkablePhoneCountryOptions",
    () => getWorkablePhoneCountryOptions
  ),
  parcelHelpers.export(
    exports,
    "findWorkablePhoneCountryOption",
    () => findWorkablePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "getWorkablePhoneCountryContainer",
    () => getWorkablePhoneCountryContainer
  ),
  parcelHelpers.export(
    exports,
    "readWorkableSelectedPhoneCountry",
    () => readWorkableSelectedPhoneCountry
  ),
  parcelHelpers.export(exports, "formatWorkablePhoneValue", () => formatWorkablePhoneValue);
var _phoneCountryCode = require("~core/phone-country-code");
let WORKABLE_PHONE_COUNTRY_CODE_LABEL = _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL,
  WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = _phoneCountryCode.LOCAL_PHONE_DESCRIPTION;
function toPhoneCountryOptionEntry(option) {
  return {
    countryName: option.countryName,
    dialCode: option.dialCode,
    iso2: option.countryCode,
    element: option
  }
}
function resolveWorkablePhoneCountryCode(answer) {
  return (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(
    answer,
    [WORKABLE_PHONE_COUNTRY_CODE_LABEL]
  )
}
function parseWorkablePhoneCountryOption(optionElement) {
  let parsedLabel = (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(optionElement.querySelector(".iti__country-name")?.textContent || "");
  return {
    countryCode: optionElement.getAttribute("data-country-code") || optionElement.getAttribute("data-iso2") || "",
    countryName: parsedLabel.countryName,
    dialCode: (optionElement.getAttribute("data-dial-code") || optionElement.querySelector(".iti__dial-code")?.textContent || "").replace(
      /\D/g,
      ""
    )
  }
}
function formatWorkablePhoneCountryOption(option) {
  return (0, _phoneCountryCode.formatPhoneCountryOptionLabel)(option)
}
function getWorkablePhoneCountryOptionElements(container) {
  return Array.from(container.querySelectorAll("li.iti__country[data-country-code][data-dial-code], li.iti__country[data-iso2][data-dial-code]"))
}
function getWorkablePhoneCountryDropdown(container) {
  let selectedCountryButton = container.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox']"),
    dropdownId = selectedCountryButton?.getAttribute("aria-controls");
  if (!dropdownId) return null;
  let dropdownList = Array.from(container.querySelectorAll("[id]")).find(candidate => candidate.id === dropdownId);
  if (!dropdownList) return null;
  let dropdownContent = dropdownList.closest?.(".iti__dropdown-content, .iti__country-selector");
  return dropdownContent && container.contains(dropdownContent) ? dropdownContent : dropdownList
}
function getWorkablePhoneCountryOptions(container) {
  let parsedOptions = getWorkablePhoneCountryOptionElements(container).map(parseWorkablePhoneCountryOption);
  return (0, _phoneCountryCode.dedupePhoneCountryOptions)(parsedOptions.map(toPhoneCountryOptionEntry))
    .map(entry => entry.element)
}
function findWorkablePhoneCountryOption(query, options) {
  let matchedEntry = (0, _phoneCountryCode.findPhoneCountryOption)(query, options.map(toPhoneCountryOptionEntry));
  return matchedEntry ? matchedEntry.element : null
}
function getWorkablePhoneCountryContainer(element) {
  return element ? element.classList?.contains("iti") ? element : element.closest?.(".iti") || null : null
}
function readWorkableSelectedPhoneCountry(container) {
  let selectedOptionElement = getWorkablePhoneCountryOptionElements(container)
    .find(optionElement => "true" === optionElement.getAttribute("aria-selected"));
  if (selectedOptionElement) return formatWorkablePhoneCountryOption(parseWorkablePhoneCountryOption(selectedOptionElement));
  let selectedCountryButton = container.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox'], .iti__selected-flag");
  if (!selectedCountryButton) return "";
  let selectedTitle = selectedCountryButton.getAttribute("title") || "",
    selectedDialCode = selectedCountryButton.querySelector(".iti__selected-dial-code")?.textContent || "",
    countryOptions = getWorkablePhoneCountryOptions(container),
    matchedOption = findWorkablePhoneCountryOption(selectedTitle, countryOptions)
      || findWorkablePhoneCountryOption(selectedDialCode, countryOptions);
  return matchedOption ? formatWorkablePhoneCountryOption(matchedOption) : ""
}
function formatWorkablePhoneValue(phoneValue, countryOption) {
  return (0, _phoneCountryCode.stripDialCodePrefix)(phoneValue, countryOption)
}
