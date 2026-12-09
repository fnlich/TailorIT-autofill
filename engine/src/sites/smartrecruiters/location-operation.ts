import { isSmartRecruitersOptionAvailable } from "./option-availability";
import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { CITY_FIELD_LABEL, CITY_INPUT_SR_ID, CITY_AUTOCOMPLETE_PATH, DEFAULT_DC_ID } from "../../constants/sites/smartrecruiters";
const isSmartRecruitersCityAutocompleteUrl = url => url.protocol === "https:" && (url.hostname === "smartrecruiters.com" || url.hostname.endsWith(".smartrecruiters.com")) && url.pathname === CITY_AUTOCOMPLETE_PATH;
const normalizeText = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
export async function runDeferredSmartRecruitersCityResolution({
  startResolve,
  fillOtherFields,
  commitResolvedCity
}) {
  let resolvedCityPromise;
  try {
    resolvedCityPromise = Promise.resolve(startResolve()).catch(() => null);
  } catch {
    resolvedCityPromise = Promise.resolve(null);
  }
  await fillOtherFields();
  await commitResolvedCity(await resolvedCityPromise);
}
export function getSmartRecruitersCityBootstrapQuery(locationValue) {
  return locationValue.split(",", 1)[0]?.trim() ?? "";
}
export function getSmartRecruitersCityInputSequence(query) {
  const characters = Array.from(query);
  return characters.map((_character, index) => characters.slice(0, index + 1).join(""));
}
export function buildSmartRecruitersCityFallbackRequestUrl({
  pageUrl,
  query,
  language
}) {
  const parsedPageUrl = new URL(pageUrl);
  if (parsedPageUrl.protocol !== "https:" || parsedPageUrl.hostname !== "smartrecruiters.com" && !parsedPageUrl.hostname.endsWith(".smartrecruiters.com")) throw Error("Invalid SmartRecruiters page URL");
  const requestUrl = new URL(CITY_AUTOCOMPLETE_PATH, parsedPageUrl.origin);
  requestUrl.searchParams.set("q", query);
  requestUrl.searchParams.set("dcId", DEFAULT_DC_ID);
  requestUrl.searchParams.set("language", language?.trim() || "en");
  return requestUrl.toString();
}
export function isSmartRecruitersCityAutocompleteRule(rule) {
  return normalizeText(rule?.label) === CITY_FIELD_LABEL && rule?.$input?.getAttribute?.("data-sr-id") === CITY_INPUT_SR_ID;
}
export function getSmartRecruitersCityOriginalAnswer(profile, regularAnswer) {
  const profileAnswer = getProfileLocationOriginalAnswer(profile);
  if (profileAnswer.value) return profileAnswer;
  const trimmedAnswer = regularAnswer.trim();
  return {
    value: trimmedAnswer,
    source: trimmedAnswer ? "regular" : ""
  };
}
export function buildSmartRecruitersCityOperation({
  requestUrl,
  originalAnswer
}) {
  const parsedRequestUrl = new URL(requestUrl);
  if (!isSmartRecruitersCityAutocompleteUrl(parsedRequestUrl)) throw Error("Invalid SmartRecruiters City autocomplete URL");
  return {
    field_type: "location",
    question: "Which City matches the candidate's profile location?",
    description: "Search the SmartRecruiters City autocomplete and select the option that best matches the candidate's city, state or region, and country.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: `${parsedRequestUrl.origin}${parsedRequestUrl.pathname}`,
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json, text/plain, */*"
      },
      params: [{
        name: "q",
        location: "query",
        description: "Free-text City search query.",
        default_value: "",
        isSearchParam: true
      }, {
        name: "dcId",
        location: "query",
        description: "SmartRecruiters data-center identifier.",
        default_value: parsedRequestUrl.searchParams.get("dcId") || "",
        isMetaParam: true
      }, {
        name: "language",
        location: "query",
        description: "SmartRecruiters result language.",
        default_value: parsedRequestUrl.searchParams.get("language") || "en",
        isMetaParam: true
      }]
    }
  };
}
export function getSmartRecruitersResolvedCityValue(resolution) {
  if (resolution?.result?.action !== "SELECT_OPTIONS") return "";
  const selectedValue = resolution.result.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
export function findSmartRecruitersCityRequestUrl(resourceEntries, query, sinceTime) {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) return "";
  for (let i = resourceEntries.length - 1; i >= 0; i -= 1) {
    const entry = resourceEntries[i];
    if (!(entry.startTime < sinceTime)) try {
      const entryUrl = new URL(entry.name);
      if (isSmartRecruitersCityAutocompleteUrl(entryUrl) && entryUrl.searchParams.get("q") === trimmedQuery && entryUrl.searchParams.has("dcId")) return entryUrl.toString();
    } catch {
      continue;
    }
  }
  return "";
}
export function findExactSmartRecruitersCityOption(options, cityValue) {
  const normalizedCity = normalizeText(cityValue);
  return normalizedCity && options.find(option => isSmartRecruitersOptionAvailable(option) && option.getAttribute?.("value") !== "goToManualLocationMode" && normalizeText(option.textContent) === normalizedCity) || null;
}
export function isSmartRecruitersCityCommitted({
  inputValue,
  resolvedValue,
  expanded,
  autocompleteValue
}) {
  return normalizeText(inputValue) === normalizeText(resolvedValue) && expanded !== "true" && !!String(autocompleteValue ?? "").trim();
}
