// Constant values of sites/myworkday: each defined here once and imported where it is used.
import { UPPERCASE_ALPHABET, LOWERCASE_ALPHABET } from "./shared";
// sites/myworkday/answer
export const MOBILE_PHONE_TYPES = new Set(["mobile", "personal mobile", "pers mobile", "home cellular", "cell", "cellular"]);
// sites/myworkday/answer (in applyPreferredNameCheckbox)
export const PREFERRED_NAME_KEYS = ["preferredFirstName", "preferredMiddleName", "preferredLastName"];
// sites/myworkday/education-operation
export const EDUCATION_FIELD_LABELS = {
  school: "School",
  discipline: "Field of Study",
  degree: "Degree"
};
export const EDUCATION_FIELD_TYPE_ALIASES = {
  school: new Set(["school"]),
  discipline: new Set(["fieldofstudy", "discipline"]),
  degree: new Set(["degree"])
};
// sites/myworkday/fiber-options
export const OPTIONS_REQUEST_EVENT = "__ti_workday_select_options_request";
export const OPTIONS_RESPONSE_EVENT = "__ti_workday_select_options_response";
// sites/myworkday/form-loss
export const WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE = "No form fields found";
// sites/myworkday/index
export const SITE_NAME = "myworkday";
// sites/myworkday/job-country
export const WORKDAY_JOBS_HOST_PATTERN = /^([a-z0-9-]+)\.wd\d+\.myworkdayjobs(?:-impl)?\.com$/i;
export const WORKDAY_SITE_HOST_PATTERN = /^wd\d+\.myworkdaysite\.com$/i;
export const LOCALE_SEGMENT_PATTERN = /^[a-z]{2,3}(?:-[a-z]{2,8})+$/i;
export const SAFE_SEGMENT_PATTERN = /^[a-z0-9_-]+$/i;
export const LOCATION_ALTERNATIVES_PATTERN = /\s+or\s+|[;|]/i;
export const US_STATE_CODES = "AL AK AZ AR CA CO CT DE DC FL HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY";
// sites/myworkday/operations
export const WORKDAY_TEXT_REQUEST_EVENT = "__ti_workday_text_request";
export const WORKDAY_TEXT_RESPONSE_EVENT = "__ti_workday_text_response";
export const WORKDAY_SELECT_REQUEST_EVENT = "__ti_workday_select_request";
export const WORKDAY_SELECT_RESPONSE_EVENT = "__ti_workday_select_response";
export const WORKDAY_DATE_REQUEST_EVENT = "__ti_workday_date_request";
export const WORKDAY_DATE_RESPONSE_EVENT = "__ti_workday_date_response";
export const WORKDAY_CHECKBOX_REQUEST_EVENT = "__ti_workday_checkbox_request";
export const WORKDAY_CHECKBOX_RESPONSE_EVENT = "__ti_workday_checkbox_response";
export const PROMPT_OPTION_CLICK_TARGET_CSS = '[data-automation-id="promptLeafNode"], [data-automation-id="promptOption"], [data-automation-id="radioBtn"]';
export const OPERATIONS_ACTIVE_LISTBOX_CONTAINER_CSS = '[data-automation-id="activeListContainer"][role="listbox"], [data-automation-id="activeListContainer"]';
// one value for sites/myworkday/operations, sites/myworkday/rules
export const LOWERCASE_ARIA_LABELLEDBY_XPATH = `translate(@aria-labelledby, "${UPPERCASE_ALPHABET}", "${LOWERCASE_ALPHABET}")`;
// sites/myworkday/operations (in fillMyWorkdayCheckBoxesField)
export const BOOLEAN_ANSWER_MAP = new Map([["true", true], ["yes", true], ["1", true], ["false", false], ["no", false], ["0", false]]);
// sites/myworkday/operations (in getWorkdaySourceSearchProgressRoot)
export const FORM_FIELD_SELECTOR = '[data-automation-id^="formField-"]';
export const SEARCH_BOX_INPUT_CSS = 'input[data-automation-id="searchBox"], input[placeholder="Search"]';
export const ACTIVE_LIST_SEARCH_BOX_CSS = '[data-automation-id="activeListContainer"] input[data-automation-id="searchBox"], [data-automation-id="activeListContainer"] input[placeholder="Search"]';
// sites/myworkday/operations (in fillSkills)
export const MAX_SKILL_COUNT = 39;
// TailorIT (2026-12-16, engine/README.md "Changes since v4.0"): the most pills fillSkills removes in one sweep
// (removeWorkdaySkillsNotIn), so a list Workday keeps drawing again can never hold it.
export const MAX_SKILL_REMOVAL_COUNT = 100;
// sites/myworkday/resume-upload
export const ATTACHMENTS_FILE_UPLOAD_SELECTOR = '[data-automation-id="attachments-FileUpload"]';
export const FILE_UPLOAD_ITEM_SELECTOR = '[data-automation-id="file-upload-item"]';
export const APPLY_FLOW_AUTOFILL_PAGE_SELECTOR = '[data-automation-id="applyFlowAutoFillPage"]';
export const RESUME_UPLOAD_SELECTOR = '[data-automation-id="resumeUpload"]';
export const FILE_UPLOAD_ERROR_SELECTOR = '[data-automation-id="file-upload-error"], [data-automation-id="file-upload-failed"], [data-automation-id="errorMessage"]';
// sites/myworkday/resume-upload (in getWorkdayResumeUploadInput)
export const FILE_INPUT_SELECTOR = 'input[type="file"][data-automation-id="file-upload-input-ref"]';
// sites/myworkday/resume-upload (in uploadResume)
export const MAX_DELETE_ATTEMPTS = 15;
// sites/myworkday/rules-contract
export const SITE_KEY = "myworkday";
export const POLL_INTERVAL_BOUNDS = {
  min: 10,
  max: 2000
};
export const SHORT_DELAY_BOUNDS = {
  max: 5000
};
export const MAX_TIMEOUT_MS = 60000;
export const TIMEOUT_BOUNDS = {
  max: MAX_TIMEOUT_MS
};
export const DISTANCE_PX_BOUNDS = {
  max: 2000
};
export const TRANSITION_TTL_BOUNDS = {
  min: 10000,
  max: 300000
};
export const EDUCATION_FIELD_TYPES = new Set(["school", "degree", "discipline"]);
// sites/myworkday/rules
export const WORKDAY_FORCED_CHECKBOX_ATTRIBUTE = "data-ti-workday-forced-checkbox";
export const RULES_ACTIVE_LISTBOX_CONTAINER_CSS = '[data-automation-id="activeListContainer"][role="listbox"]';
export const MENU_OPTION_CSS = '[data-automation-id="menuItem"][role="option"], [role="option"]';
// sites/myworkday/rules (in buildDisambiguatedLabel)
export const NAME_SUFFIX_PATTERN = /\bname\s*$/i;
export const FORM_FIELD_CSS = 'div[data-automation-id^="formField-"]';
export const APPLY_FLOW_PAGE_CSS = '[data-automation-id="applyFlowPage"]';
export const APPLY_FLOW_MY_EXP_PAGE_CSS = '[data-automation-id="applyFlowMyExpPage"]';
export const APPLY_FLOW_PAGES_CSS = `${APPLY_FLOW_PAGE_CSS}, ${APPLY_FLOW_MY_EXP_PAGE_CSS}`;
export const QUESTION_CONTAINER_CSS = 'fieldset, div[role="radiogroup"], div[role="group"], div[data-automation-id*="question"], div[data-automation-id*="Question"]';
export const INPUT_CONTROL_CSS = 'input:not([type="hidden"]), textarea, select, button[aria-haspopup="listbox"]';
export const SECTION_CONTAINER_CSS = '[data-automation-id$="Section"], [aria-labelledby$="-section"]';
export const WEBSITES_SECTION_XPATH = `//*[@data-automation-id="websitesSection"
  or @aria-labelledby="Websites-section"
  or @aria-labelledby="Website-section"]`;
// sites/myworkday/snapshot-alignment
export const MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE = "data-ti-workday-education-snapshot-index";
export const MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY = "__jrWorkdayEducationSnapshotIndex";
export const MYWORKDAY_EDUCATION_TRACE_ATTRIBUTES = {
  runId: "data-ti-workday-education-trace-run-id",
  traceItemId: "data-ti-workday-education-trace-item-id",
  traceRowId: "data-ti-workday-education-trace-row-id",
  sourceIndex: "data-ti-workday-education-trace-source-index",
  origin: "data-ti-workday-education-trace-origin"
};
// sites/myworkday/website-operation
export const WEBSITES_SECTION_SELECTOR = '[data-automation-id="websitesSection"], [aria-labelledby="Websites-section"], [aria-labelledby="Website-section"]';
export const WEBSITE_INPUT_SELECTOR = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])';
