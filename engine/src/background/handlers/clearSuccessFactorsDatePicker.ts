export function clearSuccessFactorsDatePickerInMainWorld(request) {
  const markerId = typeof request?.markerId === "string" ? request.markerId : "";
  if (!/^[a-z0-9-]{1,64}$/.test(markerId) || request.action !== undefined && request.action !== "format") return {
    status: "failure",
    reason: "invalid-request"
  };
  const hostname = globalThis.location?.hostname?.toLowerCase() ?? "";
  const isSuccessFactorsHost = ["successfactors.eu", "successfactors.com", "sapsf.com", "sapsf.eu"].some(domain => hostname === domain || hostname.endsWith(`.${domain}`));
  if (globalThis.location?.protocol !== "https:" || !isSuccessFactorsHost) return {
    status: "failure",
    reason: "invalid-context"
  };
  const datePicker = document.querySelector<any>(`ui5-date-picker-xweb-calendar-widget[data-ti-clear-date="${markerId}"], ui5-date-picker-xweb-dynamic-content[data-ti-clear-date="${markerId}"]`);
  if (!datePicker) return {
    status: "failure",
    reason: "missing-picker"
  };
  datePicker.removeAttribute("data-ti-clear-date");
  if (request.action === "format") {
    const date = request.date;
    if (!date || ![date.year, date.month, date.day].every(Number.isInteger) || date.year < 1 || date.year > 9999 || date.month < 1 || date.month > 12 || date.day < 1 || date.day > 31) return {
      status: "failure",
      reason: "invalid-date"
    };
    const {
      year,
      month,
      day
    } = date;
    const targetDate = new Date(0);
    targetDate.setFullYear(year, month - 1, day);
    targetDate.setHours(12, 0, 0, 0);
    if (targetDate.getFullYear() !== year || targetDate.getMonth() !== month - 1 || targetDate.getDate() !== day) return {
      status: "failure",
      reason: "invalid-date"
    };
    if (typeof datePicker.formatValue !== "function" || typeof datePicker.isValid !== "function") return {
      status: "failure",
      reason: "format-unavailable"
    };
    try {
      const formattedValue = datePicker.formatValue(targetDate);
      return typeof formattedValue === "string" && formattedValue.trim() && datePicker.isValid(formattedValue) ? {
        status: "formatted",
        value: formattedValue
      } : {
        status: "failure",
        reason: "uncommitted"
      };
    } catch {
      return {
        status: "failure",
        reason: "uncommitted"
      };
    }
  }
  datePicker.value = "";
  datePicker.dispatchEvent(new CustomEvent("change", {
    detail: {
      value: "",
      valid: true
    },
    bubbles: true,
    composed: true
  }));
  return datePicker.value === "" ? {
    status: "cleared"
  } : {
    status: "failure",
    reason: "uncommitted"
  };
}
const _default = async (req, res) => {
  const tabId = req.sender?.tab?.id;
  const frameId = req.sender?.frameId ?? 0;
  const body = req.body;
  if (typeof tabId !== "number" || !Number.isInteger(tabId) || tabId < 0 || !Number.isInteger(frameId) || frameId < 0 || typeof body?.markerId !== "string" || !/^[a-z0-9-]{1,64}$/.test(body.markerId) || body.action !== undefined && body.action !== "format") {
    res.send({
      status: "failure",
      reason: "invalid-request"
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: clearSuccessFactorsDatePickerInMainWorld,
      args: [body],
      world: "MAIN"
    });
    res.send(injectionResults[0]?.result ?? {
      status: "failure",
      reason: "uncommitted"
    });
  } catch {
    console.warn("[SuccessFactors][clear-date] MAIN-world clear failed");
    res.send({
      status: "failure",
      reason: "uncommitted"
    });
  }
};
export default _default;
