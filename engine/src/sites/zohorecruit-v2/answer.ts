import dayjs from "dayjs";
import { PADDED_MONTH_MAP, MONTH_NAME_MAP } from "../../constants/sites/zohorecruit-v2";
function normalizeMonth(month) {
  if (!month) return month;
  const monthText = month.toString().trim();
  const monthKey = monthText.toLowerCase();
  return MONTH_NAME_MAP[monthKey] ? MONTH_NAME_MAP[monthKey] : PADDED_MONTH_MAP[monthText] ? PADDED_MONTH_MAP[monthText] : monthText;
}
function parseMonthYear(dateText) {
  if (typeof dateText !== "string") return null;
  const dateParts = dateText.trim().split("/");
  if (dateParts.length !== 2 || !/^\d{4}$/.test(dateParts[1]) || Number(dateParts[1]) < 1) return null;
  const monthNumber = normalizeMonth(dateParts[0]);
  return !/^\d{1,2}$/.test(monthNumber) || Number(monthNumber) < 1 || Number(monthNumber) > 12 ? null : {
    month: String(Number(monthNumber)),
    year: dateParts[1]
  };
}
function formatMonthYear(dateValue) {
  if (typeof dateValue !== "string" || !dateValue.trim()) return;
  const trimmedDate = dateValue.trim();
  const isoMatch = trimmedDate.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?(T.*)?$/);
  const usDateMatch = trimmedDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (/^\d{4}[-/]\d/.test(trimmedDate) && !isoMatch) return;
  if (isoMatch || usDateMatch) {
    const year = Number(isoMatch ? isoMatch[1] : usDateMatch[3]);
    const month = Number(isoMatch ? isoMatch[2] : usDateMatch[1]);
    const day = Number(isoMatch ? isoMatch[3] || 1 : usDateMatch[2]);
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return;
    const utcDate = new Date(0);
    utcDate.setUTCFullYear(year, month - 1, day);
    if (utcDate.getUTCFullYear() !== year || utcDate.getUTCMonth() !== month - 1 || utcDate.getUTCDate() !== day || isoMatch?.[4] && !Number.isFinite(Date.parse(trimmedDate))) return;
  }
  const parsedDate = dayjs(trimmedDate);
  return parsedDate.isValid() ? parsedDate.format("MM/YYYY") : undefined;
}
export function formatAnswer(answer, rules) {
  if (answer.regular) for (const [key, value] of Object.entries(answer.regular)) {
    if (!/^(?:(?:current|expected|excepted|desired)\s+)?salary\s*\*?$/i.test(key.trim()) || typeof value !== "string") continue;
    const salaryMatch = value.trim().match(/^(?:[$\u20ac\u00a3]\s*)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/);
    if (salaryMatch) answer.regular[key] = salaryMatch[1].replace(/,/g, "");
  }
  if (answer.workExperience && answer.workExperience.length > 0) for (const experience of answer.workExperience) {
    const startDate = formatMonthYear(experience?.Start);
    if (startDate) {
      if (!Object.hasOwn(experience, "Start date")) experience["Start date"] = startDate;
      if (!Object.hasOwn(experience, "From")) experience.From = experience["Start date"];
      const startMonthYear = parseMonthYear(experience["Start date"]);
      if (startMonthYear) {
        if (!Object.hasOwn(experience, "Start Month")) experience["Start Month"] = startMonthYear.month;
        if (!Object.hasOwn(experience, "Start Year")) experience["Start Year"] = startMonthYear.year;
      }
    }
    const endDate = formatMonthYear(experience?.End);
    if (endDate) {
      if (!Object.hasOwn(experience, "End date")) experience["End date"] = endDate;
      if (!Object.hasOwn(experience, "To")) experience.To = experience["End date"];
      const endMonthYear = parseMonthYear(experience["End date"]);
      if (endMonthYear) {
        if (!Object.hasOwn(experience, "End Month")) experience["End Month"] = endMonthYear.month;
        if (!Object.hasOwn(experience, "End Year")) experience["End Year"] = endMonthYear.year;
      }
    }
    if (experience["Start Month"]) experience["Start Month"] = normalizeMonth(experience["Start Month"]);
    if (experience["End Month"]) experience["End Month"] = normalizeMonth(experience["End Month"]);
    if (experience && "isCurrent" in experience) experience["I currently work here"] = experience.isCurrent;
  }
  if (answer.education && answer.education.length > 0) for (const education of answer.education) {
    const startDate = formatMonthYear(education?.Start);
    if (startDate) {
      if (!Object.hasOwn(education, "Start date")) education["Start date"] = startDate;
      if (!Object.hasOwn(education, "From")) education.From = education["Start date"];
      const startMonthYear = parseMonthYear(education["Start date"]);
      if (startMonthYear) {
        if (!Object.hasOwn(education, "Start Month")) education["Start Month"] = startMonthYear.month;
        if (!Object.hasOwn(education, "Start Year")) education["Start Year"] = startMonthYear.year;
      }
    }
    const endDate = formatMonthYear(education?.End);
    if (endDate) {
      if (!Object.hasOwn(education, "End date")) education["End date"] = endDate;
      if (!Object.hasOwn(education, "To")) education.To = education["End date"];
      const endMonthYear = parseMonthYear(education["End date"]);
      if (endMonthYear) {
        if (!Object.hasOwn(education, "End Month")) education["End Month"] = endMonthYear.month;
        if (!Object.hasOwn(education, "End Year")) education["End Year"] = endMonthYear.year;
      }
    }
    if (education["Start Month"]) education["Start Month"] = normalizeMonth(education["Start Month"]);
    if (education["End Month"]) education["End Month"] = normalizeMonth(education["End Month"]);
    if (education?.Study) education["Field of Study"] = education.Study;
  }
  return answer;
}
