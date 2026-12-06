var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractAshbyTenant", () => extractAshbyTenant),
  parcelHelpers.export(
    exports,
    "clearAshbyCanonicalSchoolCache",
    () => clearAshbyCanonicalSchoolCache
  ),
  parcelHelpers.export(
    exports,
    "resolveAshbyCanonicalSchool",
    () => resolveAshbyCanonicalSchool
  ),
  parcelHelpers.export(
    exports,
    "prefetchAshbySchoolCanonicalNames",
    () => prefetchAshbySchoolCanonicalNames
  );
var _rulesContract = require("~contents/sites/ashby/rules-contract");
function extractAshbyTenant(url = window.location.href) {
  try {
    let parsedUrl = new URL(url);
    if (!parsedUrl.hostname.endsWith((0, _rulesContract.canonicalSchool).domainSuffix())) return "";
    return parsedUrl.pathname.split("/").filter(Boolean)[0] ?? ""
  } catch {
    return ""
  }
}
let canonicalSchoolCache = new Map;
function clearAshbyCanonicalSchoolCache() {
  canonicalSchoolCache.clear()
}
async function searchCanonicalSchools(name, tenant) {
  if (!name || !tenant) return [];
  try {
    let operationName = (0, _rulesContract.canonicalSchool).operationName(),
      endpointUrl = new URL((0, _rulesContract.canonicalSchool).endpointPath(), window.location.origin);
    endpointUrl.searchParams.set((0, _rulesContract.canonicalSchool).opParam(), operationName);
    let response = await fetch(endpointUrl.toString(), {
      method: "POST",
      credentials: "include",
      headers: (0, _rulesContract.canonicalSchool).requestHeaders(),
      body: JSON.stringify({
        operationName: operationName,
        variables: { name: name, organizationHostedJobsPageName: tenant },
        query: (0, _rulesContract.canonicalSchool).query()
      })
    });
    if (!response.ok) return console.warn("[Ashby canonical-search] non-200", response.status),
      [];
    let payload = await response.json(),
      result = payload?.data?.result;
    return Array.isArray(result) ? result : []
  } catch (error) {
    return console.warn("[Ashby canonical-search] failed", error), []
  }
}
function normalizeSchoolName(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(
      (0, _rulesContract.canonicalSchool).stripPrefixPattern(),
      ""
    )
    .replace(
      /[^\p{L}\p{N}\s]+/gu,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function tokenizeSchoolName(value) {
  return normalizeSchoolName(value).split(" ").filter(Boolean)
}
function pickCanonicalSchool(candidates, schoolName) {
  if (0 === candidates.length) return null;
  let normalizedName = normalizeSchoolName(schoolName);
  if (!normalizedName) return null;
  let exactMatch = candidates.find(candidate => normalizeSchoolName(candidate.name) === normalizedName);
  if (exactMatch) return exactMatch;
  let tokens = tokenizeSchoolName(schoolName);
  if (0 === tokens.length) return null;
  if (1 === tokens.length) {
    let singleToken = tokens[0];
    return candidates.find(candidate => tokenizeSchoolName(candidate.name).includes(singleToken)) ?? null
  }
  let requiredMatches = Math.max(
    tokens.length - (0, _rulesContract.canonicalSchool).matchTokenSlack(),
    (0, _rulesContract.canonicalSchool).matchMinTokens()
  );
  return candidates.find(candidate => {
      let candidateTokens = tokenizeSchoolName(candidate.name),
        matchCount = 0;
      for (let token of candidateTokens)
        if (tokens.includes(token) && matchCount++,
          matchCount >= requiredMatches) return true;
      return false
    })
    ?? null
}
function resolveAshbyCanonicalSchool(schoolName, tenant = extractAshbyTenant()) {
  if (!schoolName || !tenant) return Promise.resolve(null);
  let trimmedName = String(schoolName).trim();
  if (!trimmedName) return Promise.resolve(null);
  let cacheKey = `${tenant}|${normalizeSchoolName(trimmedName)}`,
    cached = canonicalSchoolCache.get(cacheKey);
  if (cached) return cached;
  let pending = lookupCanonicalSchool(trimmedName, tenant);
  return canonicalSchoolCache.set(cacheKey, pending), pending
}
async function lookupCanonicalSchool(schoolName, tenant) {
  let candidates = await searchCanonicalSchools(schoolName, tenant),
    match = pickCanonicalSchool(candidates, schoolName);
  if (match) return match.name;
  if (candidates.length > 0) return null;
  let shortTokens = tokenizeSchoolName(schoolName).slice(
    0,
    (0, _rulesContract.canonicalSchool).round2MaxTokens()
  );
  if (shortTokens.length < (0, _rulesContract.canonicalSchool).round2MinTokens()) return null;
  let shortQuery = shortTokens.join(" ");
  if (shortQuery === normalizeSchoolName(schoolName)) return null;
  let retryCandidates = await searchCanonicalSchools(shortQuery, tenant);
  return pickCanonicalSchool(retryCandidates, schoolName)?.name ?? null
}
function prefetchAshbySchoolCanonicalNames(educationList, tenant = extractAshbyTenant()) {
  if (tenant && Array.isArray(educationList))
    for (let education of educationList) {
      if (!education || "object" != typeof education) continue;
      let schoolName = getEducationSchoolName(education);
      schoolName && resolveAshbyCanonicalSchool(schoolName, tenant).catch(() => null)
    }
}
function firstNonEmptyString(value) {
  if ("string" == typeof value && value.trim()) return value.trim();
  if (Array.isArray(value)) for (let item of value) {
    let found = firstNonEmptyString(item);
    if (found) return found
  }
  return ""
}
function getEducationSchoolName(education) {
  for (let candidate of [education.rawSchool, education["School original answer"], education.School, education.school]) {
    let schoolName = firstNonEmptyString(candidate);
    if (schoolName) return schoolName
  }
  return ""
}
