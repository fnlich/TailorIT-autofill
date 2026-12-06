var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getAvatureDateFormat(input) {
  let inputType = String(input?.getAttribute?.("type") || input?.type || "").toLowerCase();
  if ("date" === inputType) return "YYYY-MM-DD";
  if ("month" === inputType) return "YYYY-MM";
  for (let attributeName of ["placeholder", "pattern", "title", "aria-label", "aria-description"]) {
    let attributeValue = input?.getAttribute?.(attributeName) || "",
      formatMatch = attributeValue.match(/\b(?:yyyy([/. -])mm\1dd|dd([/. -])mm\2(?:yyyy|yy)|mm([/. -])dd\3(?:yyyy|yy)|yyyy([/. -])mm)\b/i);
    if (formatMatch) return formatMatch[0].toUpperCase()
  }
}
function normalizeAvatureDateFillValue(input, fillValue) {
  let year, month, day;
  let dateFormat = getAvatureDateFormat(input),
    trimmedValue = fillValue.trim();
  if (!trimmedValue) return;
  let isoMatch = trimmedValue.match(/^(\d{4})[-/. ](\d{1,2})(?:[-/. ](\d{1,2}))?$/);
  if (isoMatch) year = Number(isoMatch[1]),
    month = Number(isoMatch[2]),
    day = Number(isoMatch[3] || 1);
  else {
    let numericMatch = trimmedValue.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/);
    if (!numericMatch || !dateFormat || !/^(MM|DD)/.test(dateFormat)) return;
    if (year = Number(numericMatch[3]), 2 === numericMatch[3].length) {
      if (dateFormat.includes("YYYY")) return;
      year += 2e3
    }
    month = Number(numericMatch[dateFormat.startsWith("MM") ? 1 : 2]),
      day = Number(numericMatch[dateFormat.startsWith("DD") ? 1 : 2])
  }
  let date = new Date(0);
  if (date.setUTCFullYear(year, month - 1, day),
    year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return;
  let yearText = String(year).padStart(4, "0"),
    monthText = String(month).padStart(2, "0"),
    dayText = String(day).padStart(2, "0");
  return dateFormat
    ? dateFormat
      .replace("YYYY", yearText)
      .replace("YY", yearText.slice(-2))
      .replace(
        "MM",
        monthText
      )
      .replace(
        "DD",
        dayText
      )
    : trimmedValue
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAvatureDateFormat", () => getAvatureDateFormat),
  parcelHelpers.export(
    exports,
    "normalizeAvatureDateFillValue",
    () => normalizeAvatureDateFillValue
  )
