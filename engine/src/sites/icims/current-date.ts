export function isIcimsDisabilityCompletionDate(container) {
  if (!container?.matches?.(".iCIMS_Forms_DateOnlyField") || !container.querySelector("#icims_f_Date_Year") || !container.querySelector("#icims_f_Date_Month") || !container.querySelector("#icims_f_Date_Date")) return false;
  const pageText = container.ownerDocument.body?.textContent?.replace(/\s+/g, " ") || "";
  return /Voluntary Self[-\s]Identification of Disability/i.test(pageText) && /1250[-\u2013]0005/.test(pageText);
}
export function getIcimsLocalToday(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
