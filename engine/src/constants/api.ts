// Constant values of api: each defined here once and imported where it is used.
// api/autofill-client-search
export const CLIENT_SEARCH_QUESTIONS = Object.freeze({
  school: "What school did you attend?",
  major: "What was your field of study?",
  degree: "What degree did you earn?",
  location: "What city do you live in?",
  company: "What company did you work for?"
});
// one value for api/autofill-client-search, sites/ripplehire/location-client-search
export const MAX_TEXT_LENGTH = 512;
// one value for api/autofill-client-search, sites/icims/resolve-tracking, sites/ripplehire/location-client-search
export const MAX_SEARCH_INPUT_LENGTH = 256;
// one value for api/autofill-client-search, sites/ripplehire/location-client-search
export const MAX_VALUE_LENGTH = 256;
// one value for api/autofill-client-search, sites/ripplehire/location-client-search
export const MAX_ID_LENGTH = 128;
// api/autofill-client-search
export const MAX_OPTIONS_COUNT = 25;
export const MAX_RETRY_AFTER_MS = 60000;
export const FAILURE_CODES = new Set(["REQUEST_INVALID", "MODEL_CALL_FAILED", "MODEL_RESPONSE_INVALID", "MODEL_RETRYABLE", "MODEL_RETRY_NOT_SUPPORTED", "CLIENT_SEARCH_PENDING", "CLIENT_SEARCH_TRANSIENT_ERROR", "CLIENT_SEARCH_PERMANENT_ERROR", "CLIENT_SEARCH_RETRY_EXHAUSTED", "SESSION_STATE_INVALID", "SESSION_CONFLICT", "SESSION_STORE_FAILED", "INTERNAL_ERROR"]);
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const START_REQUEST_FIELDS = ["source", "field_type", "question", "original_answer"];
export const CONTINUE_REQUEST_FIELDS = ["resolve_session_id", "round_id", "options", "execution_status", "execution_attempt"];
export const OPTION_FIELDS = ["candidate_key", "value", "text", "domain"];
// api/autofill-signup-information
export const SIGNUP_REGISTRATION_EMAIL_SECTION = "regenerationEmail";
// api/env-resolver
export const API_DOMAIN = 'https://engine.invalid';
export const HOST_DOMAIN = 'https://engine.invalid';
export const COOKIE_DOMAIN = '.engine.invalid';
export const IS_TEST_BUILD = false;
