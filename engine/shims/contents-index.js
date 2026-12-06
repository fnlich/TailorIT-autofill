// Stands in for the reference's src/contents/index.js (its content script's bootstrap), which the vendored modules
// import as "~contents" for its exports alone. Its start-up side effects (injecting the reference's own in-page app,
// install attribution, activation watchers) are not wanted: the extension's own panel drives the engine
// (entries/content.js). The exports keep the reference's meaning.
import { resolveWorkdayJobId } from '~core/workday-job-id';

const AUTOFILL_INSTANCE_KEY = '__tailoritAutofillInstance';
const GET_AUTOFILL_INSTANCE_KEY = '__tailoritGetAutofillInstance';
const JOB_ID_PARAM = 'ti_id';

export const HOST_ID = 'tailorit-helper-plugin';
export const config = { matches: ['<all_urls>'], all_frames: true, run_at: 'document_idle' };

const searchParams = new URLSearchParams(globalThis.location?.search ?? '');
export let jobId = searchParams.get(JOB_ID_PARAM) ?? resolveWorkdayJobId(globalThis.location?.href ?? '') ?? null;
// The reference's own agent pages passed these; the extension's runs never do.
export const agentTailorId = null;
export const agentResumeId = null;
export const agentOriginalResume = false;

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
  if (typeof instance.cancel === 'function') instance.cancel();
  else if (typeof instance.cancelAutoFill === 'function') instance.cancelAutoFill();
}
