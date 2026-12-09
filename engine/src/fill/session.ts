// Stands in for the reference's src/contents/index.js (its content script's bootstrap), which the reference's modules
// imported as "~contents" for its exports alone. Its start-up side effects (injecting the reference's own in-page app,
// install attribution, activation watchers) are not wanted: the extension's own panel drives the engine
// (entries/content.ts). The exports keep the reference's meaning.
import { resolveWorkdayJobId } from "../core/workday-job-id";
import { JOB_ID_PARAM } from "../constants/core";
import { GET_AUTOFILL_INSTANCE_KEY, AUTOFILL_INSTANCE_KEY, HOST_ID, CONFIG, AGENT_TAILOR_ID, AGENT_RESUME_ID, AGENT_ORIGINAL_RESUME } from "../constants/fill/session";
export { HOST_ID };
export { CONFIG as config };
const searchParams = new URLSearchParams(globalThis.location?.search ?? '');
export let jobId = searchParams.get(JOB_ID_PARAM) ?? resolveWorkdayJobId(globalThis.location?.href ?? '') ?? null;
// The reference's own agent pages passed these; the extension's runs never do.
export { AGENT_TAILOR_ID as agentTailorId };
export { AGENT_RESUME_ID as agentResumeId };
export { AGENT_ORIGINAL_RESUME as agentOriginalResume };
export function setCurrentJobId(nextJobId) {
  jobId = nextJobId || null;
}
export function setAutofillInstance(instance) {
  globalThis[AUTOFILL_INSTANCE_KEY] = instance;
}
export function getAutofillInstance() {
  const getInstance = globalThis[GET_AUTOFILL_INSTANCE_KEY];
  return typeof getInstance === 'function' ? getInstance() : globalThis[AUTOFILL_INSTANCE_KEY] || null;
}
export function cancelAutofillInstance(instance) {
  if (!instance) return;
  if (typeof instance.cancel === 'function') instance.cancel();else if (typeof instance.cancelAutoFill === 'function') instance.cancelAutoFill();
}
