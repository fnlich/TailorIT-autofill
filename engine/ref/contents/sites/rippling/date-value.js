var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function parseRipplingCalendarDate(value) {
  let text = String(value ?? "").trim(),
    isoMatch = text.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/),
    usDateMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (isoMatch || usDateMatch) {
    let year = Number(isoMatch ? isoMatch[1] : usDateMatch[3]),
      month = Number(isoMatch ? isoMatch[2] : usDateMatch[1]),
      day = Number(isoMatch ? isoMatch[3] || 1 : usDateMatch[2]),
      localDate = new Date(0);
    return localDate.setFullYear(year, month - 1, day),
      localDate.setHours(12, 0, 0, 0),
      year >= 1 && localDate.getFullYear() === year && localDate.getMonth() === month - 1 && localDate.getDate() === day
        ? localDate
        : null
  }
  let isoDateTimeMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[Tt ]|$)/),
    monthNameMatch = text.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s|$)/)
      || text.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})(?:\s|$)/);
  if (isoDateTimeMatch || monthNameMatch) {
    let monthNames = [
        "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
        "november", "december"
      ],
      isMonthFirst = monthNameMatch && /^[A-Za-z]/.test(monthNameMatch[1]),
      monthToken = monthNameMatch ? monthNameMatch[isMonthFirst ? 1 : 2].toLowerCase() : "",
      normalizedMonth = "sept" === monthToken ? "sep" : monthToken,
      parsedMonth = isoDateTimeMatch
        ? Number(isoDateTimeMatch[2])
        : monthNames.findIndex(monthName => monthName === normalizedMonth || monthName.slice(0, 3) === normalizedMonth) + 1,
      parsedDay = isoDateTimeMatch ? Number(isoDateTimeMatch[3]) : Number(monthNameMatch[isMonthFirst ? 2 : 1]),
      parsedYear = Number(isoDateTimeMatch ? isoDateTimeMatch[1] : monthNameMatch[3]),
      utcDate = new Date(0);
    if (utcDate.setUTCFullYear(parsedYear, parsedMonth - 1, parsedDay),
      parsedYear < 1
        || parsedMonth < 1
        || utcDate.getUTCFullYear() !== parsedYear
        || utcDate.getUTCMonth() !== parsedMonth - 1
        || utcDate.getUTCDate() !== parsedDay)
      return null
  }
  let fallbackDate = new Date(text);
  return isNaN(fallbackDate.getTime()) ? null : fallbackDate
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "parseRipplingCalendarDate", () => parseRipplingCalendarDate)
