var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "WORKDAY_SUBMISSION_ARM_EVENT",
    () => WORKDAY_SUBMISSION_ARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "WORKDAY_SUBMISSION_RESULT_EVENT",
    () => WORKDAY_SUBMISSION_RESULT_EVENT
  ),
  parcelHelpers.export(
    exports,
    "WORKDAY_SUBMISSION_DISARM_EVENT",
    () => WORKDAY_SUBMISSION_DISARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "parseWorkdayFinalizeRequest",
    () => parseWorkdayFinalizeRequest
  ),
  parcelHelpers.export(
    exports,
    "isSuccessfulWorkdayFinalize",
    () => isSuccessfulWorkdayFinalize
  ),
  parcelHelpers.export(
    exports,
    "validateWorkdaySubmissionResult",
    () => validateWorkdaySubmissionResult
  );
let WORKDAY_SUBMISSION_ARM_EVENT = "tailorit:workday-submission-arm",
  WORKDAY_SUBMISSION_RESULT_EVENT = "tailorit:workday-submission-result",
  WORKDAY_SUBMISSION_DISARM_EVENT = "tailorit:workday-submission-disarm",
  isPlainObject = value => "object" == typeof value && null !== value && !Array.isArray(value),
  isNonEmptyString = value => "string" == typeof value && value.trim().length > 0;
function parseWorkdayFinalizeRequest(requestUrl, method, pageUrl) {
  if ("string" != typeof method || "POST" !== method.toUpperCase() || "string" != typeof requestUrl || "string" != typeof pageUrl)
    return null;
  try {
    let parsedPageUrl = new URL(pageUrl),
      parsedRequestUrl = new URL(requestUrl, parsedPageUrl);
    if ("https:" !== parsedPageUrl.protocol
      || !/(?:^|\.)(?:myworkdayjobs(?:-impl)?\.com|myworkdaysite\.com|myworkday\.com)$/.test(parsedPageUrl.hostname)
      || parsedPageUrl.username
      || parsedPageUrl.password
      || parsedRequestUrl.origin !== parsedPageUrl.origin
      || parsedRequestUrl.username
      || parsedRequestUrl.password
      || parsedRequestUrl.hash)
      return null;
    let pathMatch = parsedRequestUrl.pathname.match(/^\/wday\/cxs\/([a-zA-Z0-9_-]+)\/jobapplication\/([a-zA-Z0-9_-]+)\/finalize$/);
    if (!pathMatch) return null;
    let queryEntries = Array.from(parsedRequestUrl.searchParams.entries());
    if (queryEntries.length > 0
      && !(1 === queryEntries.length && "type" === queryEntries[0][0] && "completeAgencySubmission" === queryEntries[0][1]))
      return null;
    return {
      applicationId: pathMatch[2],
      requestPath: parsedRequestUrl.pathname + parsedRequestUrl.search
    }
  } catch {
    return null
  }
}
function isSuccessfulWorkdayFinalize(status, responseBody) {
  return 200 === status
    && isPlainObject(responseBody)
    && isNonEmptyString(responseBody.id)
    && !("error" in responseBody)
    && !("errors" in responseBody)
}
function validateWorkdaySubmissionResult(result, pendingSubmission, now) {
  if (!isPlainObject(result)
    || !isNonEmptyString(pendingSubmission.attemptId)
    || result.attemptId !== pendingSubmission.attemptId
    || 200 !== result.status
    || true !== result.success
    || !isNonEmptyString(result.applicationId)
    || "string" != typeof result.requestPath
    || !result.requestPath.startsWith("/wday/cxs/")
    || "number" != typeof result.requestStartedAt
    || !Number.isFinite(result.requestStartedAt)
    || !Number.isFinite(pendingSubmission.createdAt)
    || !Number.isFinite(now)
    || pendingSubmission.createdAt > result.requestStartedAt
    || result.requestStartedAt > now
    || now - pendingSubmission.createdAt > 3e5)
    return false;
  let finalizeRequest = parseWorkdayFinalizeRequest(result.requestPath, "POST", pendingSubmission.pageUrl);
  return null !== finalizeRequest
    && finalizeRequest.applicationId === result.applicationId
    && finalizeRequest.requestPath === result.requestPath
}
