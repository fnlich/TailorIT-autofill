import { MONTH_NUMBERS } from "../../constants/sites/shared";
import { YEAR_PATTERN, MONTH_NAME_PATTERN } from "../../constants/sites/tiktok";
function getMonthNumber(monthName) {
  const monthPrefix = monthName.toLowerCase().replace(/\.$/, "").slice(0, 3);
  return MONTH_NUMBERS[monthPrefix] ?? null;
}
export function normalizeTikTokYearMonth(value) {
  const text = value == null ? "" : String(value).trim();
  if (!text) return "";
  if (text.toLowerCase() === "present") return "Present";
  const monthYearMatch = text.match(RegExp(`\\b(${MONTH_NAME_PATTERN})\\.?\\s+(${YEAR_PATTERN})\\b`, "i"));
  if (monthYearMatch) {
    const leadingMonth = getMonthNumber(monthYearMatch[1]);
    if (leadingMonth) return `${monthYearMatch[2]}-${leadingMonth}`;
  }
  const yearMonthNameMatch = text.match(RegExp(`\\b(${YEAR_PATTERN})\\s+(${MONTH_NAME_PATTERN})\\.?\\b`, "i"));
  if (yearMonthNameMatch) {
    const trailingMonth = getMonthNumber(yearMonthNameMatch[2]);
    if (trailingMonth) return `${yearMonthNameMatch[1]}-${trailingMonth}`;
  }
  const yearMonthMatch = text.match(RegExp(`\\b(${YEAR_PATTERN})[-/](\\d{1,2})\\b`));
  if (yearMonthMatch) return `${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  const monthNumberYearMatch = text.match(RegExp(`\\b(\\d{1,2})[-/](${YEAR_PATTERN})\\b`));
  if (monthNumberYearMatch) return `${monthNumberYearMatch[2]}-${monthNumberYearMatch[1].padStart(2, "0")}`;
  const yearOnlyMatch = text.match(RegExp(`^(${YEAR_PATTERN})$`));
  return yearOnlyMatch ? `${yearOnlyMatch[1]}-01` : text;
}
export function ensureTikTokFullMonth(value) {
  if (!value || (value = String(value).trim()) === "") return value || "";
  if (value.toLowerCase() === "present") return "Present";
  const normalized = normalizeTikTokYearMonth(value);
  const yearMonthMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})-(\\d{1,2})$`));
  if (yearMonthMatch) return `${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  const yearOnlyMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})$`));
  return yearOnlyMatch ? yearOnlyMatch[1] : normalized;
}
export function parseTikTokYearMonthForDisplay(value) {
  if (!value || (value = String(value).trim()) === "" || value.toLowerCase() === "present") return {
    year: "",
    month: ""
  };
  const normalized = normalizeTikTokYearMonth(value);
  if (normalized.toLowerCase() === "present") return {
    year: "Present",
    month: ""
  };
  const yearMonthMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})[-/](\\d{1,2})$`));
  if (yearMonthMatch) return {
    year: yearMonthMatch[1],
    month: yearMonthMatch[2].padStart(2, "0")
  };
  const yearOnlyMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})$`));
  return yearOnlyMatch ? {
    year: yearOnlyMatch[1],
    month: ""
  } : {
    year: normalized,
    month: ""
  };
}
