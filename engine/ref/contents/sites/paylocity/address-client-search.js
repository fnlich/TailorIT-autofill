var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PAYLOCITY_LOCATION_MAX_LENGTH",
    () => PAYLOCITY_LOCATION_MAX_LENGTH
  ),
  parcelHelpers.export(
    exports,
    "getPaylocityAddressOriginal",
    () => getPaylocityAddressOriginal
  ),
  parcelHelpers.export(exports, "resolvePaylocityAddress", () => resolvePaylocityAddress);
var _addressClientSearch = require("../address-client-search");
let PAYLOCITY_LOCATION_MAX_LENGTH = 40;
function pickRecordValue(record, keys) {
  for (let key of keys) {
    let rawValue = record[key],
      values = Array.isArray(rawValue) ? rawValue : [rawValue];
    for (let value of values) if ("string" == typeof value && value.trim()) return value.trim()
  }
  return ""
}
function getPaylocityAddressOriginal(street, record) {
  if (!street.trim()) return "";
  let city = pickRecordValue(record, ["City", "city"]),
    state = pickRecordValue(record, ["State", "Administrative Area", "Province", "state"]),
    zip = pickRecordValue(record, ["Zip Code", "Postal Code", "Zip", "postCode"]),
    country = pickRecordValue(record, ["Country", "country"]);
  return [street.trim(), city, [state, zip].filter(Boolean).join(" "), country].filter(Boolean).join(", ")
}
async function resolvePaylocityAddress(originalAddress, handlers) {
  return (0, _addressClientSearch.resolveAddressClientSearch)(
    originalAddress,
    { source: "paylocity", maxQueryLength: PAYLOCITY_LOCATION_MAX_LENGTH },
    handlers
  )
}
