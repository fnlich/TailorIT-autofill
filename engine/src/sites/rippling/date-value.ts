import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
export function parseRipplingCalendarDate(value) {
  const text = String(value ?? "").trim();
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  const usDateMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (isoMatch || usDateMatch) {
    const year = Number(isoMatch ? isoMatch[1] : usDateMatch[3]);
    const month = Number(isoMatch ? isoMatch[2] : usDateMatch[1]);
    const day = Number(isoMatch ? isoMatch[3] || 1 : usDateMatch[2]);
    const localDate = new Date(0);
    localDate.setFullYear(year, month - 1, day);
    localDate.setHours(12, 0, 0, 0);
    return year >= 1 && localDate.getFullYear() === year && localDate.getMonth() === month - 1 && localDate.getDate() === day ? localDate : null;
  }
  const isoDateTimeMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[Tt ]|$)/);
  const monthNameMatch = text.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s|$)/) || text.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})(?:\s|$)/);
  if (isoDateTimeMatch || monthNameMatch) {
    const isMonthFirst = monthNameMatch && /^[A-Za-z]/.test(monthNameMatch[1]);
    const monthToken = monthNameMatch ? monthNameMatch[isMonthFirst ? 1 : 2].toLowerCase() : "";
    const normalizedMonth = monthToken === "sept" ? "sep" : monthToken;
    const parsedMonth = isoDateTimeMatch ? Number(isoDateTimeMatch[2]) : LOWERCASE_MONTH_NAMES.findIndex(monthName => monthName === normalizedMonth || monthName.slice(0, 3) === normalizedMonth) + 1;
    const parsedDay = isoDateTimeMatch ? Number(isoDateTimeMatch[3]) : Number(monthNameMatch[isMonthFirst ? 2 : 1]);
    const parsedYear = Number(isoDateTimeMatch ? isoDateTimeMatch[1] : monthNameMatch[3]);
    const utcDate = new Date(0);
    utcDate.setUTCFullYear(parsedYear, parsedMonth - 1, parsedDay);
    if (parsedYear < 1 || parsedMonth < 1 || utcDate.getUTCFullYear() !== parsedYear || utcDate.getUTCMonth() !== parsedMonth - 1 || utcDate.getUTCDate() !== parsedDay) return null;
  }
  const fallbackDate = new Date(text);
  return isNaN(fallbackDate.getTime()) ? null : fallbackDate;
}
