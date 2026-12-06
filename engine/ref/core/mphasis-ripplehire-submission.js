var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "MPHASIS_SUBMIT_URL", () => MPHASIS_SUBMIT_URL),
  parcelHelpers.export(exports, "MPHASIS_SUBMIT_SELECTOR", () => MPHASIS_SUBMIT_SELECTOR),
  parcelHelpers.export(exports, "MPHASIS_RECEIPT_RULE", () => MPHASIS_RECEIPT_RULE),
  parcelHelpers.export(
    exports,
    "MPHASIS_SUBMISSION_ARM_EVENT",
    () => MPHASIS_SUBMISSION_ARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "MPHASIS_SUBMISSION_DISARM_EVENT",
    () => MPHASIS_SUBMISSION_DISARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "MPHASIS_SUBMISSION_RESULT_EVENT",
    () => MPHASIS_SUBMISSION_RESULT_EVENT
  ),
  parcelHelpers.export(exports, "MPHASIS_SUBMISSION_TTL_MS", () => MPHASIS_SUBMISSION_TTL_MS),
  parcelHelpers.export(
    exports,
    "sanitizeMphasisCandidateUrl",
    () => sanitizeMphasisCandidateUrl
  ),
  parcelHelpers.export(exports, "getMphasisTenantToken", () => getMphasisTenantToken),
  parcelHelpers.export(exports, "isMphasisApplicationUrl", () => isMphasisApplicationUrl),
  parcelHelpers.export(exports, "matchesMphasisReceiptRoute", () => matchesMphasisReceiptRoute),
  parcelHelpers.export(exports, "readMphasisReferralId", () => readMphasisReferralId),
  parcelHelpers.export(
    exports,
    "validateMphasisSubmissionResult",
    () => validateMphasisSubmissionResult
  );
let MPHASIS_ORIGIN = "https://mphasis.ripplehire.com",
  MPHASIS_CANDIDATE_PATH = "/candidate/",
  APPLY_HASH_PATTERN = /^#apply\/job\/[1-9]\d*$/,
  THANK_YOU_HASH_PATTERN = /^#thankyou\/id\/[1-9]\d*$/,
  MPHASIS_SUBMIT_URL = `${MPHASIS_ORIGIN}${MPHASIS_CANDIDATE_PATH}candjobapply`,
  MPHASIS_SUBMIT_SELECTOR = 'button#btn-submit-app[type="submit"]',
  MPHASIS_RECEIPT_RULE = "mphasis-ripplehire-application-received",
  MPHASIS_SUBMISSION_ARM_EVENT = "tailorit:mphasis-submission-arm",
  MPHASIS_SUBMISSION_DISARM_EVENT = "tailorit:mphasis-submission-disarm",
  MPHASIS_SUBMISSION_RESULT_EVENT = "tailorit:mphasis-submission-result",
  MPHASIS_SUBMISSION_TTL_MS = 3e5;
function parseMphasisCandidateUrl(url) {
  try {
    let parsedUrl = new URL(url);
    return parsedUrl.origin !== MPHASIS_ORIGIN
      || parsedUrl.pathname !== MPHASIS_CANDIDATE_PATH
      || parsedUrl.username
      || parsedUrl.password
      ? null
      : parsedUrl
  } catch {
    return null
  }
}
function getSingleSearchParam(url, paramName) {
  let values = url.searchParams.getAll(paramName),
    firstValue = values[0];
  return 1 === values.length && firstValue && firstValue.trim() === firstValue ? firstValue : null
}
function sanitizeMphasisCandidateUrl(url) {
  let candidateUrl = parseMphasisCandidateUrl(url);
  return candidateUrl ? (candidateUrl.searchParams.delete("token"), candidateUrl.href) : null
}
function getMphasisTenantToken(url) {
  let candidateUrl = parseMphasisCandidateUrl(url);
  return candidateUrl ? getSingleSearchParam(candidateUrl, "token") : null
}
function isMphasisApplicationUrl(url) {
  let candidateUrl = parseMphasisCandidateUrl(url);
  return !!candidateUrl
    && APPLY_HASH_PATTERN.test(candidateUrl.hash)
    && !!getSingleSearchParam(candidateUrl, "ti_id")
    && !candidateUrl.searchParams.has("token")
}
function matchesMphasisReceiptRoute(applicationUrl, receiptUrl, referralId) {
  if (!isMphasisApplicationUrl(applicationUrl)) return false;
  let parsedReceiptUrl = parseMphasisCandidateUrl(receiptUrl);
  if (!parsedReceiptUrl
    || !THANK_YOU_HASH_PATTERN.test(parsedReceiptUrl.hash)
    || undefined !== referralId && parsedReceiptUrl.hash !== `#thankyou/id/${referralId}`) return false;
  let parsedApplicationUrl = new URL(applicationUrl);
  return parsedReceiptUrl.hash = parsedApplicationUrl.hash,
    parsedReceiptUrl.href === parsedApplicationUrl.href
}
function isPositiveSafeInteger(value) {
  return "number" == typeof value && Number.isSafeInteger(value) && value > 0
}
function isPlainObject(value) {
  return !!value && "object" == typeof value && !Array.isArray(value)
}
function readMphasisReferralId(status, responseBody) {
  if (200 !== status) return null;
  try {
    let payload = "string" == typeof responseBody ? responseBody.length <= 16384 ? JSON.parse(responseBody) : null : responseBody;
    return isPlainObject(payload) && "success" === payload.status && isPositiveSafeInteger(payload.emplRefrlSeq)
      ? payload.emplRefrlSeq
      : null
  } catch {
    return null
  }
}
function validateMphasisSubmissionResult(result, pendingSubmission, now) {
  return isPlainObject(result)
    && isMphasisApplicationUrl(pendingSubmission.applicationUrl)
    && result.attemptId === pendingSubmission.attemptId
    && result.applicationUrl === pendingSubmission.applicationUrl
    && isPositiveSafeInteger(result.referralId)
    && "number" == typeof result.startedAt
    && Number.isFinite(result.startedAt)
    && "number" == typeof result.completedAt
    && Number.isFinite(result.completedAt)
    && result.startedAt >= pendingSubmission.createdAt
    && result.completedAt >= result.startedAt
    && result.completedAt <= now
    && now - pendingSubmission.createdAt <= MPHASIS_SUBMISSION_TTL_MS
}
