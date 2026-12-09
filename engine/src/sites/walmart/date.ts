import { MONTH_NAMES } from "../../constants/sites/shared";
import { WALMART_WEEKDAY_NAMES } from "../../constants/sites/walmart";
export { MONTH_NAMES as WALMART_MONTH_NAMES };
export { WALMART_WEEKDAY_NAMES };
function padTwoDigits(value) {
  return String(value).padStart(2, "0");
}
function parseMonthName(monthText) {
  const normalizedMonth = monthText.toLowerCase().replace(/\.$/, "");
  return MONTH_NAMES.findIndex(monthName => {
    const lowerMonthName = monthName.toLowerCase();
    return lowerMonthName === normalizedMonth || lowerMonthName.slice(0, 3) === normalizedMonth;
  }) + 1;
}
function isValidMonthYear(month, year) {
  return Number.isInteger(month) && month >= 1 && month <= 12 && year >= 1900;
}
function isValidDay(day) {
  return Number.isInteger(day) && day >= 1 && day <= 31;
}
function buildPickerTarget(month, year, day = 1) {
  if (!isValidMonthYear(month, year) || !isValidDay(day)) return null;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ? null : {
    day,
    fullDateDisplayValue: `${padTwoDigits(month)}/${padTwoDigits(day)}/${year}`,
    month,
    year,
    displayValue: `${padTwoDigits(month)}/${year}`
  };
}
export function getWalmartMonthYearPickerTarget(value) {
  const text = String(Array.isArray(value) ? value[0] : value ?? "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const isoMatch = text.match(/^(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?$/);
  if (isoMatch) {
    const isoYear = Number(isoMatch[1]);
    const isoMonth = Number(isoMatch[2]);
    const isoDay = isoMatch[3] ? Number(isoMatch[3]) : 1;
    return buildPickerTarget(isoMonth, isoYear, isoDay);
  }
  const numericDateMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (numericDateMatch) {
    const numericMonth = Number(numericDateMatch[1]);
    const numericDay = Number(numericDateMatch[2]);
    const numericYear = Number(numericDateMatch[3]);
    return buildPickerTarget(numericMonth, numericYear, numericDay);
  }
  const monthYearMatch = text.match(/^(\d{1,2})[/-](\d{4})$/);
  if (monthYearMatch) {
    const shortMonth = Number(monthYearMatch[1]);
    const shortYear = Number(monthYearMatch[2]);
    return buildPickerTarget(shortMonth, shortYear);
  }
  const monthNameMatch = text.match(/^([a-z]+\.?)\s+(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?(\d{4})$/i);
  if (monthNameMatch) {
    const namedMonth = parseMonthName(monthNameMatch[1]);
    const namedDay = monthNameMatch[2] ? Number(monthNameMatch[2]) : 1;
    const namedYear = Number(monthNameMatch[3]);
    return buildPickerTarget(namedMonth, namedYear, namedDay);
  }
  const yearMonthNameMatch = text.match(/^(\d{4})\s+([a-z]+\.?)(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?$/i);
  if (yearMonthNameMatch) {
    const leadingYear = Number(yearMonthNameMatch[1]);
    const trailingMonth = parseMonthName(yearMonthNameMatch[2]);
    const trailingDay = yearMonthNameMatch[3] ? Number(yearMonthNameMatch[3]) : 1;
    return buildPickerTarget(trailingMonth, leadingYear, trailingDay);
  }
  return null;
}
export function getWalmartCalendarDayAriaLabel(month, year, day = 1) {
  const date = new Date(year, month - 1, day);
  const weekdayName = WALMART_WEEKDAY_NAMES[date.getDay()];
  const monthName = MONTH_NAMES[month - 1];
  return `${weekdayName}, ${monthName} ${day}, ${year}`;
}
