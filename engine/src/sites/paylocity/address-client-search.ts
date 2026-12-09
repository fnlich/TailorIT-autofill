import { resolveAddressClientSearch } from "../address-client-search";
import { PAYLOCITY_LOCATION_MAX_LENGTH } from "../../constants/sites/paylocity";
export { PAYLOCITY_LOCATION_MAX_LENGTH };
function pickRecordValue(record, keys) {
  for (const key of keys) {
    const rawValue = record[key];
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}
export function getPaylocityAddressOriginal(street, record) {
  if (!street.trim()) return "";
  const city = pickRecordValue(record, ["City", "city"]);
  const state = pickRecordValue(record, ["State", "Administrative Area", "Province", "state"]);
  const zip = pickRecordValue(record, ["Zip Code", "Postal Code", "Zip", "postCode"]);
  const country = pickRecordValue(record, ["Country", "country"]);
  return [street.trim(), city, [state, zip].filter(Boolean).join(" "), country].filter(Boolean).join(", ");
}
export async function resolvePaylocityAddress(originalAddress, handlers) {
  return resolveAddressClientSearch(originalAddress, {
    source: "paylocity",
    maxQueryLength: PAYLOCITY_LOCATION_MAX_LENGTH
  }, handlers);
}
