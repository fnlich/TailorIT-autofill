import { MONTH_NAMES } from "../../constants/sites/shared";
export function formatDate(dateString) {
  if (!dateString?.trim()) return "";
  const trimmed = dateString.trim();
  const isoDateMatch = trimmed.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  const isoDateTimeMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T ]/);
  const slashYearFirstMatch = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  const slashMonthFirstMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const monthNameMatch = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
  const yearFirstMatch = isoDateMatch || isoDateTimeMatch || slashYearFirstMatch;
  if (yearFirstMatch || slashMonthFirstMatch || monthNameMatch) {
    const year = Number(yearFirstMatch?.[1] || slashMonthFirstMatch?.[3] || monthNameMatch?.[3]);
    const monthIndex = yearFirstMatch ? Number(yearFirstMatch[2]) - 1 : slashMonthFirstMatch ? Number(slashMonthFirstMatch[1]) - 1 : MONTH_NAMES.findIndex(monthName => monthName.toLowerCase() === monthNameMatch[1].toLowerCase() || monthName.slice(0, 3).toLowerCase() === monthNameMatch[1].toLowerCase() || monthName === "September" && monthNameMatch[1].toLowerCase() === "sept");
    const day = Number(yearFirstMatch ? yearFirstMatch[3] || 1 : slashMonthFirstMatch ? slashMonthFirstMatch[2] : monthNameMatch[2]);
    const date = new Date(year, monthIndex, day);
    if (year < 1000 || monthIndex < 0 || monthIndex > 11 || date.getFullYear() !== year || date.getMonth() !== monthIndex || date.getDate() !== day) return "";
    if (monthNameMatch && dateString === trimmed) return dateString;
    if (isoDateTimeMatch) {
      const parsedDateTime = new Date(trimmed);
      return isNaN(parsedDateTime.getTime()) ? "" : `${MONTH_NAMES[parsedDateTime.getMonth()]} ${parsedDateTime.getDate()}, ${parsedDateTime.getFullYear()}`;
    }
    return `${MONTH_NAMES[monthIndex]} ${day}, ${year}`;
  }
  const parsedDate = new Date(trimmed);
  return isNaN(parsedDate.getTime()) ? dateString : `${MONTH_NAMES[parsedDate.getMonth()]} ${parsedDate.getDate()}, ${parsedDate.getFullYear()}`;
}
export function withFreshteamEmploymentTitle(answer) {
  const companyName = Object.entries(answer).find(([key]) => key.trim().toLowerCase() === "company/business name")?.[1];
  return companyName ? {
    ...answer,
    Company: companyName
  } : answer;
}
