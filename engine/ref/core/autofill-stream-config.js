var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isAutofillStreamEnabled(config) {
  let streamEnabled = config instanceof Map
    ? config.get("autofillStreamEnabled")
    : config && "object" == typeof config && !Array.isArray(config) ? config.autofillStreamEnabled : undefined;
  return false !== streamEnabled
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAutofillStreamEnabled", () => isAutofillStreamEnabled)
