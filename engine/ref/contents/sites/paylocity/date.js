var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "inferPaylocityDateFormat", () => inferPaylocityDateFormat),
  parcelHelpers.export(exports, "formatPaylocityDateValue", () => formatPaylocityDateValue),
  parcelHelpers.export(
    exports,
    "summarizePaylocityDateValue",
    () => summarizePaylocityDateValue
  );
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat);
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default);
let PAYLOCITY_DATE_FORMATS = [
  "YYYY-MM-DD", "YYYY-M-D", "YYYY/MM/DD", "YYYY/M/D", "MM/DD/YYYY", "M/D/YYYY", "YYYY-MM", "YYYY-M",
  "YYYY/MM", "YYYY/M", "MM/YYYY", "M/YYYY"
];
function getDateFormatHint(input) {
  return [
      input.getAttribute?.("placeholder"),
      input.placeholder,
      input.getAttribute?.("format"),
      input.closest?.("[format]")?.getAttribute("format")
    ]
    .filter(Boolean)
    .join(" ")
    .toUpperCase()
    .replace(
      /\s+/g,
      ""
    )
}
function inferPaylocityDateFormat(input) {
  let inputType = String(input.getAttribute?.("type") || input.type || "").toLowerCase();
  if ("date" === inputType) return "YYYY-MM-DD";
  if ("month" === inputType) return "YYYY-MM";
  let formatHint = getDateFormatHint(input);
  return /YYYY[-/]MM[-/]DD/.test(formatHint)
    ? "YYYY-MM-DD"
    : /MM[-/]DD[-/]YYYY/.test(formatHint)
      ? "MM/DD/YYYY"
      : /YYYY[-/]MM/.test(formatHint) ? "YYYY-MM" : /MM[-/]YYYY/.test(formatHint) ? "MM/YYYY" : undefined
}
function formatPaylocityDateValue(rawValue, targetFormat) {
  let trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return null;
  let isoDatePrefix = trimmedValue.match(/^(\d{4}-\d{2}-\d{2})[Tt ]/)?.[1];
  if (isoDatePrefix && !(0, _dayjsDefault.default)(isoDatePrefix, "YYYY-MM-DD", true).isValid()) return null;
  let monthFirstMatch = trimmedValue.match(/^([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(\d{4})(?:\s|$)/i),
    dayFirstMatch = trimmedValue.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\.?[,]?\s+(\d{4})(?:\s|$)/i);
  if (monthFirstMatch || dayFirstMatch) {
    let MONTH_NAMES = [
        "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
        "november", "december"
      ],
      monthToken = (monthFirstMatch ? monthFirstMatch[1] : dayFirstMatch[2]).toLowerCase(),
      monthIndex = MONTH_NAMES.findIndex(monthName => monthToken === monthName || monthToken === monthName.slice(0, 3) || "sept" === monthToken && "september" === monthName),
      dayOfMonth = Number(monthFirstMatch ? monthFirstMatch[2] : dayFirstMatch[1]),
      year = Number((monthFirstMatch || dayFirstMatch)[3]),
      utcDate = new Date(0);
    if (utcDate.setUTCFullYear(year, monthIndex, dayOfMonth),
      monthIndex < 0
        || year < 1
        || utcDate.getUTCFullYear() !== year
        || utcDate.getUTCMonth() !== monthIndex
        || utcDate.getUTCDate() !== dayOfMonth)
      return null
  }
  let strictParsed = (0, _dayjsDefault.default)(trimmedValue, PAYLOCITY_DATE_FORMATS, true);
  if (!strictParsed.isValid() && /^\d{1,4}[-/]\d{1,2}(?:[-/]\d{1,4})?$/.test(trimmedValue)) return null;
  let parsedDate = strictParsed.isValid() ? strictParsed : (0, _dayjsDefault.default)(trimmedValue);
  return parsedDate.isValid() ? parsedDate.format(targetFormat) : null
}
function summarizePaylocityDateValue(rawValue) {
  let trimmedValue = String(rawValue ?? "").trim();
  return trimmedValue
    ? /^\d{4}[-/]\d{1,2}$/.test(trimmedValue)
      ? { present: true, length: trimmedValue.length, shape: "year-month" }
      : /^\d{1,2}[/\-]\d{4}$/.test(trimmedValue)
        ? { present: true, length: trimmedValue.length, shape: "month-year" }
        : /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$|^\d{1,2}[/\-]\d{1,2}[/\-]\d{4}$/.test(trimmedValue)
          ? { present: true, length: trimmedValue.length, shape: "full-date" }
          : { present: true, length: trimmedValue.length, shape: "other" }
    : { present: false, length: 0, shape: "empty" }
}
