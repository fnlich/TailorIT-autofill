var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeDate(value) {
  let trimmed = value.trim(),
    isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/),
    usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!isoMatch && !usMatch) return null;
  let year = Number(isoMatch ? isoMatch[1] : usMatch[3]),
    month = Number(isoMatch ? isoMatch[2] : usMatch[1]),
    day = Number(isoMatch ? isoMatch[3] : usMatch[2]),
    date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day),
    date.setUTCHours(0, 0, 0, 0),
    year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    ? null
    : `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${String(year).padStart(4, "0")}`
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeDate", () => normalizeDate)
