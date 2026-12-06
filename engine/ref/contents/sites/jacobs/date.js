var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeJacobsMonthValue(value) {
  let firstValue = Array.isArray(value) ? value.find(item => String(item ?? "").trim()) : value,
    text = String(firstValue ?? "").trim();
  if (!text || /^(present|current|now)$/i.test(text)) return "";
  let monthNames = [
      "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
      "november", "december"
    ],
    monthNameMatch = /^([a-z]+\.?)\s+(\d{4})$/i.exec(text);
  if (monthNameMatch) {
    let monthToken = monthNameMatch[1].toLowerCase().replace(/\.$/, ""),
      monthNumber = monthNames.findIndex(monthName => monthToken === monthName || monthToken === monthName.slice(0, 3) || "september" === monthName && "sept" === monthToken)
        + 1;
    return monthNumber && Number(monthNameMatch[2]) >= 1 ? `${monthNameMatch[2]}-${String(monthNumber).padStart(2, "0")}` : ""
  }
  let isoMatch = /^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?(.*)$/.exec(text),
    monthYearMatch = /^(\d{1,2})[-/](\d{4})$/.exec(text);
  if (!isoMatch && !monthYearMatch) return "";
  let year = Number(isoMatch ? isoMatch[1] : monthYearMatch[2]),
    month = Number(isoMatch ? isoMatch[2] : monthYearMatch[1]),
    day = Number(isoMatch?.[3] || 1),
    date = new Date(0);
  if (date.setUTCFullYear(year, month - 1, day),
    year < 1 || month < 1 || month > 12 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day)
    return "";
  if (isoMatch?.[4]) {
    let timeMatch = /^(?:T| )(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(isoMatch[4]);
    if (!isoMatch[3]
      || !timeMatch
      || Number(timeMatch[1]) > 24
      || Number(timeMatch[2]) > 59
      || Number(timeMatch[3] || 0) > 59
      || !Number.isFinite(Date.parse(text)))
      return ""
  }
  return`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeJacobsMonthValue", () => normalizeJacobsMonthValue)
