import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { SITE_REGISTRY } from "../../core/supported-sites";
import { ZOHO_LOCATIONS_SEARCH_PATH } from "../../constants/sites/zohorecruit";
const normalizeText = text => String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
function getProfilePostalCode(answer, source) {
  const profileData = source === "profileData.location" ? answer?.profileData : source === "profile_data.location" ? answer?.profile_data : null;
  const location = profileData?.location ?? profileData?.Location ?? profileData;
  const postalCode = location?.postCode ?? location?.postalCode ?? location?.postal_code ?? location?.zipCode ?? location?.zip_code;
  return typeof postalCode === "string" ? postalCode.trim() : "";
}
function isAllowedZohoRecruitUrl(url) {
  return url.protocol === "https:" && (SITE_REGISTRY.zohorecruit.domains || []).some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
}
export function isZohoRecruitCityAutocompleteRule(rule) {
  return rule?.__zohoSemanticType === "address.city" && !!rule?.$input?.closest?.("lyte-autocomplete");
}
export function getZohoRecruitCityOriginalAnswer(answer, city, postalCode = "") {
  const profileAnswer = getProfileLocationOriginalAnswer(answer);
  if (profileAnswer.value) {
    const profilePostalCode = getProfilePostalCode(answer, profileAnswer.source);
    return {
      ...profileAnswer,
      value: [profileAnswer.value, profilePostalCode].filter(Boolean).join(", ")
    };
  }
  const regularValue = [city.trim(), postalCode.trim()].filter(Boolean).join(", ");
  return {
    value: regularValue,
    source: regularValue ? "regular" : ""
  };
}
export function shouldRestoreZohoPostalCode({
  postalCode,
  currentPostalCode
}) {
  return !!postalCode.trim() && !currentPostalCode.trim();
}
export function buildZohoRecruitCityOperation({
  pageUrl,
  originalAnswer
}) {
  const url = new URL(pageUrl);
  if (!isAllowedZohoRecruitUrl(url)) throw Error("Invalid Zoho Recruit City autocomplete URL");
  return {
    field_type: "location",
    question: "Which Zoho Recruit City option matches the candidate location?",
    description: "Search Zoho Recruit City suggestions and choose the one locations[].value that best matches the candidate city, state or region, and country.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: `${url.origin}${ZOHO_LOCATIONS_SEARCH_PATH}`,
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json, text/plain, */*"
      },
      params: [{
        name: "searchtxt",
        location: "query",
        description: "Full candidate City, State or Region, Country, and Postal Code search text.",
        default_value: "",
        isSearchParam: true
      }, {
        name: "field_name",
        location: "query",
        description: "Zoho location field to search.",
        default_value: "City",
        isMetaParam: true
      }, {
        name: "selected_country",
        location: "query",
        description: "Current Zoho form country filter, empty when unset.",
        default_value: "",
        isMetaParam: true
      }]
    }
  };
}
export function getZohoRecruitResolvedCityValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS") return "";
  const selectedValues = response.result.selected_values;
  if (!Array.isArray(selectedValues) || selectedValues.length !== 1) return "";
  const selectedValue = selectedValues[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
export function findExactZohoRecruitCityOption(options, expectedValue) {
  const normalizedExpected = normalizeText(expectedValue);
  if (!normalizedExpected) return null;
  const matchingOptions = options.filter(option => normalizeText(option.textContent) === normalizedExpected);
  return matchingOptions.length === 1 ? matchingOptions[0] : null;
}
export function isZohoRecruitCityValueCommitted({
  inputValue,
  expectedValue,
  expectedOptionId,
  selectedOptionId,
  componentSelectedValue
}) {
  const normalizedInput = normalizeText(inputValue);
  const normalizedExpected = normalizeText(expectedValue);
  if (!normalizedInput || !normalizedExpected) return false;
  if (normalizedInput === normalizedExpected && normalizeText(componentSelectedValue) === normalizedExpected) return true;
  const normalizedExpectedCity = normalizeText(expectedValue.split(",")[0]);
  return !!expectedOptionId && selectedOptionId === expectedOptionId && (normalizedInput === normalizedExpected || normalizedExpectedCity !== normalizedExpected && normalizedInput === normalizedExpectedCity);
}
