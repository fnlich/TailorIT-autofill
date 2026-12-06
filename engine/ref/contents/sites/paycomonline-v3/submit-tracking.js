var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildPaycomSubmitExtraTrackingData",
    () => buildPaycomSubmitExtraTrackingData
  ),
  parcelHelpers.export(
    exports,
    "sendPaycomAutofillAnswerPairOnAttempt",
    () => sendPaycomAutofillAnswerPairOnAttempt
  );
var _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking");
function buildPaycomSubmitExtraTrackingData(answer, extraData = {}) {
  let falconData = (0,
    _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(answer);
  return { ...falconData ? { falcon: falconData } : {}, ...extraData }
}
function sendPaycomAutofillAnswerPairOnAttempt(params, sendEvent = _autofillAnswerPairTracking.sendAutofillAnswerPairEvent) {
  return sendEvent(params), true
}
