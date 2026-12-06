var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _coverLetter = require("~contents/methods/cover-letter"),
  _date = require("~contents/sites/workable/date");
function parseStrictDate(value) {
  if ("string" != typeof value) return null;
  let trimmedValue = value.trim();
  if (/^\d{4}$/.test(trimmedValue)) return null;
  let yearFirstMatch = /^(\d{4})([-/])(\d{1,2})(?:\2(\d{1,2}))?(?:T.*)?$/.exec(trimmedValue),
    monthFirstMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmedValue);
  if (/^\d{4}[-/]\d/.test(trimmedValue) && !yearFirstMatch) return null;
  if (yearFirstMatch || monthFirstMatch) {
    let year = Number(yearFirstMatch ? yearFirstMatch[1] : monthFirstMatch[3]),
      month = Number(yearFirstMatch ? yearFirstMatch[3] : monthFirstMatch[1]),
      day = Number(yearFirstMatch ? yearFirstMatch[4] || 1 : monthFirstMatch[2]),
      checkDate = new Date(0);
    if (checkDate.setFullYear(year, month - 1, day),
      checkDate.getFullYear() !== year || checkDate.getMonth() !== month - 1 || checkDate.getDate() !== day)
      return null
  }
  let parsedDate = (0, _dayjsDefault.default)(trimmedValue);
  return parsedDate.isValid() ? parsedDate : null
}
function formatWorkableMonthYear(value) {
  return (0, _date.isWorkableYearOnlyValue)(value) || (0, _date.isWorkableCurrentDateValue)(value)
    ? String(Array.isArray(value) ? value[0] : value).trim()
    : parseStrictDate(value)?.format("MM/YYYY") ?? null
}
function formatAnswer(answer, coverLetter) {
  let formattedAnswer = (0, _coverLetter.applyCoverLetterTextToAnswer)(
    answer,
    coverLetter,
    ["Cover letter", "Cover Letter"]
  );
  if (formattedAnswer.regular && formattedAnswer.regular?.["Available Start Date"]) {
    let availableStartDate = formattedAnswer.regular["Available Start Date"],
      parsedStartDate = parseStrictDate(availableStartDate);
    parsedStartDate && (formattedAnswer.regular["Available Start Date"] = parsedStartDate.format("YYYY-MM-DD"))
  }
  if (formattedAnswer.workExperience && formattedAnswer.workExperience.length > 0)
    for (let experience of formattedAnswer.workExperience) {
      if (experience?.Start) {
        let formattedStart = formatWorkableMonthYear(experience.Start);
        formattedStart
          && (Object.hasOwn(experience, "Start date") || (experience["Start date"] = formattedStart),
            Object.hasOwn(experience, "From") || (experience.From = experience["Start date"]))
      }
      if (experience?.End) {
        let formattedEnd = formatWorkableMonthYear(experience.End);
        formattedEnd
          && (Object.hasOwn(experience, "End date") || (experience["End date"] = formattedEnd),
            Object.hasOwn(experience, "To") || (experience.To = experience["End date"]))
      }
      experience
        && "isCurrent" in experience
        && !Object.hasOwn(experience, "I currently work here")
        && (experience["I currently work here"] = experience.isCurrent),
        experience
          && !Object.hasOwn(experience, "I currently work here")
          && (0, _date.isWorkableCurrentDateValue)(experience["End date"])
          && (experience["I currently work here"] = true)
    }
  if (formattedAnswer.education && formattedAnswer.education.length > 0)
    for (let education of formattedAnswer.education) {
      if (education?.Start) {
        let formattedStart = formatWorkableMonthYear(education.Start);
        formattedStart
          && (Object.hasOwn(education, "Start date") || (education["Start date"] = formattedStart),
            Object.hasOwn(education, "From") || (education.From = education["Start date"]))
      }
      if (education?.End) {
        let formattedEnd = formatWorkableMonthYear(education.End);
        formattedEnd
          && (Object.hasOwn(education, "End date") || (education["End date"] = formattedEnd),
            Object.hasOwn(education, "To") || (education.To = education["End date"]))
      }
      education?.Study && !Object.hasOwn(education, "Field of Study") && (education["Field of Study"] = education.Study)
    }
  return formattedAnswer.regular?.["Family Law Experience"]
    && formattedAnswer.regular?.["Family Law Experience"]
      .toString()
      .toLowerCase()
      .trim()
      .match(/^no(?:[.!]|\s+(?:experience|family\s+law\s+experience)[.!]?)?$/)
    && (formattedAnswer.regular["Family Law Experience"] = "0"),
    formattedAnswer
}
