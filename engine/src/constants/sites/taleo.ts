// Constant values of sites/taleo: each defined here once and imported where it is used.
// sites/taleo/answer (in formatAnswer)
export const PHONE_FIELDS = ["Home Phone Number", "Cellular Number", "Work Phone Number"];
// sites/taleo/country-prefill
export const RESIDENCE_COUNTRY_ID_SUFFIX = "dv_cs_candidate_personal_info_ResidenceLocation-0";
// sites/taleo/disability
export const DISABILITY_IFRAME_SELECTOR = 'iframe#document-html-viewer, iframe[name="document-html-viewer"], iframe.document-html-viewer';
// sites/taleo/operations
export const RESUME_SECTION_ROOT_SELECTORS = ["div.oracletaleocwsv2-dynamic-content.oracletaleocwsv2-dynamic-content-resume", 'div[id*="AttachedFilesBlock"]', "span.textindentpanel"];
export const CWS_V2_RESUME_INPUT_SELECTOR = 'input[type="file"]#resume[name="resume"]';
export const CWS_V2_RESUME_LAUNCHER_SELECTOR = 'input[type="file"][name="resume_template"], a[aria-label="Add Resume"]';
export const ATTACHED_FILES_INPUT_SELECTOR = 'input[type="file"][id*="AttachedFilesBlock-uploadedFile"], input[type="file"][name*="AttachedFilesBlock-uploadedFile"]';
export const RESUME_PARSING_INPUT_SELECTOR = 'input[type="file"][id*="ResumeParsingBlock-UploadResumeBlock-ResumeUploadInputFile"], input[type="file"][name*="ResumeParsingBlock-UploadResumeBlock-ResumeUploadInputFile"]';
export const RESUME_UPLOAD_INPUT_SELECTOR = 'input[type="file"][id*="ResumeUploadInputFile"], input[type="file"][name*="ResumeUploadInputFile"]';
export const RESUME_FILE_INPUT_SELECTOR = [CWS_V2_RESUME_INPUT_SELECTOR, ATTACHED_FILES_INPUT_SELECTOR, RESUME_PARSING_INPUT_SELECTOR, RESUME_UPLOAD_INPUT_SELECTOR].join(", ");
export const SAVE_TIME_LOCAL_FORM_SELECTOR = "body > form#saveTimeLocalForm";
export const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx", ".rtf", ".txt"];
// sites/taleo/operations (in findCalendarPopup)
export const CALENDAR_SELECTORS = ['table[id$="-table"]', '[id*="calendar"]', '[id*="Calendar"]', '[class*="calendar"]', '[class*="Calendar"]', '[class*="datepicker"]', '[class*="date-picker"]', '[class*="DatePicker"]', '[class*="datePopup"]', '[class*="popup"][class*="date"]'];
// sites/taleo/operations (in getDateFieldOrder)
export const DATE_FIELD_ORDER = {
  "BeginDate Year": 0,
  "BeginDate Month": 1,
  "StartDate Year": 0,
  "StartDate Month": 1,
  "Date From Year": 0,
  "Date From Month": 1,
  "EndDate Year": 2,
  "EndDate Month": 3,
  "Date To Year": 2,
  "Date To Month": 3,
  "Graduation Date Year": 4,
  "Graduation Date Month": 5
};
// sites/taleo/operations (in findEditButton)
export const EDIT_BUTTON_XPATHS = ['.//a[contains(@class, "save-edit-trigger") and @aria-label="Edit"]', './/button[contains(@class, "save-edit-trigger") and @aria-label="Edit"]', './/a[contains(@class, "save-edit-trigger") and not(@aria-label="Save")]', './/button[contains(@class, "save-edit-trigger") and not(@aria-label="Save")]', './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//a[contains(@class, "save-edit-trigger") and @aria-label="Edit"]', './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//button[contains(@class, "save-edit-trigger") and @aria-label="Edit"]', './/*[contains(@id, "cmdEdit")]', './/*[contains(@id, "EditEducation")]', './/*[contains(@id, "EditWork")]'];
// sites/taleo/registration-form
export const CWS_V2_STEP_SELECTOR = ".oracletaleocwsv2-step[id^='step-']";
export const CWS_V2_ACTIVE_STEP_SELECTOR = `${CWS_V2_STEP_SELECTOR}.oracletaleocwsv2-active`;
export const LOGIN_FORM_SELECTOR = "form#loginForm[name='loginForm']";
export const LOGIN_EMAIL_SELECTOR = "input#email[name='email']";
export const LOGIN_PASSWORD_SELECTOR = "input#cwsPassword[name='cwsPassword']";
export const LOGIN_BUTTON_SELECTOR = "button[name='login'][type='submit']";
// sites/taleo/rules (in extractRules)
export const E_SIGNATURE_DATE_LABEL = "Candidate eSignature Date";
