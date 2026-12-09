// Constant values of sites/greenhouse: each defined here once and imported where it is used.
// sites/greenhouse/answer
export const MONTH_NUMBER_REGEXP = /^(0?[1-9]|1[0-2])$/;
// sites/greenhouse/attachment-upload
export const UPLOAD_ROOT_SELECTORS = {
  resume: '[aria-labelledby="upload-label-resume"], #resume_fieldset, #s3_upload_for_resume',
  cover_letter: '[aria-labelledby="upload-label-cover_letter"], #cover_letter_fieldset, #s3_upload_for_cover_letter'
};
// sites/greenhouse/attachment-upload (in uploadGreenhouseAttachment)
export const BUSY_SELECTOR = '[role="progressbar"], [aria-busy="true"]';
// sites/greenhouse/attachment-upload (in uploadGreenhouseAttachment)
export const ALL_ROOTS_SELECTOR = Object.values(UPLOAD_ROOT_SELECTORS).join(", ");
// sites/greenhouse/job-country
export const WORLDWIDE_REGEXP = /\b(?:worldwide|anywhere|global(?:ly)?|internationally)\b/i;
// sites/greenhouse/operations
export const REACT_SELECT_REQUEST_EVENT = "__ti_react_select_request";
export const REACT_SELECT_RESPONSE_EVENT = "__ti_react_select_response";
export const REACT_SELECT_CLICK_REQUEST_EVENT = "__ti_react_select_click_request";
export const REACT_SELECT_CLICK_RESPONSE_EVENT = "__ti_react_select_click_response";
// sites/greenhouse/rules-contract (in fieldCanonicalRules)
export const CANONICAL_RULE_KEYS = ["FIELD_CANONICAL_START_YEAR", "FIELD_CANONICAL_END_YEAR", "FIELD_CANONICAL_START_MONTH", "FIELD_CANONICAL_END_MONTH"];
// sites/greenhouse/runtime-validation-progress
export const MATCHED_STATUSES = new Set(["matched", "retry_matched"]);
// sites/greenhouse/site-rules
export const SITE_KEY = "greenhouse";
// sites/greenhouse/snapshot-alignment
export const GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE = "data-ti-education-snapshot-index";
export const GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY = "__jrEducationSnapshotIndex";
export const GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES = {
  runId: "data-ti-education-trace-run-id",
  traceItemId: "data-ti-education-trace-item-id",
  traceRowId: "data-ti-education-trace-row-id",
  sourceIndex: "data-ti-education-trace-source-index",
  origin: "data-ti-education-trace-origin"
};
