var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getResumeDateRange", () => getResumeDateRange),
  parcelHelpers.export(exports, "transFormDateNumberToEg", () => transFormDateNumberToEg);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _relativeTime = require("dayjs/plugin/relativeTime"),
  _relativeTimeDefault = parcelHelpers.interopDefault(_relativeTime),
  _lang = require("./lang");
(0, _dayjsDefault.default).extend(_relativeTimeDefault.default);
let formatResumeDate = (date = "", isCurrent) => isCurrent
    ? "Present"
    : date?.length === 10 || date?.length === 7 ? (0, _dayjsDefault.default)(date).format("MMM YYYY") : date,
  getResumeDateRange = ({ startDate: startDate, completionDate: completionDate, isCurrent: isCurrent }) => {
    let formattedStart = formatResumeDate(startDate, false),
      formattedEnd = formatResumeDate(completionDate, isCurrent);
    return (0, _lang.isEmpty)(formattedStart) && (0, _lang.isEmpty)(formattedEnd)
      ? ""
      : (0, _lang.isEmpty)(formattedStart) || (0, _lang.isEmpty)(formattedEnd)
        ? formattedStart || formattedEnd
        : `${formattedStart} - ${formattedEnd}`
  },
  transFormDateNumberToEg = (dateString, part) => {
    let getEmptyResult = () => part ? "" : ["", "", ""];
    if ("string" != typeof dateString) return getEmptyResult();
    let trimmedDate = dateString.trim(),
      isoMatch = trimmedDate.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/),
      slashMatch = trimmedDate.match(/^(\d{1,2})([-/])(\d{1,2})\2(\d{4})$/),
      compactMatch = trimmedDate.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (!isoMatch && !slashMatch && !compactMatch) return getEmptyResult();
    let year = isoMatch?.[1] || slashMatch?.[4] || compactMatch[1],
      month = isoMatch?.[2] || slashMatch?.[1] || compactMatch[2],
      day = isoMatch ? isoMatch[3] || "" : slashMatch?.[3] || compactMatch[3],
      validationDate = new Date(0);
    if (validationDate.setUTCFullYear(Number(year), Number(month) - 1, Number(day || 1)),
      1 > Number(year)
        || validationDate.getUTCFullYear() !== Number(year)
        || validationDate.getUTCMonth() !== Number(month) - 1
        || validationDate.getUTCDate() !== Number(day || 1))
      return getEmptyResult();
    let monthName = [
      "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
      "November", "December"
    ][Number(month) - 1];
    if (part)
      switch (part.toLowerCase()) {
        case "year":
          return year;
        case "day":
          return day ? String(Number(day)) : "";
        default:
          return monthName
      }
    return [monthName, year, day]
  }
