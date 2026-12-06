var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "waitForIcimsChildAutofillResult",
    () => waitForIcimsChildAutofillResult
  );
var _enums = require("~core/enums");
function waitForIcimsChildAutofillResult(hostWindow, childWindow, childOrigin, timeoutMs = 12e4) {
  let cleanup = () => {},
    resultPromise = new Promise((resolve, reject) => {
      let finish = result => {
          cleanup(),
            result ? resolve(result) : reject(Error("iCIMS child autofill did not return a final result"))
        },
        handleMessage = event => {
          if (event.source !== childWindow
            || event.origin !== childOrigin
            || ![
              (0, _enums.MESSAGE_EVENTS).autoFillResultFromIframe,
              (0, _enums.MESSAGE_EVENTS).autoFillCompleteFromIframe
            ].includes(event.data?.type))
            return;
          let payload = event.data.data;
          payload
            && Array.isArray(payload.fieldRequiredStatus)
            && Array.isArray(payload.filledFields)
            && Array.isArray(payload.missingFields)
            ? finish(payload)
            : event.data.type === _enums.MESSAGE_EVENTS.autoFillCompleteFromIframe && finish()
        },
        timeoutId = setTimeout(() => finish(), timeoutMs);
      cleanup = () => {
        clearTimeout(timeoutId),
          hostWindow.removeEventListener("message", handleMessage)
      },
        hostWindow.addEventListener("message", handleMessage)
    });
  return { result: resultPromise, cancel: cleanup }
}
