import dayjs from "dayjs";
import { applyCoverLetterTextToAnswer } from "../../fill/methods/cover-letter";
import { isWorkableYearOnlyValue, isWorkableCurrentDateValue } from "./date";
function parseStrictDate(value) {
  if (typeof value !== "string") return null;
  const trimmedValue = value.trim();
  if (/^\d{4}$/.test(trimmedValue)) return null;
  const yearFirstMatch = /^(\d{4})([-/])(\d{1,2})(?:\2(\d{1,2}))?(?:T.*)?$/.exec(trimmedValue);
  const monthFirstMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmedValue);
  if (/^\d{4}[-/]\d/.test(trimmedValue) && !yearFirstMatch) return null;
  if (yearFirstMatch || monthFirstMatch) {
    const year = Number(yearFirstMatch ? yearFirstMatch[1] : monthFirstMatch[3]);
    const month = Number(yearFirstMatch ? yearFirstMatch[3] : monthFirstMatch[1]);
    const day = Number(yearFirstMatch ? yearFirstMatch[4] || 1 : monthFirstMatch[2]);
    const checkDate = new Date(0);
    checkDate.setFullYear(year, month - 1, day);
    if (checkDate.getFullYear() !== year || checkDate.getMonth() !== month - 1 || checkDate.getDate() !== day) return null;
  }
  const parsedDate = dayjs(trimmedValue);
  return parsedDate.isValid() ? parsedDate : null;
}
function formatWorkableMonthYear(value) {
  return isWorkableYearOnlyValue(value) || isWorkableCurrentDateValue(value) ? String(Array.isArray(value) ? value[0] : value).trim() : parseStrictDate(value)?.format("MM/YYYY") ?? null;
}
export function formatAnswer(answer, coverLetter?) {
  const formattedAnswer = applyCoverLetterTextToAnswer(answer, coverLetter, ["Cover letter", "Cover Letter"]);
  if (formattedAnswer.regular && formattedAnswer.regular?.["Available Start Date"]) {
    const availableStartDate = formattedAnswer.regular["Available Start Date"];
    const parsedStartDate = parseStrictDate(availableStartDate);
    if (parsedStartDate) formattedAnswer.regular["Available Start Date"] = parsedStartDate.format("YYYY-MM-DD");
  }
  if (formattedAnswer.workExperience && formattedAnswer.workExperience.length > 0) for (const experience of formattedAnswer.workExperience) {
    if (experience?.Start) {
      const formattedStart = formatWorkableMonthYear(experience.Start);
      if (formattedStart) {
        if (!Object.hasOwn(experience, "Start date")) experience["Start date"] = formattedStart;
        if (!Object.hasOwn(experience, "From")) experience.From = experience["Start date"];
      }
    }
    if (experience?.End) {
      const formattedEnd = formatWorkableMonthYear(experience.End);
      if (formattedEnd) {
        if (!Object.hasOwn(experience, "End date")) experience["End date"] = formattedEnd;
        if (!Object.hasOwn(experience, "To")) experience.To = experience["End date"];
      }
    }
    if (experience && "isCurrent" in experience && !Object.hasOwn(experience, "I currently work here")) experience["I currently work here"] = experience.isCurrent;
    if (experience && !Object.hasOwn(experience, "I currently work here") && isWorkableCurrentDateValue(experience["End date"])) experience["I currently work here"] = true;
  }
  if (formattedAnswer.education && formattedAnswer.education.length > 0) for (const education of formattedAnswer.education) {
    if (education?.Start) {
      const formattedStart = formatWorkableMonthYear(education.Start);
      if (formattedStart) {
        if (!Object.hasOwn(education, "Start date")) education["Start date"] = formattedStart;
        if (!Object.hasOwn(education, "From")) education.From = education["Start date"];
      }
    }
    if (education?.End) {
      const formattedEnd = formatWorkableMonthYear(education.End);
      if (formattedEnd) {
        if (!Object.hasOwn(education, "End date")) education["End date"] = formattedEnd;
        if (!Object.hasOwn(education, "To")) education.To = education["End date"];
      }
    }
    if (education?.Study && !Object.hasOwn(education, "Field of Study")) education["Field of Study"] = education.Study;
  }
  if (formattedAnswer.regular?.["Family Law Experience"] && formattedAnswer.regular?.["Family Law Experience"].toString().toLowerCase().trim().match(/^no(?:[.!]|\s+(?:experience|family\s+law\s+experience)[.!]?)?$/)) formattedAnswer.regular["Family Law Experience"] = "0";
  return formattedAnswer;
}
