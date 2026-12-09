import { PAYCOR_HOST } from "./paycor-route";
const getSingleIdParam = (url, paramName) => {
  const paramValues = url.searchParams.getAll(paramName);
  return paramValues.length === 1 && /^[A-Za-z0-9_-]+$/.test(paramValues[0]) ? paramValues[0] : null;
};
const isPlainHttpsUrl = url => url.protocol === "https:" && !url.username && !url.password && !url.port;
function parsePaycorApplicationIdentity(href, allowConfirmationPage) {
  try {
    const url = new URL(href);
    const clientId = getSingleIdParam(url, "clientId");
    const applicationId = getSingleIdParam(url, "id");
    const allowedPathnames = ["/career/SubmitResume.action", "/career/SubmitQuestionnaire.action", "/career/SubmitVevraaForm.action"];
    if (allowConfirmationPage) allowedPathnames.push("/career/ShowConfirmation.action");
    return isPlainHttpsUrl(url) && url.hostname === PAYCOR_HOST && allowedPathnames.includes(url.pathname) && clientId && applicationId ? {
      clientId,
      id: applicationId
    } : null;
  } catch {
    return null;
  }
}
export function getPaycorApplicationIdentity(url) {
  return parsePaycorApplicationIdentity(url, false);
}
export function isSamePaycorApplicationUrl(applicationUrl, otherUrl) {
  const applicationIdentity = parsePaycorApplicationIdentity(applicationUrl, false);
  const otherIdentity = parsePaycorApplicationIdentity(otherUrl, true);
  return !!(applicationIdentity && otherIdentity && applicationIdentity.clientId === otherIdentity.clientId && applicationIdentity.id === otherIdentity.id);
}
export function resolvePaycorSubmissionParent(submissionHref, parentHref, allowConfirmationPage = false) {
  try {
    const identity = parsePaycorApplicationIdentity(submissionHref, allowConfirmationPage);
    const submissionUrl = new URL(submissionHref);
    const parentUrl = new URL(parentHref);
    const jobId = getSingleIdParam(parentUrl, "ti_id");
    if (!identity || !isPlainHttpsUrl(parentUrl) || !jobId || !["job", "apply"].includes(getSingleIdParam(parentUrl, "gnk") || "") || getSingleIdParam(parentUrl, "gni") !== identity.id || submissionUrl.searchParams.has("ti_id") && getSingleIdParam(submissionUrl, "ti_id") !== jobId) return null;
    return {
      jobId,
      parentUrl: parentUrl.href
    };
  } catch {
    return null;
  }
}
export function matchesPaycorSubmissionParent(submissionHref, parentHref, expectedJobId) {
  return resolvePaycorSubmissionParent(submissionHref, parentHref, true)?.jobId === expectedJobId;
}
export function recoverPaycorSubmissionParent(submissionHref, parentHref, lookupJobId) {
  try {
    const identity = parsePaycorApplicationIdentity(submissionHref, true);
    const submissionUrl = new URL(submissionHref);
    const parentUrl = new URL(parentHref);
    if (!identity || !isPlainHttpsUrl(parentUrl) || !["job", "apply"].includes(getSingleIdParam(parentUrl, "gnk") || "") || getSingleIdParam(parentUrl, "gni") !== identity.id) return null;
    if (parentUrl.searchParams.has("ti_id")) return resolvePaycorSubmissionParent(submissionHref, parentUrl.href, true)?.parentUrl || null;
    if (submissionUrl.pathname === "/career/ShowConfirmation.action") submissionUrl.pathname = "/career/SubmitResume.action";
    const jobId = lookupJobId(submissionUrl.href);
    if (!jobId) return null;
    parentUrl.searchParams.set("ti_id", jobId);
    return resolvePaycorSubmissionParent(submissionHref, parentUrl.href, true)?.parentUrl || null;
  } catch {
    return null;
  }
}
