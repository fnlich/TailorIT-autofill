// Constant values of sites/apple: each defined here once and imported where it is used.
// sites/apple/country
export const COUNTRY_ALIASES = {
  us: ["usa", "united states of america"],
  ca: [],
  gb: ["uk", "gbr", "great britain"]
};
export const MAIN_COUNTRY_SELECT_SELECTOR = 'select[name="Country/Region"]';
export const DEPENDENT_CONTROL_SELECTOR = "select[name], select[id], input[name], input[id], textarea[name], textarea[id]";
export const COUNTRY_DEPENDENT_FIELD_PATTERN = /(^|[\s[\]_.:/-])(state|province|region|city|postal(?:code)?|zip(?:code)?)(?=$|[\s[\]_.:/-])/i;
export const NON_DEPENDENT_FIELD_PATTERN = /(phone|mobile|citizen|nationality|work.?authorization|education|school)/i;
// sites/apple/index
export const SITE_NAME = "apple";
// sites/apple/index (in bindContinueRefillListener)
export const REFILL_COOLDOWN_MS = 2500;
// sites/apple/operations
export const SUPPORT_FILE_INPUT_ID = "attachfile-resume-supportfile";
export const SUPPORT_FILE_CONTAINER_ID = "file-resume-supportfile";
export const FILES_AND_LINKS_TITLE_ID = "parsedmodal-review-filesAndLinks-title";
export const FILES_AND_LINKS_GROUP_LABEL = "Edit Additional Files & Links";
export const SUPPORT_FILE_DESCRIPTION_ID = "resume-supportfile-description";
export const SUPPORT_FILE_ROW_SELECTOR = 'li[role="listitem"]';
export const SUPPORT_FILE_NAME_ID_PREFIX = "resume-supportfile-text-";
export const SUPPORT_FILE_CATEGORY_ID_PREFIX = "resume-supportfile-category-";
export const SUPPORT_FILE_REMOVE_ID_PREFIX = "resume-supportfile-remove-";
export const COVER_LETTER_CATEGORY_VALUE = "supportingFileCategory-COVLT";
export const COVER_LETTER_STEP_TITLE = "profile information";
// sites/apple/operations (in typeIntoTypeahead)
export const CLEAR_STEP_DELAY_MS = 20;
// sites/apple/operations (in typeIntoTypeahead)
export const TYPE_STEP_DELAY_MS = 35;
export const TIMEOUT_MS = 10000;
// sites/apple/operations (in fillSkills)
export const SKILLS_INPUT_ID = "apply-skills-typeahead-suggestion-textbox";
// sites/apple/rules (in getFormSnapshot)
export const SKIPPED_TYPES = ["hidden", "submit", "file", "button", "reset", "password"];
