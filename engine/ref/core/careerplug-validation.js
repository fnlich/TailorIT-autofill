var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CAREERPLUG_CONTEXT_TTL_MS", () => CAREERPLUG_CONTEXT_TTL_MS),
  parcelHelpers.export(exports, "isCareerplugValidationPage", () => isCareerplugValidationPage),
  parcelHelpers.export(
    exports,
    "resolveCareerplugApplicationUrl",
    () => resolveCareerplugApplicationUrl
  );
let CAREERPLUG_HOSTS = ["careerplug.com", "sfagentjobs.com", "sfagentcareers.com", "apscareerportal.com"],
  CAREERPLUG_CONTEXT_STORAGE_KEY = "tailorit:careerplug-application-context",
  CAREERPLUG_CONTEXT_TTL_MS = 18e5;
function parseCareerplugApplicationUrl(rawUrl) {
  try {
    let url = new URL(rawUrl);
    if ("https:" !== url.protocol
      || url.port
      || url.username
      || url.password
      || !CAREERPLUG_HOSTS.some(host => url.hostname === host || url.hostname.endsWith("." + host)))
      return null;
    let pathMatch = url.pathname.match(/^\/jobs\/(\d+)\/apps(\/new)?\/?$/);
    return pathMatch ? { url: url, job: pathMatch[1], initial: !!pathMatch[2] } : null
  } catch {
    return null
  }
}
function isCareerplugValidationPage(pageUrl, targetDocument = "undefined" == typeof document ? undefined : document) {
  let application = parseCareerplugApplicationUrl(pageUrl);
  if (!application || application.initial || !targetDocument) return false;
  let applicationForm = targetDocument.querySelector("form#new_app");
  if (!applicationForm || applicationForm.getAttribute("method")?.toLowerCase() !== "post") return false;
  try {
    let actionUrl = new URL(applicationForm.getAttribute("action") || "", application.url);
    if (actionUrl.origin !== application.url.origin
      || actionUrl.pathname.replace(/\/$/, "") !== `/jobs/${application.job}/apps`) return false
  } catch {
    return false
  }
  return !!["firstname", "lastname", "email"].every(fieldName => applicationForm.querySelector(`input[name="app[applicant_attributes][${fieldName}]"]`))
    && /Please correct the errors below in order to submit your application\./i.test(targetDocument.body?.innerText || "")
}
function resolveCareerplugApplicationUrl(pageUrl, targetDocument, storage, now = Date.now()) {
  let application = parseCareerplugApplicationUrl(pageUrl);
  if (!application) return pageUrl;
  try {
    let jrIds = application.url.searchParams.getAll("ti_id");
    if (application.initial) {
      if (1 !== jrIds.length || !jrIds[0].trim()) return storage.removeItem(CAREERPLUG_CONTEXT_STORAGE_KEY), pageUrl;
      return 1 === jrIds.length
        && jrIds[0].trim()
        && targetDocument.querySelector("form#new_app")
        && storage.setItem(
          CAREERPLUG_CONTEXT_STORAGE_KEY,
          JSON.stringify({ origin: application.url.origin, job: application.job, id: jrIds[0], at: now })
        ),
        pageUrl
    }
    if (jrIds.length || !isCareerplugValidationPage(pageUrl, targetDocument)) return pageUrl;
    let storedContext = JSON.parse(storage.getItem(CAREERPLUG_CONTEXT_STORAGE_KEY) || "null");
    if (!storedContext
      || storedContext.origin !== application.url.origin
      || storedContext.job !== application.job
      || "string" != typeof storedContext.id
      || !storedContext.id.trim()
      || "number" != typeof storedContext.at
      || now < storedContext.at
      || now - storedContext.at > CAREERPLUG_CONTEXT_TTL_MS)
      return pageUrl;
    return application.url.searchParams.set("ti_id", storedContext.id),
      application.url.toString()
  } catch {
    return pageUrl
  }
}
