import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
export function normalizeJacobsMonthValue(value) {
  const firstValue = Array.isArray(value) ? value.find(item => String(item ?? "").trim()) : value;
  const text = String(firstValue ?? "").trim();
  if (!text || /^(present|current|now)$/i.test(text)) return "";
  const monthNameMatch = /^([a-z]+\.?)\s+(\d{4})$/i.exec(text);
  if (monthNameMatch) {
    const monthToken = monthNameMatch[1].toLowerCase().replace(/\.$/, "");
    const monthNumber = LOWERCASE_MONTH_NAMES.findIndex(monthName => monthToken === monthName || monthToken === monthName.slice(0, 3) || monthName === "september" && monthToken === "sept") + 1;
    return monthNumber && Number(monthNameMatch[2]) >= 1 ? `${monthNameMatch[2]}-${String(monthNumber).padStart(2, "0")}` : "";
  }
  const isoMatch = /^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?(.*)$/.exec(text);
  const monthYearMatch = /^(\d{1,2})[-/](\d{4})$/.exec(text);
  if (!isoMatch && !monthYearMatch) return "";
  const year = Number(isoMatch ? isoMatch[1] : monthYearMatch[2]);
  const month = Number(isoMatch ? isoMatch[2] : monthYearMatch[1]);
  const day = Number(isoMatch?.[3] || 1);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (year < 1 || month < 1 || month > 12 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return "";
  if (isoMatch?.[4]) {
    const timeMatch = /^(?:T| )(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(isoMatch[4]);
    if (!isoMatch[3] || !timeMatch || Number(timeMatch[1]) > 24 || Number(timeMatch[2]) > 59 || Number(timeMatch[3] || 0) > 59 || !Number.isFinite(Date.parse(text))) return "";
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}
