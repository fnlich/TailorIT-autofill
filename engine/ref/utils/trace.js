var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "withSiteRulesParams", () => withSiteRulesParams),
  parcelHelpers.export(exports, "trackEvent", () => trackEvent);
var _lodashEs = require("lodash-es"),
  _messaging = require("@plasmohq/messaging"),
  _siteRulesSession = require("~contents/shared/site-rules-session"),
  _autofillAnswerPair = require("./autofill-answer-pair");
function withSiteRulesParams(params, siteRulesSnapshot) {
  return siteRulesSnapshot ? { ...siteRulesSnapshot.trackingParams, ...params } : params
}
function isRuntimeUnavailableError(error) {
  return error instanceof Error && /Extension runtime is not available/i.test(error.message)
}
function logTrackEventError(error) {
  isRuntimeUnavailableError(error) || console.error("trackEvent error", error)
}
let trackEvent = (eventType, payload) => {
  let clonedPayload, eventDetail;
  try {
    let payloadJson = JSON.stringify(payload || {});
    clonedPayload = JSON.parse(payloadJson),
      "autofill_answer_pair" === eventType
        && (clonedPayload = (0, _autofillAnswerPair.sanitizeAutofillAnswerPairPayload)(clonedPayload || {}))
  } catch (error) {
    logTrackEventError(error)
  }
  try {
    eventDetail = (0, _lodashEs.isEmpty)(clonedPayload) ? {} : clonedPayload,
      eventDetail = { platform: "pc", ...eventDetail },
      eventDetail = withSiteRulesParams(eventDetail, (0, _siteRulesSession.getCurrentSiteRulesSnapshot)()),
      (0, _messaging.sendToBackground)({
          name: "postEventSubmit",
          body: {
            params: {
              channel: eventDetail?.scene ? eventDetail?.scene : "default",
              eventType: eventType,
              eventDetail: eventDetail
            }
          }
        })
        .then(response => {
          if (response?.success === false) throw Error("Event upload was rejected")
        })
        .catch(logTrackEventError)
  } catch (error) {
    logTrackEventError(error)
  }
}
