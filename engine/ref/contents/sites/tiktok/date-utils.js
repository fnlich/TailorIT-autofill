var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getMonthNumber(monthName) {
  let monthPrefix = monthName.toLowerCase().replace(/\.$/, "").slice(0, 3),
    monthNumbers = {
      jan: "01",
      feb: "02",
      mar: "03",
      apr: "04",
      may: "05",
      jun: "06",
      jul: "07",
      aug: "08",
      sep: "09",
      oct: "10",
      nov: "11",
      dec: "12"
    };
  return monthNumbers[monthPrefix] ?? null
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeTikTokYearMonth", () => normalizeTikTokYearMonth),
  parcelHelpers.export(exports, "ensureTikTokFullMonth", () => ensureTikTokFullMonth),
  parcelHelpers.export(
    exports,
    "parseTikTokYearMonthForDisplay",
    () => parseTikTokYearMonthForDisplay
  );
let YEAR_PATTERN = "(?:19|20)\\d{2}",
  MONTH_NAME_PATTERN = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
function normalizeTikTokYearMonth(value) {
  let text = null == value ? "" : String(value).trim();
  if (!text) return "";
  if ("present" === text.toLowerCase()) return "Present";
  let monthYearMatch = text.match(RegExp(`\\b(${MONTH_NAME_PATTERN})\\.?\\s+(${YEAR_PATTERN})\\b`, "i"));
  if (monthYearMatch) {
    let leadingMonth = getMonthNumber(monthYearMatch[1]);
    if (leadingMonth) return`${monthYearMatch[2]}-${leadingMonth}`
  }
  let yearMonthNameMatch = text.match(RegExp(`\\b(${YEAR_PATTERN})\\s+(${MONTH_NAME_PATTERN})\\.?\\b`, "i"));
  if (yearMonthNameMatch) {
    let trailingMonth = getMonthNumber(yearMonthNameMatch[2]);
    if (trailingMonth) return`${yearMonthNameMatch[1]}-${trailingMonth}`
  }
  let yearMonthMatch = text.match(RegExp(`\\b(${YEAR_PATTERN})[-/](\\d{1,2})\\b`));
  if (yearMonthMatch) return`${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  let monthNumberYearMatch = text.match(RegExp(`\\b(\\d{1,2})[-/](${YEAR_PATTERN})\\b`));
  if (monthNumberYearMatch) return`${monthNumberYearMatch[2]}-${monthNumberYearMatch[1].padStart(2, "0")}`;
  let yearOnlyMatch = text.match(RegExp(`^(${YEAR_PATTERN})$`));
  return yearOnlyMatch ? `${yearOnlyMatch[1]}-01` : text
}
function ensureTikTokFullMonth(value) {
  if (!value || "" === (value = String(value).trim())) return value || "";
  if ("present" === value.toLowerCase()) return "Present";
  let normalized = normalizeTikTokYearMonth(value),
    yearMonthMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})-(\\d{1,2})$`));
  if (yearMonthMatch) return`${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  let yearOnlyMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})$`));
  return yearOnlyMatch ? yearOnlyMatch[1] : normalized
}
function parseTikTokYearMonthForDisplay(value) {
  if (!value || "" === (value = String(value).trim()) || "present" === value.toLowerCase()) return { year: "", month: "" };
  let normalized = normalizeTikTokYearMonth(value);
  if ("present" === normalized.toLowerCase()) return { year: "Present", month: "" };
  let yearMonthMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})[-/](\\d{1,2})$`));
  if (yearMonthMatch) return { year: yearMonthMatch[1], month: yearMonthMatch[2].padStart(2, "0") };
  let yearOnlyMatch = normalized.match(RegExp(`^(${YEAR_PATTERN})$`));
  return yearOnlyMatch ? { year: yearOnlyMatch[1], month: "" } : { year: normalized, month: "" }
}
