import { ICIMS_FINAL_SUBMIT_SELECTOR, ICIMS_APPLICATION_SUBMIT_TEXT, ICIMS_KIMLEY_HORN_RECEIPT_RULE, ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR, ICIMS_KIMLEY_HORN_RECEIPT_TEXT } from "../constants/core";
export { ICIMS_FINAL_SUBMIT_SELECTOR };
export { ICIMS_APPLICATION_SUBMIT_TEXT };
function parseIcimsJobRoute(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname)) return null;
    const routeMatch = parsedUrl.pathname.match(/^(\/jobs\/[1-9]\d*\/[^/]+)\/(eeo|questions|form|job)$/);
    return routeMatch ? {
      url: parsedUrl,
      base: routeMatch[1],
      step: routeMatch[2]
    } : null;
  } catch {
    return null;
  }
}
export function matchesIcimsJobRoute(url, otherUrl) {
  const route = parseIcimsJobRoute(url);
  const otherRoute = parseIcimsJobRoute(otherUrl);
  return !!(route && otherRoute && route.url.origin === otherRoute.url.origin && route.base === otherRoute.base);
}
export function resolveIcimsSubmissionParent(childUrl, parentUrl) {
  if (!matchesIcimsJobRoute(childUrl, parentUrl)) return null;
  const parentJrIds = new URL(parentUrl).searchParams.getAll("ti_id");
  const childJrIds = new URL(childUrl).searchParams.getAll("ti_id");
  return parentJrIds.length !== 1 || !/^[A-Za-z0-9_-]{1,128}$/.test(parentJrIds[0]) || childJrIds.length && (childJrIds.length !== 1 || childJrIds[0] !== parentJrIds[0]) ? null : parentJrIds[0];
}
export function isIcimsEmbeddedReceiptUrl(url) {
  const route = parseIcimsJobRoute(url);
  if (route?.step !== "job") return false;
  const searchParams = route.url.searchParams;
  return searchParams.getAll("mode").length === 1 && searchParams.get("mode") === "submit_apply" && searchParams.getAll("in_iframe").length === 1 && searchParams.get("in_iframe") === "1";
}
export { ICIMS_KIMLEY_HORN_RECEIPT_RULE };
export { ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR };
export { ICIMS_KIMLEY_HORN_RECEIPT_TEXT };
export function isIcimsKimleyHornReceiptUrl(url) {
  const route = parseIcimsJobRoute(url);
  return route?.url.hostname === "careers-kimley-horn.icims.com" && isIcimsEmbeddedReceiptUrl(url) && !!getIcimsSubmittedUrlJobId(url);
}
export function isIcimsApplicationSubmit(targetDocument, submitter) {
  const route = parseIcimsJobRoute(targetDocument.defaultView?.location.href || "");
  if (!route || route.step === "job") return false;
  const form = submitter.closest("form");
  if (!form || route.step === "eeo" && form.id !== "profileForm" || route.step === "questions" && form.id !== "questions" || route.step === "form" && !form.matches(".iCIMS_FormMainStyle")) return false;
  if (route.step === "form") return true;
  const stepItems = Array.from(targetDocument.querySelectorAll(".iCIMS_Steps > ul > li"));
  return !stepItems.length || stepItems[stepItems.length - 1].classList.contains("iCIMS_Steps_Current");
}
export function isIcimsSubmissionConfirmationUrl(sourceUrl, confirmationUrl) {
  const sourceRoute = parseIcimsJobRoute(sourceUrl);
  const confirmationRoute = parseIcimsJobRoute(confirmationUrl);
  return !!sourceRoute && !!confirmationRoute && sourceRoute.step !== "job" && confirmationRoute.url.origin === sourceRoute.url.origin && confirmationRoute.base === sourceRoute.base && (confirmationRoute.step === sourceRoute.step ? confirmationRoute.url.href === sourceRoute.url.href : confirmationRoute.step === "job");
}
export function getIcimsSubmittedUrlJobId(url) {
  const route = parseIcimsJobRoute(url);
  if (!route || route.step !== "job") return null;
  const searchParams = route.url.searchParams;
  const jrIds = searchParams.getAll("ti_id");
  return searchParams.getAll("mode").length === 1 && searchParams.get("mode") === "submit_apply" && jrIds.length === 1 && /^[A-Za-z0-9_-]{1,128}$/.test(jrIds[0]) ? jrIds[0] : null;
}
