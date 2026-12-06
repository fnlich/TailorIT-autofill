var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function clearSuccessFactorsDatePickerInMainWorld(request) {
  let markerId = "string" == typeof request?.markerId ? request.markerId : "";
  if (!/^[a-z0-9-]{1,64}$/.test(markerId) || undefined !== request.action && "format" !== request.action)
    return { status: "failure", reason: "invalid-request" };
  let hostname = globalThis.location?.hostname?.toLowerCase() ?? "",
    isSuccessFactorsHost = ["successfactors.eu", "successfactors.com", "sapsf.com", "sapsf.eu"].some(domain => hostname === domain || hostname.endsWith(`.${domain}`));
  if (globalThis.location?.protocol !== "https:" || !isSuccessFactorsHost)
    return { status: "failure", reason: "invalid-context" };
  let datePicker = document.querySelector(`ui5-date-picker-xweb-calendar-widget[data-ti-clear-date="${markerId}"], ui5-date-picker-xweb-dynamic-content[data-ti-clear-date="${markerId}"]`);
  if (!datePicker) return { status: "failure", reason: "missing-picker" };
  if (datePicker.removeAttribute("data-ti-clear-date"),
    "format" === request.action) {
    let date = request.date;
    if (!date
      || ![date.year, date.month, date.day].every(Number.isInteger)
      || date.year < 1
      || date.year > 9999
      || date.month < 1
      || date.month > 12
      || date.day < 1
      || date.day > 31)
      return { status: "failure", reason: "invalid-date" };
    let{ year: year, month: month, day: day } = date,
      targetDate = new Date(0);
    if (targetDate.setFullYear(year, month - 1, day),
      targetDate.setHours(12, 0, 0, 0),
      targetDate.getFullYear() !== year || targetDate.getMonth() !== month - 1 || targetDate.getDate() !== day)
      return { status: "failure", reason: "invalid-date" };
    if ("function" != typeof datePicker.formatValue || "function" != typeof datePicker.isValid)
      return { status: "failure", reason: "format-unavailable" };
    try {
      let formattedValue = datePicker.formatValue(targetDate);
      return "string" == typeof formattedValue && formattedValue.trim() && datePicker.isValid(formattedValue)
        ? { status: "formatted", value: formattedValue }
        : { status: "failure", reason: "uncommitted" }
    } catch {
      return { status: "failure", reason: "uncommitted" }
    }
  }
  return datePicker.value = "",
    datePicker.dispatchEvent(new CustomEvent("change", { detail: { value: "", valid: true }, bubbles: true, composed: true })),
    "" === datePicker.value ? { status: "cleared" } : { status: "failure", reason: "uncommitted" }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "clearSuccessFactorsDatePickerInMainWorld",
    () => clearSuccessFactorsDatePickerInMainWorld
  );
let _default = async(req, res) => {
  let tabId = req.sender?.tab?.id,
    frameId = req.sender?.frameId ?? 0,
    body = req.body;
  if ("number" != typeof tabId
    || !Number.isInteger(tabId)
    || tabId < 0
    || !Number.isInteger(frameId)
    || frameId < 0
    || "string" != typeof body?.markerId
    || !/^[a-z0-9-]{1,64}$/.test(body.markerId)
    || undefined !== body.action && "format" !== body.action) {
    res.send({ status: "failure", reason: "invalid-request" });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: clearSuccessFactorsDatePickerInMainWorld,
      args: [body],
      world: "MAIN"
    });
    res.send(injectionResults[0]?.result ?? { status: "failure", reason: "uncommitted" })
  } catch {
    console.warn("[SuccessFactors][clear-date] MAIN-world clear failed"),
      res.send({ status: "failure", reason: "uncommitted" })
  }
};
exports.default = _default
