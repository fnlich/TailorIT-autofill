import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { isEightfoldCareerHubJobPath } from "./careerhub/route";
import { LOCATION_SUGGEST_PATH, LOCATION_SUGGEST_DICTIONARY } from "../../constants/sites/eightfold";
function isEightfoldCareerHubUrl(url) {
  return url.protocol === "https:" && url.hostname.endsWith(".eightfold.ai") && isEightfoldCareerHubJobPath(url.pathname);
}
export function getCareerHubLocationOriginalAnswer(answer, regularAnswer) {
  const profileAnswer = getProfileLocationOriginalAnswer(answer);
  if (profileAnswer.value) return profileAnswer;
  const trimmedAnswer = regularAnswer.trim();
  return {
    value: trimmedAnswer,
    source: trimmedAnswer ? "regular" : ""
  };
}
export function buildCareerHubLocationOperation({
  currentUrl,
  question,
  originalAnswer
}) {
  const parsedUrl = new URL(currentUrl);
  if (!isEightfoldCareerHubUrl(parsedUrl)) throw Error("Invalid Eightfold CareerHub URL");
  return {
    field_type: "location",
    question,
    description: "Search Eightfold CareerHub Location suggestions and select the suggestions[].term value that best matches the candidate's city, state or region, and country.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: new URL(LOCATION_SUGGEST_PATH, parsedUrl.origin).toString(),
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json, text/plain, */*",
        referer: currentUrl
      },
      params: [{
        name: "term",
        location: "query",
        description: "Free-text Eightfold CareerHub Location search query.",
        default_value: "",
        isSearchParam: true
      }, {
        name: "dictionary",
        location: "query",
        description: "Eightfold Location suggestion dictionary.",
        default_value: LOCATION_SUGGEST_DICTIONARY,
        isMetaParam: true
      }]
    }
  };
}
export function getCareerHubResolvedLocationValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS") return "";
  const selectedValue = response.result.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
