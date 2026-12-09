import dayjs from "dayjs";
function toTrimmedString(value) {
  return Array.isArray(value) ? String(value[0] ?? "").trim() : String(value ?? "").trim();
}
function normalizeCountry(value) {
  const country = toTrimmedString(value).toLowerCase();
  return country ? country === "canada" || country === "ca" ? "Canada" : country === "uk" || country === "united kingdom" ? "United Kingdom" : country === "us" || country === "usa" || country === "united states" || country === "united states of america" ? "United States" : toTrimmedString(value) : "";
}
function normalizeCity(value) {
  const city = toTrimmedString(value);
  return city ? city.split(",")[0]?.trim() || city : "";
}
function normalizeAddress(value, city) {
  const address = toTrimmedString(value);
  if (!address) return "";
  const addressParts = address.split(",").map(part => part.trim()).filter(Boolean);
  if (addressParts.length < 4 || !city) return address;
  const cityIndex = addressParts.findIndex(part => part.toLowerCase() === city.toLowerCase());
  return cityIndex > 0 ? addressParts.slice(0, cityIndex).join(", ") : address;
}
export function formatAnswer(answer) {
  const regular = answer.regular || {};
  const hasCountryKey = Object.keys(regular).some(key => /^country$/i.test(key));
  const country = normalizeCountry(regular.Country) || normalizeCountry(regular.country) || normalizeCountry(answer.country);
  if (hasCountryKey && country) {
    for (const key of Object.keys(regular)) if (/^country$/i.test(key)) delete regular[key];
    regular.Country = [country];
  }
  const city = normalizeCity(regular.City);
  if (city) regular.City = city;
  const address = normalizeAddress(regular.Address, city);
  if (address) regular.Address = address;
  regular.Date = dayjs().format("YYYY-MM-DD");
  answer.regular = regular;
  return answer;
}
export function formatDate(date) {
  return dayjs(date).format("YYYY-MM-DD");
}
