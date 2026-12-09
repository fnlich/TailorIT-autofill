import { STATE_MAP } from "../constants/general";
function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}
function getLocationField(profileData, key) {
  return toTrimmedString(profileData?.location?.[key] ?? profileData?.Location?.[key] ?? profileData?.[key]);
}
function normalizeForComparison(text) {
  return text.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function expandStateAbbreviation(state) {
  const stateKey = state.replace(/\./g, "").trim().toUpperCase();
  return STATE_MAP[stateKey] ?? state;
}
function buildCityLocation(city, state, country) {
  const parts = city.split(",").map(part => part.trim()).filter(Boolean);
  while (country && parts.length > 1 && normalizeForComparison(parts[parts.length - 1]) === normalizeForComparison(country)) parts.pop();
  if (!state) return [expandTrailingState(parts.join(", ") || city), country].filter(Boolean).join(", ");
  {
    const fullState = expandStateAbbreviation(state);
    let hasReplaced = false;
    for (let i = 1; i < parts.length; i++) if (normalizeForComparison(expandStateAbbreviation(parts[i])) === normalizeForComparison(fullState)) {
      parts[i] = fullState;
      hasReplaced = true;
    }
    if (!hasReplaced) parts.push(fullState);
  }
  return [...parts, country].filter(Boolean).join(", ");
}
function expandTrailingState(location) {
  const parts = location.split(",").map(part => part.trim()).filter(Boolean);
  return parts.length < 2 ? location : [...parts.slice(0, -1), expandStateAbbreviation(parts[parts.length - 1])].join(", ");
}
export function getProfileLocationOriginalAnswer(userInfo, options: Record<string, any> = {}) {
  const candidates = [{
    data: userInfo?.profileData,
    source: "profileData.location"
  }, {
    data: userInfo?.profile_data,
    source: "profile_data.location"
  }];
  const locationTypes = new Set(options.locationTypes ?? ["City"]);
  for (const {
    data,
    source
  } of candidates) {
    const state = getLocationField(data, "state");
    const country = getLocationField(data, "country");
    if (!locationTypes.has("City")) {
      if (locationTypes.has("Region") && state) return {
        value: [expandStateAbbreviation(state), country].filter(Boolean).join(", "),
        source
      };
      if (locationTypes.has("Country") && country) return {
        value: country,
        source
      };
      continue;
    }
    const city = getLocationField(data, "city");
    if (city) return {
      value: buildCityLocation(city, state, country),
      source
    };
  }
  return {
    value: "",
    source: ""
  };
}
