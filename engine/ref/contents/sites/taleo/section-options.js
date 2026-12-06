var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function mapChildrenToOptions(children) {
  return children.map(child => ({
    type: child.type,
    label: child.label,
    ...Array.isArray(child.options) && child.options.length > 0 ? { options: child.options } : {}
  }))
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "mapChildrenToOptions", () => mapChildrenToOptions)
