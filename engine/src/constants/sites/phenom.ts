// Constant values of sites/phenom: each defined here once and imported where it is used.
import { CONTAINER_WIDTH_FIX_CSS } from "./shared";
// sites/phenom/answer
export const TERMS_CONSENT_LABEL = "Yes, I have read and consent to the terms and conditions";
// sites/phenom/attachment-field
export const COVER_LETTER_PATTERN = /\b(?:cover|motivation)[\s_-]*letter\b/i;
export const FIELD_CONTAINER_SELECTOR = "#additionalAttachment, .row.form-group.additional-attachment-v2, .form-group, .form-field, .field, .question-item, section";
export const ATTACHMENT_FILES_SELECTOR = "#cover-letter-files-div, .attachment-files, .file-placeholder";
// sites/phenom/education-operation
export const PHENOM_EDUCATION_STAGE_TIMEOUTS = Object.freeze({
  prepare: 5000,
  probe: 12000,
  wait: 5000,
  clear: 2000,
  resolve: 60000
});
// sites/phenom/operations
export const UPLOAD_ALERT_PATCH_MARKER_ATTR = "data-tailorit-phenom-upload-alert-patch";
export const UPLOAD_ALERT_SUPPRESSOR_STATE_KEY = "__ti_phenom_upload_alert_suppressor";
export const UPLOAD_SUCCESS_ALERT_PATTERN = /(?:(?:resume|file)\s+(?:has\s+been\s+)?(?:uploaded|attached)\s+successfully|uploaded\s+(?:your\s+)?(?:resume|file)\s+successfully|(?:resume|file)\s+has\s+been\s+successfully\s+attached)/i;
export const COVER_LETTER_FILE_PREFIX = "Cover_Letter";
export const CISCO_PARSER_START_TIMEOUT_MS = 12000;
export const CISCO_PARSER_SETTLE_TIMEOUT_MS = 30000;
export const CISCO_PARSER_QUIET_MS = 800;
export const CISCO_PARSER_POLL_INTERVAL_MS = 100;
export const EMPLOYMENT_DESCRIPTION_WAIT_MS = 1000;
export const EMPLOYMENT_DESCRIPTION_PROBE_MS = 200;
// sites/phenom/operations (in findBestNativeSelectOption)
export const MOBILE_ALIASES = ["mobile", "cell", "cellphone", "cell phone"];
// sites/phenom/operations (in findSearchListbox)
export const LISTBOX_SELECTOR = '[role="listbox"], .rbt-menu';
export const LOADING_TEXT_PATTERN = /^(?:searching|loading|fetching|please\s+wait)(?:\s*(?:\.{3}|\u2026))?$/iu;
export const NO_RESULTS_TEXT_PATTERN = /^(?:no\s+(?:results?|matches?|options?)(?:\s+found)?|nothing\s+found)$/iu;
export const TYPE_TO_SEARCH_PATTERN = /^type(?:\s+\d+)?(?:\s+characters?)?\s+to\s+(?:search|see\s+(?:the\s+)?list)(?:\s*(?:\.{3}|\u2026))?$/iu;
export const STABLE_SAMPLE_THRESHOLD = 4;
export const PROBE_CAPTURE_POLL_ATTEMPTS = 6;
export const CANDIDATE_SETTLE_ATTEMPTS = 50;
export const CAPTURE_POLL_ATTEMPTS = 20;
export const EVIDENCE_MATCH_ATTEMPTS = 20;
// sites/phenom/rules
export const CONTINUE_BUTTON_SELECTOR = '#next, button#next, button[aria-label="Continue"], button[type="submit"], input[type="submit"]';
// sites/phenom/style
export const PHENOM_APPLY_PAGE_LAYOUT_FIX_STYLE_ID = "tailorit-phenom-apply-page-layout-fix";
export const FORM_WIDTH_FIX_CSS = `
.apply-page .phenom-form-container,
.apply-page .form-wrapper.widget-container,
.apply-page form.rjsf {
  max-width: 100% !important;
}

.apply-page .form-wrapper.widget-container,
.apply-page form.rjsf {
  width: 100% !important;
  box-sizing: border-box;
}

.apply-page .form-wrapper.widget-container {
  margin-right: 0 !important;
}
`.trim();
export const PHENOM_APPLY_PAGE_LAYOUT_FIX_CSS = `
${CONTAINER_WIDTH_FIX_CSS}

${FORM_WIDTH_FIX_CSS}
`.trim();
