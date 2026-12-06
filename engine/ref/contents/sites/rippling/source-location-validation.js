var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isRipplingCountyOnlyLocationSource(locationSource) {
  if ("string" != typeof locationSource) return false;
  let firstSegment = locationSource.split(",", 1)[0].trim();
  return /(?:^|\s)county$/i.test(firstSegment)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isRipplingCountyOnlyLocationSource",
    () => isRipplingCountyOnlyLocationSource
  )
