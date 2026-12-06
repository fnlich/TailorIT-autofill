var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeCountryName(country) {
  let trimmedCountry = String(country ?? "").trim();
  if (!trimmedCountry) return null;
  let normalizedCountry = trimmedCountry.replace(/\./g, "").replace(/\s+/g, " ").toLowerCase();
  return "us" === normalizedCountry
    || "usa" === normalizedCountry
    || "united states" === normalizedCountry
    || "united states of america" === normalizedCountry
    ? "United States"
    : "ca" === normalizedCountry || "canada" === normalizedCountry ? "Canada" : trimmedCountry
}
function isCountryLabel(label) {
  let normalizedLabel = String(label ?? "").replace(/\*/g, "").replace(/[\/_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return !(!normalizedLabel
      || normalizedLabel.includes("phone")
      || normalizedLabel.includes("dial")
      || normalizedLabel.includes("code"))
    && ("country" === normalizedLabel
      || "country region" === normalizedLabel
      || "country territory" === normalizedLabel
      || "country of residence" === normalizedLabel
      || "residence country" === normalizedLabel
      || "current country" === normalizedLabel)
}
function getDoverCountryFillValue(country) {
  return normalizeCountryName(country)
}
function applyDoverCountryFromAutofillInfo(userInfo, formRules, country) {
  let countryValue = getDoverCountryFillValue(country);
  if (countryValue) {
    for (let label of Object.keys(userInfo))
      isCountryLabel(label) && (userInfo[label] = countryValue);
    for (let rule of formRules) isCountryLabel(rule.label) && (userInfo[rule.label] = countryValue)
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getDoverCountryFillValue", () => getDoverCountryFillValue),
  parcelHelpers.export(
    exports,
    "applyDoverCountryFromAutofillInfo",
    () => applyDoverCountryFromAutofillInfo
  )
