// Constant values of core: each defined here once and imported where it is used.
// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
// core/ats-entry-handoff
export const ATS_ENTRY_TTL_MS = 300000;
// core/ats-entry-handoff (in matchesAtsEntryDestination)
export const TIKTOK_HOSTS = new Set(["careers.tiktok.com", "lifeattiktok.com", "www.lifeattiktok.com"]);
// core/ats-submission
export const ATS_SUBMISSION_SITES = ["paycor", "okta", "taleo", "icims", "successfactors", "brassring", "oraclecloud", "zohorecruit-v2", "adp-myjobs", "dover", "adp-workforcenow", "jobvite", "jobdiva", "avature", "careerplug", "phenom", "gem", "dayforce", "eightfold", "paylocity", "ycombinator", "careerstoasttab", "jacobs", "hrmdirect", "paycomonline", "isolved", "bytedance", "tiktok", "jobscore", "teamtailor", "trinethire", "jazzhr", "tesla", "recruitee", "gohire", "greenhouse", "lever", "ashby", "bamboohr", "breezy", "careers-page", "careers-withwaymo", "comeet", "catsone", "pinpointhq", "workable", "polymer", "freshteam", "smartrecruiters", "gusto", "hiringthing", "hubspot", "kula", "metacareers", "myworkday", "personio", "recruiterflow", "ripplehire", "rippling", "trakstar", "walmart", "ultipro", "xcompany", "zohorecruit"];
export const ATS_SUBMISSION_TTL_MS = 300000;
export const WORKFORCE_NOW_CONFIRMATION_PATHS = new Set(["/mascsr/default/mdf/recruitment/postLogin.html", "/mascsr/applicant/mdf/recruitment/postLogin.html", "/mascsr/default/mdf/recruitment/recruitment.html"]);
export const HUBSPOT_SUBMISSION_RECEIPT_PATH = /^\/careers\/success\/?$/;
// core/ats-submission (in getWalmartAssessmentGroupId)
export const WALMART_ORIGIN = "https://careers.walmart.com";
// core/autofill-listener-readiness
export const LISTENER_READY_ATTRIBUTE = "data-tailorit-autofill-listener-ready";
// core/autofill-options
export const AUTOFILL_OPTION_FILTER_CONFIG_KEY = "autofillOptionFilter";
export const AUTOFILL_OPTION_FILTER_STORAGE_KEY = "autofillOptionFilterConfigV1";
export const DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG = {
  schemaVersion: 1,
  enabled: true,
  excludedValues: ["", "select", "select one", "select option", "select an option", "select a option", "please select", "please select one", "please select option", "please select an option", "please select a option", "choose", "choose one", "choose option", "choose an option", "choose a option", "please choose", "please choose one", "please choose option", "please choose an option", "please choose a option", "yesno"]
};
// core/autofill-progress-protocol
export const AUTOFILL_PROGRESS_PROTOCOL_VERSION = 2;
// core/avature-portal
export const AVATURE_PORTAL_PAGES = new Set(["JobDetail", "Login", "Register", "RegisterEdit", "ApplicationMethods", "ApplicationForm", "ApplicationQuestions", "ApplicationReview", "JobApplication", "YourInformation", "CompleteApplication", "GeneralInfo", "LocationAndProfile", "LinkedInApplicationForm", "InviteToApply", "EEODiversity"]);
// core/brassring-submission-network
export const BRASSRING_FINAL_SUBMIT_SELECTOR = 'button#save[ng-click="page.goNext($event);"]';
export const BRASSRING_SUBMISSION_ARM_EVENT = "tailorit:brassring-submission-arm";
export const BRASSRING_SUBMISSION_DISARM_EVENT = "tailorit:brassring-submission-disarm";
export const BRASSRING_SUBMISSION_RESULT_EVENT = "tailorit:brassring-submission-result";
// core/careerplug-validation
export const CAREERPLUG_HOSTS = ["careerplug.com", "sfagentjobs.com", "sfagentcareers.com", "apscareerportal.com"];
export const CAREERPLUG_CONTEXT_STORAGE_KEY = "tailorit:careerplug-application-context";
export const CAREERPLUG_CONTEXT_TTL_MS = 1800000;
// core/clearcompany-submission-network
export const CLEARCOMPANY_SUBMISSION_ARM_EVENT = "tailorit:clearcompany-submission-arm";
export const CLEARCOMPANY_SUBMISSION_RESULT_EVENT = "tailorit:clearcompany-submission-result";
export const CLEARCOMPANY_SUBMISSION_DISARM_EVENT = "tailorit:clearcompany-submission-disarm";
// one value for core/clearcompany-submission-network, core/ats-submission
export const UUID_PATTERN = "[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}";
// core/clearcompany-submission-network
export const SUBMIT_RESPONSE_PATH_PATTERN = RegExp(`^/api/v1/careers/apply/form/(${UUID_PATTERN})/(${UUID_PATTERN})/responses/(${UUID_PATTERN})$`);
export const COMPLETED_MESSAGE_PATH_PATTERN = RegExp(`^/api/v1/careers/apply/form/(${UUID_PATTERN})/message/completedMessage/[a-z]{2}(?:-[A-Za-z]{2})?$`);
// core/clearcompany-submission-network (in parseClearcompanySubmissionRequest)
export const ALLOWED_POST_PARAMS = new Set(["isInternalEdit", "advanceToEnd", "pageNumber"]);
// core/clearcompany-submission-network (in parseClearcompanySubmissionRequest)
export const ALLOWED_MESSAGE_PARAMS = new Set(["reqId", "candidateId", "_"]);
// core/comeet-submission-attribution
export const COMEET_HOSTS = new Set(["comeet.com", "www.comeet.com", "comeet.co", "www.comeet.co"]);
// core/dom
export const ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET = 96;
export const LEVER_FIELD_FOCUS_TOP_OFFSET = 110;
export const SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET = 110;
export const RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET = 110;
export const JOBSCORE_FIELD_FOCUS_TOP_OFFSET = 150;
export const IBM_FIELD_FOCUS_TOP_OFFSET = 110;
export const RIPPLING_FIELD_FOCUS_TOP_OFFSET = 65;
export const QUALCOMM_FIELD_FOCUS_TOP_OFFSET = 220;
export const MAXIMUS_FIELD_FOCUS_TOP_OFFSET = 150;
export const RULE_DOM_FIELD_FOCUS_CONTEXT_TOP_OFFSET = 50;
export const ORACLE_NAVIGATION_TRAIN_SELECTOR = ".apply-flow-navigation-train";
export const ORACLE_INPUT_ROW_SELECTOR = ".input-row";
export const SCROLL_ALIGNMENT_TOLERANCE_PX = 1;
export const FOCUS_TARGET_KEYS = ["$input", "$label", "$fieldRow", "$checkboxs", "$radioParent", "$radios"];
export const ORACLE_CLOUD_DOMAINS = ["oraclecloud.com", "oraclegovcloud.com"];
export const ELEMENT_SCROLL_CONTAINER_DOMAINS = ["icims.com", "ultipro.com", "ultipro.ca", "rec.pro.ukg.net", "successfactors.eu", "successfactors.com", "sapsf.com", "sapsf.eu"];
export const ADDRESS_FIELD_ATTRIBUTE_HINTS = {
  country: ["country"],
  addressline1: ["addressLine1"],
  zipcode: ["postalCode"],
  postalcode: ["postalCode"],
  zip: ["postalCode"],
  city: ["city"],
  state: ["region2"],
  province: ["region2"],
  county: ["region1"]
};
export const FIELD_FOCUS_TOP_OFFSET_RULES = [{
  domains: ["maximus.avature.net"],
  offset: MAXIMUS_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["jobs.lever.co", "jobs.eu.lever.co"],
  offset: LEVER_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["jobs.smartrecruiters.com"],
  offset: SMARTRECRUITERS_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["recruiterflow.com"],
  offset: RECRUITERFLOW_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["jobscore.com"],
  offset: JOBSCORE_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["careers.ibm.com"],
  offset: IBM_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["ats.rippling.com", "rippling-ats.com"],
  offset: RIPPLING_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ["careers.qualcomm.com", "jobs.qualcomm.com"],
  offset: QUALCOMM_FIELD_FOCUS_TOP_OFFSET
}, {
  domains: ORACLE_CLOUD_DOMAINS,
  offset: ORACLE_CLOUD_FIELD_FOCUS_TOP_OFFSET
}];
export const TEXT_NODE_TYPE = 3;
// core/eightfold-dependent-context (in parseEightfoldDependentContexts)
export const ALLOWED_PARENT_ANSWERS = ["Other", "Professional Association", "Job Board/Job Search Site", "Career Fair/Recruiting Event", "Company Website", "Digital/Online Advertisement", "Referral", "University/College", "Military Transition Programme", "Email Campaign/Newsletter", "Recruiter Outreach", "Social Media", "Agency", "Print Advertisement"];
// core/greenhouse-custom
export const GREENHOUSE_CUSTOM_SITES = [{
  siteId: "kaseya",
  origin: "https://www.kaseya.com",
  path: /^\/careers\/jobs\/id\/(\d+)\/?$/,
  boardToken: "kaseya"
}];
// core/icims-submission-attribution
export const ICIMS_FINAL_SUBMIT_SELECTOR = 'form#profileForm input#eeop_form_submit_i[type="submit"], form#questions input#quesp_form_submit_i[type="submit"], form.iCIMS_FormMainStyle input[type="submit"], form.iCIMS_FormMainStyle button[type="submit"]';
export const ICIMS_APPLICATION_SUBMIT_TEXT = /^(?:Submit(?: Application)?|Complete this application step)$/i;
export const ICIMS_KIMLEY_HORN_RECEIPT_RULE = "icims-kimley-horn-application-submitted";
export const ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR = "div.iCIMS_JobContent > div.iCIMS_Message.iCIMS_SystemMessage.iCIMS_GenericMessage";
export const ICIMS_KIMLEY_HORN_RECEIPT_TEXT = /^Your application was submitted successfully\. Thank you for applying\.$/;
// one value for core/icims-submit-request, sites/icims/submission-request
export const ICIMS_SUBMIT_REQUEST_TTL_MS = 5000;
// core/markdown-converter
export const MAX_HTML_LENGTH = 200000;
export const MAX_IFRAME_SRCS = 5;
export const MIN_IFRAME_AREA = 5000;
export const IGNORED_IFRAME_SRC_PATTERN = /^(about|data|javascript|blob|chrome-extension|file):/i;
// core/mphasis-ripplehire-submission
export const MPHASIS_ORIGIN = "https://mphasis.ripplehire.com";
export const MPHASIS_CANDIDATE_PATH = "/candidate/";
export const APPLY_HASH_PATTERN = /^#apply\/job\/[1-9]\d*$/;
export const THANK_YOU_HASH_PATTERN = /^#thankyou\/id\/[1-9]\d*$/;
export const MPHASIS_SUBMIT_URL = `${MPHASIS_ORIGIN}${MPHASIS_CANDIDATE_PATH}candjobapply`;
export const MPHASIS_SUBMIT_SELECTOR = 'button#btn-submit-app[type="submit"]';
export const MPHASIS_RECEIPT_RULE = "mphasis-ripplehire-application-received";
/** 2026-12-10 (the audit's S2-03): Mphasis's page after submitting by its route alone (mphasis-ripplehire-submission.ts
 *  matchesMphasisThankYouRoute). */
export const MPHASIS_THANK_YOU_ROUTE_RULE = "ripplehire-mphasis-thank-you-route";
export const MPHASIS_SUBMISSION_ARM_EVENT = "tailorit:mphasis-submission-arm";
export const MPHASIS_SUBMISSION_DISARM_EVENT = "tailorit:mphasis-submission-disarm";
export const MPHASIS_SUBMISSION_RESULT_EVENT = "tailorit:mphasis-submission-result";
export const MPHASIS_SUBMISSION_TTL_MS = 300000;
// core/myworkday-submission-network
export const WORKDAY_SUBMISSION_ARM_EVENT = "tailorit:workday-submission-arm";
export const WORKDAY_SUBMISSION_RESULT_EVENT = "tailorit:workday-submission-result";
export const WORKDAY_SUBMISSION_DISARM_EVENT = "tailorit:workday-submission-disarm";
// core/oraclecloud-profile-snapshot
export const ORACLE_PROFILE_SNAPSHOT_REQUEST = "tailorit:oracle-profile-snapshot-request";
export const ORACLE_PROFILE_SNAPSHOT_RESPONSE = "tailorit:oracle-profile-snapshot-response";
// core/oraclecloud-submission-attribution
export const ORACLECLOUD_FINAL_SUBMIT_SELECTOR = 'apply-flow-pagination button.apply-flow-pagination__submit-button[type="button"]';
export const ORACLECLOUD_SUBMISSION_ARM_EVENT = "tailorit:oraclecloud-submission-arm";
export const ORACLECLOUD_SUBMISSION_RESULT_EVENT = "tailorit:oraclecloud-submission-result";
export const ORACLECLOUD_SUBMISSION_DISARM_EVENT = "tailorit:oraclecloud-submission-disarm";
// core/oraclecloud-submission-attribution (in recordDiagnostic)
export const DIAGNOSTICS_KEY = "TAILORIT_ORACLE_SUBMISSION_DIAGNOSTICS_V1";
// core/pagenation
export const PAGINATION_AUTOFILL_START_DELAY_MS = 1000;
export const RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR = '#btn-submit-app[type="submit"]';
export const TALEO_CWS_V2_NEXT_BUTTON_SELECTOR = 'a.oracletaleocwsv2-arrow-nav-next[aria-label="next"]';
export const TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR = 'input[value="Save and Continue"]';
export const SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY = "successfactors_pending_continue_autofill";
export const SUCCESSFACTORS_PENDING_CONTINUE_TTL_MS = 45000;
export const ADP_MYJOBS_PENDING_CONTINUE_KEY = "adp_myjobs_pending_continue";
export const ADP_MYJOBS_PENDING_CONTINUE_TTL_MS = 10000;
export const RIPPLEHIRE_PENDING_CONTINUE_KEY = "ripplehire_pending_continue";
export const RIPPLEHIRE_PENDING_CONTINUE_TTL_MS = 300000;
export const ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID = "recruitment_login_recaptcha";
export const ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR = `#${ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID}`;
// core/pagenation (in claimIcimsContinuationStep)
export const CLAIM_ATTRIBUTE = "data-tailorit-icims-continuation-claimed";
export const JACOBS_SAVE_BUTTON_SELECTOR = 'form.tpt_wizard button[name="save"][type="submit"], form.tpt_wizard button.saveButton[type="submit"]';
export const JACOBS_GOTO_BUTTON_SELECTOR = 'form.tpt_wizard button[name="goto"][type="submit"], form.tpt_wizard button.gotoButton[type="submit"]';
// one value for core/pagenation, sites/jacobs/operations
export const JACOBS_NAV_BUTTON_SELECTOR = [JACOBS_SAVE_BUTTON_SELECTOR, JACOBS_GOTO_BUTTON_SELECTOR].join(", ");
// core/pagenation
export const JOBVITE_ADVANCE_BUTTON_SELECTOR = '.jv-apply-form-actions button[ng-click*="nextStep"][type="button"]:not(.ng-hide), .jv-apply-form-actions button[type="submit"]:not(.ng-hide), div[ng-if="showAcceptReject"] button.jv-button-primary[type="submit"]:not(.ng-hide)';
export const DAYFORCE_ADVANCE_BUTTON_SELECTOR = 'button[test-id="application-next-step"]';
export const DAYFORCE_SUBMIT_BUTTON_SELECTOR = 'button[test-id="application-submit"]';
export const SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR = 'spl-button[type="primary"], button[type="submit"]';
export const SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE = "next-button-before-click";
export const ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR = "sdf-button.wizard-next-step-btn, sdf-button.wizard-step-btn, .form-group.submit-button button.btn.btn-primary, button.btn.btn-primary[type='button'], button.btn.btn-primary[type='submit']";
export const PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR = "button:not([disabled]), input[type='button']:not([disabled]), input[type='submit']:not([disabled]), [role='button']:not([aria-disabled='true'])";
export const JOBDIVA_ADVANCE_BUTTON_SELECTOR = ".modal.show .modal-content button, .modal.show .modal-content [role='button'], body:has(.modal-content .job-app-main) .modal-content button, body:has(.modal-content .job-app-main) .modal-content [role='button'], body:not(:has(.modal-content .job-app-main)) .justify-content-end button.jd-btn, body:not(:has(.modal-content .job-app-main)) .justify-content-end button.btn.jd-btn";
export const ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE = 100;
export const JACOBS_STEP_LIST_SELECTOR = "ul.list--steps";
export const JACOBS_STEP_ITEM_SELECTOR = "li.list__item";
export const JACOBS_STEP_TITLE_SELECTOR = ".list__item__text__title";
export const JACOBS_PENDING_AUTOFILL_KEY = "tailorit_jacobs_pending_autofill";
export const JACOBS_PENDING_AUTOFILL_TTL_MS = 300000;
// one value for core/pagenation, sites/walmart/rules
export const WALMART_FORM_CONTROL_SELECTOR = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select, [role="combobox"], [aria-haspopup="listbox"], [aria-haspopup="menu"], button[aria-expanded][type="button"]';
// one value for core/pagenation, sites/walmart/rules
export const WALMART_STEP_CONTAINER_SELECTOR = 'form, main, [role="main"], [data-testid*="application" i], [data-testid*="apply" i], [data-testid*="step" i], [class*="application" i], [class*="apply" i], [class*="step" i], [id*="application" i], [id*="apply" i]';
// core/pagenation
export const WALMART_TERMINAL_STEP_PATTERN = /\b(review|submit|submission|confirmation|confirm|complete|completed|success|thank you)\b/i;
export const WALMART_KEY_SEPARATOR = "\x1e";
// one value for core/pagenation, sites/walmart/composite
export const WALMART_DIALOG_SELECTOR = 'dialog[aria-modal="true"], [role="dialog"][aria-modal="true"], [role="dialog"], [class*="mvk-popup-dialog" i], [class*="mvk-modal" i]';
// core/pagenation
export const WALMART_ENTRY_EDITOR_DIALOG_PATTERN = /\b(add|edit)\s+(work experience|employment|education|languages?)\b|company name.*role title|school or university.*degree|reading proficiency.*speaking proficiency/i;
export const DAYFORCE_APPLICATION_ROOT_SELECTOR = 'button[test-id="application-next-step"], [test-id="basic-layout"], [test-id*="application-step-questionnaire"], [test-id*="education-history"], [test-id*="work-history"], form[id*="personalInfo"]';
export const DAYFORCE_STEPPER_SELECTOR = '[test-id*="application-stepper"], [test-id*="application-steps"], [test-id*="application-progress"], .ant-steps';
export const DAYFORCE_STEP_ITEM_SELECTOR = '.ant-steps-item, [role="listitem"]';
export const DAYFORCE_ACTIVE_STEP_SELECTOR = '.ant-steps-item-active, .ant-steps-item-process, [aria-current="step"], [data-status="process"]';
export const DAYFORCE_STEP_TITLE_SELECTOR = '.ant-steps-item-title, [class*="step-title"], [title]';
export const DAYFORCE_SECTION_STEPS = [{
  selector: 'form[id*="personalInfo"], [test-id*="personal-info"], [test-id*="personal-information"]',
  title: "personal information"
}, {
  selector: '[test-id*="application-step-questionnaire"]',
  title: "questionnaire"
}, {
  selector: '[test-id*="education-history"], form[id*="educationHistory"]',
  title: "education history"
}, {
  selector: '[test-id*="work-history"], form[id*="workHistory"]',
  title: "work history"
}, {
  selector: '[test-id*="application-review"], [test-id*="review"], [test-id*="submit"]',
  title: "review"
}];
export const ORACLECLOUD_PENDING_AUTOFILL_KEY = "tailorit_oraclecloud_pending_autofill";
export const ORACLECLOUD_PENDING_AUTOFILL_TTL_MS = 300000;
export const ORACLECLOUD_BUTTON_SELECTOR = "button, [role='button']";
// core/pagenation (in hasJobdivaFillableFields)
export const FILLABLE_SELECTOR = ".jd-form-layout, label.jd-checkbox, .radio-buttons-div input[type='radio'], input:not([type='hidden']):not([type='button']):not([type='submit']):not([type='reset']), textarea, select";
export const GOOGLE_STEP_CHANGE_EVENT = "tailorit-google-step-changed";
export const CISCO_STEP_CHANGE_EVENT = "tailorit-cisco-step-changed";
export const MYWORKDAY_STEP_CHANGE_EVENT = "tailorit-myworkday-step-changed";
export const JACOBS_STEP_CHANGE_EVENT = "tailorit-jacobs-step-changed";
export const WALMART_STEP_CHANGE_EVENT = "tailorit-walmart-step-changed";
export const ORACLE_CLOUD_CONTINUE_EVENT = "tailorit-oraclecloud-continue";
// core/pagenation (in icims)
export const ICIMS_SITE_NAME = "icims";
// core/pagenation (in paylocity)
export const PAYLOCITY_SITE_NAME = "paylocity";
// core/pagenation (in hrmdirect)
export const HRMDIRECT_SITE_NAME = "hrmdirect";
// core/pagenation (in tesla)
export const TESLA_SITE_NAME = "tesla";
// core/pagenation (in jobvite)
export const JOBVITE_SITE_NAME = "jobvite";
// core/pagenation (in jobvite)
export const DEBOUNCE_MS = 2500;
// core/pagenation (in smartrecruiters)
export const SMARTRECRUITERS_SITE_NAME = "smartrecruiters";
// core/pagenation (in smartrecruiters)
export const TRANSITION_DEBOUNCE_MS = 2500;
// core/pagenation (in smartrecruiters)
export const PENDING_ADVANCE_TIMEOUT_MS = 8000;
// core/pagenation (in phenom)
export const PHENOM_SITE_NAME = "phenom";
// core/pagenation (in adpMyJobs)
export const ADP_MY_JOBS_SITE_KEY = "adpMyJobs";
export const FIRE_COOLDOWN_MS = 2500;
export const PENDING_TIMEOUT_MS = 10000;
// core/pagenation (in adpMyJobs)
export const MAX_FORM_WAIT_MS = 60000;
// core/pagenation (in paycomonline)
export const PAYCOMONLINE_SITE_KEY = "paycomonline";
// core/pagenation (in adpRecruiting)
export const ADP_RECRUITING_SITE_KEY = "adpRecruiting";
// core/pagenation (in brassring)
export const BRASSRING_SITE_KEY = "brassring";
// core/pagenation (in oraclecloud)
export const ORACLECLOUD_SITE_KEY = "oraclecloud";
// core/pagenation (in amazon)
export const AMAZON_SITE_KEY = "amazon";
// core/pagenation (in apple)
export const APPLE_SITE_KEY = "apple";
// core/pagenation (in google)
export const GOOGLE_SITE_KEY = "google";
// core/pagenation (in cisco)
export const CISCO_SITE_KEY = "cisco";
// core/pagenation (in successfactors)
export const SUCCESSFACTORS_SITE_KEY = "successfactors";
// core/pagenation (in successfactors)
export const PAGE_STATE_STORAGE_KEY = "successfactors_last_page_state";
// core/paycor-route
export const PAYCOR_HOST = "recruitingbypaycor.com";
export const PAYCOR_JOB_URL_REGEX = "^/career/(?:JobIntroduction|SubmitResume|SubmitQuestionnaire|SubmitVevraaForm)\\.action\\?(?=(?:[^#]*&)?clientId=[A-Za-z0-9_-]+(?:&|#|$))(?=(?:[^#]*&)?id=[A-Za-z0-9_-]+(?:&|#|$))[^#]*(?:#.*)?$";
// one value for core/phone-country-code/answer, sites/comeet/phone-country-code, sites/freshteam/rules, sites/gusto/rules, sites/oraclecloud/rules, sites/dayforce/answer, sites/jobdiva/answer, sites/kula/phone-country-code, sites/pinpointhq/phone-country-code, sites/recruitee/phone-country-code, sites/recruiterflow/rules, sites/ripplehire/phone-country-code, sites/smartrecruiters/rules
export const PHONE_COUNTRY_CODE_LABEL = "Phone Country Code";
// core/phone-country-code/answer
export const PHONE_COUNTRY_CODE_ANSWER_LABELS = [PHONE_COUNTRY_CODE_LABEL, "Country Phone Code", "Phone Code"];
export const PHONE_COUNTRY_CODE_DESCRIPTION = "Return the phone country calling code together with the country, formatted as `+<code> <English country name>`, for example `+86 China` or `+1 United States`. Always include the leading plus sign and the English country name. Do not return the code alone, the country alone, or a localized country name.";
export const LOCAL_PHONE_DESCRIPTION = "Return only the national phone number, without the country calling code and without a leading plus sign, for example `15386665928` for China or `7347474488` for the United States. The phone country code is provided separately in its own field, so it must not be repeated here.";
export const INTERNATIONAL_PHONE_DESCRIPTION = "Return the full international phone number in E.164 format, starting with a plus sign followed by the country calling code, for example `+8615386665928`. The leading plus sign is required; never return the country calling code as bare digits such as `8615386665928`.";
// core/phone-country-code/country-name-variants
export const FORMAL_STATE_PREFIX_REGEX = /^(?:the\s+)?(?:federated\s+|islamic\s+|democratic\s+|people'?s\s+|united\s+|socialist\s+|bolivarian\s+|plurinational\s+|co-?operative\s+|independent\s+|federal\s+)*(?:democratic\s+)?(?:republics?|states?|kingdom|commonwealth|union)\s+of\s+(?:the\s+)?/i;
export const FILLER_WORDS = new Set(["and", "the"]);
export const AMBIGUOUS_MARKER = "\x00ambiguous";
// core/phone-country-code/number
export const EMPTY_DECOMPOSED_PHONE = {
  iso2: "",
  dialCode: "",
  national: "",
  e164: "",
  valid: false
};
// core/phone-country-code/parse
export const PLUS_DIAL_CODE_REGEX = /\+\s*(\d{1,4})(?!\d)/;
export const BARE_DIAL_CODE_REGEX = /^\d{1,4}$/;
export const TRAILING_DIAL_CODE_REGEX = /(?:^|\D)(\d{1,4})\s*\)?\s*$/;
// core/phone-country-code/site-names
export const SITE_COUNTRY_ALIASES = [{
  alias: "chinese mainland",
  iso2: "cn",
  source: "bytedance"
}, {
  alias: "mainland china",
  iso2: "cn",
  source: "bytedance"
}, {
  alias: "people s republic of china",
  iso2: "cn",
  source: "dayforce phone dropdown fixture"
}, {
  alias: "united states of america",
  iso2: "us",
  source: "bytedance"
}, {
  alias: "usa",
  iso2: "us",
  source: "common abbreviation (frequent in backend answers)" /*zh*/
}, {
  alias: "us",
  iso2: "us",
  source: "common abbreviation (frequent in backend answers)" /*zh*/
}, {
  alias: "u s a",
  iso2: "us",
  source: "common abbreviation (frequent in backend answers)" /*zh*/
}, {
  alias: "ca",
  iso2: "ca",
  source: "rippling / icims address country field" /*zh*/
}, {
  alias: "uk",
  iso2: "gb",
  source: "amazon 1.18 / backend answer" /*zh*/
}, {
  alias: "great britain",
  iso2: "gb",
  source: "backend answer" /*zh*/
}, {
  alias: "britain",
  iso2: "gb",
  source: "backend answer" /*zh*/
}, {
  alias: "england",
  iso2: "gb",
  source: "backend answer" /*zh*/
}, {
  alias: "gb",
  iso2: "gb",
  source: "backend answer" /*zh*/
}, {
  alias: "korea south",
  iso2: "kr",
  source: "site option text" /*zh*/
}, {
  alias: "korea republic of",
  iso2: "kr",
  source: "site option text" /*zh*/
}, {
  alias: "republic of korea",
  iso2: "kr",
  source: "site option text" /*zh*/
}, {
  alias: "korea north",
  iso2: "kp",
  source: "site option text" /*zh*/
}, {
  alias: "uae",
  iso2: "ae",
  source: "backend answer" /*zh*/
}, {
  alias: "viet nam",
  iso2: "vn",
  source: "site option text" /*zh*/
}, {
  alias: "the netherlands",
  iso2: "nl",
  source: "site option text" /*zh*/
}, {
  alias: "holland",
  iso2: "nl",
  source: "backend answer" /*zh*/
}, {
  alias: "czechia",
  iso2: "cz",
  source: "site option text" /*zh*/
}, {
  alias: "russian federation",
  iso2: "ru",
  source: "site option text" /*zh*/
}, {
  alias: "hong kong sar",
  iso2: "hk",
  source: "site option text" /*zh*/
}, {
  alias: "hong kong sar china",
  iso2: "hk",
  source: "site option text" /*zh*/
}, {
  alias: "taiwan province of china",
  iso2: "tw",
  source: "site option text" /*zh*/
}, {
  alias: "macao",
  iso2: "mo",
  source: "site option text" /*zh*/
}, {
  alias: "burma",
  iso2: "mm",
  source: "site option text" /*zh*/
}, {
  alias: "cote d ivoire",
  iso2: "ci",
  source: "site option text" /*zh*/
}, {
  alias: "holy see vatican city state",
  iso2: "va",
  source: "dayforce live page" /*zh*/
}, {
  alias: "holy see",
  iso2: "va",
  source: "dayforce live page" /*zh*/
}, {
  alias: "turkiye",
  iso2: "tr",
  source: "dayforce live page (officially renamed in 2022)" /*zh*/
}, {
  alias: "republic of the congo",
  iso2: "cg",
  source: "dayforce live page" /*zh*/
}, {
  alias: "republic of congo",
  iso2: "cg",
  source: "dayforce live page" /*zh*/
}, {
  alias: "democratic republic of the congo",
  iso2: "cd",
  source: "dayforce live page" /*zh*/
}, {
  alias: "democratic republic of congo",
  iso2: "cd",
  source: "dayforce live page" /*zh*/
}, {
  alias: "czech republic",
  iso2: "cz",
  source: "dayforce live page (old country name)" /*zh*/
}, {
  alias: "bonaire sint eustatius and saba",
  iso2: "bq",
  source: "dayforce live page (ITI writes Caribbean Netherlands)" /*zh*/
}, {
  alias: "brunei darussalam",
  iso2: "bn",
  source: "dayforce live page" /*zh*/
}, {
  alias: "hong kong",
  iso2: "hk",
  source: "dayforce live page (ITI writes Hong Kong SAR China)" /*zh*/
}, {
  alias: "lao people s democratic republic",
  iso2: "la",
  source: "dayforce live page" /*zh*/
}, {
  alias: "syrian arab republic",
  iso2: "sy",
  source: "dayforce live page" /*zh*/
}, {
  alias: "state of palestine",
  iso2: "ps",
  source: "dayforce live page (ITI writes Palestinian Territories)" /*zh*/
}, {
  alias: "palestine",
  iso2: "ps",
  source: "dayforce live page" /*zh*/
}, {
  alias: "kosovo",
  iso2: "xk",
  source: "dayforce live page (missing from ITI data)" /*zh*/
}];
// core/rippling-route
export const JOB_PATH_PATTERN = "/(?:[a-z]{2}-[A-Z]{2}/)?[^/]+/jobs/[^/]+";
export const RIPPLING_HOSTED_JOB_PATH_REGEX = `^${JOB_PATH_PATTERN}(?:/apply)?/?$`;
export const RIPPLING_HOSTED_DETAIL_PATH = RegExp(`^${JOB_PATH_PATTERN}/?$`);
export const RIPPLING_HOSTED_APPLY_PATH = RegExp(`^${JOB_PATH_PATTERN}/apply/?$`);
// core/site-rules/ab-gate
export const SITE_RULES_AB_KEY = "autofill_site_rules";
// core/site-rules/enabled
export const SITE_RULES_ENABLED_KEY = "siteRulesEnabled";
export const SITE_RULES_ENABLED_CONFIG_FIELD = "siteRulesEnabled";
export const SITE_RULES_ENABLED_SYNC_ATTEMPTED_AT_KEY = "siteRulesEnabledSyncAttemptedAt";
export const SITE_RULES_ENABLED_SYNC_TTL_MS = 900000;
// core/site-rules/fill-mode
export const SITE_RULES_SWITCH_FLAG_KEY = "TAILORIT_SITE_RULES_SWITCH";
export const SITE_RULES_FILL_MODE_KEY = "siteRulesFillMode";
export const DEFAULT_SITE_RULES_FILL_MODE = "remote";
export const FORCED_REMOTE_FETCH_BUDGET_MS = 3000;
// core/site-rules/killswitch
export const SITE_RULES_KILLSWITCH_KEY = "siteRulesKillSwitch";
export const SITE_RULES_KILLSWITCH_CONFIG_FIELD = "siteRulesKillSwitch";
// core/site-rules/resolve
export const KILLSWITCH_BLOCKED = "KILLSWITCH_BLOCKED";
export const EMPTY_SITE_RULES = {
  selectorTables: {},
  labelPatterns: {},
  answerMaps: {},
  fieldTypes: {},
  params: {}
};
// core/site-rules/site-accessors
export const MAX_PARAM_VALUE = 600000;
// core/submission-prompt-priority
export const RATING_PENDING_SESSION_KEY = "TAILORIT_STAR_RATING_PENDING_SUCCESS";
export const RATING_DECISION_MESSAGE = "atsSubmissionPopupRatingDecision";
export const PRIORITY_STATE_GLOBAL_KEY = "__tailoritSubmissionPromptPriorityV1";
export const RATING_SITES = new Set(["greenhouse", "lever", "ashby"]);
export const RATING_WAIT_TIMEOUT_MS = 30000;
// core/successfactors-submission-network
export const SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR = 'span[role="button"][id$="_submitBtn"],form#careerform button[type="submit"][value="apply"],form#careerform input[type="submit"][value="apply"]';
export const SUCCESSFACTORS_SUBMISSION_ARM_EVENT = "tailorit:successfactors-submission-arm";
export const SUCCESSFACTORS_SUBMISSION_DISARM_EVENT = "tailorit:successfactors-submission-disarm";
export const SUCCESSFACTORS_SUBMISSION_RESULT_EVENT = "tailorit:successfactors-submission-result";
// core/supported-sites
export const PINPOINTHQ_CAREERS_CDN = "d2n5ied94mazop.cloudfront.net";
export const EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE = "^/careerhub/explore/jobs/(?!apply/?$)[^/?#]+/?$";
export const EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX = new RegExp(EIGHTFOLD_CAREERHUB_JOB_PATH_REGEX_SOURCE);
export const EIGHTFOLD_CAREERHUB_JOB_URL_REGEX_SOURCE = "^/careerhub/explore/jobs/(?!apply/?(?:[?#]|$))[^/?#]+/?(?:[?#].*)?$";
export const EIGHTFOLD_CAREERHUB_APPLY_URL_REGEX_SOURCE = "^/careerhub/explore/jobs/apply/?\\?(?=[^#]*\\bpid=[^&#]+)[^#]*(?:#.*)?$";
export const SITE_REGISTRY = {
  walton: {
    patterns: ["https://questionnaire.waltonmgt.com/*"],
    pathRegex: "^/mobile/questionnaire\\.php$"
  },
  taxcreditco: {
    patterns: ["https://surveyengine.taxcreditco.com/*"],
    pathRegex: "^/survey\\.aspx$"
  },
  adpTaxCredits: {
    patterns: ["https://tcs.adp.com/*"],
    pathRegex: "^/txcs-ui/(?:taxcredits|screening)/?$"
  },
  jobcredits: {
    patterns: ["https://www.jobcredits.com/*", "https://jobcredits.com/*"],
    pathRegex: "^/JobCredits/Questionnaire/[^/]+\\.aspx$"
  },
  paycor: {
    domains: [PAYCOR_HOST],
    iframeDomains: [PAYCOR_HOST],
    urlRegex: PAYCOR_JOB_URL_REGEX
  },
  greenhouse: {
    domains: ["greenhouse.io"],
    iframeDomains: ["greenhouse.io"],
    queryParams: ["gh_jid", "gh_src"],
    pathRegex: "^/(?:[^/]+/jobs/\\d+|embed/job_app)"
  },
  greenhousecustom: {
    patterns: ["https://www.kaseya.com/*"],
    pathRegex: "^/careers/jobs/id/\\d+/?$"
  },
  xcompany: {
    patterns: ["*://x.company/*"],
    pathRegex: "^/careers/[^/]+/?$"
  },
  walmart: {
    patterns: ["*://careers.walmart.com/*"],
    pathRegex: "^/(us/en/(home|jobs?/[^/]+|apply(?:/.*)?|application(?:/.*)?)|content/careers/us/en/.*)$"
  },
  workday: {
    domains: ["myworkdayjobs.com", "myworkdayjobs-impl.com", "myworkdaysite.com", "myworkday.com"]
  },
  kula: {
    domains: ["careers.kula.ai"],
    pathRegex: "^/[^/]+/[^/]+"
  },
  icims: {
    domains: ["icims.com"],
    iframeDomains: ["icims.com"],
    iframeOnly: true,
    pathRegex: "^/jobs/\\d+(?:/|$)"
  },
  dover: {
    domains: ["dover.com"]
  },
  adobe: {
    domains: ["careers.adobe.com"],
    pathRegex: "^/[^/]+/[^/]+/apply"
  },
  zohorecruit: {
    domains: ["zohorecruit.com", "zohorecruit.ca", "zohorecruit.eu"],
    iframeDomains: ["zohorecruit.com", "zohorecruit.ca", "zohorecruit.eu"],
    pathRegex: "^/jobs/Careers/.+"
  },
  gem: {
    domains: ["jobs.gem.com"],
    pathRegex: "^/[\\w-]+/[\\w-]+/?$"
  },
  gusto: {
    domains: ["jobs.gusto.com"],
    pathRegex: "^/postings/[^/]+(?:/applicants/new(?:/.*)?)?/?$"
  },
  hiringthing: {
    domains: ["hiringthing.com", "oasisrecruit.com", "elevate-ats.com", "prismhr-hire.com", "gnahiring.com", "rippling-ats.com"],
    pathRegex: "^/job/\\d+/"
  },
  hubspot: {
    patterns: ["*://www.hubspot.com/careers/jobs/*"]
  },
  paycomonline: {
    domains: ["paycomonline.com", "paycomonline.net"],
    urlRegex: "^/v4/ats/web\\.php/portal/[^/]+/(?:applications(?:[/?#].*)?|jobs/[^/?#]+(?:[?#].*)?)"
  },
  teamtailor: {
    domains: ["teamtailor.com", "careers.blueorange.digital", "careers.totalperform.com"],
    pageSourceKeyword: "teamtailor-cdn.com",
    pageSourceDomain: "teamtailor.com",
    pathRegex: "^/jobs/.+"
  },
  catsone: {
    domains: ["catsone.com"],
    pathRegex: "^/careers/[^/]+/jobs/[^/]+(?:/apply)?/?$"
  },
  metacareers: {
    domains: ["metacareers.com"],
    pathRegex: "^/profile/(create_application|job_details)/[^/]+"
  },
  ycombinator: {
    domains: ["www.ycombinator.com"]
  },
  ripplehire: {
    domains: ["ripplehire.com"]
  },
  personio: {
    domains: ["personio.de", "personio.com"],
    pathRegex: "^/job/[^/?#]+(?:/apply)?/?$"
  },
  careerspage: {
    domains: ["careers-page.com"]
  },
  careerplug: {
    domains: ["careerplug.com", "sfagentjobs.com", "sfagentcareers.com", "apscareerportal.com"],
    pathRegex: "^/(?:jobs/\\d+/apps(?:/new)?|apps/\\d+/forms/new)/?$"
  },
  careerswithwaymo: {
    patterns: ["*://careers.withwaymo.com/jobs/*"],
    pathRegex: "^/jobs/(?!search(?:/|$))[^/]+"
  },
  successfactors: {
    domains: ["successfactors.eu", "successfactors.com", "sapsf.com", "sapsf.eu"]
  },
  clearcompany: {
    domains: ["clearcompany.com"],
    patterns: ["*://*.hrmdirect.com/employment/job-opening.php*"]
  },
  ashby: {
    patterns: ["*://*.ashbyhq.com/*/*"],
    iframeDomains: ["jobs.ashbyhq.com", "ashby_jid"],
    queryParams: ["ashby_jid"],
    pathRegex: "^/[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
  },
  isolved: {
    domains: ["isolvedhire.com"],
    pathRegex: "^/(?:apply/|jobs/|iframe/mobile/|account/)"
  },
  jobdiva: {
    patterns: ["*://*.jobdiva.com/portal/*"]
  },
  intuit: {
    domains: ["intuit-quiz.app.intuit.com"],
    patterns: ["*://jobs.intuit.com/job/*", "*://intuit.avature.net/*/externalCareers/JobApplication*"],
    iframeDomains: ["intuit-quiz.app.intuit.com"]
  },
  jacobs: {
    patterns: ["*://careers.jacobs.com/en_US/careers/*"],
    pathRegex: "^/en_US/careers/(JobDetail|ApplicationMethods|Register|ApplicationForm|ApplicationReview)(?:/|$)"
  },
  smartrecruiters: {
    domains: ["smartr.me"],
    patterns: ["*://jobs.smartrecruiters.com/oneclick-ui/company/*", "*://jobs.smartrecruiters.com/*/*"]
  },
  phenom: {
    pageSourceKeyword: "APPLY_form_renderer.js",
    pageSourceDomain: "phenompeople.com",
    patterns: ["*://jobs.bswhealth.com/*/apply*", "*://careers.uvahealth.org/*/apply*", "*://careers.dukehealth.org/*/apply*", "*://www.jobs.abbott/*/apply*", "*://careers.aspendental.com/*/apply*", "*://careers.fivebelow.com/*/apply*", "*://careers.fourseasons.com/*/apply*", "*://careers.kbr.com/*/apply*", "*://jobs.kuehne-nagel.com/*/apply*", "*://careers.mastercard.com/*/apply*", "*://careers.mcafee.com/*/apply*", "*://jobs-cee.pwc.com/*/apply*", "*://careers.roche.com/*/apply*", "*://www.vcacareers.com/*/apply*", "*://careers.wasteconnections.com/*/apply*"]
  },
  cisco: {
    patterns: ["*://careers.cisco.com/*/apply*"]
  },
  tesla: {
    patterns: ["*://*.jobs.tesla.com/*", "*://*.tesla.com/careers/*"],
    pathRegex: "/apply"
  },
  amazon: {
    patterns: ["*://*.amazon.jobs/*"],
    pathRegex: "/jobs/[\\w-]+/apply"
  },
  amazonuniversity: {
    patterns: ["*://*.amazonuniversity.jobs/profile*"]
  },
  uber: {
    domains: ["uber.com"],
    pathRegex: "^/(?:(?:(?:[^/]+/){1,2})?careers/(?:apply(?:/|$)|list/[^/?#]+)|(?:[^/]+/)?jobs/[^/?#]+/?$)"
  },
  tiktok: {
    patterns: ["*://*.lifeattiktok.com/resume*", "https://lifeattiktok.com/login*", "https://www.lifeattiktok.com/login*", "https://lifeattiktok.com/create-account*", "https://www.lifeattiktok.com/create-account*", "https://careers.tiktok.com/login*", "https://www.careers.tiktok.com/login*", "https://careers.tiktok.com/create-account*", "https://www.careers.tiktok.com/create-account*", "*://lifeattiktok.com/search/*", "*://www.lifeattiktok.com/search/*", "*://careers.tiktok.com/resume/*", "*://*.tiktokusds.com/*/resume*", "*://*.tiktokusds.com/*/position/*/detail*"]
  },
  bytedance: {
    patterns: ["*://*.jobs.bytedance.com/en/resume*", "https://jobs.bytedance.com/en/login*", "*://jobs.bytedance.com/*/*/*/detail*", "*://jobs.bytedance.com/*/*/*/apply*", "*://jobs.bytedance.com/*/*/applied*", "*://joinbytedance.com/search/*"]
  },
  google: {
    patterns: ["*://google.com/about/careers/*", "*://*.google.com/about/careers/*"],
    pathRegex: "^/about/careers/applications(?:/(?:u/\\d+/)?apply(?:/|$)|/jobs/results/[^/?#]+)",
    urlRegex: "^/about/careers/applications/jobs/results(?:\\?[^#]*)?#.*[?&#]jid=[^&#]+"
  },
  lever: {
    patterns: ["*://jobs.lever.co/*/*", "*://jobs.eu.lever.co/*/*"],
    iframeDomains: ["lever.co"],
    queryParams: ["LeverAppId"],
    pathRegex: "^/[^/]+/[^/]+(?:/apply)?/?$"
  },
  jobvite: {
    patterns: ["*://jobs.jobvite.com/*/job/*", "*://jobs.jobvite.com/*/apply*"],
    iframeDomains: ["jobs.jobvite.com"],
    queryParams: ["jobviteiframe"]
  },
  breezy: {
    patterns: ["*://*.breezy.hr/p/*", "*://*.breezy.hr/*/apply*"]
  },
  workable: {
    domains: ["careers.arbor-education.com"],
    patterns: ["*://apply.workable.com/*", "*://jobs.workable.com/*"],
    iframeDomains: ["workable.com"],
    queryParams: ["selectedJobId"],
    pathRegex: "^/(?:[^/]+/j/[^/]+(?:/apply)?/?$|(?:[a-z]{2}/)?(?:view|company)/[\\w-]+)"
  },
  gohire: {
    patterns: ["*://jobs.gohire.io/*/*"],
    iframeDomains: ["app.gohire.io/widget/"],
    pathRegex: "^/[^/]+/.+-\\d+/?$"
  },
  bamboohr: {
    patterns: ["*://*.bamboohr.com/jobs*", "*://*.bamboohr.com/careers*"],
    iframeDomains: ["bamboohr.com"],
    pathRegex: "^/(?:jobs|careers/[\\w-]*\\d)"
  },
  brassring: {
    patterns: ["*://*.brassring.com/TGnewUI/*"],
    iframeDomains: ["brassring.com"],
    urlRegex: "#(?:Applypage|jobDetails=)"
  },
  adp: {
    domains: ["workforcenow.adp.com"],
    patterns: ["*://recruiting.adp.com/srccar/public/*", "*://myjobs.adp.com/*/cx", "*://myjobs.adp.com/*/cx?*", "*://myjobs.adp.com/*/cx/*"]
  },
  adpMyJobsLogin: {
    patterns: ["*://myjobs.adp.com/*"],
    urlRegex: "^(?:/[^/?#]+/cx(?:/[^?#]*)?(?:\\?[^#]*)?(?:#.*)?|/[^/?#]+/?(?:\\?[^#]*)?#view=login(?:&[^#]*)?)$"
  },
  oraclecloud: {
    patterns: ["*://*.oraclecloud.com/*/CandidateExperience/*/sites/*/job/*", "*://*.oraclecloud.com/*/CandidateExperience/*/sites/*/*/preview/*", "*://*/*/CandidateExperience/*/sites/*/job/*", "*://*/*/CandidateExperience/*/sites/*/*/preview/*", "*://*/*/sites/*/jobs/preview/*/apply/*", "*://*/*/sites/*/jobs/preview/*/easy-apply*"],
    pathRegex: "(?:/CandidateExperience/.*/sites/[^/]+/job/[^/]+(?:/apply(?:/.*)?)?/?$|/apply|(?:/CandidateExperience/[^/]+/sites/[^/]+/(?:job|jobs/preview)/[^/]+|/[^/]+/sites/[^/]+/jobs/preview/[^/]+)/easy-apply(?:/.*)?/?$)"
  },
  ultipro: {
    patterns: ["*://*.ultipro.com/*/JobBoard/*/OpportunityDetail*", "*://*.ultipro.com/*/JobBoard/*/OpportunityApply*", "*://*.ultipro.com/*/JobBoard/*/Account/Register*", "*://*.ultipro.ca/*/JobBoard/*/OpportunityDetail*", "*://*.ultipro.ca/*/JobBoard/*/OpportunityApply*", "*://*.ultipro.ca/*/JobBoard/*/Account/Register*", "*://*.rec.pro.ukg.net/*/JobBoard/*/OpportunityDetail*", "*://*.rec.pro.ukg.net/*/JobBoard/*/OpportunityApply*", "*://*.rec.pro.ukg.net/*/JobBoard/*/Account/Register*"]
  },
  rippling: {
    patterns: ["*://*.rippling-ats.com/job/*/apply*", "*://*.rippling-ats.com/jobs/eop_survey/*"],
    iframeDomains: ["ats.rippling.com"]
  },
  ripplingHosted: {
    patterns: ["*://ats.rippling.com/*/jobs/*"],
    pathRegex: RIPPLING_HOSTED_JOB_PATH_REGEX
  },
  dayforce: {
    domains: ["jobs.dayforcehcm.com"],
    pathRegex: "^/(?:[^/]+/)+jobs/[^/]+(?:/apply(?:/.*)?)?/?$"
  },
  dayforceIdentity: {
    patterns: ["https://dfid.dayforcehcm.com/globalidentity/account/*"],
    pathRegex: "^/globalidentity/account/(?:register|login)/?$"
  },
  taleo: {
    patterns: ["*://*.taleo.net/*/application.jss*", "*://*.taleo.net/*/flow.jsf*", "*://*.taleo.net/*/jobapply*", "*://*.taleo.net/*/ats/careers/*", "*://*.taleo.net/careersection/*/jobdetail.ftl*", "*://*.taleo.net/*/htmlResourceViewer.jss*", "*://*.burnsmcd.com/apply*", "*://*.burnsmcd.com/careersection/application.jss*", "*://*.burnsmcd.com/careersection/flow.jsf*", "*://*.burnsmcd.com/careersection/jobapply*", "*://*.burnsmcd.com/careersection/htmlResourceViewer.jss*", "*://talentacquisition.3ds.com/*/application.jss*", "*://talentacquisition.3ds.com/*/flow.jsf*", "*://talentacquisition.3ds.com/*/jobapply*", "*://talentacquisition.3ds.com/*/ats/careers/*", "*://talentacquisition.3ds.com/*/htmlResourceViewer.jss*"]
  },
  eightfold: {
    patterns: ["*://*.eightfold.ai/careers*", "*://*.eightfold.ai/careerhub/*", "https://careers.qualcomm.com/careers*"],
    iframeDomains: ["eightfold.ai"],
    pageSourceKeyword: "eightfold",
    pageSourceDomain: "eightfold.ai",
    constrainPageSource: true,
    urlRegex: `(?:${EIGHTFOLD_CAREERHUB_JOB_URL_REGEX_SOURCE}|${EIGHTFOLD_CAREERHUB_APPLY_URL_REGEX_SOURCE}|^/careers(?:/(?:job/[^/?#]+(?:/apply)?(?:[/?#]|$)|apply(?:[/?#]|$))|\\?(?=(?:pid=[^&#]+|[^#]*&pid=[^&#]+))[^#]*(?:#.*)?$))`
  },
  jazzhr: {
    patterns: ["*://*.applytojob.com/apply/*"]
  },
  trakstar: {
    patterns: ["*://*.hire.trakstar.com/jobs/*"],
    pathRegex: "^/jobs/[^/]+/?$"
  },
  freshteam: {
    patterns: ["*://*.freshteam.com/jobs/*"]
  },
  pinpointhq: {
    patterns: ["*://*.pinpointhq.com/*/postings/*", "*://*.pinpointhq.com/postings/*"],
    pageSourceKeyword: PINPOINTHQ_CAREERS_CDN,
    pageSourceDomain: "pinpointhq.com"
  },
  recruitee: {
    patterns: ["*://*.recruitee.com/*/*"],
    pageSourceKeyword: "recruitee",
    pageSourceDomain: "recruitee.com"
  },
  trinethire: {
    patterns: ["*://app.trinethire.com/companies/*/jobs/*"]
  },
  jobscore: {
    patterns: ["*://careers.jobscore.com/apply_flow/*", "*://careers.jobscore.com/careers/*/jobs/*"],
    iframeDomains: ["jobscore.com"]
  },
  paylocity: {
    patterns: ["*://*.paylocity.com/recruiting/*", "*://*.paylocity.com/Recruiting/*"],
    iframeDomains: ["paylocity.com"],
    urlRegex: "^/[Rr]ecruiting/[Jj]obs/(?:[Aa]pply/|[Dd]etails/[^/?#]+(?:[/?#]|$))"
  },
  avature: {
    patterns: ["https://intuit.avature.net/en_US/externalCareers/ApplicationConfirmation*", "*://*.avature.net/*/ApplicationForm*", "*://*.avature.net/*/ApplicationMethods*", "*://*.avature.net/*/ApplicationQuestions*", "*://*.avature.net/*/careers/CompleteApplication", "*://*.avature.net/*/careers/CompleteApplication?*", "*://*.avature.net/*/careers/CompleteApplication/*", "*://*.avature.net/*/ApplicationReview*", "*://*.avature.net/*/Register*", "*://*.avature.net/LinkedInApplicationForm*", "*://*.avature.net/*/LinkedInApplicationForm*", "*://*.avature.net/*/YourInformation*", "*://*.avature.net/campusApply*", "*://*.avature.net/*/GeneralInfo*", "*://*.avature.net/careers/JobDetail*", "*://*.avature.net/careers/JobDetail/*", "*://*.avature.net/*/careers/JobDetail/*", "*://*.avature.net/*/External/JobDetail*", "*://*.avature.net/careers/LocationAndProfile/*", "*://*.avature.net/*/careers/LocationAndProfile/*", "*://careers.arcb.com/careersmarketplace/ApplicationForm*", "*://careers.arcb.com/careersmarketplace/ApplicationMethods*", "*://careers.arcb.com/careersmarketplace/ApplicationQuestions*", "*://careers.arcb.com/careersmarketplace/ApplicationReview*", "*://careers.arcb.com/careersmarketplace/Register*", "*://careers.arcb.com/careersmarketplace/GeneralInfo*", "*://careers.arcb.com/careersmarketplace/JobDetail*", "*://careers.arcb.com/careersmarketplace/ApplicationDotKnockedOutWizard*", "*://apply.deloitte.com/*/careers/*", "*://apply.deloitte.com/*/External/*", "*://careers.cbre.com/*/careers/ApplicationForm*", "*://careers.cbre.com/*/careers/ApplicationMethods*", "*://careers.cbre.com/*/careers/ApplicationQuestions*", "*://careers.cbre.com/*/careers/ApplicationReview*", "*://careers.cbre.com/*/careers/Register*", "*://careers.cbre.com/*/careers/InviteToApply*", "*://careers.cbre.com/*/careers/GeneralInfo*", "*://careers.cbre.com/*/careers/JobDetail*", "*://careers.cbre.com/*/careers/JobDetail/*", "*://careers.cbre.com/*/careers/LocationAndProfile/*", "*://careers.cbre.com/*/External/JobDetail*", "*://careers.mantech.com/*/careers/ApplicationForm*", "*://careers.mantech.com/*/careers/ApplicationMethods*", "*://careers.mantech.com/*/careers/ApplicationQuestions*", "*://careers.mantech.com/*/careers/ApplicationReview*", "*://careers.mantech.com/*/careers/Register*", "*://careers.mantech.com/*/careers/InviteToApply*", "*://careers.mantech.com/*/careers/GeneralInfo*", "*://careers.mantech.com/*/careers/JobDetail*", "*://careers.mantech.com/*/careers/JobDetail/*", "*://careers.mantech.com/*/careers/LocationAndProfile/*", "*://careers.mantech.com/*/External/JobDetail*", "*://careers.ibm.com/*/careers/JobDetail*", "*://careers.ibm.com/*/careers/ApplicationMethods*", "*://careers.ibm.com/*/careers/JobApplication*", "*://careers.ibm.com/*/careers/ApplicationForm*", "*://careers.ibm.com/*/careers/ApplicationQuestions*", "*://careers.ibm.com/*/careers/ApplicationReview*", "*://careers.ibm.com/*/careers/Register*", "*://careers.ibm.com/*/careers/GeneralInfo*", "*://careers.ibm.com/*/careers/YourInformation*", "*://careers.tql.com/*/TQLexternalcareers/ApplicationForm*", "*://careers.tql.com/*/TQLexternalcareers/ApplicationMethods*", "*://careers.tql.com/*/TQLexternalcareers/ApplicationQuestions*", "*://careers.tql.com/*/TQLexternalcareers/ApplicationReview*", "*://careers.tql.com/*/TQLexternalcareers/Register*", "*://careers.tql.com/*/TQLexternalcareers/InviteToApply*", "*://careers.tql.com/*/TQLexternalcareers/GeneralInfo*", "*://careers.tql.com/*/TQLexternalcareers/JobDetail*", "*://careers.tql.com/*/TQLexternalcareers/JobDetail/*", "*://careers.tql.com/*/TQLexternalcareers/LocationAndProfile/*", "*://careers.tql.com/*/External/JobDetail*"],
    pageSourceKeyword: "avature",
    pageSourceDomain: "avature.net"
  },
  okta: {
    patterns: ["*://www.okta.com/company/careers/*/*"],
    pathRegex: "^/company/careers/(?!job-listing(?:/|$))"
  },
  comeet: {
    patterns: ["*://*.comeet.com/jobs/*/*/*/*", "*://*.comeet.co/jobs/*/*/apply*"],
    iframeDomains: ["comeet.co", "comeet.com"]
  },
  apple: {
    patterns: ["*://jobs.apple.com/*/details/*", "*://jobs.apple.com/app/*/apply/*"]
  },
  polymer: {
    patterns: ["*://jobs.polymer.co/*/*"]
  },
  recruiterflow: {
    domains: ["recruiterflow.com"],
    pageSourceKeyword: "recruiterflow.com",
    pageSourceDomain: "recruiterflow.com",
    pathRegex: "^/[^/]+/jobs/[^/?#]+"
  },
  careerstoasttab: {
    patterns: ["*://careers.toasttab.com/jobs*"]
  }
};
// core/taleo-cws-v2-job
export const TALEO_TBE_HOST_REGEX = /^(ph[a-z])\.tbe\.taleo\.net$/;
export const TALEO_CWS_V2_PATH_REGEX = /^\/(ph[a-z]\d{2})\/ats\/careers\/v2\/(applyRequisition|voluntaryInfo|thankYou)$/;
// core/utils
export const DEFAULT_INITIAL_DELAY_MS = 2000;
export const DEFAULT_POLL_INTERVAL_MS = 500;
export const DEFAULT_TIMEOUT_MS = 10000;
// one value for core/workday-job-id, fill/session, utils/job-id
export const JOB_ID_PARAM = "ti_id";
// core/xpath
export const MAX_WARNED_EXPRESSIONS = 200;
