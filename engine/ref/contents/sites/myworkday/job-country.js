var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "mayAskAboutWorkAuthorization",
    () => mayAskAboutWorkAuthorization
  ),
  parcelHelpers.export(
    exports,
    "getWorkdayJobPostingEndpoint",
    () => getWorkdayJobPostingEndpoint
  ),
  parcelHelpers.export(exports, "readWorkdayJobCountry", () => readWorkdayJobCountry),
  parcelHelpers.export(exports, "getWorkdayJobCountry", () => getWorkdayJobCountry);
var _constants = require("~constants"),
  _country = require("~constants/country"),
  _rulesContract = require("./rules-contract");
let WORKDAY_JOBS_HOST_PATTERN = /^([a-z0-9-]+)\.wd\d+\.myworkdayjobs(?:-impl)?\.com$/i,
  WORKDAY_SITE_HOST_PATTERN = /^wd\d+\.myworkdaysite\.com$/i,
  LOCALE_SEGMENT_PATTERN = /^[a-z]{2,3}(?:-[a-z]{2,8})+$/i,
  SAFE_SEGMENT_PATTERN = /^[a-z0-9_-]+$/i,
  LOCATION_ALTERNATIVES_PATTERN = /\s+or\s+|[;|]/i,
  US_STATE_CODES = "AL AK AZ AR CA CO CT DE DC FL HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY",
  US_STATE_NAMES = new Set(US_STATE_CODES.split(" ").map(stateCode => (0, _constants.STATE_MAP)[stateCode].toLowerCase()));
function mayAskAboutWorkAuthorization(label) {
  return /\b(?:sponsor\w*|immigra\w*|citizen\w*|permanent residen\w*|employment eligib\w*|visas?|work(?:ing)? (?:permits?|authori[sz]\w*)|authori[sz]ed for employment|(?:authori[sz]ed|right|permitted|allowed|legally eligible|entitled)\s+to\s+work)\b/i.test(label)
}
let jobCountryCache = new Map;
function isSafeJobPathSegment(segment) {
  try {
    let decodedSegment = decodeURIComponent(segment);
    return decodedSegment
      && "." !== decodedSegment
      && ".." !== decodedSegment
      && !/[/\\%?#\u0000-\u001f\u007f]/.test(decodedSegment)
  } catch {
    return false
  }
}
function getWorkdayJobPostingEndpoint(pageUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(pageUrl)
  } catch {
    return
  }
  if ("https:" !== parsedUrl.protocol
    || parsedUrl.username
    || parsedUrl.password
    || parsedUrl.port
    || parsedUrl.pathname.length > 2048) return;
  let pathSegments = parsedUrl.pathname.slice(1).replace(/\/$/, "").split("/");
  "job" !== pathSegments[1] && LOCALE_SEGMENT_PATTERN.test(pathSegments[0] ?? "") && pathSegments.shift();
  let tenant = WORKDAY_JOBS_HOST_PATTERN.exec(parsedUrl.hostname)?.[1];
  !tenant
    && WORKDAY_SITE_HOST_PATTERN.test(parsedUrl.hostname)
    && "recruiting" === pathSegments[0]
    && (pathSegments.shift(), tenant = pathSegments.shift());
  let[siteName, jobSegment, ...jobPathRest] = pathSegments;
  if (!tenant
    || !SAFE_SEGMENT_PATTERN.test(tenant)
    || !siteName
    || !SAFE_SEGMENT_PATTERN.test(siteName)
    || "job" !== jobSegment) return;
  let applyIndex = jobPathRest.indexOf("apply"),
    jobPathSegments = applyIndex < 0 ? jobPathRest : jobPathRest.slice(0, applyIndex);
  if (!(jobPathSegments.length < 1) && !(jobPathSegments.length > 2) && jobPathSegments.every(isSafeJobPathSegment))
    return`${parsedUrl.origin}/wday/cxs/${tenant}/${siteName}/job/${jobPathSegments.join("/")}`
}
let COUNTRY_CODE_BY_NAME = new Map([["uk", "GB"], ["great britain", "GB"], ["usa", "US"], ["united states of america", "US"]]);
for (let{ code: code, label: label, value: value }of _country.COUNTRY_OPTIONS)
  if (/^[a-z]{2}$/.test(code)) for (let alias of [code, label, value])
    COUNTRY_CODE_BY_NAME.set(alias.toLowerCase(), code.toUpperCase());
function asPlainObject(value) {
  return value && "object" == typeof value && !Array.isArray(value) ? value : undefined
}
function getCountryCodes(countryValue) {
  let countryObject = asPlainObject(countryValue),
    candidates = countryObject ? [countryObject.alpha2Code, countryObject.descriptor] : [countryValue];
  return candidates.flatMap(candidate => {
    if ("string" != typeof candidate) return [];
    let countryCode = COUNTRY_CODE_BY_NAME.get(candidate.trim().toLowerCase());
    return countryCode ? [countryCode] : []
  })
}
function isGlobalLocation(location) {
  return "string" == typeof location
    && (/\b(?:anywhere|worldwide|global(?:ly)?|internationally)\b/i.test(location)
      || /^(?:(?:100%|fully)\s+)?virtual$/i.test(location.trim()))
}
function getLocationCountryCodes(location, primaryCountryCode) {
  if (LOCATION_ALTERNATIVES_PATTERN.test(location)) return [];
  let locationParts = location.split(",").map(part => part.trim().toLowerCase()),
    firstPart = locationParts[0],
    lastPart = locationParts.at(-1),
    candidateParts = 2 === locationParts.length && /^[a-z]{2}$/i.test(lastPart ?? "") ? [lastPart] : [firstPart, lastPart],
    countryCodes = candidateParts.flatMap(candidatePart => !candidatePart
      || "georgia" === candidatePart
      || "congo" === candidatePart
      || /^[a-z]{2}$/.test(candidatePart) && "us" !== candidatePart && "uk" !== candidatePart
      ? []
      : getCountryCodes(candidatePart));
  return "US" === primaryCountryCode
    && 2 === locationParts.length
    && firstPart
    && lastPart
    && US_STATE_NAMES.has(lastPart)
    && countryCodes.push("US"),
    countryCodes
}
function readWorkdayJobCountry(jobPostingResponse) {
  let jobPostingInfo = asPlainObject(asPlainObject(jobPostingResponse)?.jobPostingInfo);
  if (!jobPostingInfo) return;
  let location = "string" == typeof jobPostingInfo.location ? jobPostingInfo.location : "",
    requisitionLocation = asPlainObject(jobPostingInfo.jobRequisitionLocation);
  if (isGlobalLocation(location) || isGlobalLocation(requisitionLocation?.descriptor)) return;
  let additionalLocations = jobPostingInfo.additionalLocations ?? [],
    locationSegments = location.split(LOCATION_ALTERNATIVES_PATTERN);
  if (!Array.isArray(additionalLocations) || locationSegments.length > 1 + additionalLocations.length) return;
  let primaryCountryCodes = new Set([...getCountryCodes(jobPostingInfo.country), ...getCountryCodes(requisitionLocation?.country)]);
  if (primaryCountryCodes.size > 1) return;
  let[primaryCountryCode] = primaryCountryCodes;
  if (!primaryCountryCode) return;
  let jobCountryCodes = new Set([primaryCountryCode]);
  for (let additionalLocation of additionalLocations) {
    let locationObject = asPlainObject(additionalLocation),
      locationDescriptor = "string" == typeof additionalLocation ? additionalLocation : locationObject?.descriptor;
    if (isGlobalLocation(locationDescriptor)) return;
    let locationCountryCodes = new Set("string" == typeof additionalLocation
      ? getLocationCountryCodes(additionalLocation, primaryCountryCode)
      : getCountryCodes(locationObject?.country));
    if (1 !== locationCountryCodes.size) return;
    let[locationCountryCode] = locationCountryCodes;
    jobCountryCodes.add(locationCountryCode)
  }
  return { jobCountryCodes: Array.from(jobCountryCodes).sort() }
}
async function fetchWorkdayJobCountry(endpoint, timeoutMs) {
  try {
    let response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      mode: "same-origin",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs)
    });
    return response.ok ? readWorkdayJobCountry(await response.json()) : undefined
  } catch {
    return
  }
}
async function getWorkdayJobCountry(pageUrl) {
  let endpoint = getWorkdayJobPostingEndpoint(pageUrl);
  if (!endpoint) return;
  let now = Date.now();
  for (let[cacheKey, entry]of jobCountryCache)
    entry.expiresAt <= now && jobCountryCache.delete(cacheKey);
  let cachedEntry = jobCountryCache.get(endpoint);
  if (cachedEntry) return cachedEntry.result;
  let lookupTimeoutMs = (0, _rulesContract.workdayApi).jobCountryLookupTimeoutMs(),
    cacheMs = (0, _rulesContract.workdayApi).jobCountryCacheMs(),
    unavailableCooldownMs = (0, _rulesContract.workdayApi).jobCountryUnavailableCooldownMs(),
    cacheEntry = {
      expiresAt: now + lookupTimeoutMs + unavailableCooldownMs,
      result: fetchWorkdayJobCountry(endpoint, lookupTimeoutMs)
    };
  jobCountryCache.set(endpoint, cacheEntry);
  let result = await cacheEntry.result;
  return cacheEntry.expiresAt = Date.now() + (result ? cacheMs : unavailableCooldownMs),
    result
}
