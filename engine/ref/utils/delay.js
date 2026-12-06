var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "delay", () => delay);
var _cancellation = require("~contents/methods/cancellation");
let delay = ms => (0, _cancellation.cancellableDelay)(ms)
