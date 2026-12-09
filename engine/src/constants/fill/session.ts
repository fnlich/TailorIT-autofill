// Constant values of fill/session: each defined here once and imported where it is used.
// one value for entries/content, fill/session
export const GET_AUTOFILL_INSTANCE_KEY = '__tailoritGetAutofillInstance';
// fill/session
export const AUTOFILL_INSTANCE_KEY = '__tailoritAutofillInstance';
export const HOST_ID = 'tailorit-helper-plugin';
export const CONFIG = {
  matches: ['<all_urls>'],
  all_frames: true,
  run_at: 'document_idle'
};
// The reference's own agent pages passed these; the extension's runs never do.
export const AGENT_TAILOR_ID = null;
export const AGENT_RESUME_ID = null;
export const AGENT_ORIGINAL_RESUME = false;
