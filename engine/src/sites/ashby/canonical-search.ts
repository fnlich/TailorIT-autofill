import { canonicalSchool } from "./rules-contract";
export function extractAshbyTenant(url = window.location.href) {
  try {
    const parsedUrl = new URL(url);
    if (!parsedUrl.hostname.endsWith(canonicalSchool.domainSuffix())) return "";
    return parsedUrl.pathname.split("/").filter(Boolean)[0] ?? "";
  } catch {
    return "";
  }
}
const canonicalSchoolCache = new Map();
export function clearAshbyCanonicalSchoolCache() {
  canonicalSchoolCache.clear();
}
async function searchCanonicalSchools(name, tenant) {
  if (!name || !tenant) return [];
  try {
    const operationName = canonicalSchool.operationName();
    const endpointUrl = new URL(canonicalSchool.endpointPath(), window.location.origin);
    endpointUrl.searchParams.set(canonicalSchool.opParam(), operationName);
    const response = await fetch(endpointUrl.toString(), {
      method: "POST",
      credentials: "include",
      headers: canonicalSchool.requestHeaders(),
      body: JSON.stringify({
        operationName,
        variables: {
          name,
          organizationHostedJobsPageName: tenant
        },
        query: canonicalSchool.query()
      })
    });
    if (!response.ok) {
      console.warn("[Ashby canonical-search] non-200", response.status);
      return [];
    }
    const payload = await response.json();
    const result = payload?.data?.result;
    return Array.isArray(result) ? result : [];
  } catch (error) {
    console.warn("[Ashby canonical-search] failed", error);
    return [];
  }
}
function normalizeSchoolName(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase().replace(canonicalSchool.stripPrefixPattern(), "").replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim();
}
function tokenizeSchoolName(value) {
  return normalizeSchoolName(value).split(" ").filter(Boolean);
}
function pickCanonicalSchool(candidates, schoolName) {
  if (candidates.length === 0) return null;
  const normalizedName = normalizeSchoolName(schoolName);
  if (!normalizedName) return null;
  const exactMatch = candidates.find(candidate => normalizeSchoolName(candidate.name) === normalizedName);
  if (exactMatch) return exactMatch;
  const tokens = tokenizeSchoolName(schoolName);
  if (tokens.length === 0) return null;
  if (tokens.length === 1) {
    const singleToken = tokens[0];
    return candidates.find(candidate => tokenizeSchoolName(candidate.name).includes(singleToken)) ?? null;
  }
  const requiredMatches = Math.max(tokens.length - canonicalSchool.matchTokenSlack(), canonicalSchool.matchMinTokens());
  return candidates.find(candidate => {
    const candidateTokens = tokenizeSchoolName(candidate.name);
    let matchCount = 0;
    for (const token of candidateTokens) {
      if (tokens.includes(token)) matchCount++;
      if (matchCount >= requiredMatches) return true;
    }
    return false;
  }) ?? null;
}
export function resolveAshbyCanonicalSchool(schoolName, tenant = extractAshbyTenant()) {
  if (!schoolName || !tenant) return Promise.resolve(null);
  const trimmedName = String(schoolName).trim();
  if (!trimmedName) return Promise.resolve(null);
  const cacheKey = `${tenant}|${normalizeSchoolName(trimmedName)}`;
  const cached = canonicalSchoolCache.get(cacheKey);
  if (cached) return cached;
  const pending = lookupCanonicalSchool(trimmedName, tenant);
  canonicalSchoolCache.set(cacheKey, pending);
  return pending;
}
async function lookupCanonicalSchool(schoolName, tenant) {
  const candidates = await searchCanonicalSchools(schoolName, tenant);
  const match = pickCanonicalSchool(candidates, schoolName);
  if (match) return match.name;
  if (candidates.length > 0) return null;
  const shortTokens = tokenizeSchoolName(schoolName).slice(0, canonicalSchool.round2MaxTokens());
  if (shortTokens.length < canonicalSchool.round2MinTokens()) return null;
  const shortQuery = shortTokens.join(" ");
  if (shortQuery === normalizeSchoolName(schoolName)) return null;
  const retryCandidates = await searchCanonicalSchools(shortQuery, tenant);
  return pickCanonicalSchool(retryCandidates, schoolName)?.name ?? null;
}
export function prefetchAshbySchoolCanonicalNames(educationList, tenant = extractAshbyTenant()) {
  if (tenant && Array.isArray(educationList)) for (const education of educationList) {
    if (!education || typeof education !== "object") continue;
    const schoolName = getEducationSchoolName(education);
    if (schoolName) resolveAshbyCanonicalSchool(schoolName, tenant).catch(() => null);
  }
}
function firstNonEmptyString(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) for (const item of value) {
    const found = firstNonEmptyString(item);
    if (found) return found;
  }
  return "";
}
function getEducationSchoolName(education) {
  for (const candidate of [education.rawSchool, education["School original answer"], education.School, education.school]) {
    const schoolName = firstNonEmptyString(candidate);
    if (schoolName) return schoolName;
  }
  return "";
}
