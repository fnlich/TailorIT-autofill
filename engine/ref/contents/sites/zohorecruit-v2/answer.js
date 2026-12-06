var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs);
let PADDED_MONTH_MAP = {
    "01": "1",
    "02": "2",
    "03": "3",
    "04": "4",
    "05": "5",
    "06": "6",
    "07": "7",
    "08": "8",
    "09": "9",
    10: "10",
    11: "11",
    12: "12"
  },
  MONTH_NAME_MAP = {
    january: "1",
    february: "2",
    march: "3",
    april: "4",
    may: "5",
    june: "6",
    july: "7",
    august: "8",
    september: "9",
    october: "10",
    november: "11",
    december: "12",
    jan: "1",
    feb: "2",
    mar: "3",
    apr: "4",
    jun: "6",
    jul: "7",
    aug: "8",
    sep: "9",
    oct: "10",
    nov: "11",
    dec: "12"
  };
function normalizeMonth(month) {
  if (!month) return month;
  let monthText = month.toString().trim(),
    monthKey = monthText.toLowerCase();
  return MONTH_NAME_MAP[monthKey]
    ? MONTH_NAME_MAP[monthKey]
    : PADDED_MONTH_MAP[monthText] ? PADDED_MONTH_MAP[monthText] : monthText
}
function parseMonthYear(dateText) {
  if ("string" != typeof dateText) return null;
  let dateParts = dateText.trim().split("/");
  if (2 !== dateParts.length || !/^\d{4}$/.test(dateParts[1]) || 1 > Number(dateParts[1])) return null;
  let monthNumber = normalizeMonth(dateParts[0]);
  return !/^\d{1,2}$/.test(monthNumber) || 1 > Number(monthNumber) || Number(monthNumber) > 12
    ? null
    : { month: String(Number(monthNumber)), year: dateParts[1] }
}
function formatMonthYear(dateValue) {
  if ("string" != typeof dateValue || !dateValue.trim()) return;
  let trimmedDate = dateValue.trim(),
    isoMatch = trimmedDate.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?(T.*)?$/),
    usDateMatch = trimmedDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (/^\d{4}[-/]\d/.test(trimmedDate) && !isoMatch) return;
  if (isoMatch || usDateMatch) {
    let year = Number(isoMatch ? isoMatch[1] : usDateMatch[3]),
      month = Number(isoMatch ? isoMatch[2] : usDateMatch[1]),
      day = Number(isoMatch ? isoMatch[3] || 1 : usDateMatch[2]);
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return;
    let utcDate = new Date(0);
    if (utcDate.setUTCFullYear(year, month - 1, day),
      utcDate.getUTCFullYear() !== year
        || utcDate.getUTCMonth() !== month - 1
        || utcDate.getUTCDate() !== day
        || isoMatch?.[4] && !Number.isFinite(Date.parse(trimmedDate)))
      return
  }
  let parsedDate = (0, _dayjsDefault.default)(trimmedDate);
  return parsedDate.isValid() ? parsedDate.format("MM/YYYY") : undefined
}
function formatAnswer(answer, rules) {
  if (answer.regular)
    for (let[key, value]of Object.entries(answer.regular)) {
      if (!/^(?:(?:current|expected|excepted|desired)\s+)?salary\s*\*?$/i.test(key.trim()) || "string" != typeof value)
        continue;
      let salaryMatch = value.trim().match(/^(?:[$\u20ac\u00a3]\s*)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/);
      salaryMatch && (answer.regular[key] = salaryMatch[1].replace(/,/g, ""))
    }
  if (answer.workExperience && answer.workExperience.length > 0)
    for (let experience of answer.workExperience) {
      let startDate = formatMonthYear(experience?.Start);
      if (startDate) {
        Object.hasOwn(experience, "Start date") || (experience["Start date"] = startDate),
          Object.hasOwn(experience, "From") || (experience.From = experience["Start date"]);
        let startMonthYear = parseMonthYear(experience["Start date"]);
        startMonthYear
          && (Object.hasOwn(experience, "Start Month") || (experience["Start Month"] = startMonthYear.month),
            Object.hasOwn(experience, "Start Year") || (experience["Start Year"] = startMonthYear.year))
      }
      let endDate = formatMonthYear(experience?.End);
      if (endDate) {
        Object.hasOwn(experience, "End date") || (experience["End date"] = endDate),
          Object.hasOwn(experience, "To") || (experience.To = experience["End date"]);
        let endMonthYear = parseMonthYear(experience["End date"]);
        endMonthYear
          && (Object.hasOwn(experience, "End Month") || (experience["End Month"] = endMonthYear.month),
            Object.hasOwn(experience, "End Year") || (experience["End Year"] = endMonthYear.year))
      }
      experience["Start Month"] && (experience["Start Month"] = normalizeMonth(experience["Start Month"])),
        experience["End Month"] && (experience["End Month"] = normalizeMonth(experience["End Month"])),
        experience && "isCurrent" in experience && (experience["I currently work here"] = experience.isCurrent)
    }
  if (answer.education && answer.education.length > 0)
    for (let education of answer.education) {
      let startDate = formatMonthYear(education?.Start);
      if (startDate) {
        Object.hasOwn(education, "Start date") || (education["Start date"] = startDate),
          Object.hasOwn(education, "From") || (education.From = education["Start date"]);
        let startMonthYear = parseMonthYear(education["Start date"]);
        startMonthYear
          && (Object.hasOwn(education, "Start Month") || (education["Start Month"] = startMonthYear.month),
            Object.hasOwn(education, "Start Year") || (education["Start Year"] = startMonthYear.year))
      }
      let endDate = formatMonthYear(education?.End);
      if (endDate) {
        Object.hasOwn(education, "End date") || (education["End date"] = endDate),
          Object.hasOwn(education, "To") || (education.To = education["End date"]);
        let endMonthYear = parseMonthYear(education["End date"]);
        endMonthYear
          && (Object.hasOwn(education, "End Month") || (education["End Month"] = endMonthYear.month),
            Object.hasOwn(education, "End Year") || (education["End Year"] = endMonthYear.year))
      }
      education["Start Month"] && (education["Start Month"] = normalizeMonth(education["Start Month"])),
        education["End Month"] && (education["End Month"] = normalizeMonth(education["End Month"])),
        education?.Study && (education["Field of Study"] = education.Study)
    }
  return answer
}
