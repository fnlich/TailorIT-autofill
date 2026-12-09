import { TAILOR_RESUME_ID_PREFIX } from "../constants/tailorit-web";
import { matchesAnyDomain, isDomainMatch } from "../core/utils";
import { resolveWorkdayJobId } from "../core/workday-job-id";
import { getInventoryMatchSourceByUrl } from "./ats-detection";
import { JOB_ID_PARAM } from "../constants/core";
import { RESUME_ID_QUERY_KEY, EXCLUDED_DOMAINS, RELATED_DOMAIN_GROUPS, TRUSTED_REFERRER_RULES, NESTED_URL_PARAM_RULES, NESTED_URL_PARAM_KEYS, ISOLVED_INITIAL_APPLY_PATH_PATTERN, CATSONE_JOB_PATH_PATTERN } from "../constants/utils";
export { JOB_ID_PARAM as JOB_ID_QUERY_KEY };
export function extractJobIdFromUrl(url) {
  if (!url) return null;
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.searchParams.getAll(JOB_ID_PARAM).length > 1) return null;
    const jobId = parsedUrl.searchParams.get(JOB_ID_PARAM);
    return jobId?.trim() || resolveWorkdayJobId(parsedUrl);
  } catch {
    return null;
  }
}
export function isIsolvedInitialApplyPath(pathname) {
  return ISOLVED_INITIAL_APPLY_PATH_PATTERN.test(pathname);
}
function isIsolvedHireUrl(url) {
  return url.protocol === "https:" && /(^|\.)isolvedhire\.com$/.test(url.hostname) && !url.port && !url.username && !url.password && !url.hash;
}
function getConsistentJobIdParam(referrerUrl, currentUrl) {
  const referrerJobIds = referrerUrl.searchParams.getAll(JOB_ID_PARAM);
  const jobId = referrerJobIds[0];
  const currentJobIds = currentUrl.searchParams.getAll(JOB_ID_PARAM);
  return referrerJobIds.length !== 1 || !jobId || jobId.length > 4096 || /\s|[\u0000-\u001f\u007f]/u.test(jobId) || currentJobIds.length > 1 || currentJobIds.length === 1 && currentJobIds[0] !== jobId ? null : jobId;
}
export function extractIsolvedJobIdFromApplyReferrer(referrer, currentHref) {
  if (!referrer) return null;
  try {
    const referrerUrl = new URL(referrer);
    const currentUrl = new URL(currentHref);
    if (!isIsolvedHireUrl(referrerUrl) || !isIsolvedHireUrl(currentUrl) || referrerUrl.origin !== currentUrl.origin) return null;
    const referrerJobNumber = referrerUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/?$/)?.[1];
    const applyJobNumber = currentUrl.pathname.match(ISOLVED_INITIAL_APPLY_PATH_PATTERN)?.[1];
    if (!referrerJobNumber || applyJobNumber !== referrerJobNumber) return null;
    return getConsistentJobIdParam(referrerUrl, currentUrl);
  } catch {
    return null;
  }
}
export function extractIsolvedJobIdFromReceiptReferrer(referrer, currentHref) {
  if (!referrer) return null;
  try {
    const referrerUrl = new URL(referrer);
    const currentUrl = new URL(currentHref);
    if (!isIsolvedHireUrl(referrerUrl) || !isIsolvedHireUrl(currentUrl) || referrerUrl.origin !== currentUrl.origin || currentUrl.pathname !== "/apply/thanks.php") return null;
    const referrerJobNumber = referrerUrl.pathname.match(/^\/apply\/([1-9]\d*)-\d+\.php$/)?.[1];
    const origJobAppValues = currentUrl.searchParams.getAll("orig_job_app");
    const origJobAppMatch = origJobAppValues.length === 1 ? origJobAppValues[0].match(/^([1-9]\d*)-([1-9]\d*)$/) : null;
    if (!referrerJobNumber || origJobAppMatch?.[1] !== referrerJobNumber) return null;
    return getConsistentJobIdParam(referrerUrl, currentUrl);
  } catch {
    return null;
  }
}
export function setJobIdInUrl(url, jobId) {
  const parsedUrl = new URL(url);
  parsedUrl.searchParams.set(JOB_ID_PARAM, jobId);
  return parsedUrl.toString();
}
export function resolveTailorSourceResumeId({
  disableUploadResume,
  lastUsedResume,
  resumeCollection
}) {
  if (disableUploadResume || !lastUsedResume || lastUsedResume.startsWith(TAILOR_RESUME_ID_PREFIX)) return;
  const matchedResume = resumeCollection.find(resume => resume.resumeId === lastUsedResume);
  const resumeId = matchedResume?.resumeId?.trim();
  if (!(!resumeId || matchedResume?.primary)) return resumeId;
}
export function buildTailoritTailorUrl(baseUrl, jobId, options: Record<string, any> = {}) {
  const tailorUrl = new URL(`/jobs/info/${jobId}`, baseUrl);
  const resumeId = options.resumeId?.trim();
  tailorUrl.searchParams.set("plugin_tailor", "1");
  if (resumeId) tailorUrl.searchParams.set(RESUME_ID_QUERY_KEY, resumeId);
  return setJobIdInUrl(tailorUrl.toString(), jobId);
}
function isExcludedDomain(hostname) {
  return matchesAnyDomain(hostname.toLowerCase(), EXCLUDED_DOMAINS);
}
function areRelatedDomains(hostA, hostB) {
  return RELATED_DOMAIN_GROUPS.some(domainGroup => matchesAnyDomain(hostA, domainGroup) && matchesAnyDomain(hostB, domainGroup));
}
function isTrustedTargetHost(targetHostname, currentHostname, targetUrl) {
  const normalizedTarget = targetHostname.toLowerCase();
  const normalizedCurrent = currentHostname.toLowerCase();
  return isDomainMatch(normalizedTarget, normalizedCurrent) || isDomainMatch(normalizedCurrent, normalizedTarget) || areRelatedDomains(normalizedTarget, normalizedCurrent) || getInventoryMatchSourceByUrl(targetUrl) !== null;
}
function isSameOrRelatedHost(targetHostname, currentHostname) {
  const normalizedTarget = targetHostname.toLowerCase();
  const normalizedCurrent = currentHostname.toLowerCase();
  return isDomainMatch(normalizedTarget, normalizedCurrent) || isDomainMatch(normalizedCurrent, normalizedTarget) || areRelatedDomains(normalizedTarget, normalizedCurrent);
}
export function safeSetJobIdInUrl(url, jobId, currentHostname) {
  let parsedUrl;
  if (!jobId || !url || url.startsWith("#")) return null;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }
  return !["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.searchParams.has(JOB_ID_PARAM) || isExcludedDomain(parsedUrl.hostname) || !isTrustedTargetHost(parsedUrl.hostname, currentHostname, parsedUrl.href) ? null : (parsedUrl.searchParams.set(JOB_ID_PARAM, jobId), parsedUrl.toString());
}
export function extractTrustedJobIdFromReferrer(referrer, currentHostname, currentPathname = "") {
  let referrerUrl;
  if (!matchesTrustedReferrerRule(currentHostname, currentPathname) || !referrer) return null;
  try {
    referrerUrl = new URL(referrer);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(referrerUrl.protocol) || isExcludedDomain(referrerUrl.hostname) || !isTrustedTargetHost(referrerUrl.hostname, currentHostname, referrerUrl.href)) return null;
  if (isDomainMatch(referrerUrl.hostname, "catsone.com") && isDomainMatch(currentHostname, "catsone.com")) {
    const referrerPathMatch = referrerUrl.pathname.match(CATSONE_JOB_PATH_PATTERN);
    const currentPathMatch = currentPathname.match(CATSONE_JOB_PATH_PATTERN);
    if (referrerPathMatch && currentPathMatch && (referrerUrl.hostname.toLowerCase() !== currentHostname.toLowerCase() || referrerPathMatch[1] !== currentPathMatch[1] || referrerPathMatch[2] !== currentPathMatch[2])) return null;
  }
  const jobId = referrerUrl.searchParams.get(JOB_ID_PARAM);
  return jobId?.trim() || null;
}
export function extractTrustedJobIdFromNestedUrlParams(pageUrl, currentHostname, currentPathname = "") {
  let parsedPageUrl;
  if (!findDomainRule(NESTED_URL_PARAM_RULES, currentHostname, currentPathname) || !pageUrl) return null;
  try {
    parsedPageUrl = new URL(pageUrl);
  } catch {
    return null;
  }
  for (const paramKey of NESTED_URL_PARAM_KEYS) for (const nestedUrlValue of parsedPageUrl.searchParams.getAll(paramKey)) {
    let nestedUrl;
    if (!nestedUrlValue) continue;
    try {
      nestedUrl = new URL(nestedUrlValue, parsedPageUrl.toString());
    } catch {
      continue;
    }
    if (!["http:", "https:"].includes(nestedUrl.protocol) || isExcludedDomain(nestedUrl.hostname) || !isSameOrRelatedHost(nestedUrl.hostname, currentHostname)) continue;
    const jobId = nestedUrl.searchParams.get(JOB_ID_PARAM);
    if (jobId?.trim()) return jobId.trim();
  }
  return null;
}
function matchesTrustedReferrerRule(hostname, pathname) {
  return findDomainRule(TRUSTED_REFERRER_RULES, hostname, pathname);
}
function findDomainRule(rules, hostname, pathname) {
  const normalizedHostname = hostname.toLowerCase();
  return rules.find(rule => isDomainMatch(normalizedHostname, rule.domain) && (!rule.pathPattern || rule.pathPattern.test(pathname))) ?? null;
}
