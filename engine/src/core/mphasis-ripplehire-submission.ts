import { MPHASIS_ORIGIN, MPHASIS_CANDIDATE_PATH, APPLY_HASH_PATTERN, THANK_YOU_HASH_PATTERN, MPHASIS_SUBMIT_URL, MPHASIS_SUBMIT_SELECTOR, MPHASIS_RECEIPT_RULE, MPHASIS_THANK_YOU_ROUTE_RULE, MPHASIS_SUBMISSION_ARM_EVENT, MPHASIS_SUBMISSION_DISARM_EVENT, MPHASIS_SUBMISSION_RESULT_EVENT, MPHASIS_SUBMISSION_TTL_MS } from "../constants/core";
export { MPHASIS_SUBMIT_URL };
export { MPHASIS_SUBMIT_SELECTOR };
export { MPHASIS_RECEIPT_RULE };
export { MPHASIS_THANK_YOU_ROUTE_RULE };
export { MPHASIS_SUBMISSION_ARM_EVENT };
export { MPHASIS_SUBMISSION_DISARM_EVENT };
export { MPHASIS_SUBMISSION_RESULT_EVENT };
export { MPHASIS_SUBMISSION_TTL_MS };
function parseMphasisCandidateUrl(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.origin !== MPHASIS_ORIGIN || parsedUrl.pathname !== MPHASIS_CANDIDATE_PATH || parsedUrl.username || parsedUrl.password ? null : parsedUrl;
  } catch {
    return null;
  }
}
function getSingleSearchParam(url, paramName) {
  const values = url.searchParams.getAll(paramName);
  const firstValue = values[0];
  return values.length === 1 && firstValue && firstValue.trim() === firstValue ? firstValue : null;
}
export function sanitizeMphasisCandidateUrl(url) {
  const candidateUrl = parseMphasisCandidateUrl(url);
  return candidateUrl ? (candidateUrl.searchParams.delete("token"), candidateUrl.href) : null;
}
export function getMphasisTenantToken(url) {
  const candidateUrl = parseMphasisCandidateUrl(url);
  return candidateUrl ? getSingleSearchParam(candidateUrl, "token") : null;
}
export function isMphasisApplicationUrl(url) {
  const candidateUrl = parseMphasisCandidateUrl(url);
  return !!candidateUrl && APPLY_HASH_PATTERN.test(candidateUrl.hash) && !!getSingleSearchParam(candidateUrl, "ti_id") && !candidateUrl.searchParams.has("token");
}
export function matchesMphasisReceiptRoute(applicationUrl, receiptUrl, referralId) {
  if (!isMphasisApplicationUrl(applicationUrl)) return false;
  const parsedReceiptUrl = parseMphasisCandidateUrl(receiptUrl);
  if (!parsedReceiptUrl || !THANK_YOU_HASH_PATTERN.test(parsedReceiptUrl.hash) || referralId !== undefined && parsedReceiptUrl.hash !== `#thankyou/id/${referralId}`) return false;
  const parsedApplicationUrl = new URL(applicationUrl);
  parsedReceiptUrl.hash = parsedApplicationUrl.hash;
  return parsedReceiptUrl.href === parsedApplicationUrl.href;
}
/**
 * 2026-12-10 (the audit's S2-03): Mphasis's page after submitting by its route alone, as the extension reads it in the
 * application's own document: the address moved from the application (#apply/job/<n>) to its thank-you route
 * (#thankyou/id/<m>) on the candidate page, nothing else of it changed. matchesMphasisReceiptRoute above without its
 * own conditions on the reference's tracking id (ti_id) and the tenant's token, which the reference's network receipt
 * paired with it (the extension reads no receipt there): the route alone is the page's own word that it took the
 * application, read only after a Submit was pressed in this document (driver/navigation.ts submissionRouteConfirms).
 */
export function matchesMphasisThankYouRoute(applicationUrl, receiptUrl) {
  const parsedApplicationUrl = parseMphasisCandidateUrl(applicationUrl);
  const parsedReceiptUrl = parseMphasisCandidateUrl(receiptUrl);
  if (!parsedApplicationUrl || !parsedReceiptUrl || !APPLY_HASH_PATTERN.test(parsedApplicationUrl.hash) || !THANK_YOU_HASH_PATTERN.test(parsedReceiptUrl.hash)) return false;
  parsedReceiptUrl.hash = parsedApplicationUrl.hash;
  return parsedReceiptUrl.href === parsedApplicationUrl.href;
}
function isPositiveSafeInteger(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function readMphasisReferralId(status, responseBody) {
  if (status !== 200) return null;
  try {
    const payload = typeof responseBody === "string" ? responseBody.length <= 16384 ? JSON.parse(responseBody) : null : responseBody;
    return isPlainObject(payload) && payload.status === "success" && isPositiveSafeInteger(payload.emplRefrlSeq) ? payload.emplRefrlSeq : null;
  } catch {
    return null;
  }
}
export function validateMphasisSubmissionResult(result, pendingSubmission, now) {
  return isPlainObject(result) && isMphasisApplicationUrl(pendingSubmission.applicationUrl) && result.attemptId === pendingSubmission.attemptId && result.applicationUrl === pendingSubmission.applicationUrl && isPositiveSafeInteger(result.referralId) && typeof result.startedAt === "number" && Number.isFinite(result.startedAt) && typeof result.completedAt === "number" && Number.isFinite(result.completedAt) && result.startedAt >= pendingSubmission.createdAt && result.completedAt >= result.startedAt && result.completedAt <= now && now - pendingSubmission.createdAt <= MPHASIS_SUBMISSION_TTL_MS;
}
