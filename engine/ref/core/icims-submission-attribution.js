var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ICIMS_FINAL_SUBMIT_SELECTOR",
    () => ICIMS_FINAL_SUBMIT_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_APPLICATION_SUBMIT_TEXT",
    () => ICIMS_APPLICATION_SUBMIT_TEXT
  ),
  parcelHelpers.export(exports, "matchesIcimsJobRoute", () => matchesIcimsJobRoute),
  parcelHelpers.export(
    exports,
    "resolveIcimsSubmissionParent",
    () => resolveIcimsSubmissionParent
  ),
  parcelHelpers.export(exports, "isIcimsEmbeddedReceiptUrl", () => isIcimsEmbeddedReceiptUrl),
  parcelHelpers.export(
    exports,
    "ICIMS_KIMLEY_HORN_RECEIPT_RULE",
    () => ICIMS_KIMLEY_HORN_RECEIPT_RULE
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR",
    () => ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "ICIMS_KIMLEY_HORN_RECEIPT_TEXT",
    () => ICIMS_KIMLEY_HORN_RECEIPT_TEXT
  ),
  parcelHelpers.export(
    exports,
    "isIcimsKimleyHornReceiptUrl",
    () => isIcimsKimleyHornReceiptUrl
  ),
  parcelHelpers.export(exports, "isIcimsApplicationSubmit", () => isIcimsApplicationSubmit),
  parcelHelpers.export(
    exports,
    "isIcimsSubmissionConfirmationUrl",
    () => isIcimsSubmissionConfirmationUrl
  ),
  parcelHelpers.export(exports, "getIcimsSubmittedUrlJobId", () => getIcimsSubmittedUrlJobId);
let ICIMS_FINAL_SUBMIT_SELECTOR = 'form#profileForm input#eeop_form_submit_i[type="submit"], form#questions input#quesp_form_submit_i[type="submit"], form.iCIMS_FormMainStyle input[type="submit"], form.iCIMS_FormMainStyle button[type="submit"]',
  ICIMS_APPLICATION_SUBMIT_TEXT = /^(?:Submit(?: Application)?|Complete this application step)$/i;
function parseIcimsJobRoute(url) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname))
      return null;
    let routeMatch = parsedUrl.pathname.match(/^(\/jobs\/[1-9]\d*\/[^/]+)\/(eeo|questions|form|job)$/);
    return routeMatch ? { url: parsedUrl, base: routeMatch[1], step: routeMatch[2] } : null
  } catch {
    return null
  }
}
function matchesIcimsJobRoute(url, otherUrl) {
  let route = parseIcimsJobRoute(url),
    otherRoute = parseIcimsJobRoute(otherUrl);
  return !!(route && otherRoute && route.url.origin === otherRoute.url.origin && route.base === otherRoute.base)
}
function resolveIcimsSubmissionParent(childUrl, parentUrl) {
  if (!matchesIcimsJobRoute(childUrl, parentUrl)) return null;
  let parentJrIds = new URL(parentUrl).searchParams.getAll("ti_id"),
    childJrIds = new URL(childUrl).searchParams.getAll("ti_id");
  return 1 !== parentJrIds.length
    || !/^[A-Za-z0-9_-]{1,128}$/.test(parentJrIds[0])
    || childJrIds.length && (1 !== childJrIds.length || childJrIds[0] !== parentJrIds[0])
    ? null
    : parentJrIds[0]
}
function isIcimsEmbeddedReceiptUrl(url) {
  let route = parseIcimsJobRoute(url);
  if (route?.step !== "job") return false;
  let searchParams = route.url.searchParams;
  return 1 === searchParams.getAll("mode").length
    && "submit_apply" === searchParams.get("mode")
    && 1 === searchParams.getAll("in_iframe").length
    && "1" === searchParams.get("in_iframe")
}
let ICIMS_KIMLEY_HORN_RECEIPT_RULE = "icims-kimley-horn-application-submitted",
  ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR = "div.iCIMS_JobContent > div.iCIMS_Message.iCIMS_SystemMessage.iCIMS_GenericMessage",
  ICIMS_KIMLEY_HORN_RECEIPT_TEXT = /^Your application was submitted successfully\. Thank you for applying\.$/;
function isIcimsKimleyHornReceiptUrl(url) {
  let route = parseIcimsJobRoute(url);
  return route?.url.hostname === "careers-kimley-horn.icims.com"
    && isIcimsEmbeddedReceiptUrl(url)
    && !!getIcimsSubmittedUrlJobId(url)
}
function isIcimsApplicationSubmit(targetDocument, submitter) {
  let route = parseIcimsJobRoute(targetDocument.defaultView?.location.href || "");
  if (!route || "job" === route.step) return false;
  let form = submitter.closest("form");
  if (!form
    || "eeo" === route.step && "profileForm" !== form.id
    || "questions" === route.step && "questions" !== form.id
    || "form" === route.step && !form.matches(".iCIMS_FormMainStyle"))
    return false;
  if ("form" === route.step) return true;
  let stepItems = Array.from(targetDocument.querySelectorAll(".iCIMS_Steps > ul > li"));
  return !stepItems.length || stepItems[stepItems.length - 1].classList.contains("iCIMS_Steps_Current")
}
function isIcimsSubmissionConfirmationUrl(sourceUrl, confirmationUrl) {
  let sourceRoute = parseIcimsJobRoute(sourceUrl),
    confirmationRoute = parseIcimsJobRoute(confirmationUrl);
  return !!sourceRoute
    && !!confirmationRoute
    && "job" !== sourceRoute.step
    && confirmationRoute.url.origin === sourceRoute.url.origin
    && confirmationRoute.base === sourceRoute.base
    && (confirmationRoute.step === sourceRoute.step
      ? confirmationRoute.url.href === sourceRoute.url.href
      : "job" === confirmationRoute.step)
}
function getIcimsSubmittedUrlJobId(url) {
  let route = parseIcimsJobRoute(url);
  if (!route || "job" !== route.step) return null;
  let searchParams = route.url.searchParams,
    jrIds = searchParams.getAll("ti_id");
  return 1 === searchParams.getAll("mode").length
    && "submit_apply" === searchParams.get("mode")
    && 1 === jrIds.length
    && /^[A-Za-z0-9_-]{1,128}$/.test(jrIds[0])
    ? jrIds[0]
    : null
}
