import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
export function isWorkableYearOnlyValue(value) {
  return typeof value === "string" && /^\d{4}$/.test(value.trim()) && Number(value.trim()) > 0;
}
export function isWorkableCurrentDateValue(value) {
  const singleValue = Array.isArray(value) && value.length === 1 ? value[0] : value;
  return typeof singleValue === "string" && /^(present|current|ongoing)$/i.test(singleValue.trim());
}
export function isWorkableMonthInput(input) {
  return input?.type === "month" || input?.type === "text" && input.placeholder?.replace(/\s/g, "").toUpperCase() === "MM/YYYY";
}
export function formatWorkableMonthInputValue(input, value) {
  if (!isWorkableMonthInput(input) || typeof value !== "string") return null;
  const trimmedValue = value.trim();
  const yearFirstMatch = /^(\d{4})([-/])(\d{1,2})(?:\2(\d{1,2}))?(T.*)?$/.exec(trimmedValue);
  const monthYearMatch = /^(\d{1,2})[/-](\d{4})$/.exec(trimmedValue);
  const monthNameMatch = /^([a-z]+)\s+(\d{4})$/i.exec(trimmedValue);
  if (!yearFirstMatch && !monthYearMatch && !monthNameMatch || yearFirstMatch?.[5] && (!yearFirstMatch[4] || !Number.isFinite(Date.parse(trimmedValue)))) return null;
  const year = Number(yearFirstMatch?.[1] ?? monthYearMatch?.[2] ?? monthNameMatch?.[2]);
  const monthName = monthNameMatch?.[1].toLowerCase();
  const month = monthName ? LOWERCASE_MONTH_NAMES.findIndex(monthCandidate => monthCandidate === monthName || monthCandidate.slice(0, 3) === monthName) + 1 : Number(yearFirstMatch?.[3] ?? monthYearMatch?.[1]);
  const day = Number(yearFirstMatch?.[4] || 1);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const checkDate = new Date(0);
  checkDate.setUTCFullYear(year, month - 1, day);
  if (checkDate.getUTCFullYear() !== year || checkDate.getUTCMonth() !== month - 1 || checkDate.getUTCDate() !== day) return null;
  const paddedYear = String(year).padStart(4, "0");
  const paddedMonth = String(month).padStart(2, "0");
  return input.type === "month" ? `${paddedYear}-${paddedMonth}` : `${paddedMonth}/${paddedYear}`;
}
