var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "JOB_ID_QUERY_KEY", () => JOB_ID_QUERY_KEY),
  parcelHelpers.export(exports, "extractJobIdFromUrl", () => extractJobIdFromUrl),
  parcelHelpers.export(exports, "isIsolvedInitialApplyPath", () => isIsolvedInitialApplyPath),
  parcelHelpers.export(
    exports,
    "extractIsolvedJobIdFromApplyReferrer",
    () => extractIsolvedJobIdFromApplyReferrer
  ),
  parcelHelpers.export(
    exports,
    "extractIsolvedJobIdFromReceiptReferrer",
    () => extractIsolvedJobIdFromReceiptReferrer
  ),
  parcelHelpers.export(exports, "setJobIdInUrl", () => setJobIdInUrl),
  parcelHelpers.export(
    exports,
    "resolveTailorSourceResumeId",
    () => resolveTailorSourceResumeId
  ),
  parcelHelpers.export(exports, "buildTailoritTailorUrl", () => buildTailoritTailorUrl),
  parcelHelpers.export(exports, "safeSetJobIdInUrl", () => safeSetJobIdInUrl),
  parcelHelpers.export(
    exports,
    "extractTrustedJobIdFromReferrer",
    () => extractTrustedJobIdFromReferrer
  ),
  parcelHelpers.export(
    exports,
    "extractTrustedJobIdFromNestedUrlParams",
    () => extractTrustedJobIdFromNestedUrlParams
  );
var _constants = require("../contents/shared/constants"),
  _utils = require("../core/utils"),
  _workdayJobId = require("../core/workday-job-id"),
  _atsDetection = require("./atsDetection");
let JOB_ID_QUERY_KEY = "ti_id",
  RESUME_ID_QUERY_KEY = "resume_id",
  EXCLUDED_DOMAINS = ["linkedin.com", "tailorit.org"],
  RELATED_DOMAIN_GROUPS = [["joinbytedance.com", "jobs.bytedance.com"], ["hrmdirect.com", "clearcompany.com"]],
  ULTIPRO_APPLY_PATH_PATTERN = /^\/.+\/JobBoard\/[^/]+\/(?:Account\/Register|OpportunityApply)(?:\/|$)/,
  CATSONE_APPLY_PATH_PATTERN = /^\/careers\/[^/]+\/jobs\/[^/]+\/apply\/?$/,
  TIKTOK_APPLY_PATH_PATTERN = /^\/[^/]+\/resume\/[^/]+\/apply\/?$/,
  TRUSTED_REFERRER_RULES = [
    { domain: "clearcompany.com" },
    { domain: "careers-page.com" },
    { domain: "jobscore.com", pathPattern: /^\/apply_flow\// },
    { domain: "ultipro.com", pathPattern: ULTIPRO_APPLY_PATH_PATTERN },
    { domain: "ultipro.ca", pathPattern: ULTIPRO_APPLY_PATH_PATTERN },
    { domain: "rec.pro.ukg.net", pathPattern: ULTIPRO_APPLY_PATH_PATTERN },
    { domain: "catsone.com", pathPattern: CATSONE_APPLY_PATH_PATTERN },
    { domain: "tiktokusds.com", pathPattern: TIKTOK_APPLY_PATH_PATTERN }
  ],
  NESTED_URL_PARAM_RULES = [
    { domain: "ultipro.com", pathPattern: ULTIPRO_APPLY_PATH_PATTERN },
    { domain: "ultipro.ca", pathPattern: ULTIPRO_APPLY_PATH_PATTERN },
    { domain: "rec.pro.ukg.net", pathPattern: ULTIPRO_APPLY_PATH_PATTERN }
  ],
  NESTED_URL_PARAM_KEYS = ["cancelUrl", "redirectUrl"];
function extractJobIdFromUrl(url) {
  if (!url) return null;
  try {
    let parsedUrl = new URL(url);
    if (parsedUrl.searchParams.getAll(JOB_ID_QUERY_KEY).length > 1) return null;
    let jobId = parsedUrl.searchParams.get(JOB_ID_QUERY_KEY);
    return jobId?.trim() || (0, _workdayJobId.resolveWorkdayJobId)(parsedUrl)
  } catch {
    return null
  }
}
let ISOLVED_INITIAL_APPLY_PATH_PATTERN = /^\/apply\/([1-9]\d*)-0\.php$/;
function isIsolvedInitialApplyPath(pathname) {
  return ISOLVED_INITIAL_APPLY_PATH_PATTERN.test(pathname)
}
function isIsolvedHireUrl(url) {
  return "https:" === url.protocol
    && /(^|\.)isolvedhire\.com$/.test(url.hostname)
    && !url.port
    && !url.username
    && !url.password
    && !url.hash
}
function getConsistentJobIdParam(referrerUrl, currentUrl) {
  let referrerJobIds = referrerUrl.searchParams.getAll(JOB_ID_QUERY_KEY),
    jobId = referrerJobIds[0],
    currentJobIds = currentUrl.searchParams.getAll(JOB_ID_QUERY_KEY);
  return 1 !== referrerJobIds.length
    || !jobId
    || jobId.length > 4096
    || /\s|[\u0000-\u001f\u007f]/u.test(jobId)
    || currentJobIds.length > 1
    || 1 === currentJobIds.length && currentJobIds[0] !== jobId
    ? null
    : jobId
}
function extractIsolvedJobIdFromApplyReferrer(referrer, currentHref) {
  if (!referrer) return null;
  try {
    let referrerUrl = new URL(referrer),
      currentUrl = new URL(currentHref);
    if (!isIsolvedHireUrl(referrerUrl) || !isIsolvedHireUrl(currentUrl) || referrerUrl.origin !== currentUrl.origin) return null;
    let referrerJobNumber = referrerUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/?$/)?.[1],
      applyJobNumber = currentUrl.pathname.match(ISOLVED_INITIAL_APPLY_PATH_PATTERN)?.[1];
    if (!referrerJobNumber || applyJobNumber !== referrerJobNumber) return null;
    return getConsistentJobIdParam(referrerUrl, currentUrl)
  } catch {
    return null
  }
}
function extractIsolvedJobIdFromReceiptReferrer(referrer, currentHref) {
  if (!referrer) return null;
  try {
    let referrerUrl = new URL(referrer),
      currentUrl = new URL(currentHref);
    if (!isIsolvedHireUrl(referrerUrl)
      || !isIsolvedHireUrl(currentUrl)
      || referrerUrl.origin !== currentUrl.origin
      || "/apply/thanks.php" !== currentUrl.pathname) return null;
    let referrerJobNumber = referrerUrl.pathname.match(/^\/apply\/([1-9]\d*)-\d+\.php$/)?.[1],
      origJobAppValues = currentUrl.searchParams.getAll("orig_job_app"),
      origJobAppMatch = 1 === origJobAppValues.length ? origJobAppValues[0].match(/^([1-9]\d*)-([1-9]\d*)$/) : null;
    if (!referrerJobNumber || origJobAppMatch?.[1] !== referrerJobNumber) return null;
    return getConsistentJobIdParam(referrerUrl, currentUrl)
  } catch {
    return null
  }
}
function setJobIdInUrl(url, jobId) {
  let parsedUrl = new URL(url);
  return parsedUrl.searchParams.set(JOB_ID_QUERY_KEY, jobId),
    parsedUrl.toString()
}
function resolveTailorSourceResumeId({
  disableUploadResume: disableUploadResume,
  lastUsedResume: lastUsedResume,
  resumeCollection: resumeCollection
}) {
  if (disableUploadResume || !lastUsedResume || lastUsedResume.startsWith(_constants.TAILOR_RESUME_ID_PREFIX)) return;
  let matchedResume = resumeCollection.find(resume => resume.resumeId === lastUsedResume),
    resumeId = matchedResume?.resumeId?.trim();
  if (!(!resumeId || matchedResume?.primary)) return resumeId
}
function buildTailoritTailorUrl(baseUrl, jobId, options = {}) {
  let tailorUrl = new URL(`/jobs/info/${jobId}`, baseUrl),
    resumeId = options.resumeId?.trim();
  return tailorUrl.searchParams.set("plugin_tailor", "1"),
    resumeId && tailorUrl.searchParams.set(RESUME_ID_QUERY_KEY, resumeId),
    setJobIdInUrl(tailorUrl.toString(), jobId)
}
function isExcludedDomain(hostname) {
  return (0, _utils.matchesAnyDomain)(hostname.toLowerCase(), EXCLUDED_DOMAINS)
}
function areRelatedDomains(hostA, hostB) {
  return RELATED_DOMAIN_GROUPS.some(domainGroup => (0, _utils.matchesAnyDomain)(hostA, domainGroup) && (0, _utils.matchesAnyDomain)(hostB, domainGroup))
}
function isTrustedTargetHost(targetHostname, currentHostname, targetUrl) {
  let normalizedTarget = targetHostname.toLowerCase(),
    normalizedCurrent = currentHostname.toLowerCase();
  return (0, _utils.isDomainMatch)(normalizedTarget, normalizedCurrent)
    || (0, _utils.isDomainMatch)(normalizedCurrent, normalizedTarget)
    || areRelatedDomains(normalizedTarget, normalizedCurrent)
    || null !== (0, _atsDetection.getInventoryMatchSourceByUrl)(targetUrl)
}
function isSameOrRelatedHost(targetHostname, currentHostname) {
  let normalizedTarget = targetHostname.toLowerCase(),
    normalizedCurrent = currentHostname.toLowerCase();
  return (0, _utils.isDomainMatch)(normalizedTarget, normalizedCurrent)
    || (0, _utils.isDomainMatch)(normalizedCurrent, normalizedTarget)
    || areRelatedDomains(normalizedTarget, normalizedCurrent)
}
function safeSetJobIdInUrl(url, jobId, currentHostname) {
  let parsedUrl;
  if (!jobId || !url || url.startsWith("#")) return null;
  try {
    parsedUrl = new URL(url)
  } catch {
    return null
  }
  return !["http:", "https:"].includes(parsedUrl.protocol)
    || parsedUrl.searchParams.has(JOB_ID_QUERY_KEY)
    || isExcludedDomain(parsedUrl.hostname)
    || !isTrustedTargetHost(parsedUrl.hostname, currentHostname, parsedUrl.href)
    ? null
    : (parsedUrl.searchParams.set(JOB_ID_QUERY_KEY, jobId),
      parsedUrl.toString())
}
function extractTrustedJobIdFromReferrer(referrer, currentHostname, currentPathname = "") {
  let referrerUrl;
  if (!matchesTrustedReferrerRule(currentHostname, currentPathname) || !referrer) return null;
  try {
    referrerUrl = new URL(referrer)
  } catch {
    return null
  }
  if (!["http:", "https:"].includes(referrerUrl.protocol)
    || isExcludedDomain(referrerUrl.hostname)
    || !isTrustedTargetHost(referrerUrl.hostname, currentHostname, referrerUrl.href))
    return null;
  if ((0, _utils.isDomainMatch)(referrerUrl.hostname, "catsone.com")
    && (0, _utils.isDomainMatch)(currentHostname, "catsone.com")) {
    let catsoneJobPathPattern = /^\/careers\/(\d+)(?:-[^/]+)?\/jobs\/(\d+)(?:-[^/]+)?(?:\/apply)?\/?$/,
      referrerPathMatch = referrerUrl.pathname.match(catsoneJobPathPattern),
      currentPathMatch = currentPathname.match(catsoneJobPathPattern);
    if (referrerPathMatch
      && currentPathMatch
      && (referrerUrl.hostname.toLowerCase() !== currentHostname.toLowerCase()
        || referrerPathMatch[1] !== currentPathMatch[1]
        || referrerPathMatch[2] !== currentPathMatch[2]))
      return null
  }
  let jobId = referrerUrl.searchParams.get(JOB_ID_QUERY_KEY);
  return jobId?.trim() || null
}
function extractTrustedJobIdFromNestedUrlParams(pageUrl, currentHostname, currentPathname = "") {
  let parsedPageUrl;
  if (!findDomainRule(NESTED_URL_PARAM_RULES, currentHostname, currentPathname) || !pageUrl) return null;
  try {
    parsedPageUrl = new URL(pageUrl)
  } catch {
    return null
  }
  for (let paramKey of NESTED_URL_PARAM_KEYS)
    for (let nestedUrlValue of parsedPageUrl.searchParams.getAll(paramKey)) {
      let nestedUrl;
      if (!nestedUrlValue) continue;
      try {
        nestedUrl = new URL(nestedUrlValue, parsedPageUrl.toString())
      } catch {
        continue
      }
      if (!["http:", "https:"].includes(nestedUrl.protocol)
        || isExcludedDomain(nestedUrl.hostname)
        || !isSameOrRelatedHost(nestedUrl.hostname, currentHostname)) continue;
      let jobId = nestedUrl.searchParams.get(JOB_ID_QUERY_KEY);
      if (jobId?.trim()) return jobId.trim()
    }
  return null
}
function matchesTrustedReferrerRule(hostname, pathname) {
  return findDomainRule(TRUSTED_REFERRER_RULES, hostname, pathname)
}
function findDomainRule(rules, hostname, pathname) {
  let normalizedHostname = hostname.toLowerCase();
  return rules.find(rule => (0, _utils.isDomainMatch)(normalizedHostname, rule.domain) && (!rule.pathPattern || rule.pathPattern.test(pathname)))
    ?? null
}
