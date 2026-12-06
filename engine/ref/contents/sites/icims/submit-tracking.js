var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "IcimsNavigationTrackingController",
    () => IcimsNavigationTrackingController
  );
var _autofillAnswerPairTracking = require("../autofill-answer-pair-tracking"),
  _resolveTracking = require("./resolve-tracking"),
  _snapshotAlignment = require("./snapshot-alignment");
function buildIcimsNavigationTrackingData(options, submitSnapshot) {
  let falconData = (0,
    _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(options.answer());
  return (0,
    _snapshotAlignment.alignIcimsEducationAnswerPairTrackingData)({
    ...options.fields ? { fields: options.fields } : {},
    formUrl: options.formUrl(),
    autofillSnapshot: options.autofillSnapshot,
    submitSnapshot: submitSnapshot,
    additionalAutofillData: options.additionalAutofillData,
    additionalSubmitData: options.getAdditionalSubmitData(),
    extraData: {
      ...falconData ? { falcon: falconData } : {},
      ...(0, _resolveTracking.buildIcimsClientSearchTrackingData)(options.educationOutcomes())
    },
    source: options.source()
  })
}
class IcimsNavigationTrackingController {
  startRun() {
    this.navigationTrackingAbortController?.abort(),
      this.navigationTrackingAbortController = null
  }
  bind(options) {
    this.startRun();
    let abortController = new AbortController;
    this.navigationTrackingAbortController = abortController;
    let handleClick = async event => {
      let button = options.resolveButton(event.target);
      if (button && options.isTrackedButton(button))
        try {
          let submitSnapshot = await options.getSubmitSnapshot();
          if (abortController.signal.aborted) return;
          let trackingData = buildIcimsNavigationTrackingData(options, submitSnapshot);
          options.send(trackingData),
            await options.afterSend({
              autofillSnapshot: options.autofillSnapshot,
              submitSnapshot: submitSnapshot
            })
        } catch {}
    };
    options.root.addEventListener(
      "click",
      handleClick,
      { capture: true, signal: abortController.signal }
    )
  }
  constructor() {
    this.navigationTrackingAbortController = null
  }
}
