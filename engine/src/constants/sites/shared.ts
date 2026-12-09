// Constant values of sites/shared: each defined here once and imported where it is used.
// one value for sites/adp-myjobs/index, sites/bytedance/index, sites/eightfold, sites/smartrecruiters/index, sites/successfactors/index, sites/tiktok/index
export const SUBMIT_BUTTON_X_PATH = './/button[@type="submit" or contains(@class, "submit")]';
// one value for sites/adp-myjobs/operations, sites/paycomonline-v3/file-upload, sites/trakstar/rules
export const FILE_INPUT_SELECTOR = 'input[type="file"]';
// one value for sites/adp-myjobs/operations, sites/careers-withwaymo/answer, sites/apple/operations, sites/brassring/operations
export const LOWERCASE_MONTH_ABBREVIATIONS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
// one value for sites/apple/operations, sites/recruiterflow/rules
export const TIMEOUT_MS = 5000;
// one value for sites/ashby/profile-location, sites/hrmdirect/country
export const US_STATE_CODES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
// one value for sites/ashby/profile-location, sites/dayforce/answer, sites/kula/answer
export const UK_NATION_CODES = new Set(["ENG", "NIR", "SCT", "WLS"]);
// sites/ats-job-applied-click
export const PENDING_SUBMISSION_KEY = "TAILORIT_ATS_PENDING_SUBMISSION_V1";
export const DEFAULT_SUBMISSION_TIMEOUT_MS = 300000;
// sites/ats-submission-diagnostics
export const SUBMISSION_DIAGNOSTICS_KEY = "TAILORIT_ATS_SUBMISSION_DIAGNOSTICS_V1";
// sites/ats-submission-rules (in submissionSiteForTarget)
export const SITE_ALIASES = {
  zohorecruitV2: "zohorecruit-v2",
  adpMyJobs: "adp-myjobs",
  adpWorkforceNow: "adp-workforcenow",
  ashbyhq: "ashby",
  careerspage: "careers-page",
  careerswithwaymo: "careers-withwaymo"
};
// sites/autofill-answer-pair-tracking
export const SECTION_KEY_MAPPINGS = [{
  sourceKey: "education",
  targetKey: "education"
}, {
  sourceKey: "Education",
  targetKey: "education"
}, {
  sourceKey: "employment",
  targetKey: "employment"
}, {
  sourceKey: "Employment",
  targetKey: "employment"
}, {
  sourceKey: "experience",
  targetKey: "employment"
}, {
  sourceKey: "Experience",
  targetKey: "employment"
}];
export const EDUCATION_KEYS = ["education", "Education", "EDUCATION"];
export const EMPLOYMENT_KEYS = ["Employment", "employment", "EMPLOYMENT", "workExperience", "work_experience", "Work Experience", "experience", "Experience"];
export const DEBUG_STORAGE_KEY = "tailorit:debugAutofillAnswerPair";
// one value for sites/avature/operations, sites/recruiterflow/operations
export const TIMEOUT = 5000;
// sites/base-filler (in getElementIdentityKey)
export const IDENTITY_ATTRIBUTES = ["data-test-id", "name", "id", "aria-labelledby"];
// one value for sites/brassring/operations, sites/dayforce/index, sites/dayforce/operations, sites/gem/rules, sites/hiringthing/rules
export const RESUME_LABEL = "Resume/CV";
// one value for sites/brassring/rules, sites/paylocity/rules
export const GPA_DESCRIPTION = "Return GPA as numbers only, for example 3.88. Do not include a denominator such as /4.00.";
// one value for sites/bytedance/answer, sites/tiktok/answer
export const DEFAULT_SOCIAL_MEDIA = "LinkedIn";
// one value for sites/bytedance/answer, sites/gusto/answer, sites/tiktok/answer
export const SKIPPABLE_INPUT_TYPES = ["hidden", "submit", "button", "reset", "file"];
// one value for sites/bytedance/answer, sites/tiktok/answer
export const CURRENT_KEYS = ["isCurrent", "is_current", "current", "currently", "currentlyWorkHere", "currently_work_here", "currentlyStudyHere", "currently_study_here", "I currently work here", "I currently study here"];
// one value for sites/bytedance/operations, sites/bytedance/rules, sites/tiktok/operations, sites/tiktok/rules, sites/freshteam/rules
export const EDUCATION_SECTION_KEYWORDS = ["education"];
// one value for sites/bytedance/operations, sites/bytedance/rules, sites/tiktok/operations, sites/tiktok/rules
export const WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS = [["work", "experience"]];
// one value for sites/bytedance/operations, sites/tiktok/operations
export const PERIOD_MONTH_PANEL_SELECTOR = ".atsx-date-picker-period-month-panel";
// one value for sites/bytedance/operations, sites/tiktok/operations
export const PERIOD_MONTH_PANEL_LIST_SELECTOR = ".atsx-date-picker-period-month-panel-list";
// one value for sites/bytedance/operations, sites/tiktok/operations
export const PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR = ".atsx-date-picker-period-month-panel-list-item";
// one value for sites/bytedance/rules, sites/tiktok/rules
export const DATE_RANGE_DESCRIPTION = 'Use YYYY-MM format. This is a date range with two separate inputs: start and end. Return as "YYYY-MM / YYYY-MM"; if the record is current, return "YYYY-MM / Present".';
// one value for sites/bytedance/rules, sites/tiktok/rules
export const LINKEDIN_PROFILE_URL_DESCRIPTION = "Return the applicant's LinkedIn profile URL. If no LinkedIn URL is available, return an empty string.";
// one value for sites/careers-page/answer, sites/eightfold/records, sites/freshteam/answer, sites/freshteam/datepicker, sites/google/answer, sites/isolved/answer, sites/jobdiva/answer, sites/tesla/date, sites/walmart/date, sites/adobe/operations, sites/rippling/operations
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// one value for sites/careers-toasttab/rules, sites/freshteam/rules, sites/gusto/rules, sites/oraclecloud/rules, sites/pinpointhq/phone-country-code, sites/recruitee/phone-country-code, sites/ripplehire/phone-country-code
export const PHONE_NUMBER_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.";
// one value for sites/cisco/rules, sites/phenom/rules
export const FORM_SELECTOR = 'form.rjsf[data-ot-ignore="true"], form.rjsf';
// one value for sites/cisco/rules, sites/phenom/rules
export const FIELD_CONTAINER_SELECTOR = ".form-group.field";
// one value for sites/cisco/rules, sites/phenom/rules
export const ARRAY_OF_OBJECT_FIELDSET_SELECTOR = "fieldset.field.field-array.field-array-of-object";
// one value for sites/dayforce/answer, sites/paylocity/answer, sites/oraclecloud/canadian-province, sites/oraclecloud/us-address-geography, sites/kula/answer, sites/ultipro/answer, sites/ashby/profile-location, sites/hrmdirect/country
export const CANADIAN_PROVINCE_CODES = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "ON", "PE", "QC", "SK", "NT", "NU", "YT"]);
// one value for sites/dayforce/index, sites/dayforce/operations, sites/freshteam/operations, sites/hiringthing/rules, sites/successfactors/operations
export const COVER_LETTER_LABEL = "Cover Letter";
// sites/dependent-context
export const CONTEXT_READ_TIMEOUT_MS = 800;
export const CONTEXT_MAX_AGE_MS = 1500;
// sites/education-item-trace
export const EDUCATION_TRACE_KEY = "__jrEducationTrace";
export const EDUCATION_TRACE_SCHEMA_VERSION = 1;
// one value for sites/gem/rules, sites/uber/operations
export const EXTRACT_RULE_FROM_CONTAINER_MAX_ATTEMPTS = 20;
// one value for sites/google/operations, sites/paylocity/rules
export const MOUSE_EVENT_TYPES = ["mousedown", "mouseup", "click"];
// one value for sites/google/operations, sites/uber/operations
export const MAX_POLLS = 25;
// one value for sites/hrmdirect/country, sites/jobscore/country
export const STATE_PROVINCE_MAX_ATTEMPTS = 20;
// one value for sites/hrmdirect/country, sites/jobscore/country
export const STATE_PROVINCE_POLL_MS = 50;
// one value for sites/icims/client-search-widget, sites/jacobs/education-client-search, sites/oraclecloud/education-client-search, sites/ripplehire/location-client-search, sites/ripplehire/location-typeahead
export const MAX_CANDIDATES = 25;
// one value for sites/icims/resolve-tracking, sites/ripplehire/location-client-search
export const MAX_ROUNDS = 5;
// one value for sites/icims/rules, sites/jacobs/rules, sites/myworkday/operations, sites/myworkday/rules
export const UPPERCASE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
// one value for sites/icims/rules, sites/jacobs/rules, sites/myworkday/operations, sites/myworkday/rules
export const LOWERCASE_ALPHABET = "abcdefghijklmnopqrstuvwxyz";
// one value for sites/icims/state-candidates, sites/successfactors/state-candidates
export const US_STATE_CANDIDATES = [{
  code: "AL",
  label: "Alabama"
}, {
  code: "AK",
  label: "Alaska"
}, {
  code: "AZ",
  label: "Arizona"
}, {
  code: "AR",
  label: "Arkansas"
}, {
  code: "CA",
  label: "California"
}, {
  code: "CO",
  label: "Colorado"
}, {
  code: "CT",
  label: "Connecticut"
}, {
  code: "DE",
  label: "Delaware"
}, {
  code: "DC",
  label: "District of Columbia"
}, {
  code: "FL",
  label: "Florida"
}, {
  code: "GA",
  label: "Georgia"
}, {
  code: "HI",
  label: "Hawaii"
}, {
  code: "ID",
  label: "Idaho"
}, {
  code: "IL",
  label: "Illinois"
}, {
  code: "IN",
  label: "Indiana"
}, {
  code: "IA",
  label: "Iowa"
}, {
  code: "KS",
  label: "Kansas"
}, {
  code: "KY",
  label: "Kentucky"
}, {
  code: "LA",
  label: "Louisiana"
}, {
  code: "ME",
  label: "Maine"
}, {
  code: "MD",
  label: "Maryland"
}, {
  code: "MA",
  label: "Massachusetts"
}, {
  code: "MI",
  label: "Michigan"
}, {
  code: "MN",
  label: "Minnesota"
}, {
  code: "MS",
  label: "Mississippi"
}, {
  code: "MO",
  label: "Missouri"
}, {
  code: "MT",
  label: "Montana"
}, {
  code: "NE",
  label: "Nebraska"
}, {
  code: "NV",
  label: "Nevada"
}, {
  code: "NH",
  label: "New Hampshire"
}, {
  code: "NJ",
  label: "New Jersey"
}, {
  code: "NM",
  label: "New Mexico"
}, {
  code: "NY",
  label: "New York"
}, {
  code: "NC",
  label: "North Carolina"
}, {
  code: "ND",
  label: "North Dakota"
}, {
  code: "OH",
  label: "Ohio"
}, {
  code: "OK",
  label: "Oklahoma"
}, {
  code: "OR",
  label: "Oregon"
}, {
  code: "PA",
  label: "Pennsylvania"
}, {
  code: "RI",
  label: "Rhode Island"
}, {
  code: "SC",
  label: "South Carolina"
}, {
  code: "SD",
  label: "South Dakota"
}, {
  code: "TN",
  label: "Tennessee"
}, {
  code: "TX",
  label: "Texas"
}, {
  code: "UT",
  label: "Utah"
}, {
  code: "VT",
  label: "Vermont"
}, {
  code: "VA",
  label: "Virginia"
}, {
  code: "WA",
  label: "Washington"
}, {
  code: "WV",
  label: "West Virginia"
}, {
  code: "WI",
  label: "Wisconsin"
}, {
  code: "WY",
  label: "Wyoming"
}];
// one value for sites/icims/utils, sites/bytedance/answer, sites/tiktok/date-utils
export const MONTH_NUMBERS = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12"
};
// one value for sites/jacobs/education-client-search, sites/oraclecloud/education-client-search
export const MAX_SEARCH_ROUNDS = 5;
// one value for sites/jazzhr/answer, sites/okta/answer, sites/pinpointhq/answer
export const PHONE_FIELD_LABELS = ["Phone"];
// one value for sites/kula/phone-country-code, sites/smartrecruiters/rules
export const PHONE_LABEL = "Phone";
// one value for sites/metacareers/rules, sites/paylocity/rules
export const TEXT_INPUT_SELECTOR = 'input[type="text"], textarea';
// one value for sites/okta/index, sites/recruitee/index
export const SUBMIT_BUTTON_XPATH = '//button[contains(@type, "submit")] | //button[contains(@class, "submit")]';
// sites/operations (in findStateFieldControl)
export const STATE_LABELS = new Set(["state", "state province", "province", "region"]);
export const EIGHTFOLD_COUNTRY_LABELS = new Set(["country", "country region of residence"]);
export const UPLOAD_ACTION_KEYWORDS = ["replace", "remove", "delete", "re-upload", "reupload", "change"];
export const RESUME_FILE_EXTENSION_REGEX = /\.(pdf|docx?|rtf)\b/;
// sites/operations (in removeResume)
export const DELETE_BUTTON_SELECTOR = '.upload-resume-dropzone button[aria-label="Delete"], .upload-resume-dropzone button[aria-label^="Delete file "]';
// sites/operations (in findPhoneCountryCodeCombobox)
export const MAX_DEPTH = 8;
// one value for sites/oraclecloud/employment-resume, sites/workable/date, sites/careers-withwaymo/answer, sites/jacobs/date, sites/paylocity/date, sites/pinpointhq/history, sites/rippling/date-value, sites/taleo/answer, sites/taleo/operations, sites/zohorecruit/operations
export const LOWERCASE_MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
// one value for sites/paycomonline-v3/operations, sites/uber/operations, sites/zohorecruit/operations
export const WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS = 30;
// one value for sites/phenom/style, sites/adobe/style
export const CONTAINER_WIDTH_FIX_CSS = `
.apply-page .container {
  width: auto !important;
}
`.trim();
// one value for sites/recruitee/fiber, sites/ripplehire/location-typeahead
export const SETTLE_DELAY_MS = 100;
// one value for sites/ripplehire/entry-navigation, sites/google/operations
export const POLL_INTERVAL_MS = 100;
// sites/runtime-validation-tracking
export const RUNTIME_VALIDATION_DEVIATION_EVENT = "autofill_dropdown_validation";
// one value for sites/smartrecruiters/answer, sites/uber/answer, sites/uber/operations, sites/ultipro/answer, sites/ultipro/operations
export const MONTH_NAME_TO_NUMBER = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12"
};
// one value for sites/successfactors/answer, sites/walmart/composite
export const MONTH_NUMBER_BY_NAME = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12
};
// one value for sites/walmart/composite, sites/ultipro/answer
export const SHORT_MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
