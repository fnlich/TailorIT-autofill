// Constant values of sites/ultipro: each defined here once and imported where it is used.
// sites/ultipro/index (in submitApplication)
export const SUBMIT_BUTTON_XPATH = '//*[@id="OpportunityApply"]//ukg-button[@data-automation="btn-submit"]';
// sites/ultipro/operations
export const CONTACT_PREFILL_FIELDS = [{
  id: "Country",
  label: "Country"
}, {
  id: "AddressLine1",
  label: "Address 1"
}, {
  id: "AddressLine2",
  label: "Address 2"
}, {
  id: "City",
  label: "City"
}, {
  id: "State",
  label: "State / Province"
}, {
  id: "PostalCode",
  label: "Zip / Postal Code"
}];
export const RESUME_PARSING_TIMEOUT_MS = 60000;
export const RESUME_PARSER_START_TIMEOUT_MS = 12000;
export const RESUME_PARSER_NO_CHANGE_TIMEOUT_MS = 5000;
export const RESUME_PARSER_STABLE_MS = 800;
export const RESUME_PARSER_POLL_INTERVAL_MS = 100;
export const CONTACT_EDITOR_TIMEOUT_MS = 5000;
export const COUNTRY_CONTROL_TIMEOUT_MS = 5000;
export const DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS = 3000;
export const DEPENDENT_FIELDS_SETTLE_MS = 500;
export const CONTROL_POLL_INTERVAL_MS = 100;
export const STATE_OPTIONS_TIMEOUT_MS = 5000;
export const TYPEAHEAD_CANDIDATES_TIMEOUT_MS = 1000;
export const SAVED_EXPERIENCE_ROWS_SELECTOR = "#WorkExperienceSection ul.listtype > li.row, #WorkExperienceSection ul.listtype > li[data-automation='panel-list-item'], #EducationSection ul.listtype > li.row, #EducationSection ul.listtype > li[data-automation='panel-list-item'], #ResumeParsingUploader [data-automation='work-experience-item'], #ResumeParsingUploader [data-automation='education-panel']";
export const RESUME_UPLOAD_INPUT_SELECTOR = "#ResumeParsingUploader input[type='file'], #section-header-resumeParsingUploader input[type='file'], [data-automation='resumeparsinguploader-container'] input[type='file']";
// sites/ultipro/operations (in isSectionEmpty)
export const ROW_SELECTOR = 'ul.listtype > li[data-automation="selected-item"], ul.listtype > li[data-automation="panel-list-item"], ul.listtype > li.row';
// sites/ultipro/operations (in fillCertifications)
export const FILL_CERTIFICATIONS_SECTION_SELECTOR = "#LicensesAndCertificationsSection";
// sites/ultipro/operations (in fillCertifications)
export const FILL_CERTIFICATIONS_SECTION_NAME = "Certifications";
// sites/ultipro/operations (in fillCertifications)
export const FILL_CERTIFICATIONS_COLUMN_X_PATH = "//*[@id='LicensesAndCertificationsSection']//div[contains(@class, 'col-md-16') or contains(@class, 'col-md-8')]";
// sites/ultipro/operations (in fillLicenses)
export const FILL_LICENSES_SECTION_SELECTOR = "#CandidateLinkEdit";
// sites/ultipro/operations (in fillLicenses)
export const FILL_LICENSES_SECTION_NAME = "Links";
// sites/ultipro/operations (in fillLicenses)
export const FILL_LICENSES_COLUMN_X_PATH = "//*[@id='CandidateLinkEdit']//div[contains(@class, 'col-sm-14') or contains(@class, 'col-sm-10')]";
// sites/ultipro/rules
export const ULTIPRO_DESCRIPTION_FIELD_HINT = "Return this description in English. Keep it within 2000 characters and do not exceed 2000 characters.";
export const DEGREE_FIELD_LABEL = "Level of Education / Degree";
export const DEGREE_OPTIONS_SOURCE = "degreeOptions";
// sites/ultipro/rules (in extractUltiproTypeaheadOptions)
export const DECLARATION_PATTERN = RegExp(`\\b(?:var|let|const)\\s+${DEGREE_OPTIONS_SOURCE}\\s*=\\s*(\\[[\\s\\S]*?\\])\\s*;`);
export const EXCLUDED_SECTION_IDS = ["WorkExperienceSection", "EducationSection", "CandidateSkills", "CandidateBehaviors", "CandidateMotivations", "LicensesAndCertificationsSection", "CandidateLinkEdit", "Questions", "ApplicationQuestions", "CountryQuestions"];
export const ULTIPRO_SECTION_SELECTORS = {
  education: ["#EducationSection", "[data-automation='education-section']"],
  employment: ["#WorkExperienceSection", "[data-automation='work-experience-section']"]
};
// sites/ultipro/rules (in extractExpAndEduRuleFromElement)
export const DATE_DESCRIPTION = "Month Year(YYYY)";
export const DIALOG_CLOSE_DELAY_MS = 200;
export const EDIT_OPEN_DELAY_MS = 400;
export const EDIT_CANCEL_DELAY_MS = 300;
