import { WORKDAY_SUBMISSION_ARM_EVENT, WORKDAY_SUBMISSION_RESULT_EVENT, WORKDAY_SUBMISSION_DISARM_EVENT } from "../constants/core";
export { WORKDAY_SUBMISSION_ARM_EVENT };
export { WORKDAY_SUBMISSION_RESULT_EVENT };
export { WORKDAY_SUBMISSION_DISARM_EVENT };
const isPlainObject = value => typeof value === "object" && value !== null && !Array.isArray(value);
const isNonEmptyString = value => typeof value === "string" && value.trim().length > 0;
export function parseWorkdayFinalizeRequest(requestUrl, method, pageUrl) {
  if (typeof method !== "string" || method.toUpperCase() !== "POST" || typeof requestUrl !== "string" || typeof pageUrl !== "string") return null;
  try {
    const parsedPageUrl = new URL(pageUrl);
    const parsedRequestUrl = new URL(requestUrl, parsedPageUrl);
    if (parsedPageUrl.protocol !== "https:" || !/(?:^|\.)(?:myworkdayjobs(?:-impl)?\.com|myworkdaysite\.com|myworkday\.com)$/.test(parsedPageUrl.hostname) || parsedPageUrl.username || parsedPageUrl.password || parsedRequestUrl.origin !== parsedPageUrl.origin || parsedRequestUrl.username || parsedRequestUrl.password || parsedRequestUrl.hash) return null;
    const pathMatch = parsedRequestUrl.pathname.match(/^\/wday\/cxs\/([a-zA-Z0-9_-]+)\/jobapplication\/([a-zA-Z0-9_-]+)\/finalize$/);
    if (!pathMatch) return null;
    const queryEntries = Array.from(parsedRequestUrl.searchParams.entries());
    if (queryEntries.length > 0 && !(queryEntries.length === 1 && queryEntries[0][0] === "type" && queryEntries[0][1] === "completeAgencySubmission")) return null;
    return {
      applicationId: pathMatch[2],
      requestPath: parsedRequestUrl.pathname + parsedRequestUrl.search
    };
  } catch {
    return null;
  }
}
export function isSuccessfulWorkdayFinalize(status, responseBody) {
  return status === 200 && isPlainObject(responseBody) && isNonEmptyString(responseBody.id) && !("error" in responseBody) && !("errors" in responseBody);
}
export function validateWorkdaySubmissionResult(result, pendingSubmission, now) {
  if (!isPlainObject(result) || !isNonEmptyString(pendingSubmission.attemptId) || result.attemptId !== pendingSubmission.attemptId || result.status !== 200 || result.success !== true || !isNonEmptyString(result.applicationId) || typeof result.requestPath !== "string" || !result.requestPath.startsWith("/wday/cxs/") || typeof result.requestStartedAt !== "number" || !Number.isFinite(result.requestStartedAt) || !Number.isFinite(pendingSubmission.createdAt) || !Number.isFinite(now) || pendingSubmission.createdAt > result.requestStartedAt || result.requestStartedAt > now || now - pendingSubmission.createdAt > 300000) return false;
  const finalizeRequest = parseWorkdayFinalizeRequest(result.requestPath, "POST", pendingSubmission.pageUrl);
  return finalizeRequest !== null && finalizeRequest.applicationId === result.applicationId && finalizeRequest.requestPath === result.requestPath;
}
