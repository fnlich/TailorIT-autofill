// Constant values of sites/ashby: each defined here once and imported where it is used.
// sites/ashby/dom-progress
export const CHECKBOX_GROUP_SELECTOR = ".ashby-application-form-input-checkbox-group";
export const ASHBY_DOM_FIELD_SELECTOR = `.ashby-application-form-field-entry, .ashby-application-form-input-radio-group, ${CHECKBOX_GROUP_SELECTOR}`;
// sites/ashby/failure-telemetry
export const SAVE_FAILURE_REASONS = new Set(["bridge-unavailable", "bridge-timeout", "field-detached", "field-control-unavailable", "run-stopped", "saved-state-unavailable", "saved-value-mismatch", "save-request-failed", "save-timeout", "save-form-changed", "save-form-unavailable", "save-still-pending", "verification-route-left", "save-session-unavailable", "save-session-ended", "aborted", "field-operation-failed"]);
export const SAVE_ACTIONS = new Set(["inject", "reset", "idle", "check", "verify", "reconcile", "continue"]);
export const SAVE_STAGES = new Set(["session", "field", "final_verify", "run"]);
export const REQUEST_ERROR_KINDS = new Set(["http", "graphql", "network", "response_parse", "session_stopped"]);
// sites/ashby/field-metadata
export const REQUEST_EVENT = "__ti_ashby_field_metadata_request";
export const RESPONSE_EVENT = "__ti_ashby_field_metadata_response";
export const FIELD_TYPE_ATTR = "data-ti-ashby-field-type";
export const LOCATION_TYPES_ATTR = "data-ti-ashby-location-types";
// sites/ashby/operations
export const CHOICE_GROUP_SELECTOR = ".ashby-application-form-input-checkbox-group, fieldset, .ashby-application-form-field-entry";
// sites/ashby/operations (in parseDateValue)
export const MONTH_FORMATS = ["YYYY-MM", "YYYY/MM", "MM/YYYY", "MM-YYYY", "MMM YYYY", "MMMM YYYY", "MMM, YYYY", "MMMM, YYYY"];
// sites/ashby/operations (in parseDateValue)
export const DAY_FORMATS = ["YYYY-MM-DD", "YYYY/MM/DD", "MM/DD/YYYY", "MM-DD-YYYY", "M/D/YYYY", "M-D-YYYY"];
// sites/ashby/profile-location
export const AU_STATE_NAMES = {
  ACT: "Australian Capital Territory",
  NSW: "New South Wales",
  NT: "Northern Territory",
  QLD: "Queensland",
  SA: "South Australia",
  TAS: "Tasmania",
  VIC: "Victoria",
  WA: "Western Australia"
};
export const AMBIGUOUS_REGION_CODES = new Set(["WA", "NT"]);
// sites/ashby/rules-contract
export const SITE_KEY = "ashby";
export const LOCATION_OPTION_WAIT_MIN_MS = 8000;
// sites/ashby/save-commit
export const SAVE_REQUEST_EVENT = "__ti_ashby_save_request_v4";
export const SAVE_RESPONSE_EVENT = "__ti_ashby_save_response_v4";
export const SAVE_ID_ATTRIBUTE = "data-ti-ashby-save-id";
export const DEFAULT_SAVE_TIMEOUT_MS = 15000;
