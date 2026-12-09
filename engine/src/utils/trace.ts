import { isEmpty } from "lodash-es";
import { sendToBackground } from "../platform/messaging";
import { getCurrentSiteRulesSnapshot } from "../fill/shared/site-rules-session";
import { sanitizeAutofillAnswerPairPayload } from "./autofill-answer-pair";
export function withSiteRulesParams(params, siteRulesSnapshot) {
  return siteRulesSnapshot ? {
    ...siteRulesSnapshot.trackingParams,
    ...params
  } : params;
}
function isRuntimeUnavailableError(error) {
  return error instanceof Error && /Extension runtime is not available/i.test(error.message);
}
function logTrackEventError(error) {
  if (!isRuntimeUnavailableError(error)) console.error("trackEvent error", error);
}
export const trackEvent = (eventType, payload) => {
  let clonedPayload;
  let eventDetail;
  try {
    const payloadJson = JSON.stringify(payload || {});
    clonedPayload = JSON.parse(payloadJson);
    if (eventType === "autofill_answer_pair") clonedPayload = sanitizeAutofillAnswerPairPayload(clonedPayload || {});
  } catch (error) {
    logTrackEventError(error);
  }
  try {
    eventDetail = isEmpty(clonedPayload) ? {} : clonedPayload;
    eventDetail = {
      platform: "pc",
      ...eventDetail
    };
    eventDetail = withSiteRulesParams(eventDetail, getCurrentSiteRulesSnapshot());
    sendToBackground({
      name: "postEventSubmit",
      body: {
        params: {
          channel: eventDetail?.scene ? eventDetail?.scene : "default",
          eventType,
          eventDetail
        }
      }
    }).then(response => {
      if (response?.success === false) throw Error("Event upload was rejected");
    }).catch(logTrackEventError);
  } catch (error) {
    logTrackEventError(error);
  }
};
