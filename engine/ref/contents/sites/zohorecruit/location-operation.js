var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isZohoRecruitCityAutocompleteRule",
    () => isZohoRecruitCityAutocompleteRule
  ),
  parcelHelpers.export(
    exports,
    "getZohoRecruitCityOriginalAnswer",
    () => getZohoRecruitCityOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "shouldRestoreZohoPostalCode",
    () => shouldRestoreZohoPostalCode
  ),
  parcelHelpers.export(
    exports,
    "buildZohoRecruitCityOperation",
    () => buildZohoRecruitCityOperation
  ),
  parcelHelpers.export(
    exports,
    "getZohoRecruitResolvedCityValue",
    () => getZohoRecruitResolvedCityValue
  ),
  parcelHelpers.export(
    exports,
    "findExactZohoRecruitCityOption",
    () => findExactZohoRecruitCityOption
  ),
  parcelHelpers.export(
    exports,
    "isZohoRecruitCityValueCommitted",
    () => isZohoRecruitCityValueCommitted
  );
var _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer"),
  _supportedSites = require("~core/supported-sites");
let ZOHO_LOCATIONS_SEARCH_PATH = "/recruit/v2/public/Locations/search",
  normalizeText = text => String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
function getProfilePostalCode(answer, source) {
  let profileData = "profileData.location" === source ? answer?.profileData : "profile_data.location" === source ? answer?.profile_data : null,
    location = profileData?.location ?? profileData?.Location ?? profileData,
    postalCode = location?.postCode ?? location?.postalCode ?? location?.postal_code ?? location?.zipCode ?? location?.zip_code;
  return "string" == typeof postalCode ? postalCode.trim() : ""
}
function isAllowedZohoRecruitUrl(url) {
  return "https:" === url.protocol
    && ((0, _supportedSites.SITE_REGISTRY).zohorecruit.domains || []).some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`))
}
function isZohoRecruitCityAutocompleteRule(rule) {
  return rule?.__zohoSemanticType === "address.city" && !!rule?.$input?.closest?.("lyte-autocomplete")
}
function getZohoRecruitCityOriginalAnswer(answer, city, postalCode = "") {
  let profileAnswer = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(answer);
  if (profileAnswer.value) {
    let profilePostalCode = getProfilePostalCode(answer, profileAnswer.source);
    return {
      ...profileAnswer,
      value: [profileAnswer.value, profilePostalCode].filter(Boolean).join(", ")
    }
  }
  let regularValue = [city.trim(), postalCode.trim()].filter(Boolean).join(", ");
  return { value: regularValue, source: regularValue ? "regular" : "" }
}
function shouldRestoreZohoPostalCode({ postalCode: postalCode, currentPostalCode: currentPostalCode }) {
  return !!postalCode.trim() && !currentPostalCode.trim()
}
function buildZohoRecruitCityOperation({ pageUrl: pageUrl, originalAnswer: originalAnswer }) {
  let url = new URL(pageUrl);
  if (!isAllowedZohoRecruitUrl(url)) throw Error("Invalid Zoho Recruit City autocomplete URL");
  return {
    field_type: "location",
    question: "Which Zoho Recruit City option matches the candidate location?",
    description: "Search Zoho Recruit City suggestions and choose the one locations[].value that best matches the candidate city, state or region, and country.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: `${url.origin}${ZOHO_LOCATIONS_SEARCH_PATH}`,
      allowed_methods: ["GET"],
      headers: { accept: "application/json, text/plain, */*" },
      params: [
        {
          name: "searchtxt",
          location: "query",
          description: "Full candidate City, State or Region, Country, and Postal Code search text.",
          default_value: "",
          isSearchParam: true
        },
        {
          name: "field_name",
          location: "query",
          description: "Zoho location field to search.",
          default_value: "City",
          isMetaParam: true
        },
        {
          name: "selected_country",
          location: "query",
          description: "Current Zoho form country filter, empty when unset.",
          default_value: "",
          isMetaParam: true
        }
      ]
    }
  }
}
function getZohoRecruitResolvedCityValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS") return "";
  let selectedValues = response.result.selected_values;
  if (!Array.isArray(selectedValues) || 1 !== selectedValues.length) return "";
  let selectedValue = selectedValues[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
function findExactZohoRecruitCityOption(options, expectedValue) {
  let normalizedExpected = normalizeText(expectedValue);
  if (!normalizedExpected) return null;
  let matchingOptions = options.filter(option => normalizeText(option.textContent) === normalizedExpected);
  return 1 === matchingOptions.length ? matchingOptions[0] : null
}
function isZohoRecruitCityValueCommitted({
  inputValue: inputValue,
  expectedValue: expectedValue,
  expectedOptionId: expectedOptionId,
  selectedOptionId: selectedOptionId,
  componentSelectedValue: componentSelectedValue
}) {
  let normalizedInput = normalizeText(inputValue),
    normalizedExpected = normalizeText(expectedValue);
  if (!normalizedInput || !normalizedExpected) return false;
  if (normalizedInput === normalizedExpected && normalizeText(componentSelectedValue) === normalizedExpected) return true;
  let normalizedExpectedCity = normalizeText(expectedValue.split(",")[0]);
  return !!expectedOptionId
    && selectedOptionId === expectedOptionId
    && (normalizedInput === normalizedExpected
      || normalizedExpectedCity !== normalizedExpected && normalizedInput === normalizedExpectedCity)
}
