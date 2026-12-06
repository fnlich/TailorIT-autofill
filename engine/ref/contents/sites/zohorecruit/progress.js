var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function shouldMarkZohoSectionFilled(sectionValues, sectionRules) {
  return Array.isArray(sectionValues)
    && sectionValues.length > 0
    && Array.isArray(sectionRules)
    && sectionRules.some(rule => Array.isArray(rule?.children) && rule.children.length > 0)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldMarkZohoSectionFilled",
    () => shouldMarkZohoSectionFilled
  )
