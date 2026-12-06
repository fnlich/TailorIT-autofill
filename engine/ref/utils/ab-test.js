var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeAbConfig(abTestResponse) {
  if (!abTestResponse || "object" != typeof abTestResponse || !("config" in abTestResponse)) return {};
  let config = abTestResponse.config;
  return !config || "object" != typeof config || Array.isArray(config) ? {} : config
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeAbConfig", () => normalizeAbConfig)
