var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeJazzhrDatepickerValue(value) {
  let trimmedValue = value.trim(),
    isoMatch = trimmedValue.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),
    usMatch = trimmedValue.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!isoMatch && !usMatch) return null;
  let year = Number(isoMatch ? isoMatch[1] : usMatch[3]),
    month = Number(isoMatch ? isoMatch[2] : usMatch[1]),
    day = Number(isoMatch ? isoMatch[3] : usMatch[2]),
    date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day),
    year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    ? null
    : `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeJazzhrDatepickerValue",
    () => normalizeJazzhrDatepickerValue
  )
