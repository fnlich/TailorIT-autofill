var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readGreenhousePageJobCountry",
    () => readGreenhousePageJobCountry
  ),
  parcelHelpers.export(exports, "getGreenhouseJobCountry", () => getGreenhouseJobCountry);
var _country = require("~constants/country");
let COUNTRY_CODE_BY_NAME = new Map([["usa", "US"], ["united states of america", "US"], ["uk", "GB"], ["great britain", "GB"]]);
for (let{ code: code, label: label, value: value }of _country.COUNTRY_OPTIONS)
  if (/^[a-z]{2}$/.test(code)) for (let alias of [code, label, value])
    COUNTRY_CODE_BY_NAME.set(alias.toLowerCase(), code.toUpperCase());
function asRecord(value) {
  return value && "object" == typeof value && !Array.isArray(value) ? value : undefined
}
function toArray(value) {
  return null == value ? [] : Array.isArray(value) ? value : [value]
}
function toCountryCode(name, allowAmbiguous = false) {
  if ("string" != typeof name) return;
  let normalizedName = name.trim().toLowerCase();
  if (/^(?:u\.s\.|u\.s|u\.s\.a\.|u\.k\.)$/.test(normalizedName) && (normalizedName = normalizedName.replaceAll(".", "")),
    !(!allowAmbiguous
      && ("georgia" === normalizedName
        || "congo" === normalizedName
        || /^[a-z]{2}$/.test(normalizedName) && "us" !== normalizedName && "uk" !== normalizedName)))
    return COUNTRY_CODE_BY_NAME.get(normalizedName)
}
function buildJobCountryResult(countryCodes) {
  let uniqueCodes = [...new Set(countryCodes)].sort();
  if (uniqueCodes.length) return { jobCountryCodes: uniqueCodes }
}
let WORLDWIDE_REGEXP = /\b(?:worldwide|anywhere|global(?:ly)?|internationally)\b/i;
function stripRemoteQualifier(locationText) {
  return locationText
    .trim()
    .replace(/^(?:fully )?remote\s*[,\u2013\u2014:-]\s*/i, "")
    .replace(
      /\s*[,\u2013\u2014:-]\s*(?:fully )?remote$/i,
      ""
    )
    .replace(
      /^(?:fully )?remote\s*\(([^()]+)\)$/i,
      "$1"
    )
    .replace(
      /\s*\((?:fully )?remote\)$/i,
      ""
    )
}
function parseLocationCountryCodes(locationText) {
  if (WORLDWIDE_REGEXP.test(locationText)) return [];
  let strippedLocation = stripRemoteQualifier(locationText),
    countryCode = toCountryCode(strippedLocation);
  if (countryCode) return [countryCode];
  let segments = strippedLocation.split(/[;|/\u2022\n]+|\s+(?:or|and|&)\s+/i),
    countryCodes = [];
  for (let segment of segments) {
    let partCodes = stripRemoteQualifier(segment).split(",").map(part => toCountryCode(part)),
      matchedCodes = partCodes.filter(code => !!code);
    if (matchedCodes.length === partCodes.length) countryCodes.push(...matchedCodes);
    else {
      if (!(1 === matchedCodes.length && partCodes.at(-1))) return [];
      countryCodes.push(matchedCodes[0])
    }
  }
  return countryCodes
}
function readJsonLdJobCountryCodes(doc) {
  let jobPostings = [...doc.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap(script => {
        try {
          let parsed = JSON.parse(script.textContent ?? "");
          return toArray(asRecord(parsed)?.["@graph"] ?? parsed)
        } catch {
          return []
        }
      })
      .map(asRecord)
      .filter(node => toArray(node?.["@type"]).includes("JobPosting")),
    [jobPosting] = jobPostings;
  if (1 !== jobPostings.length || !jobPosting) return [];
  if ("string" == typeof jobPosting.url)
    try {
      let postingUrl = new URL(jobPosting.url, doc.URL),
        pageUrl = new URL(doc.URL);
      if (postingUrl.origin !== pageUrl.origin || postingUrl.pathname !== pageUrl.pathname) return [];
      let postingJob = parseGreenhouseJobUrl(postingUrl.href),
        pageJob = parseGreenhouseJobUrl(pageUrl.href);
      if (postingJob?.jobId !== pageJob?.jobId || postingJob?.apiUrl !== pageJob?.apiUrl) return []
    } catch {
      return []
    }
  let locationRequirements = toArray(jobPosting.applicantLocationRequirements),
    countryCodes = locationRequirements.length
      ? locationRequirements.map(requirement => {
        let requirementRecord = asRecord(requirement);
        return toArray(requirementRecord?.["@type"]).includes("Country")
          ? toCountryCode(requirementRecord?.name, true)
          : undefined
      })
      : "TELECOMMUTE" === jobPosting.jobLocationType
        ? []
        : toArray(jobPosting.jobLocation)
          .map(jobLocation => {
            let addressCountry = asRecord(asRecord(jobLocation)?.address)?.addressCountry;
            return toCountryCode(asRecord(addressCountry)?.name ?? addressCountry, true)
          });
  return countryCodes.every(code => !!code) ? countryCodes : []
}
function readGreenhousePageJobCountry(doc, jobData) {
  let locationTexts = [...doc.querySelectorAll(".job__header .job__location, #header .location")].map(locationElement => locationElement.textContent ?? "");
  if (locationTexts.some(locationText => WORLDWIDE_REGEXP.test(locationText))) return;
  let jsonLdCountry = buildJobCountryResult(readJsonLdJobCountryCodes(doc)),
    locationCodeLists = locationTexts.map(parseLocationCountryCodes),
    headerCountry = locationCodeLists.every(codes => codes.length) ? buildJobCountryResult(locationCodeLists.flat()) : undefined;
  return jsonLdCountry && headerCountry && JSON.stringify(jsonLdCountry) !== JSON.stringify(headerCountry)
    ? readApiJobCountry(jobData)
    : jsonLdCountry ?? headerCountry ?? readApiJobCountry(jobData)
}
function readApiJobCountry(jobData) {
  let locationName = asRecord(asRecord(jobData)?.location)?.name;
  return "string" == typeof locationName ? buildJobCountryResult(parseLocationCountryCodes(locationName)) : undefined
}
function getSingleSearchParam(url, paramName) {
  let paramValues = url.searchParams.getAll(paramName);
  return 1 === paramValues.length ? paramValues[0] : undefined
}
function parseGreenhouseJobUrl(href) {
  try {
    let url = new URL(href);
    if ("https:" !== url.protocol
      || url.port
      || url.username
      || url.password
      || "job-boards.greenhouse.io" !== url.hostname && "boards.greenhouse.io" !== url.hostname)
      return;
    let pathMatch = url.pathname.match(/^\/([\w-]+)\/jobs\/(\d+)(?:\/apply)?\/?$/),
      isEmbedJobApp = /^\/embed\/job_app\/?$/.test(url.pathname),
      boardToken = pathMatch?.[1] ?? (isEmbedJobApp ? getSingleSearchParam(url, "for") : undefined),
      jobId = pathMatch?.[2] ?? (isEmbedJobApp ? getSingleSearchParam(url, "token") : undefined);
    if (!jobId || !/^\d+$/.test(jobId) || boardToken && !/^[\w-]+$/.test(boardToken)) return;
    return {
      jobId: jobId,
      apiUrl: boardToken ? `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs/${jobId}` : undefined
    }
  } catch {
    return
  }
}
async function getGreenhouseJobCountry(doc, fetchImpl = fetch) {
  let jobInfo = parseGreenhouseJobUrl(doc.URL);
  if (!jobInfo) return;
  let pageJobCountry = readGreenhousePageJobCountry(doc);
  if (pageJobCountry || !jobInfo.apiUrl) return pageJobCountry;
  try {
    let response = await fetchImpl(jobInfo.apiUrl, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(1e3)
    });
    if (!response.ok) return;
    let jobData = await response.json();
    if (String(asRecord(jobData)?.id) !== jobInfo.jobId || parseGreenhouseJobUrl(doc.URL)?.apiUrl !== jobInfo.apiUrl) return;
    return readGreenhousePageJobCountry(doc, jobData)
  } catch {
    return
  }
}
