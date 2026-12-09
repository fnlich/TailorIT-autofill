import { COUNTRY_OPTIONS } from "../../constants/country";
import { WORLDWIDE_REGEXP } from "../../constants/sites/greenhouse";
const COUNTRY_CODE_BY_NAME = new Map([["usa", "US"], ["united states of america", "US"], ["uk", "GB"], ["great britain", "GB"]]);
for (const {
  code,
  label,
  value
} of COUNTRY_OPTIONS) if (/^[a-z]{2}$/.test(code)) for (const alias of [code, label, value]) COUNTRY_CODE_BY_NAME.set(alias.toLowerCase(), code.toUpperCase());
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
}
function toArray(value) {
  return value == null ? [] : Array.isArray(value) ? value : [value];
}
function toCountryCode(name, allowAmbiguous = false) {
  if (typeof name !== "string") return;
  let normalizedName = name.trim().toLowerCase();
  if (/^(?:u\.s\.|u\.s|u\.s\.a\.|u\.k\.)$/.test(normalizedName)) normalizedName = normalizedName.replaceAll(".", "");
  if (!(!allowAmbiguous && (normalizedName === "georgia" || normalizedName === "congo" || /^[a-z]{2}$/.test(normalizedName) && normalizedName !== "us" && normalizedName !== "uk"))) return COUNTRY_CODE_BY_NAME.get(normalizedName);
}
function buildJobCountryResult(countryCodes) {
  const uniqueCodes = [...new Set(countryCodes)].sort();
  if (uniqueCodes.length) return {
    jobCountryCodes: uniqueCodes
  };
}
function stripRemoteQualifier(locationText) {
  return locationText.trim().replace(/^(?:fully )?remote\s*[,\u2013\u2014:-]\s*/i, "").replace(/\s*[,\u2013\u2014:-]\s*(?:fully )?remote$/i, "").replace(/^(?:fully )?remote\s*\(([^()]+)\)$/i, "$1").replace(/\s*\((?:fully )?remote\)$/i, "");
}
function parseLocationCountryCodes(locationText) {
  if (WORLDWIDE_REGEXP.test(locationText)) return [];
  const strippedLocation = stripRemoteQualifier(locationText);
  const countryCode = toCountryCode(strippedLocation);
  if (countryCode) return [countryCode];
  const segments = strippedLocation.split(/[;|/\u2022\n]+|\s+(?:or|and|&)\s+/i);
  const countryCodes = [];
  for (const segment of segments) {
    const partCodes = stripRemoteQualifier(segment).split(",").map(part => toCountryCode(part));
    const matchedCodes = partCodes.filter(code => !!code);
    if (matchedCodes.length === partCodes.length) countryCodes.push(...matchedCodes);else {
      if (!(matchedCodes.length === 1 && partCodes.at(-1))) return [];
      countryCodes.push(matchedCodes[0]);
    }
  }
  return countryCodes;
}
function readJsonLdJobCountryCodes(doc) {
  const jobPostings = [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(script => {
    try {
      const parsed = JSON.parse(script.textContent ?? "");
      return toArray(asRecord(parsed)?.["@graph"] ?? parsed);
    } catch {
      return [];
    }
  }).map(asRecord).filter(node => toArray(node?.["@type"]).includes("JobPosting"));
  const [jobPosting] = jobPostings;
  if (jobPostings.length !== 1 || !jobPosting) return [];
  if (typeof jobPosting.url === "string") try {
    const postingUrl = new URL(jobPosting.url, doc.URL);
    const pageUrl = new URL(doc.URL);
    if (postingUrl.origin !== pageUrl.origin || postingUrl.pathname !== pageUrl.pathname) return [];
    const postingJob = parseGreenhouseJobUrl(postingUrl.href);
    const pageJob = parseGreenhouseJobUrl(pageUrl.href);
    if (postingJob?.jobId !== pageJob?.jobId || postingJob?.apiUrl !== pageJob?.apiUrl) return [];
  } catch {
    return [];
  }
  const locationRequirements = toArray(jobPosting.applicantLocationRequirements);
  const countryCodes = locationRequirements.length ? locationRequirements.map(requirement => {
    const requirementRecord = asRecord(requirement);
    return toArray(requirementRecord?.["@type"]).includes("Country") ? toCountryCode(requirementRecord?.name, true) : undefined;
  }) : jobPosting.jobLocationType === "TELECOMMUTE" ? [] : toArray(jobPosting.jobLocation).map(jobLocation => {
    const addressCountry = asRecord(asRecord(jobLocation)?.address)?.addressCountry;
    return toCountryCode(asRecord(addressCountry)?.name ?? addressCountry, true);
  });
  return countryCodes.every(code => !!code) ? countryCodes : [];
}
export function readGreenhousePageJobCountry(doc, jobData?) {
  const locationTexts = [...doc.querySelectorAll(".job__header .job__location, #header .location")].map(locationElement => locationElement.textContent ?? "");
  if (locationTexts.some(locationText => WORLDWIDE_REGEXP.test(locationText))) return;
  const jsonLdCountry = buildJobCountryResult(readJsonLdJobCountryCodes(doc));
  const locationCodeLists = locationTexts.map(parseLocationCountryCodes);
  const headerCountry = locationCodeLists.every(codes => codes.length) ? buildJobCountryResult(locationCodeLists.flat()) : undefined;
  return jsonLdCountry && headerCountry && JSON.stringify(jsonLdCountry) !== JSON.stringify(headerCountry) ? readApiJobCountry(jobData) : jsonLdCountry ?? headerCountry ?? readApiJobCountry(jobData);
}
function readApiJobCountry(jobData) {
  const locationName = asRecord(asRecord(jobData)?.location)?.name;
  return typeof locationName === "string" ? buildJobCountryResult(parseLocationCountryCodes(locationName)) : undefined;
}
function getSingleSearchParam(url, paramName) {
  const paramValues = url.searchParams.getAll(paramName);
  return paramValues.length === 1 ? paramValues[0] : undefined;
}
function parseGreenhouseJobUrl(href) {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hostname !== "job-boards.greenhouse.io" && url.hostname !== "boards.greenhouse.io") return;
    const pathMatch = url.pathname.match(/^\/([\w-]+)\/jobs\/(\d+)(?:\/apply)?\/?$/);
    const isEmbedJobApp = /^\/embed\/job_app\/?$/.test(url.pathname);
    const boardToken = pathMatch?.[1] ?? (isEmbedJobApp ? getSingleSearchParam(url, "for") : undefined);
    const jobId = pathMatch?.[2] ?? (isEmbedJobApp ? getSingleSearchParam(url, "token") : undefined);
    if (!jobId || !/^\d+$/.test(jobId) || boardToken && !/^[\w-]+$/.test(boardToken)) return;
    return {
      jobId,
      apiUrl: boardToken ? `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs/${jobId}` : undefined
    };
  } catch {
    return;
  }
}
export async function getGreenhouseJobCountry(doc, fetchImpl = fetch) {
  const jobInfo = parseGreenhouseJobUrl(doc.URL);
  if (!jobInfo) return;
  const pageJobCountry = readGreenhousePageJobCountry(doc);
  if (pageJobCountry || !jobInfo.apiUrl) return pageJobCountry;
  try {
    const response = await fetchImpl(jobInfo.apiUrl, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(1000)
    });
    if (!response.ok) return;
    const jobData = await response.json();
    if (String(asRecord(jobData)?.id) !== jobInfo.jobId || parseGreenhouseJobUrl(doc.URL)?.apiUrl !== jobInfo.apiUrl) return;
    return readGreenhousePageJobCountry(doc, jobData);
  } catch {
    return;
  }
}
