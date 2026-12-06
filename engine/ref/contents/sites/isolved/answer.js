var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildExperienceFieldStatus", () => buildExperienceFieldStatus),
  parcelHelpers.export(exports, "buildEducationFieldStatus", () => buildEducationFieldStatus),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
let MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"
  ];
function formatMonthOption(month) {
  let monthNumber = Number(month);
  return !Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12
    ? null
    : [`${String(monthNumber).padStart(2, "0")} / ${MONTH_ABBREVIATIONS[monthNumber - 1]}`]
}
function parseDateValue(value) {
  if (null == value) return null;
  let text = String(Array.isArray(value) ? value[0] : value).trim();
  if (!text) return null;
  let yearMonthMatch = text.match(/^(\d{4})[-/](\d{1,2})$/);
  if (yearMonthMatch) {
    let monthOption = formatMonthOption(yearMonthMatch[2]);
    return monthOption ? { year: yearMonthMatch[1], month: monthOption } : null
  }
  let yearMatch = text.match(/^(\d{4})$/);
  if (yearMatch) return { year: yearMatch[1], month: formatMonthOption("1") };
  let monthYearMatch = text.match(/^([A-Za-z]+)\s+(\d{4})$/) || text.match(/^(\d{4})\s+([A-Za-z]+)$/);
  if (monthYearMatch) {
    let[, first, second] = monthYearMatch,
      monthName = /^\d{4}$/.test(first) ? second : first,
      year = /^\d{4}$/.test(first) ? first : second,
      monthIndex = MONTH_ABBREVIATIONS.findIndex((abbreviation, index) => abbreviation.toLowerCase() === monthName.toLowerCase()
        || MONTH_NAMES[index].toLowerCase() === monthName.toLowerCase());
    if (-1 !== monthIndex) return { year: year, month: formatMonthOption(String(monthIndex + 1)) }
  }
  return null
}
function toDate(year, month) {
  let monthIndex = 0;
  if (month && month[0]) {
    let monthNumber = parseInt(month[0], 10);
    isNaN(monthNumber) || (monthIndex = monthNumber - 1)
  }
  return new Date(Number(year), monthIndex)
}
function sanitizeDateRange(start, end) {
  let now = new Date,
    startDate = start ? toDate(start.year, start.month) : null,
    endDate = end ? toDate(end.year, end.month) : null;
  return startDate && startDate > now && (start = null, startDate = null),
    endDate && endDate > now && (end = null, endDate = null),
    startDate && endDate && startDate > endDate && (start = null, end = null),
    { start: start, end: end }
}
function normalizeEmploymentDates(experience) {
  let readBoundaryDate = boundary => {
      if (null != experience[boundary] && String(experience[boundary]).trim()) return parseDateValue(experience[boundary]);
      let yearValue = experience[`Dates Employed Year ${boundary} Date`],
        monthValue = experience[`Dates Employed Month ${boundary} Date`],
        monthText = Array.isArray(monthValue) ? monthValue[0] : monthValue;
      if (!/^\d{4}$/.test(String(yearValue ?? "").trim())) return null;
      let monthMatch = String(monthText ?? "").trim().match(/^(\d{1,2})(?:\s*\/\s*([A-Za-z]+))?$/);
      if (!monthMatch) return null;
      let monthOption = formatMonthOption(monthMatch[1]);
      return !monthOption
        || monthMatch[2] && monthMatch[2].toLowerCase() !== MONTH_ABBREVIATIONS[Number(monthMatch[1]) - 1].toLowerCase()
        ? null
        : { year: String(yearValue).trim(), month: monthOption }
    },
    parsedStart = readBoundaryDate("Start"),
    parsedEnd = readBoundaryDate("End");
  for (let side of ["Start", "End"])
    delete experience[`Dates Employed Month ${side} Date`],
      delete experience[`Dates Employed Year ${side} Date`];
  let endValue = experience.End,
    currentFlag = String(Array.isArray(experience.isCurrent) ? experience.isCurrent[0] : experience.isCurrent ?? "")
      .trim()
      .toLowerCase(),
    isCurrent = "true" === currentFlag
      || "yes" === currentFlag
      || "1" === currentFlag
      || "present" === String(endValue ?? "").trim().toLowerCase();
  if (isCurrent) {
    let{ start: currentStart } = sanitizeDateRange(parsedStart, null);
    currentStart
      && (experience["Dates Employed Month Start Date"] = currentStart.month,
        experience["Dates Employed Year Start Date"] = currentStart.year),
      experience["This is my current Employer"] = "1",
      delete experience["Dates Employed Month End Date"],
      delete experience["Dates Employed Year End Date"];
    return
  }
  let{ start: start, end: end } = sanitizeDateRange(parsedStart, parsedEnd);
  start
    && (experience["Dates Employed Month Start Date"] = start.month,
      experience["Dates Employed Year Start Date"] = start.year),
    end
      && (experience["Dates Employed Month End Date"] = end.month,
        experience["Dates Employed Year End Date"] = end.year)
}
function normalizeEducation(education) {
  let normalized = { ...education },
    study = normalized.Study || normalized["Field of Study"] || normalized["Major/Course of Study"];
  return study && (normalized["Major/Course of Study"] = study,
    normalized.Study = study),
    !normalized.State && normalized["State/Province"] && (normalized.State = normalized["State/Province"]),
    normalized
}
function buildExperienceFieldStatus(experienceCount) {
  let fieldStatuses = [];
  for (let i = 0; i < experienceCount; i++)
    fieldStatuses.push({ label: `Employment ${i + 1}`, required: true });
  return fieldStatuses
}
function buildEducationFieldStatus(educationCount) {
  let fieldStatuses = [];
  for (let i = 0; i < educationCount; i++)
    fieldStatuses.push({ label: `Education ${i + 1}`, required: true });
  return fieldStatuses
}
function formatAnswer(answer) {
  return {
    ...answer,
    education: answer.education.map(education => normalizeEducation(education)),
    workExperience: answer.workExperience.map(experience => {
      let formattedExperience = { ...experience };
      normalizeEmploymentDates(formattedExperience);
      let isCurrentEmployer = (() => {
        let currentValue = formattedExperience["This is my current Employer"],
          currentText = String(Array.isArray(currentValue) ? currentValue[0] : currentValue).toLowerCase();
        return "true" === currentText || "yes" === currentText || "1" === currentText
      })();
      return isCurrentEmployer && (formattedExperience["This is my current Employer"] = "1"),
        formattedExperience
    })
  }
}
