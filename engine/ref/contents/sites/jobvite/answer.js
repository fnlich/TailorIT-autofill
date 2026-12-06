var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(exports, "formatDate", () => formatDate);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs);
function toTrimmedString(value) {
  return Array.isArray(value) ? String(value[0] ?? "").trim() : String(value ?? "").trim()
}
function normalizeCountry(value) {
  let country = toTrimmedString(value).toLowerCase();
  return country
    ? "canada" === country || "ca" === country
      ? "Canada"
      : "uk" === country || "united kingdom" === country
        ? "United Kingdom"
        : "us" === country || "usa" === country || "united states" === country || "united states of america" === country
          ? "United States"
          : toTrimmedString(value)
    : ""
}
function normalizeCity(value) {
  let city = toTrimmedString(value);
  return city ? city.split(",")[0]?.trim() || city : ""
}
function normalizeAddress(value, city) {
  let address = toTrimmedString(value);
  if (!address) return "";
  let addressParts = address.split(",").map(part => part.trim()).filter(Boolean);
  if (addressParts.length < 4 || !city) return address;
  let cityIndex = addressParts.findIndex(part => part.toLowerCase() === city.toLowerCase());
  return cityIndex > 0 ? addressParts.slice(0, cityIndex).join(", ") : address
}
function formatAnswer(answer) {
  let regular = answer.regular || {},
    hasCountryKey = Object.keys(regular).some(key => /^country$/i.test(key)),
    country = normalizeCountry(regular.Country) || normalizeCountry(regular.country) || normalizeCountry(answer.country);
  if (hasCountryKey && country) {
    for (let key of Object.keys(regular)) /^country$/i.test(key) && delete regular[key];
    regular.Country = [country]
  }
  let city = normalizeCity(regular.City);
  city && (regular.City = city);
  let address = normalizeAddress(regular.Address, city);
  return address && (regular.Address = address),
    regular.Date = (0, _dayjsDefault.default)().format("YYYY-MM-DD"),
    answer.regular = regular,
    answer
}
function formatDate(date) {
  return (0, _dayjsDefault.default)(date).format("YYYY-MM-DD")
}
