import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { STATE_MAP } from "../../constants/general";
export function formatDate(value) {
  let parsedDate;
  if (!value) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    const fullDateMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/);
    const yearMonthMatch = trimmed.match(/^(\d{4})-(\d{1,2})$/);
    if (fullDateMatch) {
      const [, year, month, day, timeSuffix] = fullDateMatch;
      const normalizedDate = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
      const strictDate = dayjs(normalizedDate, "YYYY-MM-DD", true);
      if (!strictDate.isValid() || timeSuffix && !/^[Tt ]\d/.test(timeSuffix)) return "";
      parsedDate = timeSuffix ? dayjs(trimmed) : strictDate;
    } else parsedDate = /^\d{2}\/\d{2}\/\d{4}$/.test(trimmed) ? dayjs(trimmed, "MM/DD/YYYY", true) : yearMonthMatch ? dayjs(`${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`, "YYYY-MM", true) : dayjs(trimmed);
  } else parsedDate = dayjs(value);
  return parsedDate.isValid() ? parsedDate.format("MM/DD/YYYY") : "";
}
function parseKnownDate(value) {
  if (typeof value !== "string") return null;
  const formats = ["YYYY-MM-DD", "YYYY-MM", "MM/DD/YYYY", "MMMM D, YYYY", "MMM YYYY"];
  const parsedDate = dayjs(value, formats, true);
  return parsedDate.isValid() ? parsedDate : null;
}
function isEmptyValue(value) {
  return value == null || (typeof value === "string" ? value.trim() === "" : Array.isArray(value) && value.every(isEmptyValue));
}
export function formatAnswer(answer) {
  if (answer.regular && isEmptyValue(answer.regular.State) && STATE_MAP[answer.state]) answer.regular.State = STATE_MAP[answer.state] ?? answer.regular.State;
  if (answer.workExperience && answer.workExperience.length > 0) {
    for (const experience of answer.workExperience) if (experience?.isCurrent !== undefined) {
      const isCurrent = experience.isCurrent === true || experience.isCurrent === "true" || experience.isCurrent === "True" || experience.isCurrent === 1 || experience.isCurrent === "1";
      if (isCurrent) {
        experience["End Date"] = "current";
        continue;
      }
    }
  }
  for (const education of answer.education || []) {
    const yearsCompleted = education?.["College (years completed)"];
    const hasNumericYears = typeof yearsCompleted === "number" ? Number.isFinite(yearsCompleted) : typeof yearsCompleted === "string" && /^\d+(?:\.\d+)?$/.test(yearsCompleted.trim());
    const startDate = parseKnownDate(education?.Start);
    const endDate = parseKnownDate(education?.End);
    if (hasNumericYears && startDate && endDate && endDate.valueOf() >= startDate.valueOf()) education["College (years completed)"] = endDate.year() - startDate.year();
  }
  return answer;
}
dayjs.extend(customParseFormat);
