import { CAREERPLUG_HOSTS, CAREERPLUG_CONTEXT_STORAGE_KEY, CAREERPLUG_CONTEXT_TTL_MS } from "../constants/core";
export { CAREERPLUG_CONTEXT_TTL_MS };
function parseCareerplugApplicationUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !CAREERPLUG_HOSTS.some(host => url.hostname === host || url.hostname.endsWith("." + host))) return null;
    const pathMatch = url.pathname.match(/^\/jobs\/(\d+)\/apps(\/new)?\/?$/);
    return pathMatch ? {
      url,
      job: pathMatch[1],
      initial: !!pathMatch[2]
    } : null;
  } catch {
    return null;
  }
}
export function isCareerplugValidationPage(pageUrl, targetDocument = typeof document === "undefined" ? undefined : document) {
  const application = parseCareerplugApplicationUrl(pageUrl);
  if (!application || application.initial || !targetDocument) return false;
  const applicationForm = targetDocument.querySelector("form#new_app");
  if (!applicationForm || applicationForm.getAttribute("method")?.toLowerCase() !== "post") return false;
  try {
    const actionUrl = new URL(applicationForm.getAttribute("action") || "", application.url);
    if (actionUrl.origin !== application.url.origin || actionUrl.pathname.replace(/\/$/, "") !== `/jobs/${application.job}/apps`) return false;
  } catch {
    return false;
  }
  return !!["firstname", "lastname", "email"].every(fieldName => applicationForm.querySelector(`input[name="app[applicant_attributes][${fieldName}]"]`)) && /Please correct the errors below in order to submit your application\./i.test(targetDocument.body?.innerText || "");
}
export function resolveCareerplugApplicationUrl(pageUrl, targetDocument, storage, now = Date.now()) {
  const application = parseCareerplugApplicationUrl(pageUrl);
  if (!application) return pageUrl;
  try {
    const jrIds = application.url.searchParams.getAll("ti_id");
    if (application.initial) {
      if (jrIds.length !== 1 || !jrIds[0].trim()) {
        storage.removeItem(CAREERPLUG_CONTEXT_STORAGE_KEY);
        return pageUrl;
      }
      if (jrIds.length === 1 && jrIds[0].trim() && targetDocument.querySelector("form#new_app")) storage.setItem(CAREERPLUG_CONTEXT_STORAGE_KEY, JSON.stringify({
        origin: application.url.origin,
        job: application.job,
        id: jrIds[0],
        at: now
      }));
      return pageUrl;
    }
    if (jrIds.length || !isCareerplugValidationPage(pageUrl, targetDocument)) return pageUrl;
    const storedContext = JSON.parse(storage.getItem(CAREERPLUG_CONTEXT_STORAGE_KEY) || "null");
    if (!storedContext || storedContext.origin !== application.url.origin || storedContext.job !== application.job || typeof storedContext.id !== "string" || !storedContext.id.trim() || typeof storedContext.at !== "number" || now < storedContext.at || now - storedContext.at > CAREERPLUG_CONTEXT_TTL_MS) return pageUrl;
    application.url.searchParams.set("ti_id", storedContext.id);
    return application.url.toString();
  } catch {
    return pageUrl;
  }
}
