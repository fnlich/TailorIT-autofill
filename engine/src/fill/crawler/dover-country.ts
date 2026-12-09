function normalizeCountryName(country) {
  const trimmedCountry = String(country ?? "").trim();
  if (!trimmedCountry) return null;
  const normalizedCountry = trimmedCountry.replace(/\./g, "").replace(/\s+/g, " ").toLowerCase();
  return normalizedCountry === "us" || normalizedCountry === "usa" || normalizedCountry === "united states" || normalizedCountry === "united states of america" ? "United States" : normalizedCountry === "ca" || normalizedCountry === "canada" ? "Canada" : trimmedCountry;
}
function isCountryLabel(label) {
  const normalizedLabel = String(label ?? "").replace(/\*/g, "").replace(/[\/_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return !(!normalizedLabel || normalizedLabel.includes("phone") || normalizedLabel.includes("dial") || normalizedLabel.includes("code")) && (normalizedLabel === "country" || normalizedLabel === "country region" || normalizedLabel === "country territory" || normalizedLabel === "country of residence" || normalizedLabel === "residence country" || normalizedLabel === "current country");
}
export function getDoverCountryFillValue(country) {
  return normalizeCountryName(country);
}
export function applyDoverCountryFromAutofillInfo(userInfo, formRules, country) {
  const countryValue = getDoverCountryFillValue(country);
  if (countryValue) {
    for (const label of Object.keys(userInfo)) if (isCountryLabel(label)) userInfo[label] = countryValue;
    for (const rule of formRules) if (isCountryLabel(rule.label)) userInfo[rule.label] = countryValue;
  }
}
