export function getAvatureDateFormat(input) {
  const inputType = String(input?.getAttribute?.("type") || input?.type || "").toLowerCase();
  if (inputType === "date") return "YYYY-MM-DD";
  if (inputType === "month") return "YYYY-MM";
  for (const attributeName of ["placeholder", "pattern", "title", "aria-label", "aria-description"]) {
    const attributeValue = input?.getAttribute?.(attributeName) || "";
    const formatMatch = attributeValue.match(/\b(?:yyyy([/. -])mm\1dd|dd([/. -])mm\2(?:yyyy|yy)|mm([/. -])dd\3(?:yyyy|yy)|yyyy([/. -])mm)\b/i);
    if (formatMatch) return formatMatch[0].toUpperCase();
  }
}
export function normalizeAvatureDateFillValue(input, fillValue) {
  let year;
  let month;
  let day;
  const dateFormat = getAvatureDateFormat(input);
  const trimmedValue = fillValue.trim();
  if (!trimmedValue) return;
  const isoMatch = trimmedValue.match(/^(\d{4})[-/. ](\d{1,2})(?:[-/. ](\d{1,2}))?$/);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3] || 1);
  } else {
    const numericMatch = trimmedValue.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/);
    if (!numericMatch || !dateFormat || !/^(MM|DD)/.test(dateFormat)) return;
    year = Number(numericMatch[3]);
    if (numericMatch[3].length === 2) {
      if (dateFormat.includes("YYYY")) return;
      year += 2000;
    }
    month = Number(numericMatch[dateFormat.startsWith("MM") ? 1 : 2]);
    day = Number(numericMatch[dateFormat.startsWith("DD") ? 1 : 2]);
  }
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return;
  const yearText = String(year).padStart(4, "0");
  const monthText = String(month).padStart(2, "0");
  const dayText = String(day).padStart(2, "0");
  return dateFormat ? dateFormat.replace("YYYY", yearText).replace("YY", yearText.slice(-2)).replace("MM", monthText).replace("DD", dayText) : trimmedValue;
}
