// Constant values of sites/rippling: each defined here once and imported where it is used.
// sites/rippling/location-operation
export const GOOGLE_PLACES_PREDICTIONS_PATH = "/maps/api/place/js/AutocompletionService.GetPredictionsJson";
export const PREDICTION_REQUEST_TIMEOUT_MS = 30000;
export const READY_PREDICTION_REQUEST_TIMEOUT_MS = 10000;
export const READINESS_CHECK_TIMEOUT_MS = 500;
// sites/rippling/operations
export const RESUME_PARSING_SUCCESS_PATTERN = /r(?:\u00e9|e)sum(?:\u00e9|e)\s+parsing\s+was\s+successful/i;
export const LOCATION_OPTION_TIMEOUT_MS = 10000;
export const FIELD_STABLE_DURATION_MS = 500;
export const FIELD_SETTLE_TIMEOUT_MS = 3000;
export const PARSER_REWRITE_TIMEOUT_MS = 15000;
export const RESUME_PARSING_IN_PROGRESS_PATTERNS = [/r(?:\u00e9|e)sum(?:\u00e9|e)\s+parsing\s+(?:is\s+)?in\s+progress/i, /r(?:\u00e9|e)sum(?:\u00e9|e)\s+will\s+be\s+parsed/i, /parsing\s+(?:your\s+)?r(?:\u00e9|e)sum(?:\u00e9|e)/i, /r(?:\u00e9|e)sum(?:\u00e9|e)\s+is\s+being\s+parsed/i];
// sites/rippling/operations (in fillInputTextField)
export const MAX_RETRIES = 2;
// sites/rippling/submit-tracking
export const SUBMIT_BUTTON_TEXTS = new Set(["apply", "submit application"]);
