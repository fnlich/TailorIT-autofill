var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "WALMART_MONTH_NAMES", () => WALMART_MONTH_NAMES),
  parcelHelpers.export(exports, "WALMART_WEEKDAY_NAMES", () => WALMART_WEEKDAY_NAMES),
  parcelHelpers.export(
    exports,
    "getWalmartMonthYearPickerTarget",
    () => getWalmartMonthYearPickerTarget
  ),
  parcelHelpers.export(
    exports,
    "getWalmartCalendarDayAriaLabel",
    () => getWalmartCalendarDayAriaLabel
  );
let WALMART_MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"
  ],
  WALMART_WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function padTwoDigits(value) {
  return String(value).padStart(2, "0")
}
function parseMonthName(monthText) {
  let normalizedMonth = monthText.toLowerCase().replace(/\.$/, "");
  return WALMART_MONTH_NAMES.findIndex(monthName => {
      let lowerMonthName = monthName.toLowerCase();
      return lowerMonthName === normalizedMonth || lowerMonthName.slice(0, 3) === normalizedMonth
    })
    + 1
}
function isValidMonthYear(month, year) {
  return Number.isInteger(month) && month >= 1 && month <= 12 && year >= 1900
}
function isValidDay(day) {
  return Number.isInteger(day) && day >= 1 && day <= 31
}
function buildPickerTarget(month, year, day = 1) {
  if (!isValidMonthYear(month, year) || !isValidDay(day)) return null;
  let date = new Date(year, month - 1, day);
  return date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day
    ? null
    : {
      day: day,
      fullDateDisplayValue: `${padTwoDigits(month)}/${padTwoDigits(day)}/${year}`,
      month: month,
      year: year,
      displayValue: `${padTwoDigits(month)}/${year}`
    }
}
function getWalmartMonthYearPickerTarget(value) {
  let text = String(Array.isArray(value) ? value[0] : value ?? "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  let isoMatch = text.match(/^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/);
  if (isoMatch) {
    let isoYear = Number(isoMatch[1]),
      isoMonth = Number(isoMatch[2]),
      isoDay = isoMatch[3] ? Number(isoMatch[3]) : 1;
    return buildPickerTarget(isoMonth, isoYear, isoDay)
  }
  let numericDateMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (numericDateMatch) {
    let numericMonth = Number(numericDateMatch[1]),
      numericDay = Number(numericDateMatch[2]),
      numericYear = Number(numericDateMatch[3]);
    return buildPickerTarget(numericMonth, numericYear, numericDay)
  }
  let monthYearMatch = text.match(/^(\d{1,2})[/-](\d{4})$/);
  if (monthYearMatch) {
    let shortMonth = Number(monthYearMatch[1]),
      shortYear = Number(monthYearMatch[2]);
    return buildPickerTarget(shortMonth, shortYear)
  }
  let monthNameMatch = text.match(/^([a-z]+\.?)\s+(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?(\d{4})$/i);
  if (monthNameMatch) {
    let namedMonth = parseMonthName(monthNameMatch[1]),
      namedDay = monthNameMatch[2] ? Number(monthNameMatch[2]) : 1,
      namedYear = Number(monthNameMatch[3]);
    return buildPickerTarget(namedMonth, namedYear, namedDay)
  }
  let yearMonthNameMatch = text.match(/^(\d{4})\s+([a-z]+\.?)(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?$/i);
  if (yearMonthNameMatch) {
    let leadingYear = Number(yearMonthNameMatch[1]),
      trailingMonth = parseMonthName(yearMonthNameMatch[2]),
      trailingDay = yearMonthNameMatch[3] ? Number(yearMonthNameMatch[3]) : 1;
    return buildPickerTarget(trailingMonth, leadingYear, trailingDay)
  }
  return null
}
function getWalmartCalendarDayAriaLabel(month, year, day = 1) {
  let date = new Date(year, month - 1, day),
    weekdayName = WALMART_WEEKDAY_NAMES[date.getDay()],
    monthName = WALMART_MONTH_NAMES[month - 1];
  return`${weekdayName}, ${monthName} ${day}, ${year}`
}
