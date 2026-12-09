import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { isEmpty } from "./lang";
dayjs.extend(relativeTime);
const formatResumeDate = (date = "", isCurrent) => isCurrent ? "Present" : date?.length === 10 || date?.length === 7 ? dayjs(date).format("MMM YYYY") : date;
export const getResumeDateRange = ({
  startDate,
  completionDate,
  isCurrent
}) => {
  const formattedStart = formatResumeDate(startDate, false);
  const formattedEnd = formatResumeDate(completionDate, isCurrent);
  return isEmpty(formattedStart) && isEmpty(formattedEnd) ? "" : isEmpty(formattedStart) || isEmpty(formattedEnd) ? formattedStart || formattedEnd : `${formattedStart} - ${formattedEnd}`;
};
export const transFormDateNumberToEg = (dateString, part) => {
  const getEmptyResult = () => part ? "" : ["", "", ""];
  if (typeof dateString !== "string") return getEmptyResult();
  const trimmedDate = dateString.trim();
  const isoMatch = trimmedDate.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  const slashMatch = trimmedDate.match(/^(\d{1,2})([-/])(\d{1,2})\2(\d{4})$/);
  const compactMatch = trimmedDate.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!isoMatch && !slashMatch && !compactMatch) return getEmptyResult();
  const year = isoMatch?.[1] || slashMatch?.[4] || compactMatch[1];
  const month = isoMatch?.[2] || slashMatch?.[1] || compactMatch[2];
  const day = isoMatch ? isoMatch[3] || "" : slashMatch?.[3] || compactMatch[3];
  const validationDate = new Date(0);
  validationDate.setUTCFullYear(Number(year), Number(month) - 1, Number(day || 1));
  if (Number(year) < 1 || validationDate.getUTCFullYear() !== Number(year) || validationDate.getUTCMonth() !== Number(month) - 1 || validationDate.getUTCDate() !== Number(day || 1)) return getEmptyResult();
  const monthName = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(month) - 1];
  if (part) switch (part.toLowerCase()) {
    case "year":
      return year;
    case "day":
      return day ? String(Number(day)) : "";
    default:
      return monthName;
  }
  return [monthName, year, day];
};
