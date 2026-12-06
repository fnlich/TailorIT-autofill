var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getProfileLocationOriginalAnswer",
    () => getProfileLocationOriginalAnswer
  );
var _constants = require("~constants");
function toTrimmedString(value) {
  return "string" == typeof value ? value.trim() : ""
}
function getLocationField(profileData, key) {
  return toTrimmedString(profileData?.location?.[key] ?? profileData?.Location?.[key] ?? profileData?.[key])
}
function normalizeForComparison(text) {
  return text.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function expandStateAbbreviation(state) {
  let stateKey = state.replace(/\./g, "").trim().toUpperCase();
  return _constants.STATE_MAP[stateKey] ?? state
}
function buildCityLocation(city, state, country) {
  let parts = city.split(",").map(part => part.trim()).filter(Boolean);
  for (; country && parts.length > 1 && normalizeForComparison(parts[parts.length - 1]) === normalizeForComparison(country);)
    parts.pop();
  if (!state) return [expandTrailingState(parts.join(", ") || city), country].filter(Boolean).join(", ");
  {
    let fullState = expandStateAbbreviation(state),
      hasReplaced = false;
    for (let i = 1; i < parts.length; i++)
      normalizeForComparison(expandStateAbbreviation(parts[i])) === normalizeForComparison(fullState)
        && (parts[i] = fullState, hasReplaced = true);
    hasReplaced || parts.push(fullState)
  }
  return [...parts, country].filter(Boolean).join(", ")
}
function expandTrailingState(location) {
  let parts = location.split(",").map(part => part.trim()).filter(Boolean);
  return parts.length < 2 ? location : [...parts.slice(0, -1), expandStateAbbreviation(parts[parts.length - 1])].join(", ")
}
function getProfileLocationOriginalAnswer(userInfo, options = {}) {
  let candidates = [
      { data: userInfo?.profileData, source: "profileData.location" },
      { data: userInfo?.profile_data, source: "profile_data.location" }
    ],
    locationTypes = new Set(options.locationTypes ?? ["City"]);
  for (let{ data: data, source: source }of candidates) {
    let state = getLocationField(data, "state"),
      country = getLocationField(data, "country");
    if (!locationTypes.has("City")) {
      if (locationTypes.has("Region") && state) return {
        value: [expandStateAbbreviation(state), country].filter(Boolean).join(", "),
        source: source
      };
      if (locationTypes.has("Country") && country) return { value: country, source: source };
      continue
    }
    let city = getLocationField(data, "city");
    if (city) return { value: buildCityLocation(city, state, country), source: source }
  }
  return { value: "", source: "" }
}
