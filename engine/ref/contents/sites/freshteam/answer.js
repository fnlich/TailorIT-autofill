var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatDate", () => formatDate),
  parcelHelpers.export(
    exports,
    "withFreshteamEmploymentTitle",
    () => withFreshteamEmploymentTitle
  );
let MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"
];
function formatDate(dateString) {
  if (!dateString?.trim()) return "";
  let trimmed = dateString.trim(),
    isoDateMatch = trimmed.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/),
    isoDateTimeMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T ]/),
    slashYearFirstMatch = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/),
    slashMonthFirstMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/),
    monthNameMatch = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/),
    yearFirstMatch = isoDateMatch || isoDateTimeMatch || slashYearFirstMatch;
  if (yearFirstMatch || slashMonthFirstMatch || monthNameMatch) {
    let year = Number(yearFirstMatch?.[1] || slashMonthFirstMatch?.[3] || monthNameMatch?.[3]),
      monthIndex = yearFirstMatch
        ? Number(yearFirstMatch[2]) - 1
        : slashMonthFirstMatch
          ? Number(slashMonthFirstMatch[1]) - 1
          : MONTH_NAMES.findIndex(monthName => monthName.toLowerCase() === monthNameMatch[1].toLowerCase()
            || monthName.slice(0, 3).toLowerCase() === monthNameMatch[1].toLowerCase()
            || "September" === monthName && "sept" === monthNameMatch[1].toLowerCase()),
      day = Number(yearFirstMatch ? yearFirstMatch[3] || 1 : slashMonthFirstMatch ? slashMonthFirstMatch[2] : monthNameMatch[2]),
      date = new Date(year, monthIndex, day);
    if (year < 1e3
      || monthIndex < 0
      || monthIndex > 11
      || date.getFullYear() !== year
      || date.getMonth() !== monthIndex
      || date.getDate() !== day) return "";
    if (monthNameMatch && dateString === trimmed) return dateString;
    if (isoDateTimeMatch) {
      let parsedDateTime = new Date(trimmed);
      return isNaN(parsedDateTime.getTime())
        ? ""
        : `${MONTH_NAMES[parsedDateTime.getMonth()]} ${parsedDateTime.getDate()}, ${parsedDateTime.getFullYear()}`
    }
    return`${MONTH_NAMES[monthIndex]} ${day}, ${year}`
  }
  let parsedDate = new Date(trimmed);
  return isNaN(parsedDate.getTime())
    ? dateString
    : `${MONTH_NAMES[parsedDate.getMonth()]} ${parsedDate.getDate()}, ${parsedDate.getFullYear()}`
}
function withFreshteamEmploymentTitle(answer) {
  let companyName = Object.entries(answer).find(([key]) => "company/business name" === key.trim().toLowerCase())?.[1];
  return companyName ? { ...answer, Company: companyName } : answer
}
