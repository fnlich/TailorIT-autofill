var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "extractGreenhouseLocationControlConfig",
    () => extractGreenhouseLocationControlConfig
  ),
  parcelHelpers.export(
    exports,
    "buildGreenhouseLocationOperation",
    () => buildGreenhouseLocationOperation
  ),
  parcelHelpers.export(
    exports,
    "getGreenhouseResolvedLocationValue",
    () => getGreenhouseResolvedLocationValue
  ),
  parcelHelpers.export(
    exports,
    "buildGreenhouseLocationCandidates",
    () => buildGreenhouseLocationCandidates
  ),
  parcelHelpers.export(
    exports,
    "buildGreenhouseLocationFillOptions",
    () => buildGreenhouseLocationFillOptions
  ),
  parcelHelpers.export(
    exports,
    "getGreenhouseCityCountryOptionLabel",
    () => getGreenhouseCityCountryOptionLabel
  );
var _rulesContract = require("./rules-contract");
let getGeocodeProxyBase = _rulesContract.urls.geocodeProxyBase,
  getDefaultLayer = _rulesContract.locationResolve.defaultLayer,
  getRequestHeaders = _rulesContract.urls.requestHeaders;
function trimString(value) {
  return "string" == typeof value ? value.trim() : ""
}
function getConfigString(config, key, fallback = "") {
  return trimString(config?.[key]) || fallback
}
function buildGeocodeAutocompleteUrl(baseUrl) {
  try {
    let normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    return new URL((0, _rulesContract.urls).geocodeAutocompletePath(), normalizedBaseUrl).toString()
  } catch {
    return`${getGeocodeProxyBase()}${(0, _rulesContract.urls).geocodeAutocompletePath()}`
  }
}
function parseScrapedEnv(scriptText) {
  let envMatch = scriptText.match((0, _rulesContract.locationResolve).scrapeEnvRegExp());
  if (!envMatch?.[1]) return null;
  try {
    return JSON.parse(envMatch[1])
  } catch {
    return null
  }
}
function extractGreenhouseLocationControlConfig(doc = "undefined" == typeof document ? undefined : document) {
  if (!doc?.scripts) return {};
  for (let script of Array.from(doc.scripts)) {
    let scriptText = script.textContent ?? "";
    if (!scriptText.includes((0, _rulesContract.locationResolve).scrapeEnvMarker())) continue;
    let env = parseScrapedEnv(scriptText);
    if (env)
      return {
        provider: trimString(env.LOCATION_CONTROL_PROVIDER),
        apiKey: trimString(env.LOCATION_CONTROL_API_KEY),
        baseUrl: trimString(env.LOCATION_CONTROL_BASE_URL)
      }
  }
  return {}
}
function buildGreenhouseLocationOperation({
  currentUrl: currentUrl,
  originalAnswer: originalAnswer,
  locationControlConfig: locationControlConfig
}) {
  let apiKey = getConfigString(locationControlConfig, "apiKey"),
    baseUrl = getConfigString(locationControlConfig, "baseUrl", getGeocodeProxyBase()),
    locationType = getConfigString(locationControlConfig, "locationType", getDefaultLayer());
  return {
    field_type: "location",
    question: (0, _rulesContract.locationResolve).question(),
    description: (0, _rulesContract.locationResolve).description(),
    original_answer: originalAnswer,
    search_request_schema: {
      url: buildGeocodeAutocompleteUrl(baseUrl),
      allowed_methods: ["GET"],
      headers: { ...getRequestHeaders(), referer: currentUrl || getRequestHeaders().referer },
      params: [
        {
          name: "text",
          location: "query",
          description: (0, _rulesContract.locationResolve).textParamDesc(),
          default_value: "",
          isSearchParam: true
        },
        {
          name: "api_key",
          location: "query",
          description: (0, _rulesContract.locationResolve).apiKeyParamDesc(),
          default_value: apiKey,
          isMetaParam: true
        },
        {
          name: "layers",
          location: "query",
          description: (0, _rulesContract.locationResolve).layersParamDesc(),
          default_value: locationType,
          isMetaParam: true
        }
      ]
    }
  }
}
function getGreenhouseResolvedLocationValue(resolveResponse) {
  if (resolveResponse?.result?.action !== "SELECT_OPTIONS") return "";
  let selectedValue = resolveResponse.result.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
function buildGreenhouseLocationCandidates(location) {
  let trimmedLocation = "string" == typeof location ? location.trim() : "";
  if (!trimmedLocation) return [];
  let parts = trimmedLocation.split(",").map(part => part.trim()),
    normalizePart = text => text.normalize("NFKC").replace(/\s+/g, " ").toLowerCase();
  return 3 !== parts.length
    || parts.some(segment => !segment)
    || normalizePart(parts[0]) !== normalizePart(parts[1])
    || normalizePart(parts[0]) === normalizePart(parts[2])
    || !/\p{L}/u.test(parts[2])
    || /\p{N}/u.test(parts[2])
    ? [trimmedLocation]
    : [trimmedLocation,`${parts[0]}, ${parts[2]}`]
}
function normalizeLocationText(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()
}
function buildGreenhouseLocationFillOptions(candidates) {
  let primaryCandidate = candidates[0] ?? "",
    expandedCandidates = buildGreenhouseLocationCandidates(primaryCandidate),
    parts = primaryCandidate.split(",").map(part => part.trim()),
    cityCountryFallback = 2 === expandedCandidates.length ? { city: parts[0], country: parts[2] } : undefined;
  return {
    allowPartialMatch: false,
    locationCityCountryFallback: cityCountryFallback,
    onCommittedValue(committedValue) {
      candidates.includes(committedValue) || candidates.push(committedValue)
    }
  }
}
function getGreenhouseCityCountryOptionLabel(optionLabels, cityCountry) {
  let matchingLabels = optionLabels.filter(optionLabel => {
    let parts = optionLabel.split(",").map(normalizeLocationText);
    return (2 === parts.length || 3 === parts.length)
      && parts.every(Boolean)
      && parts[0] === normalizeLocationText(cityCountry.city)
      && parts.at(-1) === normalizeLocationText(cityCountry.country)
  });
  return 1 === new Set(matchingLabels.map(normalizeLocationText)).size ? matchingLabels[0] : null
}
