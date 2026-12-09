import { sendToBackground } from "../platform/messaging";
import { isSuccessfulAutofillCompletion } from "./autofill-completion";
export async function acceptAutofillInstallAttribution(record) {
  const response = await sendToBackground({
    name: "acceptAutofillInstallAttribution",
    body: {
      record
    }
  });
  return response?.accepted === true;
}
export async function flushAutofillInstallAttribution() {
  const response = await sendToBackground({
    name: "flushAutofillInstallAttribution"
  });
  return response?.committed === true;
}
export async function reportAutofillFirstUseAttribution() {
  await sendToBackground({
    name: "reportAutofillFirstUseAttribution"
  });
}
export async function reportAutofillFirstUseIfSuccessful(completionResult, reportFirstUse = reportAutofillFirstUseAttribution) {
  return !!isSuccessfulAutofillCompletion(completionResult) && (await reportFirstUse(), true);
}
export async function sendAutofillAnswerPairWithAttribution(payload) {
  await sendToBackground({
    name: "postAutofillAnswerPairAttributed",
    body: {
      payload
    }
  });
}
