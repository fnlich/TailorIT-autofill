import { STATE_MAP } from "../../constants/general";
import { COUNTRY_OPTIONS } from "../../constants/country";
import { workdayApi } from "./rules-contract";
import { WORKDAY_JOBS_HOST_PATTERN, WORKDAY_SITE_HOST_PATTERN, LOCALE_SEGMENT_PATTERN, SAFE_SEGMENT_PATTERN, LOCATION_ALTERNATIVES_PATTERN, US_STATE_CODES } from "../../constants/sites/myworkday";
const US_STATE_NAMES = new Set(US_STATE_CODES.split(" ").map(stateCode => STATE_MAP[stateCode].toLowerCase()));
export function mayAskAboutWorkAuthorization(label) {
  return /\b(?:sponsor\w*|immigra\w*|citizen\w*|permanent residen\w*|employment eligib\w*|visas?|work(?:ing)? (?:permits?|authori[sz]\w*)|authori[sz]ed for employment|(?:authori[sz]ed|right|permitted|allowed|legally eligible|entitled)\s+to\s+work)\b/i.test(label);
}
const jobCountryCache = new Map();
function isSafeJobPathSegment(segment) {
  try {
    const decodedSegment = decodeURIComponent(segment);
    return decodedSegment && decodedSegment !== "." && decodedSegment !== ".." && !/[/\\%?#\u0000-\u001f\u007f]/.test(decodedSegment);
  } catch {
    return false;
  }
}
export function getWorkdayJobPostingEndpoint(pageUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(pageUrl);
  } catch {
    return;
  }
  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || parsedUrl.port || parsedUrl.pathname.length > 2048) return;
  const pathSegments = parsedUrl.pathname.slice(1).replace(/\/$/, "").split("/");
  if (pathSegments[1] !== "job" && LOCALE_SEGMENT_PATTERN.test(pathSegments[0] ?? "")) pathSegments.shift();
  let tenant = WORKDAY_JOBS_HOST_PATTERN.exec(parsedUrl.hostname)?.[1];
  if (!tenant && WORKDAY_SITE_HOST_PATTERN.test(parsedUrl.hostname) && pathSegments[0] === "recruiting") {
    pathSegments.shift();
    tenant = pathSegments.shift();
  }
  const [siteName, jobSegment, ...jobPathRest] = pathSegments;
  if (!tenant || !SAFE_SEGMENT_PATTERN.test(tenant) || !siteName || !SAFE_SEGMENT_PATTERN.test(siteName) || jobSegment !== "job") return;
  const applyIndex = jobPathRest.indexOf("apply");
  const jobPathSegments = applyIndex < 0 ? jobPathRest : jobPathRest.slice(0, applyIndex);
  if (!(jobPathSegments.length < 1) && !(jobPathSegments.length > 2) && jobPathSegments.every(isSafeJobPathSegment)) return `${parsedUrl.origin}/wday/cxs/${tenant}/${siteName}/job/${jobPathSegments.join("/")}`;
}
const COUNTRY_CODE_BY_NAME = new Map([["uk", "GB"], ["great britain", "GB"], ["usa", "US"], ["united states of america", "US"]]);
for (const {
  code,
  label,
  value
} of COUNTRY_OPTIONS) if (/^[a-z]{2}$/.test(code)) for (const alias of [code, label, value]) COUNTRY_CODE_BY_NAME.set(alias.toLowerCase(), code.toUpperCase());
function asPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
}
function getCountryCodes(countryValue) {
  const countryObject = asPlainObject(countryValue);
  const candidates = countryObject ? [countryObject.alpha2Code, countryObject.descriptor] : [countryValue];
  return candidates.flatMap(candidate => {
    if (typeof candidate !== "string") return [];
    const countryCode = COUNTRY_CODE_BY_NAME.get(candidate.trim().toLowerCase());
    return countryCode ? [countryCode] : [];
  });
}
function isGlobalLocation(location) {
  return typeof location === "string" && (/\b(?:anywhere|worldwide|global(?:ly)?|internationally)\b/i.test(location) || /^(?:(?:100%|fully)\s+)?virtual$/i.test(location.trim()));
}
function getLocationCountryCodes(location, primaryCountryCode) {
  if (LOCATION_ALTERNATIVES_PATTERN.test(location)) return [];
  const locationParts = location.split(",").map(part => part.trim().toLowerCase());
  const firstPart = locationParts[0];
  const lastPart = locationParts.at(-1);
  const candidateParts = locationParts.length === 2 && /^[a-z]{2}$/i.test(lastPart ?? "") ? [lastPart] : [firstPart, lastPart];
  const countryCodes = candidateParts.flatMap(candidatePart => !candidatePart || candidatePart === "georgia" || candidatePart === "congo" || /^[a-z]{2}$/.test(candidatePart) && candidatePart !== "us" && candidatePart !== "uk" ? [] : getCountryCodes(candidatePart));
  if (primaryCountryCode === "US" && locationParts.length === 2 && firstPart && lastPart && US_STATE_NAMES.has(lastPart)) countryCodes.push("US");
  return countryCodes;
}
export function readWorkdayJobCountry(jobPostingResponse) {
  const jobPostingInfo = asPlainObject(asPlainObject(jobPostingResponse)?.jobPostingInfo);
  if (!jobPostingInfo) return;
  const location = typeof jobPostingInfo.location === "string" ? jobPostingInfo.location : "";
  const requisitionLocation = asPlainObject(jobPostingInfo.jobRequisitionLocation);
  if (isGlobalLocation(location) || isGlobalLocation(requisitionLocation?.descriptor)) return;
  const additionalLocations = jobPostingInfo.additionalLocations ?? [];
  const locationSegments = location.split(LOCATION_ALTERNATIVES_PATTERN);
  if (!Array.isArray(additionalLocations) || locationSegments.length > 1 + additionalLocations.length) return;
  const primaryCountryCodes = new Set([...getCountryCodes(jobPostingInfo.country), ...getCountryCodes(requisitionLocation?.country)]);
  if (primaryCountryCodes.size > 1) return;
  const [primaryCountryCode] = primaryCountryCodes;
  if (!primaryCountryCode) return;
  const jobCountryCodes = new Set([primaryCountryCode]);
  for (const additionalLocation of additionalLocations) {
    const locationObject = asPlainObject(additionalLocation);
    const locationDescriptor = typeof additionalLocation === "string" ? additionalLocation : locationObject?.descriptor;
    if (isGlobalLocation(locationDescriptor)) return;
    const locationCountryCodes = new Set(typeof additionalLocation === "string" ? getLocationCountryCodes(additionalLocation, primaryCountryCode) : getCountryCodes(locationObject?.country));
    if (locationCountryCodes.size !== 1) return;
    const [locationCountryCode] = locationCountryCodes;
    jobCountryCodes.add(locationCountryCode);
  }
  return {
    jobCountryCodes: Array.from(jobCountryCodes).sort()
  };
}
async function fetchWorkdayJobCountry(endpoint, timeoutMs) {
  try {
    const response = await fetch(endpoint, {
      headers: {
        Accept: "application/json"
      },
      mode: "same-origin",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs)
    });
    return response.ok ? readWorkdayJobCountry(await response.json()) : undefined;
  } catch {
    return;
  }
}
export async function getWorkdayJobCountry(pageUrl) {
  const endpoint = getWorkdayJobPostingEndpoint(pageUrl);
  if (!endpoint) return;
  const now = Date.now();
  for (const [cacheKey, entry] of jobCountryCache) if (entry.expiresAt <= now) jobCountryCache.delete(cacheKey);
  const cachedEntry = jobCountryCache.get(endpoint);
  if (cachedEntry) return cachedEntry.result;
  const lookupTimeoutMs = workdayApi.jobCountryLookupTimeoutMs();
  const cacheMs = workdayApi.jobCountryCacheMs();
  const unavailableCooldownMs = workdayApi.jobCountryUnavailableCooldownMs();
  const cacheEntry = {
    expiresAt: now + lookupTimeoutMs + unavailableCooldownMs,
    result: fetchWorkdayJobCountry(endpoint, lookupTimeoutMs)
  };
  jobCountryCache.set(endpoint, cacheEntry);
  const result = await cacheEntry.result;
  cacheEntry.expiresAt = Date.now() + (result ? cacheMs : unavailableCooldownMs);
  return result;
}
