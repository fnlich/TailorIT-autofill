var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPaycorApplicationIdentity",
    () => getPaycorApplicationIdentity
  ),
  parcelHelpers.export(exports, "isSamePaycorApplicationUrl", () => isSamePaycorApplicationUrl),
  parcelHelpers.export(
    exports,
    "resolvePaycorSubmissionParent",
    () => resolvePaycorSubmissionParent
  ),
  parcelHelpers.export(
    exports,
    "matchesPaycorSubmissionParent",
    () => matchesPaycorSubmissionParent
  ),
  parcelHelpers.export(
    exports,
    "recoverPaycorSubmissionParent",
    () => recoverPaycorSubmissionParent
  );
var _paycorRoute = require("./paycor-route");
let getSingleIdParam = (url, paramName) => {
    let paramValues = url.searchParams.getAll(paramName);
    return 1 === paramValues.length && /^[A-Za-z0-9_-]+$/.test(paramValues[0]) ? paramValues[0] : null
  },
  isPlainHttpsUrl = url => "https:" === url.protocol && !url.username && !url.password && !url.port;
function parsePaycorApplicationIdentity(href, allowConfirmationPage) {
  try {
    let url = new URL(href),
      clientId = getSingleIdParam(url, "clientId"),
      applicationId = getSingleIdParam(url, "id"),
      allowedPathnames = [
        "/career/SubmitResume.action", "/career/SubmitQuestionnaire.action",
        "/career/SubmitVevraaForm.action"
      ];
    return allowConfirmationPage && allowedPathnames.push("/career/ShowConfirmation.action"),
      isPlainHttpsUrl(url)
        && url.hostname === _paycorRoute.PAYCOR_HOST
        && allowedPathnames.includes(url.pathname)
        && clientId
        && applicationId
        ? { clientId: clientId, id: applicationId }
        : null
  } catch {
    return null
  }
}
function getPaycorApplicationIdentity(url) {
  return parsePaycorApplicationIdentity(url, false)
}
function isSamePaycorApplicationUrl(applicationUrl, otherUrl) {
  let applicationIdentity = parsePaycorApplicationIdentity(applicationUrl, false),
    otherIdentity = parsePaycorApplicationIdentity(otherUrl, true);
  return !!(applicationIdentity
    && otherIdentity
    && applicationIdentity.clientId === otherIdentity.clientId
    && applicationIdentity.id === otherIdentity.id)
}
function resolvePaycorSubmissionParent(submissionHref, parentHref, allowConfirmationPage = false) {
  try {
    let identity = parsePaycorApplicationIdentity(submissionHref, allowConfirmationPage),
      submissionUrl = new URL(submissionHref),
      parentUrl = new URL(parentHref),
      jobId = getSingleIdParam(parentUrl, "ti_id");
    if (!identity
      || !isPlainHttpsUrl(parentUrl)
      || !jobId
      || !["job", "apply"].includes(getSingleIdParam(parentUrl, "gnk") || "")
      || getSingleIdParam(parentUrl, "gni") !== identity.id
      || submissionUrl.searchParams.has("ti_id") && getSingleIdParam(submissionUrl, "ti_id") !== jobId)
      return null;
    return { jobId: jobId, parentUrl: parentUrl.href }
  } catch {
    return null
  }
}
function matchesPaycorSubmissionParent(submissionHref, parentHref, expectedJobId) {
  return resolvePaycorSubmissionParent(submissionHref, parentHref, true)?.jobId === expectedJobId
}
function recoverPaycorSubmissionParent(submissionHref, parentHref, lookupJobId) {
  try {
    let identity = parsePaycorApplicationIdentity(submissionHref, true),
      submissionUrl = new URL(submissionHref),
      parentUrl = new URL(parentHref);
    if (!identity
      || !isPlainHttpsUrl(parentUrl)
      || !["job", "apply"].includes(getSingleIdParam(parentUrl, "gnk") || "")
      || getSingleIdParam(parentUrl, "gni") !== identity.id) return null;
    if (parentUrl.searchParams.has("ti_id")) return resolvePaycorSubmissionParent(submissionHref, parentUrl.href, true)?.parentUrl || null;
    "/career/ShowConfirmation.action" === submissionUrl.pathname
      && (submissionUrl.pathname = "/career/SubmitResume.action");
    let jobId = lookupJobId(submissionUrl.href);
    if (!jobId) return null;
    return parentUrl.searchParams.set("ti_id", jobId),
      resolvePaycorSubmissionParent(submissionHref, parentUrl.href, true)?.parentUrl || null
  } catch {
    return null
  }
}
