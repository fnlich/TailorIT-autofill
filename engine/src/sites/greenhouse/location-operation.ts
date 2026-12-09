import { urls, locationResolve } from "./rules-contract";
const getGeocodeProxyBase = urls.geocodeProxyBase;
const getDefaultLayer = locationResolve.defaultLayer;
const getRequestHeaders = urls.requestHeaders;
function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}
function getConfigString(config, key, fallback = "") {
  return trimString(config?.[key]) || fallback;
}
function buildGeocodeAutocompleteUrl(baseUrl) {
  try {
    const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    return new URL(urls.geocodeAutocompletePath(), normalizedBaseUrl).toString();
  } catch {
    return `${getGeocodeProxyBase()}${urls.geocodeAutocompletePath()}`;
  }
}
function parseScrapedEnv(scriptText) {
  const envMatch = scriptText.match(locationResolve.scrapeEnvRegExp());
  if (!envMatch?.[1]) return null;
  try {
    return JSON.parse(envMatch[1]);
  } catch {
    return null;
  }
}
export function extractGreenhouseLocationControlConfig(doc = typeof document === "undefined" ? undefined : document) {
  if (!doc?.scripts) return {};
  for (const script of Array.from(doc.scripts)) {
    const scriptText = script.textContent ?? "";
    if (!scriptText.includes(locationResolve.scrapeEnvMarker())) continue;
    const env = parseScrapedEnv(scriptText);
    if (env) return {
      provider: trimString(env.LOCATION_CONTROL_PROVIDER),
      apiKey: trimString(env.LOCATION_CONTROL_API_KEY),
      baseUrl: trimString(env.LOCATION_CONTROL_BASE_URL)
    };
  }
  return {};
}
export function buildGreenhouseLocationOperation({
  currentUrl,
  originalAnswer,
  locationControlConfig
}) {
  const apiKey = getConfigString(locationControlConfig, "apiKey");
  const baseUrl = getConfigString(locationControlConfig, "baseUrl", getGeocodeProxyBase());
  const locationType = getConfigString(locationControlConfig, "locationType", getDefaultLayer());
  return {
    field_type: "location",
    question: locationResolve.question(),
    description: locationResolve.description(),
    original_answer: originalAnswer,
    search_request_schema: {
      url: buildGeocodeAutocompleteUrl(baseUrl),
      allowed_methods: ["GET"],
      headers: {
        ...getRequestHeaders(),
        referer: currentUrl || getRequestHeaders().referer
      },
      params: [{
        name: "text",
        location: "query",
        description: locationResolve.textParamDesc(),
        default_value: "",
        isSearchParam: true
      }, {
        name: "api_key",
        location: "query",
        description: locationResolve.apiKeyParamDesc(),
        default_value: apiKey,
        isMetaParam: true
      }, {
        name: "layers",
        location: "query",
        description: locationResolve.layersParamDesc(),
        default_value: locationType,
        isMetaParam: true
      }]
    }
  };
}
export function getGreenhouseResolvedLocationValue(resolveResponse) {
  if (resolveResponse?.result?.action !== "SELECT_OPTIONS") return "";
  const selectedValue = resolveResponse.result.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
export function buildGreenhouseLocationCandidates(location) {
  const trimmedLocation = typeof location === "string" ? location.trim() : "";
  if (!trimmedLocation) return [];
  const parts = trimmedLocation.split(",").map(part => part.trim());
  const normalizePart = text => text.normalize("NFKC").replace(/\s+/g, " ").toLowerCase();
  return parts.length !== 3 || parts.some(segment => !segment) || normalizePart(parts[0]) !== normalizePart(parts[1]) || normalizePart(parts[0]) === normalizePart(parts[2]) || !/\p{L}/u.test(parts[2]) || /\p{N}/u.test(parts[2]) ? [trimmedLocation] : [trimmedLocation, `${parts[0]}, ${parts[2]}`];
}
function normalizeLocationText(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}
export function buildGreenhouseLocationFillOptions(candidates) {
  const primaryCandidate = candidates[0] ?? "";
  const expandedCandidates = buildGreenhouseLocationCandidates(primaryCandidate);
  const parts = primaryCandidate.split(",").map(part => part.trim());
  const cityCountryFallback = expandedCandidates.length === 2 ? {
    city: parts[0],
    country: parts[2]
  } : undefined;
  return {
    allowPartialMatch: false,
    locationCityCountryFallback: cityCountryFallback,
    onCommittedValue(committedValue) {
      if (!candidates.includes(committedValue)) candidates.push(committedValue);
    }
  };
}
export function getGreenhouseCityCountryOptionLabel(optionLabels, cityCountry) {
  const matchingLabels = optionLabels.filter(optionLabel => {
    const parts = optionLabel.split(",").map(normalizeLocationText);
    return (parts.length === 2 || parts.length === 3) && parts.every(Boolean) && parts[0] === normalizeLocationText(cityCountry.city) && parts.at(-1) === normalizeLocationText(cityCountry.country);
  });
  return new Set(matchingLabels.map(normalizeLocationText)).size === 1 ? matchingLabels[0] : null;
}
