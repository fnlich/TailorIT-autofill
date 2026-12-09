import { buildFalconAutofillAnswerPairData } from "../autofill-answer-pair-tracking";
import { buildIcimsClientSearchTrackingData } from "./resolve-tracking";
import { alignIcimsEducationAnswerPairTrackingData } from "./snapshot-alignment";
function buildIcimsNavigationTrackingData(options, submitSnapshot) {
  const falconData = buildFalconAutofillAnswerPairData(options.answer());
  return alignIcimsEducationAnswerPairTrackingData({
    ...(options.fields ? {
      fields: options.fields
    } : {}),
    formUrl: options.formUrl(),
    autofillSnapshot: options.autofillSnapshot,
    submitSnapshot,
    additionalAutofillData: options.additionalAutofillData,
    additionalSubmitData: options.getAdditionalSubmitData(),
    extraData: {
      ...(falconData ? {
        falcon: falconData
      } : {}),
      ...buildIcimsClientSearchTrackingData(options.educationOutcomes())
    },
    source: options.source()
  });
}
export class IcimsNavigationTrackingController {
  declare navigationTrackingAbortController: any;
  startRun() {
    this.navigationTrackingAbortController?.abort();
    this.navigationTrackingAbortController = null;
  }
  bind(options) {
    this.startRun();
    const abortController = new AbortController();
    this.navigationTrackingAbortController = abortController;
    const handleClick = async event => {
      const button = options.resolveButton(event.target);
      if (button && options.isTrackedButton(button)) try {
        const submitSnapshot = await options.getSubmitSnapshot();
        if (abortController.signal.aborted) return;
        const trackingData = buildIcimsNavigationTrackingData(options, submitSnapshot);
        options.send(trackingData);
        await options.afterSend({
          autofillSnapshot: options.autofillSnapshot,
          submitSnapshot
        });
      } catch {}
    };
    options.root.addEventListener("click", handleClick, {
      capture: true,
      signal: abortController.signal
    });
  }
  constructor() {
    this.navigationTrackingAbortController = null;
  }
}
