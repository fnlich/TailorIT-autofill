var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isWorkableYearOnlyValue", () => isWorkableYearOnlyValue),
  parcelHelpers.export(exports, "isWorkableCurrentDateValue", () => isWorkableCurrentDateValue),
  parcelHelpers.export(exports, "isWorkableMonthInput", () => isWorkableMonthInput),
  parcelHelpers.export(
    exports,
    "formatWorkableMonthInputValue",
    () => formatWorkableMonthInputValue
  );
let MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
  "november", "december"
];
function isWorkableYearOnlyValue(value) {
  return "string" == typeof value && /^\d{4}$/.test(value.trim()) && Number(value.trim()) > 0
}
function isWorkableCurrentDateValue(value) {
  let singleValue = Array.isArray(value) && 1 === value.length ? value[0] : value;
  return "string" == typeof singleValue && /^(present|current|ongoing)$/i.test(singleValue.trim())
}
function isWorkableMonthInput(input) {
  return input?.type === "month" || input?.type === "text" && input.placeholder?.replace(/\s/g, "").toUpperCase() === "MM/YYYY"
}
function formatWorkableMonthInputValue(input, value) {
  if (!isWorkableMonthInput(input) || "string" != typeof value) return null;
  let trimmedValue = value.trim(),
    yearFirstMatch = /^(\d{4})([-/])(\d{1,2})(?:\2(\d{1,2}))?(T.*)?$/.exec(trimmedValue),
    monthYearMatch = /^(\d{1,2})[/-](\d{4})$/.exec(trimmedValue),
    monthNameMatch = /^([a-z]+)\s+(\d{4})$/i.exec(trimmedValue);
  if (!yearFirstMatch && !monthYearMatch && !monthNameMatch
    || yearFirstMatch?.[5] && (!yearFirstMatch[4] || !Number.isFinite(Date.parse(trimmedValue)))) return null;
  let year = Number(yearFirstMatch?.[1] ?? monthYearMatch?.[2] ?? monthNameMatch?.[2]),
    monthName = monthNameMatch?.[1].toLowerCase(),
    month = monthName
      ? MONTH_NAMES.findIndex(monthCandidate => monthCandidate === monthName || monthCandidate.slice(0, 3) === monthName) + 1
      : Number(yearFirstMatch?.[3] ?? monthYearMatch?.[1]),
    day = Number(yearFirstMatch?.[4] || 1);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  let checkDate = new Date(0);
  if (checkDate.setUTCFullYear(year, month - 1, day),
    checkDate.getUTCFullYear() !== year || checkDate.getUTCMonth() !== month - 1 || checkDate.getUTCDate() !== day)
    return null;
  let paddedYear = String(year).padStart(4, "0"),
    paddedMonth = String(month).padStart(2, "0");
  return "month" === input.type ? `${paddedYear}-${paddedMonth}` : `${paddedMonth}/${paddedYear}`
}
