// Constant values of sites/successfactors: each defined here once and imported where it is used.
import { FIELD_TYPE } from "../core-enums";
// one value for sites/successfactors/address-scope, sites/successfactors/control-owner, sites/successfactors/index
export const SUCCESSFACTORS_FIELD_OWNERS = ".rcmFormSection, .profileUpperLayout, .profileLowerLayout, table#fieldsContainer, #questions";
// sites/successfactors/answer (in normalizeCompletedAnswer)
export const NO_VALUES = ["no", "n", "false", "0"];
// sites/successfactors/answer (in normalizeCompletedAnswer)
export const INCOMPLETE_KEYWORDS = ["not completed", "incomplete", "in progress", "ongoing", "current", "present", "still attending"];
// sites/successfactors/answer (in normalizeCompletedAnswer)
export const YES_VALUES = ["yes", "y", "true", "1"];
// sites/successfactors/answer (in normalizeCompletedAnswer)
export const COMPLETED_KEYWORDS = ["completed", "complete", "graduated", "graduate", "finished", "finish", "obtained"];
export const COUNTRY_ALIASES = {
  usa: "United States"
};
export const LOCATION_LABEL_PATTERNS = [[/^state(\s*\/\s*(province|territory))*$/, "state"], [/^city$/, "city"], [/^(zip|zip code|postal code|zip\s*\/\s*postal code)$/, "postCode"], [/^county$/, "county"]];
// sites/successfactors/combobox-readiness
export const MAX_WAIT_MS = 3000;
export const MIN_OPEN_MS = 500;
export const STABLE_MS = 100;
// sites/successfactors/control-owner
export const SUCCESSFACTORS_UI5_STEP = "ui5-wizard-step-xweb-dynamic-content[ui5-wizard-step][selected]";
export const SUCCESSFACTORS_UI5_FORM = 'ui5-form-xweb-dynamic-content[data-testid="form"]';
export const SUCCESSFACTORS_UI5_INPUT = "ui5-input-xweb-dynamic-content[ui5-input]";
export const SUCCESSFACTORS_UI5_CONTROL = [SUCCESSFACTORS_UI5_INPUT, "ui5-textarea-xweb-dynamic-content", "ui5-date-picker-xweb-dynamic-content", "ui5-datetime-input-xweb-dynamic-content", "ui5-combobox-xweb-dynamic-content", "ui5-select-xweb-dynamic-content"].join(", ");
// sites/successfactors/cpkc-visible-answer
export const CPKC_QUESTION_LABEL = "Have you ever worked for CPKC?";
export const CPKC_ADVERTISED_OPTIONS = ["No-have never worked for CPKC", "No-have never worked for CPKC", "Yes-current employee", "Yes-previous employee"];
// sites/successfactors/education-fields (in resolveSuccessFactorsDegree)
export const ADDITIONAL_DEGREE_PATTERN = /(?:^|[,;/&]|\band\b)\s*(?:bachelor(?:'s|s)?\b|master(?:'s|s)?\b|doctor(?:ate|\s+of)?\b|ph\.?d\.?\b|mba\b|m\.?sc\.?\b|b\.?sc\.?\b|j\.?d\.?\b)/i;
// sites/successfactors/field-validation
export const FIELD_CONTAINER_SELECTOR = ".RCMFormField, .rcmFormElement, .rcmFormQuestionElement, .sapUiFormElement";
export const VALIDATION_MESSAGE_SELECTOR = '.rcmValidationMsgArea, .error, .errorMessage, .errorMsg, .fd-form-message--error, .sapMMsgStripError, [role="alert"]';
// sites/successfactors/field-validation (in isNumericAmountInput)
export const SALARY_EXPECT_ID = "tor__fcust_salaryExpect";
// sites/successfactors/index
export const SITE_NAME = "successfactors";
// sites/successfactors/index (in updateRegistrationPrivacyProgress)
export const TERMS_LABEL = "Terms of Use";
// sites/successfactors/institution-catalog
export const INSTITUTION_STOP_WORDS = new Set(["the", "university", "universities", "college", "colleges", "school", "schools", "institute", "institution", "of", "at", "and", "for", "in", "a", "an"]);
// sites/successfactors/institution-rule (in isSuccessFactorsInstitutionRule)
export const GENERIC_INSTITUTION_PATTERN = /^(?:(?:high|trade|technical|vocational|community|graduate|postgraduate|secondary|post\s+secondary)\s+)?(?:school|college|university|institute)$/i;
// sites/successfactors/operations
export const RESUME_FIELD_LABEL = "Resume / CV";
export const EDUCATION_SECTION_KEYWORDS = ["education", "educational background", "higher education", "formal education"];
export const EXPERIENCE_SECTION_KEYWORDS = ["experience", "work experience", "work history", "employment history", "previous work experience", "previous work history", "employment", "previous employment"];
export const IMMEDIATE_START_DATE_VALUES = new Set(["immediately", "asap", "as soon as possible"]);
// sites/successfactors/operations (in isAttachmentLabelMatch)
export const RESUME_ALIASES = new Set(["resume", "resumecv"]);
// sites/successfactors/operations (in isAttachmentLabelMatch)
export const COVER_LETTER_ALIASES = new Set(["coverletter"]);
export const UI5_DATE_PICKER_TAGS = new Set(["UI5-DATE-PICKER-XWEB-CALENDAR-WIDGET", "UI5-DATE-PICKER-XWEB-DYNAMIC-CONTENT"]);
export const COUNTRY_ALIAS_GROUPS = [["unitedstates", "unitedstatesofamerica", "usa", "us"]];
// sites/successfactors/operations (in searchComboboxOptions)
export const SEARCH_COMBOBOX_OPTIONS_MAX_ATTEMPTS = 8;
// sites/successfactors/operations (in waitForCountryCommit)
export const WAIT_FOR_COUNTRY_COMMIT_MAX_ATTEMPTS = 5;
// sites/successfactors/operations (in fillCountryCombobox)
export const MAX_POLLS = 8;
export const KEEP_CURRENT_PROFILE_TITLE = "Keep Current Profile";
export const KEEP_PROFILE_BUTTON_SELECTOR = `button[title="${KEEP_CURRENT_PROFILE_TITLE}"]`;
export const OVERWRITE_PROFILE_BUTTON_SELECTOR = 'button[title="Overwrite Profile"]';
export const PORTLET_BACKGROUND_SELECTOR = 'div[class="globalPortletBodyBackground"]';
export const UPLOAD_BUTTON_SELECTOR = 'button[title="Upload"][name="Upload"][type="button"]';
export const PROFILE_DIALOG_TIMEOUT_MS = 30000;
export const COVER_LETTER_PROFILE_DIALOG_TIMEOUT_MS = 8000;
export const UPLOAD_IDLE_GRACE_MS = 2000;
export const PROFILE_REBUILD_TIMEOUT_MS = 15000;
export const PROFILE_REBUILD_QUIET_MS = 400;
export const PROFILE_REBUILD_SETTLE_MAX_MS = 3000;
// sites/successfactors/operations (in uploadResume)
export const UPLOAD_RESUME_MAX_ATTEMPTS = 6;
// sites/successfactors/operations (in extractLabeledText)
export const STOP_LABELS = ["Start Date", "From Date", "End Date", "Company Name", "Company", "Employer", "Organization", "Type of Business", "Title", "Job Title", "Position", "Function", "Country", "State", "City"];
// sites/successfactors/operations (in deleteEducationSections)
export const DELETE_EDUCATION_SECTIONS_DELETE_X_PATH = `
      //span[contains(@class, "hiddenAriaContent")
             and contains(@aria-label, "Education")]
      /parent::*[contains(translate(@title, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "delete")]
    `;
// sites/successfactors/operations (in deleteExperienceSections)
export const DELETE_EXPERIENCE_SECTIONS_DELETE_X_PATH = `
      //span[contains(@class, "hiddenAriaContent")
             and contains(@aria-label, "Work Experience")]
      /parent::*[contains(translate(@title, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"), "delete")]
    `;
// sites/successfactors/option-session
export const OPTION_CONTROL_SELECTOR = 'select, input[role="combobox"], ui5-input-xweb-dynamic-content, ui5-combobox-xweb-dynamic-content, ui5-select-xweb-dynamic-content';
// one value for sites/successfactors/registration-credentials, sites/successfactors/registration-privacy
export const CAREER_FORM_SELECTOR = "form#careerform";
// sites/successfactors/registration-credentials
export const LOGIN_FORM_CONTENT_SELECTOR = ".content.extLoginFormContent";
export const FIELDS_CONTAINER_SELECTOR = "table#fieldsContainer";
export const PASSWORD_FIELD_SPECS = {
  password: {
    id: "fbclc_pwd",
    type: "password"
  },
  confirmPassword: {
    id: "fbclc_pwdConf",
    type: "password"
  }
};
export const PASSWORD_ROLES = Object.keys(PASSWORD_FIELD_SPECS);
export const EMAIL_FIELD_IDS = {
  email: "fbclc_userName",
  confirmEmail: "fbclc_emailConf"
};
export const EMAIL_ROLES = ["email", "confirmEmail"];
// sites/successfactors/registration-privacy
export const PRIVACY_OPENER_SELECTOR = "#dataPrivacyId";
export const PRIVACY_CONSENT_INPUT_SELECTOR = "input#fbclc_dpcsId";
export const DIALOG_SELECTOR = '[role="dialog"]';
export const ACCEPT_BUTTON_LABELS = ["Accept", "Acknowledge", "I Acknowledge", "Confirm"];
// sites/successfactors/rules
export const FORM_FIELD_SELECTOR = ".RCMFormField.rcmFormElement, .RCMFormField.rcmFormQuestionElement";
export const RULES_UI5_DATE_PICKER_SELECTOR = "ui5-date-picker-xweb-calendar-widget, ui5-date-picker-xweb-dynamic-content";
export const TYPE3_CONTAINER_SELECTOR = "div.container-fluid";
export const FORM_SECTION_SELECTOR = "div.rcmFormSection.row";
export const RECORD_SECTION_LABELS = {
  [FIELD_TYPE.EMPLOYMENT]: "Employment",
  [FIELD_TYPE.EDUCATION]: "Education"
};
// sites/successfactors/rules (in getAttachmentFieldValue)
export const RESUME_PLACEHOLDER = "Upload a Resume";
// sites/successfactors/rules (in getAttachmentFieldValue)
export const COVER_LETTER_PLACEHOLDER = "Attach a Cover Letter";
// sites/successfactors/signin-continuation
export const SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY = "successfactors_pending_signin_autofill";
export const PENDING_SIGNIN_MAX_AGE_MS = 120000;
export const FORM_STABLE_DELAY_MS = 1000;
// sites/successfactors/structured-schema
export const STRUCTURED_INPUT_SELECTOR = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea, select, ui5-date-picker-xweb-calendar-widget';
export const ADD_ROW_BUTTON_SELECTOR = '[id$="_addRowBtn"], .addRowButton, [role="button"][title="Add new row"]';
// sites/successfactors/ui5-fields
export const UI5_FORM_ITEM_SELECTOR = "ui5-form-item-xweb-dynamic-content[ui5-form-item]";
export const UI5_SUGGESTION_ITEM_SELECTOR = "ui5-suggestion-item-xweb-dynamic-content[ui5-suggestion-item]";
export const UI5_FIELDS_UI5_DATE_PICKER_SELECTOR = "ui5-date-picker-xweb-dynamic-content";
// sites/successfactors/ui5-upload
export const UPLOAD_COLLECTION_SELECTOR = "ui5-upload-collection-xweb-dynamic-content";
export const UPLOAD_COLLECTION_ITEM_SELECTOR = "ui5-upload-collection-item-xweb-dynamic-content";
export const FORM_GROUP_TAG = "UI5-FORM-GROUP-XWEB-DYNAMIC-CONTENT";
export const FORM_ITEM_TAG = "UI5-FORM-ITEM-XWEB-DYNAMIC-CONTENT";
