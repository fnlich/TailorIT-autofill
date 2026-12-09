// Constant values of sites/cisco: each defined here once and imported where it is used.
// sites/cisco/operations
export const RESUME_ALERT_PATCH_ATTR = "data-tailorit-cisco-resume-alert-patch";
export const RESUME_ALERT_SUPPRESSOR_STATE_KEY = "__ti_cisco_resume_alert_suppressor";
export const RESUME_UPLOAD_SUCCESS_PATTERN = /uploaded\s+resume\s+successfully/i;
export const CISCO_COVER_LETTER_NAME = "cover-letter";
export const LEGAL_NAME_MAX_CHECKS = 5;
export const LEGAL_NAME_CHECK_INTERVAL_MS = 250;
export const INTERNAL_KEY_PREFIX = "__";
export const LEGAL_NAME_FIELD_MAPPINGS = [{
  ruleLabels: ["Legal First Name", "Legal Given Name(s)"],
  answerLabels: ["Legal First Name", "Legal Given Name(s)", "Legal Given Name", "First Name", "Given Name", "First", "firstName"]
}, {
  ruleLabels: ["Legal Last Name", "Legal Family Name"],
  answerLabels: ["Legal Last Name", "Legal Family Name", "Last Name", "Family Name", "Surname", "lastName"]
}];
export const ARRAY_REMOVE_BUTTON_SELECTOR = 'button.array-button-remove, .array-button-remove, button[aria-label^="Remove"], button[id*="array-button-remove"]';
export const FORM_CONTROL_SELECTOR = "input, textarea, select";
export const NON_CLEARABLE_INPUT_TYPES = new Set(["button", "file", "hidden", "image", "reset", "submit"]);
// sites/cisco/rules
export const CONTINUE_BUTTON_SELECTOR = 'button#next, button[atm-id="submit-button"]';
export const RESUME_FILE_INPUT_SELECTOR = ".resume-upload-wrapper input[type='file'], input[type='file']";
export const RESUME_UPLOADED_LINK_SELECTOR = 'a[atm-id="uploadedresume-link"], .has-resume.resume-info .downloadFile';
export const RESUME_DELETE_SELECTOR = 'a.deleteFile[aria-label="Delete"], .has-resume.resume-info .deleteFile';
export const SELECT_OPTIONS_LOAD_TIMEOUT = 1200;
export const SELECT_OPTIONS_POLL_INTERVAL = 50;
