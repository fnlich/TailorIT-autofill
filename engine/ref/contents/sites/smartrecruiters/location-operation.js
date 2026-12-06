var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "runDeferredSmartRecruitersCityResolution",
    () => runDeferredSmartRecruitersCityResolution
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersCityBootstrapQuery",
    () => getSmartRecruitersCityBootstrapQuery
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersCityInputSequence",
    () => getSmartRecruitersCityInputSequence
  ),
  parcelHelpers.export(
    exports,
    "buildSmartRecruitersCityFallbackRequestUrl",
    () => buildSmartRecruitersCityFallbackRequestUrl
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersCityAutocompleteRule",
    () => isSmartRecruitersCityAutocompleteRule
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersCityOriginalAnswer",
    () => getSmartRecruitersCityOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "buildSmartRecruitersCityOperation",
    () => buildSmartRecruitersCityOperation
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersResolvedCityValue",
    () => getSmartRecruitersResolvedCityValue
  ),
  parcelHelpers.export(
    exports,
    "findSmartRecruitersCityRequestUrl",
    () => findSmartRecruitersCityRequestUrl
  ),
  parcelHelpers.export(
    exports,
    "findExactSmartRecruitersCityOption",
    () => findExactSmartRecruitersCityOption
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersCityCommitted",
    () => isSmartRecruitersCityCommitted
  );
var _optionAvailability = require("./option-availability"),
  _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer");
let CITY_FIELD_LABEL = "city",
  CITY_INPUT_SR_ID = "location-autocomplete-search-search-input",
  CITY_AUTOCOMPLETE_PATH = "/oneclick-ui/api/location/autocomplete",
  DEFAULT_DC_ID = "DCRA1",
  isSmartRecruitersCityAutocompleteUrl = url => "https:" === url.protocol
    && ("smartrecruiters.com" === url.hostname || url.hostname.endsWith(".smartrecruiters.com"))
    && url.pathname === CITY_AUTOCOMPLETE_PATH,
  normalizeText = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
async function runDeferredSmartRecruitersCityResolution({
  startResolve: startResolve,
  fillOtherFields: fillOtherFields,
  commitResolvedCity: commitResolvedCity
}) {
  let resolvedCityPromise;
  try {
    resolvedCityPromise = Promise.resolve(startResolve()).catch(() => null)
  } catch {
    resolvedCityPromise = Promise.resolve(null)
  }
  await fillOtherFields(),
    await commitResolvedCity(await resolvedCityPromise)
}
function getSmartRecruitersCityBootstrapQuery(locationValue) {
  return locationValue.split(",", 1)[0]?.trim() ?? ""
}
function getSmartRecruitersCityInputSequence(query) {
  let characters = Array.from(query);
  return characters.map((_character, index) => characters.slice(0, index + 1).join(""))
}
function buildSmartRecruitersCityFallbackRequestUrl({ pageUrl: pageUrl, query: query, language: language }) {
  let parsedPageUrl = new URL(pageUrl);
  if ("https:" !== parsedPageUrl.protocol
    || "smartrecruiters.com" !== parsedPageUrl.hostname && !parsedPageUrl.hostname.endsWith(".smartrecruiters.com"))
    throw Error("Invalid SmartRecruiters page URL");
  let requestUrl = new URL(CITY_AUTOCOMPLETE_PATH, parsedPageUrl.origin);
  return requestUrl.searchParams.set("q", query),
    requestUrl.searchParams.set("dcId", DEFAULT_DC_ID),
    requestUrl.searchParams.set("language", language?.trim() || "en"),
    requestUrl.toString()
}
function isSmartRecruitersCityAutocompleteRule(rule) {
  return normalizeText(rule?.label) === CITY_FIELD_LABEL && rule?.$input?.getAttribute?.("data-sr-id") === CITY_INPUT_SR_ID
}
function getSmartRecruitersCityOriginalAnswer(profile, regularAnswer) {
  let profileAnswer = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(profile);
  if (profileAnswer.value) return profileAnswer;
  let trimmedAnswer = regularAnswer.trim();
  return { value: trimmedAnswer, source: trimmedAnswer ? "regular" : "" }
}
function buildSmartRecruitersCityOperation({ requestUrl: requestUrl, originalAnswer: originalAnswer }) {
  let parsedRequestUrl = new URL(requestUrl);
  if (!isSmartRecruitersCityAutocompleteUrl(parsedRequestUrl)) throw Error("Invalid SmartRecruiters City autocomplete URL");
  return {
    field_type: "location",
    question: "Which City matches the candidate's profile location?",
    description: "Search the SmartRecruiters City autocomplete and select the option that best matches the candidate's city, state or region, and country.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: `${parsedRequestUrl.origin}${parsedRequestUrl.pathname}`,
      allowed_methods: ["GET"],
      headers: { accept: "application/json, text/plain, */*" },
      params: [
        {
          name: "q",
          location: "query",
          description: "Free-text City search query.",
          default_value: "",
          isSearchParam: true
        },
        {
          name: "dcId",
          location: "query",
          description: "SmartRecruiters data-center identifier.",
          default_value: parsedRequestUrl.searchParams.get("dcId") || "",
          isMetaParam: true
        },
        {
          name: "language",
          location: "query",
          description: "SmartRecruiters result language.",
          default_value: parsedRequestUrl.searchParams.get("language") || "en",
          isMetaParam: true
        }
      ]
    }
  }
}
function getSmartRecruitersResolvedCityValue(resolution) {
  if (resolution?.result?.action !== "SELECT_OPTIONS") return "";
  let selectedValue = resolution.result.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
function findSmartRecruitersCityRequestUrl(resourceEntries, query, sinceTime) {
  let trimmedQuery = query.trim();
  if (!trimmedQuery) return "";
  for (let i = resourceEntries.length - 1; i >= 0; i -= 1) {
    let entry = resourceEntries[i];
    if (!(entry.startTime < sinceTime))
      try {
        let entryUrl = new URL(entry.name);
        if (isSmartRecruitersCityAutocompleteUrl(entryUrl)
          && entryUrl.searchParams.get("q") === trimmedQuery
          && entryUrl.searchParams.has("dcId")) return entryUrl.toString()
      } catch {
        continue
      }
  }
  return ""
}
function findExactSmartRecruitersCityOption(options, cityValue) {
  let normalizedCity = normalizeText(cityValue);
  return normalizedCity
      && options.find(option => (0, _optionAvailability.isSmartRecruitersOptionAvailable)(option)
        && option.getAttribute?.("value") !== "goToManualLocationMode"
        && normalizeText(option.textContent) === normalizedCity)
    || null
}
function isSmartRecruitersCityCommitted({
  inputValue: inputValue,
  resolvedValue: resolvedValue,
  expanded: expanded,
  autocompleteValue: autocompleteValue
}) {
  return normalizeText(inputValue) === normalizeText(resolvedValue)
    && "true" !== expanded
    && !!String(autocompleteValue ?? "").trim()
}
