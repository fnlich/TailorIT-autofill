// Constant values of sites/icims: each defined here once and imported where it is used.
import { SOURCE_VALUES } from "../general";
import { MAX_ROUNDS, UPPERCASE_ALPHABET, LOWERCASE_ALPHABET } from "./shared";
// sites/icims/address-country
export const MISSING_COUNTRY = {
  status: "missing",
  country: ""
};
export const INVALID_COUNTRY = {
  status: "invalid",
  country: ""
};
// sites/icims/answer
export const EMPLOYER_NA_LABEL = 'Employer (If None, enter "N/A")';
export const EMPLOYER_NA_CURLY_QUOTE_LABEL = "Employer (If None, enter “N/A”)";
export const TITLE_NA_LABEL = 'Title (If None, enter "N/A")';
export const TITLE_NA_CURLY_QUOTE_LABEL = "Title (If None, enter “N/A”)";
export const ASCENSION_REFERRAL_LABEL = "Did a current Ascension, AMITA, Presence Health, or their associated Health Ministries employee refer you to this role?";
export const ICIMS_PACKET_VETERAN_LABEL = "Protected veteran status";
export const ICIMS_PACKET_DISABILITY_LABEL = "How do you know if you have a disability?";
export const ICIMS_PACKET_NAME_LABEL = "Name";
export const ICIMS_PACKET_YOUR_NAME_LABEL = "Your Name";
export const ICIMS_PACKET_TODAY_DATE_LABEL = "Today's Date";
export const ICIMS_PACKET_SIGNATURE_LABEL = "Signature";
export const ICIMS_PACKET_MATCHERS = [{
  label: ICIMS_PACKET_VETERAN_LABEL,
  signalGroups: [["voluntary_self_identification_of_veteran_status_template"], ["vetstatus"], ["protected veteran"], ["veteran", "identification"]]
}, {
  label: ICIMS_PACKET_DISABILITY_LABEL,
  signalGroups: [["voluntary_self_identification_of_disability_template"], ["disability", "identification"]]
}];
export const ICIMS_AGREEMENT_SIGNATURE_LABEL = "Agreement Signature Checking this box is intended to be and constitutes the equivalent of a handwritten signature. By this signature, you are (i) representing that the answers given are truthful and (ii) legally binding yourself to the provisions above following which you selected “I agree.”";
export const ICIMS_AUTO_CHECK_CHECKBOX_LABELS = [ICIMS_AGREEMENT_SIGNATURE_LABEL, "I acknowledge the above notices"];
export const ICIMS_AUTO_ACCEPT_AGREEMENT_SIGNAL_GROUPS = [["applicant's certification & agreement", "cellular sales services group, llc", "consumer background check"], ["authorization to use likeness", "your likeness", "cellular sales parties"], ["dispute resolution agreement", "all disputes must be arbitrated", "american arbitration association"]];
export const ICIMS_AUTO_ACCEPT_AGREEMENT_TITLES = ["applicant's certification & agreement", "authorization to use likeness", "dispute resolution agreement"];
export const ICIMS_AUTO_CHECK_CHECKBOX_SIGNAL_GROUPS = [["please acknowledge", "pre-employment assessments"], ["i agree", "false statements", "former employment", "references"], ["ai usage acknowledgement", "i agree not to use ai", "assessments"]];
export const VETERAN_STATUS_KEYS = {
  pick: [ICIMS_PACKET_VETERAN_LABEL, "Protected Veteran Status", "Veteran Status", "Voluntary Self-Identification of Veteran Status"],
  spread: [ICIMS_PACKET_VETERAN_LABEL]
};
export const DISABILITY_STATUS_KEYS = {
  pick: [ICIMS_PACKET_DISABILITY_LABEL, "Disability", "Disability status", "Voluntary Self-Identification of Disability"],
  spread: [ICIMS_PACKET_DISABILITY_LABEL, "Disability", "Disability status"]
};
export const PACKET_NAME_KEYS = {
  pick: [ICIMS_PACKET_NAME_LABEL, ICIMS_PACKET_YOUR_NAME_LABEL],
  spread: [ICIMS_PACKET_NAME_LABEL, ICIMS_PACKET_YOUR_NAME_LABEL]
};
export const PACKET_DATE_KEYS = {
  pick: [ICIMS_PACKET_TODAY_DATE_LABEL, "Date", "Today's date"],
  spread: [ICIMS_PACKET_TODAY_DATE_LABEL]
};
export const PACKET_SIGNATURE_KEYS = {
  pick: [ICIMS_PACKET_SIGNATURE_LABEL, "signature"],
  spread: [ICIMS_PACKET_SIGNATURE_LABEL]
};
export const STATE_PROVINCE_KEYS = {
  pick: ["State/Province", "State", "Province", "state", "stateProvince"],
  spread: ["State/Province"]
};
export const PHONE_TYPE_KEYS = {
  pick: ["Phones - Type", "Phones - Type - enter mobile for text alerts", "Phone - Type", "Phone - Type - enter mobile for text alerts", "Phone Type", "Type"],
  spread: ["Phone Type"]
};
export const PHONE_RECORD_TYPE_KEYS = {
  pick: ["Phones - Type", "Phones - Type - enter mobile for text alerts", "Phone Type", "Type"]
};
export const PHONE_NUMBER_KEYS = {
  pick: ["Phones - Phone Number", "Phones - Number", "Phone - Phone Number", "Phone Number", "Number", "phoneNumber"],
  spread: ["Phone Number", "Number (xxx) xxx-xxxx"]
};
export const PHONE_RECORD_NUMBER_KEYS = {
  pick: ["Phones - Phone Number", "Phones - Number", "Phone Number", "Number", "phoneNumber"]
};
export const PHONE_COUNTRY_CODE_KEYS = {
  pick: ["Phones - Phone Country Code", "Phone - Phone Country Code", "Phone Country Code", "Country Code", "countryCode"],
  spread: ["Phone Country Code", "Country Code"]
};
export const PHONE_RECORD_COUNTRY_CODE_KEYS = {
  pick: ["Phones - Phone Country Code", "Phone Country Code", "Country Code", "countryCode"]
};
export const SALARY_OBJECT_CURRENCY_KEYS = {
  pick: ["Salary Currency", "Currency"],
  spread: ["Salary Currency", "Currency"]
};
export const SALARY_OBJECT_AMOUNT_KEYS = {
  pick: ["Desired Salary", "Salary", "Amount", "Amount (Numbers only)"],
  spread: ["Desired Salary", "Amount (Numbers only)"]
};
export const SALARY_OBJECT_TIME_FRAME_KEYS = {
  pick: ["Salary Time Frame", "Time Frame"],
  spread: ["Salary Time Frame", "Time Frame"]
};
export const SALARY_CURRENCY_KEYS = {
  pick: ["Salary Currency", "Desired Salary - Currency", "Desired Salary Max - Currency", "Currency"],
  spread: ["Salary Currency", "Currency"]
};
export const SALARY_AMOUNT_KEYS = {
  pick: ["Desired Salary - Amount (Numbers only)", "Desired Salary - Amount", "Desired Salary Max - Amount (Numbers only)", "Desired Salary Max - Amount", "Desired Salary", "Salary", "Amount", "Amount (Numbers only)"],
  spread: ["Desired Salary", "Amount (Numbers only)"]
};
export const SALARY_TIME_FRAME_KEYS = {
  pick: ["Desired Salary - Time Frame", "Desired Salary Max - Time Frame", "Salary Time Frame", "Time Frame"],
  spread: ["Salary Time Frame", "Time Frame"]
};
export const SALARY_CURRENCY_SELECT_SELECTOR = 'select[id$="Salary_Currency"], select[name$="Salary_Currency"], .iCIMS_Forms_SalaryField select[id$="_Currency"], .iCIMS_Forms_SalaryField select[name$="_Currency"]';
export const SALARY_TIME_FRAME_SELECT_SELECTOR = 'select[id$="Salary_Timeframe"], select[name$="Salary_Timeframe"], .iCIMS_Forms_SalaryField select[id$="_Timeframe"], .iCIMS_Forms_SalaryField select[name$="_Timeframe"], .iCIMS_Forms_SalaryField select[id$="_TimeFrame"], .iCIMS_Forms_SalaryField select[name$="_TimeFrame"]';
export const EMPLOYER_KEYS = {
  pick: ["organization", "Organization", "Employer", EMPLOYER_NA_LABEL, EMPLOYER_NA_CURLY_QUOTE_LABEL],
  spread: ["organization", "Organization", "Employer", EMPLOYER_NA_LABEL, EMPLOYER_NA_CURLY_QUOTE_LABEL]
};
export const JOB_TITLE_KEYS = {
  pick: ["jobTitle", "Job Title", "Title", TITLE_NA_LABEL, TITLE_NA_CURLY_QUOTE_LABEL],
  spread: ["jobTitle", "Job Title", "Title", TITLE_NA_LABEL, TITLE_NA_CURLY_QUOTE_LABEL]
};
export const EMPLOYMENT_LOCATION_KEYS = {
  pick: ["location", "Location"],
  spread: ["Location"]
};
export const EMPLOYMENT_STATE_KEYS = {
  pick: ["State/Province/Region", "State/Province", "State", "Province", "state", "stateProvince"],
  spread: ["State/Province/Region", "State/Province", "State"]
};
export const SCHOOL_PICK_KEYS = ["School", "school", "organization", "Organization"];
export const RAW_SCHOOL_PICK_KEYS = ["rawSchool", "School original answer", "School", "School/Institution", "school", "organization", "Organization"];
export const SCHOOL_SPREAD_KEYS = ["School", "School/Institution"];
export const MAJOR_PICK_KEYS = ["Study", "Major/Area of Study"];
export const RAW_MAJOR_PICK_KEYS = ["rawMajor"];
export const RAW_MAJOR_FALLBACK_KEYS = ["Study", "Major"];
export const MAJOR_SPREAD_KEYS = ["Study", "Major", "Area of Study", "Major/Area of Study"];
export const ICIMS_LEGACY_END_DATE_MATCH_LABELS = ["To"];
export const ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS = ["End", "End Date", "End Date (Leave blank if current employer)"];
export const ICIMS_EDUCATION_END_DATE_RECORD_KEYS = ["End", "End Date", "School End Date", "Graduation Date", "Completion Date"];
// sites/icims/answer (in parseSalaryObject)
export const ALLOWED_KEYS = [...SALARY_OBJECT_CURRENCY_KEYS.pick, ...SALARY_OBJECT_AMOUNT_KEYS.pick, ...SALARY_OBJECT_TIME_FRAME_KEYS.pick];
// sites/icims/client-search-widget
export const OPEN_DROPDOWN_TIMEOUT_MS = 500;
export const SEARCH_SETTLE_TIMEOUT_MS = 650;
export const VISIBLE_OPTION_TIMEOUT_MS = 5000;
export const COMMIT_READBACK_TIMEOUT_MS = 500;
export const POLL_INTERVAL_MS = 20;
export const STABLE_SIGNATURE_POLLS = 3;
export const SELECTED_VALUE_SELECTOR = ':scope > [data-value], [data-selected-value], [aria-selected="true"][data-value], [aria-selected="true"][data-selected-value]';
// sites/icims/client-search-widget (in watchUserInteraction)
export const EVENT_TYPES = ["keydown", "input", "change", "click", "pointerdown", "pointerup"];
// sites/icims/create-login
export const CREATE_LOGIN_HEADING = "create a login";
export const CREATE_LOGIN_GROUP_SELECTOR = 'form#profileForm div[role="group"], form#profileForm';
export const CANDIDATE_SUBHEADER_SELECTOR = "h2.iCIMS_SubHeader.iCIMS_SubHeader_Candidate";
export const BASIC_PROFILE_TITLE_SELECTOR = "h2#iCIMS_BasicProfilePane_Title";
export const CREDENTIAL_FIELD_IDS = {
  login: "PersonProfileFields.Login",
  password: "PersonProfileFields.Password",
  confirmPassword: "PersonProfileFields.Password_Confirm"
};
export const CREDENTIAL_ROLES = Object.keys(CREDENTIAL_FIELD_IDS);
// sites/icims/create-login (in getIcimsCreateLoginProgress)
export const ROLE_LABELS = {
  login: "Email/Login",
  password: "Password",
  confirmPassword: "Password (Re-enter)"
};
// sites/icims/education-client-search (in classifyIcimsEducationClientSearchRule)
export const SCHOOL_FIELD_PATTERN = /^(?:-?[1-9]\d*_)?CandProfileFields\.School$/;
export const SCHOOL_LABELS = new Set(["school", "school/institution", "school name", "school/institution name"]);
export const MAJOR_LABELS = new Set(["study", "major/area of study", "major", "area of study"]);
// sites/icims/email-entry
export const ICIMS_EMAIL_ENTRY_SELECTOR = 'form#enterEmailForm input[type="email"]';
// sites/icims/final-submission
export const ICIMS_SUBMIT_REQUEST_EVENT = "tailorit:icims:submit-request";
// sites/icims/final-submission (in resolveUniqueSubmitControl)
export const OVERRIDE_ATTRIBUTES = ["onclick", "form", "formaction", "formmethod", "formtarget", "formenctype", "formnovalidate"];
// sites/icims/gpa
export const ICIMS_GPA_DESCRIPTION = "Return only the GPA as a number, e.g. 3.56. Do not include GPA labels, a denominator, grading scale, or explanatory text. Do not invent a GPA if unavailable.";
// sites/icims/index
export const UPLOAD_PENDING_AUTOFILL_KEY = "tailorit:icims:upload-pending-autofill";
export const UPLOAD_PENDING_AUTOFILL_TTL_MS = 30000;
export const CONTINUE_REQUEST_MESSAGE_TYPE = "tailorit:icims:continue-request";
export const ADDRESS_FIELD_PATTERN = /(?:address|city|zip|postal|country|state|province|county)/i;
// sites/icims/index (in formatAnswer)
export const AUTHORIZATION_LABEL = "Do you currently hold the necessary right to work in the location of the advertised role?";
// sites/icims/job-detail-continuation
export const PENDING_AUTOFILL_STORAGE_KEY = "tailorit:icims:job-detail-pending-autofill";
export const PENDING_AUTOFILL_TTL_MS = 60000;
export const ICIMS_JOB_STEP_PATH_PATTERN = /^\/jobs\/(\d+)\/(?:[^/]+\/)?([^/]+)\/?$/i;
// sites/icims/job-detail-continuation (in isIcimsSameContinuationStep)
export const KNOWN_FORM_IDS = new Set(["enterEmailForm", "profileForm", "iCIMS_MainForm"]);
// sites/icims/job-detail-entry
export const CLICK_PENDING_WINDOW_MS = 5000;
export const ICIMS_JOB_DETAIL_PATH_PATTERN = /^\/jobs\/(\d+)\/(?:[^/]+\/)?job\/?$/i;
// sites/icims/operations (in normalizeDateToIso)
export const MONTH_PATTERN = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
export const SELECTION_WAIT_TIMEOUT = 500;
export const SELECTION_POLL_INTERVAL = 25;
// sites/icims/portal-location (in scopeIcimsPortalLocationLabel)
export const SCOPE_ICIMS_PORTAL_LOCATION_LABEL_SCHOOL_LABELS = {
  hs: "High School",
  college: "College",
  grad: "Graduate School",
  business: "Business School",
  other: "Other School"
};
// sites/icims/reference-fields
export const ICIMS_REFERENCE_DESCRIPTION = "This field is a third-party reference or recommender's identity, not the candidate's. Leave it empty unless explicitly supplied reference data exists. Never return candidate name, email, phone or employer.";
// sites/icims/resolve-tracking
export const MAX_ACTIONS = MAX_ROUNDS + 1;
export const MAX_CANDIDATE_COUNT = 25;
export const MAX_SELECTED_VALUE_LENGTH = 256;
export const MAX_SELECTED_TEXT_LENGTH = 512;
export const MAX_FAILURE_REASON_LENGTH = 512;
export const ALLOWED_ACTIONS = new Set(["REQUEST_SEARCH", "SELECT_OPTIONS", "SELECT_OPTION", "RETURN_EMPTY", "RETRYABLE_FAILURE"]);
// sites/icims/rules
export const ICIMS_PAGE_TYPE = {
  EMAIL_ENTRY: "email-entry",
  PACKET: "packet",
  PROFILE: "profile",
  QUESTION: "question",
  LEGACY: "legacy"
};
export const PAGE_TYPE_SELECTORS = [[ICIMS_PAGE_TYPE.EMAIL_ENTRY, 'form#enterEmailForm input[type="email"]'], [ICIMS_PAGE_TYPE.PACKET, 'form.iCIMS_FormMainStyle input[name="form"][value*="template"], form.iCIMS_FormMainStyle input[name="isPacket"][value="1"], form.iCIMS_FormMainStyle:has(input[name="form"]):has([id^="icims_f_"])'], [ICIMS_PAGE_TYPE.PROFILE, "[role='group'] h2.iCIMS_SubHeader, [role='group'] #iCIMS_BasicProfilePane_Title"], [ICIMS_PAGE_TYPE.QUESTION, ".iCIMS_TableRow, table.iCIMS_dependentGroupTable"], [ICIMS_PAGE_TYPE.LEGACY, "fieldset.group"]];
export const EMPLOYMENT_CONTAINER_XPATH = `//div[@role="group" and child::h2[
  (
    contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'experience'
    )
    or contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'employment'
    )
    or contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'work history'
    )
  )
  and not(
    contains(
      translate(text(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'preference'
    )
  )
]]`;
export const SECTION_SNAPSHOT_XPATH = ".//fieldset[contains(@class, 'iCIMS_CollectionGroup')]";
export const LEGACY_SECTION_SNAPSHOT_XPATH = ".//table[contains(@class, 'iCIMS_groupLoopTable')] | .//div[contains(@class, 'icims_group_loop') and @data-group-loop-name]";
export const GROUP_LOOP_NAME_ALIASES = {
  Education: ["education", "education_gl"],
  WorkExperience: ["workexperience", "workexperience_gl", "workexperience_sync", "employment", "employment_gl", "workhistory", "workhistory_gl", "employer", "employer_gl", "employers", "employers_gl"]
};
export const PACKET_FORM_SELECTOR = "form.iCIMS_FormMainStyle";
export const DEPENDENT_GROUP_TABLE_SELECTOR = "table.iCIMS_dependentGroupTable";
export const LEGACY_EDUCATION_SECTION_XPATH = `//table[
  contains(@class, 'iCIMS_groupLoopTable')
  and (
    contains(translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}'), 'education')
    or contains(translate(@id, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}'), 'school')
  )
] | //div[
  contains(@class, 'icims_group_loop')
  and (
    translate(@data-group-loop-name, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}') = 'education'
    or translate(@data-group-loop-name, '${UPPERCASE_ALPHABET}', '${LOWERCASE_ALPHABET}') = 'education_gl'
  )
]`;
export const NON_CONTENT_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);
// sites/icims/rules (in buildPacketCheckboxRule)
export const VETERAN_FIELD_NAMES = ["Veteranmilitary", "classificationofprotectedVeteran", "VeteranDisabled", "VeteranRecSepVet", "VeteranBadgeVet", "VeteranServiceMedalVet", "VeteranProtVet", "VeteranNotProVet"];
export const REQUIRED_ASTERISK_PATTERN = /(^|[\s:\uff1a?\uff1f!\uff01.\u3002])\*(?=$|[\s:\uff1a])/u;
// sites/icims/snapshot-alignment
export const ICIMS_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE = "data-ti-icims-education-snapshot-index";
export const ICIMS_EDUCATION_SNAPSHOT_INDEX_KEY = "__jrIcimsEducationSnapshotIndex";
export const ICIMS_EDUCATION_TRACE_ATTRIBUTES = {
  runId: "data-ti-icims-education-trace-run-id",
  traceItemId: "data-ti-icims-education-trace-item-id",
  traceRowId: "data-ti-icims-education-trace-row-id",
  sourceIndex: "data-ti-icims-education-trace-source-index",
  origin: "data-ti-icims-education-trace-origin"
};
// sites/icims/source
export const ICIMS_SOURCE_CANDIDATES = ["Tailorit", "tailorit.org", "Job Board - Other", "Job Board (Other)", "Internet - Other", "Internet (Other)", "Online Job Boards", "Job Boards", "Job Board", ...SOURCE_VALUES];
export const ICIMS_SOURCE_CATEGORY_CANDIDATES = ["Online Search/Job Posting", "Digital Marketing", "Social Media", "Programmatic", "Company Website"];
// sites/icims/ssn
export const ICIMS_SSN_PART_LENGTHS = [3, 2, 4];
export const ICIMS_SSN_LABEL = "Social Security Number (SSN)";
// sites/icims/submission-request
export const ICIMS_SUBMIT_LEAF_READY_EVENT = "tailorit:icims:submit-leaf-ready";
export const ICIMS_SUBMIT_LEAF_CLICK_EVENT = "tailorit:icims:submit-leaf-click";
// sites/icims/utils
export const TEXT_LIKE_INPUT_TYPES = new Set(["text", "number", "email", "tel", "url"]);
// sites/icims/validation-progress
export const VALIDATION_PROGRESS_STORAGE_KEY = "tailorit.icims.validation-progress";
// sites/icims/validation-relay
export const ICIMS_VALIDATION_QUERY = "tailorit:icims:validation-query";
export const ICIMS_VALIDATION_RESULT = "tailorit:icims:validation-result";
export const ICIMS_VALIDATION_EVENT = "tailorit:icims:validation-observed";
