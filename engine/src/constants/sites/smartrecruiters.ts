// Constant values of sites/smartrecruiters: each defined here once and imported where it is used.
import { FIELD_TYPE } from "../core-enums";
// sites/smartrecruiters/answer
export const COUNTRY_FIELD_LABELS = ["Country", "Country/Region", "Country or Region", "Country of residence", "Residence Country"];
export const POSTAL_CODE_FIELD_LABEL = "Postal code / zip code";
export const POSTAL_CODE_FIELD_LABELS = [POSTAL_CODE_FIELD_LABEL, "Postal Code", "Postal code", "Zip Code", "ZIP Code", "Zip code", "Zip", "ZIP", "Zip/Postal Code", "Zip/postal code", "Postal / Zip Code", "postalCode", "postal_code", "zipCode", "zip_code", "zipcode"];
export const PERSONAL_WEBSITE_KEYS = ["website", "websiteurl", "personalwebsite", "personalwebsiteurl", "personalsite", "personalsiteurl", "portfolio", "portfoliourl"];
// sites/smartrecruiters/answer (in formatAnswer)
export const SECTION_KEYS = ["workExperience", "education"];
// sites/smartrecruiters/education-operation
export const INSTITUTION_LABEL = "institution";
export const EDUCATION_ENTRY_TAG = "oc-education-entry";
export const INSTITUTION_SUGGESTION_URL = "https://jobs.smartrecruiters.com/suggestions/education/institution";
export const SUGGESTION_HOSTNAME = "jobs.smartrecruiters.com";
export const INSTITUTION_SUGGESTION_PATH = "/suggestions/education/institution";
// sites/smartrecruiters/index
export const SUBMIT_BUTTON_TEXT_RE = /^(?:continue(?:\s+to\s+the\s+next\s+page|\s+application)?|next|submit(?:\s+application)?|apply(?:\s+now)?|review\s+and\s+submit|finish)$/i;
// sites/smartrecruiters/location-operation
export const CITY_FIELD_LABEL = "city";
export const CITY_INPUT_SR_ID = "location-autocomplete-search-search-input";
export const CITY_AUTOCOMPLETE_PATH = "/oneclick-ui/api/location/autocomplete";
export const DEFAULT_DC_ID = "DCRA1";
// sites/smartrecruiters/multiselect
export const MULTISELECT_TAG_NAME = "spl-multiselect-autocomplete";
export const MULTISELECT_TRIGGER_SELECTOR = 'div[class*="c-spl-multiselect-autocomplete-trigger"]';
export const SELECTED_TAG_SELECTOR = 'spl-tag, spl-chip, [class*="tag"], [class*="chip"], [class*="pill"], [class*="selected-value"], [class*="selected-option"]';
// sites/smartrecruiters/operations
export const TRACKED_EVENT_TYPES = ["beforeinput", "input", "change", "click", "keydown"];
// sites/smartrecruiters/rules (in getFillingLabels)
export const SECTION_TAGS = ["oc-personal-information", "oc-web", "oc-resume-upload", "oc-hiring-manager-message", "oc-screening-questions", "oc-consent", "oc-experience", "oc-education"];
export const EDITOR_FIELD_LABELS = {
  employment: ["Title", "Company", "Office location", "Description", "From", "To", "I currently work here"],
  education: ["Institution", "Major", "Degree", "School location", "Description", "From", "To", "I currently attend"]
};
// sites/smartrecruiters/rules (in isSmartRecruitersSectionRequired)
export const CONTAINER_TEST_IDS = {
  "oc-experience": "experience",
  "oc-education": "education",
  "oc-resume-upload": "resume-upload-container"
};
// sites/smartrecruiters/rules (in getGenderRaceRules)
export const CONTROL_LABELS = ["Gender", "Race/Ethnicity"];
export const SAVED_ENTRY_SELECTORS = {
  education: {
    institution: '[data-test="education-entry-institution"]',
    major: '[data-test="education-entry-major"]',
    degree: '[data-test="education-entry-degree"]',
    from: '[data-test="education-entry-date"]',
    to: '[data-test="education-entry-date"]',
    description: '[data-test="education-entry-description"]'
  },
  employment: {
    title: '[data-test="experience-entry-title"]',
    company: '[data-test="experience-entry-company"]',
    from: '[data-test="experience-entry-date"]',
    to: '[data-test="experience-entry-date"]',
    description: '[data-test="experience-entry-description"]'
  }
};
// sites/smartrecruiters/screening-answer
export const SUPPORTED_FIELD_TYPES = new Set([FIELD_TYPE.TEXT, FIELD_TYPE.SELECT, FIELD_TYPE.MULTI_SELECT]);
