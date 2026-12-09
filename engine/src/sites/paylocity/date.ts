import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { PAYLOCITY_DATE_FORMATS } from "../../constants/sites/paylocity";
import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
dayjs.extend(customParseFormat);
function getDateFormatHint(input) {
  return [input.getAttribute?.("placeholder"), input.placeholder, input.getAttribute?.("format"), input.closest?.("[format]")?.getAttribute("format")].filter(Boolean).join(" ").toUpperCase().replace(/\s+/g, "");
}
export function inferPaylocityDateFormat(input) {
  const inputType = String(input.getAttribute?.("type") || input.type || "").toLowerCase();
  if (inputType === "date") return "YYYY-MM-DD";
  if (inputType === "month") return "YYYY-MM";
  const formatHint = getDateFormatHint(input);
  return /YYYY[-/]MM[-/]DD/.test(formatHint) ? "YYYY-MM-DD" : /MM[-/]DD[-/]YYYY/.test(formatHint) ? "MM/DD/YYYY" : /YYYY[-/]MM/.test(formatHint) ? "YYYY-MM" : /MM[-/]YYYY/.test(formatHint) ? "MM/YYYY" : undefined;
}
export function formatPaylocityDateValue(rawValue, targetFormat) {
  const trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return null;
  const isoDatePrefix = trimmedValue.match(/^(\d{4}-\d{2}-\d{2})[Tt ]/)?.[1];
  if (isoDatePrefix && !dayjs(isoDatePrefix, "YYYY-MM-DD", true).isValid()) return null;
  const monthFirstMatch = trimmedValue.match(/^([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(\d{4})(?:\s|$)/i);
  const dayFirstMatch = trimmedValue.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\.?[,]?\s+(\d{4})(?:\s|$)/i);
  if (monthFirstMatch || dayFirstMatch) {
    const monthToken = (monthFirstMatch ? monthFirstMatch[1] : dayFirstMatch[2]).toLowerCase();
    const monthIndex = LOWERCASE_MONTH_NAMES.findIndex(monthName => monthToken === monthName || monthToken === monthName.slice(0, 3) || monthToken === "sept" && monthName === "september");
    const dayOfMonth = Number(monthFirstMatch ? monthFirstMatch[2] : dayFirstMatch[1]);
    const year = Number((monthFirstMatch || dayFirstMatch)[3]);
    const utcDate = new Date(0);
    utcDate.setUTCFullYear(year, monthIndex, dayOfMonth);
    if (monthIndex < 0 || year < 1 || utcDate.getUTCFullYear() !== year || utcDate.getUTCMonth() !== monthIndex || utcDate.getUTCDate() !== dayOfMonth) return null;
  }
  const strictParsed = dayjs(trimmedValue, PAYLOCITY_DATE_FORMATS, true);
  if (!strictParsed.isValid() && /^\d{1,4}[-/]\d{1,2}(?:[-/]\d{1,4})?$/.test(trimmedValue)) return null;
  const parsedDate = strictParsed.isValid() ? strictParsed : dayjs(trimmedValue);
  return parsedDate.isValid() ? parsedDate.format(targetFormat) : null;
}
export function summarizePaylocityDateValue(rawValue) {
  const trimmedValue = String(rawValue ?? "").trim();
  return trimmedValue ? /^\d{4}[-/]\d{1,2}$/.test(trimmedValue) ? {
    present: true,
    length: trimmedValue.length,
    shape: "year-month"
  } : /^\d{1,2}[/\-]\d{4}$/.test(trimmedValue) ? {
    present: true,
    length: trimmedValue.length,
    shape: "month-year"
  } : /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$|^\d{1,2}[/\-]\d{1,2}[/\-]\d{4}$/.test(trimmedValue) ? {
    present: true,
    length: trimmedValue.length,
    shape: "full-date"
  } : {
    present: true,
    length: trimmedValue.length,
    shape: "other"
  } : {
    present: false,
    length: 0,
    shape: "empty"
  };
}
