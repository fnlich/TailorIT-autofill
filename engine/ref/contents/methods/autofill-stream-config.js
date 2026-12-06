var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readAutofillStreamEnabled", () => readAutofillStreamEnabled);
var _autofillStreamConfig = require("~core/autofill-stream-config"),
  _cancellation = require("./cancellation");
function readAutofillStreamEnabled(fetchAutofillConfig, signal) {
  return signal?.aborted
    ? Promise.reject(new _cancellation.CancelledError)
    : new Promise((resolve, reject) => {
      let cleanup = () => {
          clearTimeout(timeoutId),
            signal?.removeEventListener("abort", handleAbort)
        },
        finish = isEnabled => {
          cleanup(), resolve(isEnabled)
        },
        handleAbort = () => {
          cleanup(), reject(new _cancellation.CancelledError)
        },
        timeoutId = setTimeout(() => finish(true), 1e3);
      signal?.addEventListener("abort", handleAbort, { once: true }),
        Promise
          .resolve()
          .then(fetchAutofillConfig)
          .then(
            config => finish((0, _autofillStreamConfig.isAutofillStreamEnabled)(config)),
            () => finish(true)
          )
    })
}
