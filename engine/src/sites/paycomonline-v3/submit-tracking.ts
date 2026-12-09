import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
export function buildPaycomSubmitExtraTrackingData(answer, extraData = {}) {
  const falconData = buildFalconAutofillAnswerPairData(answer);
  return {
    ...(falconData ? {
      falcon: falconData
    } : {}),
    ...extraData
  };
}
export function sendPaycomAutofillAnswerPairOnAttempt(params, sendEvent = sendAutofillAnswerPairEvent) {
  sendEvent(params);
  return true;
}
