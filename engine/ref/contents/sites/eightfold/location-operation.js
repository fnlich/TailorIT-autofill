var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getCareerHubLocationOriginalAnswer",
    () => getCareerHubLocationOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "buildCareerHubLocationOperation",
    () => buildCareerHubLocationOperation
  ),
  parcelHelpers.export(
    exports,
    "getCareerHubResolvedLocationValue",
    () => getCareerHubResolvedLocationValue
  );
var _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer"),
  _route = require("./route");
let LOCATION_SUGGEST_PATH = "/api/suggest",
  LOCATION_SUGGEST_DICTIONARY = "location_noarea";
function isEightfoldCareerHubUrl(url) {
  return "https:" === url.protocol
    && url.hostname.endsWith(".eightfold.ai")
    && (0, _route.isEightfoldCareerHubJobPath)(url.pathname)
}
function getCareerHubLocationOriginalAnswer(answer, regularAnswer) {
  let profileAnswer = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(answer);
  if (profileAnswer.value) return profileAnswer;
  let trimmedAnswer = regularAnswer.trim();
  return { value: trimmedAnswer, source: trimmedAnswer ? "regular" : "" }
}
function buildCareerHubLocationOperation({ currentUrl: currentUrl, question: question, originalAnswer: originalAnswer }) {
  let parsedUrl = new URL(currentUrl);
  if (!isEightfoldCareerHubUrl(parsedUrl)) throw Error("Invalid Eightfold CareerHub URL");
  return {
    field_type: "location",
    question: question,
    description: "Search Eightfold CareerHub Location suggestions and select the suggestions[].term value that best matches the candidate's city, state or region, and country.",
    original_answer: originalAnswer,
    search_request_schema: {
      url: new URL(LOCATION_SUGGEST_PATH, parsedUrl.origin).toString(),
      allowed_methods: ["GET"],
      headers: { accept: "application/json, text/plain, */*", referer: currentUrl },
      params: [
        {
          name: "term",
          location: "query",
          description: "Free-text Eightfold CareerHub Location search query.",
          default_value: "",
          isSearchParam: true
        },
        {
          name: "dictionary",
          location: "query",
          description: "Eightfold Location suggestion dictionary.",
          default_value: LOCATION_SUGGEST_DICTIONARY,
          isMetaParam: true
        }
      ]
    }
  }
}
function getCareerHubResolvedLocationValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS") return "";
  let selectedValue = response.result.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
