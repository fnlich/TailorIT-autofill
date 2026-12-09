// Constant values of sites/tiktok: each defined here once and imported where it is used.
// sites/tiktok/answer
export const SOCIAL_NETWORKING_PLATFORM_OPTIONS = ["LinkedIn Jobs", "LinkedIn InMail (Direct messaging)", "LinkedIn Feed", "TikTok", "Instagram", "Facebook", "Others"];
// sites/tiktok/date-utils
export const YEAR_PATTERN = "(?:19|20)\\d{2}";
export const MONTH_NAME_PATTERN = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|sept(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
// sites/tiktok/operations (in findEmptySectionAddButtons)
export const FIND_EMPTY_SECTION_ADD_BUTTONS_SELECTORS = [".createFormSection-addBtn", '[class*="apply-form-array-card-add"]'];
// sites/tiktok/operations (in shouldExpandSection)
export const ALLOWED_TITLES = ["work experience", "language skills", "self introduction", "sns"];
// one value for sites/tiktok/operations, sites/tiktok/rules
export const FIND_SECTION_BY_KEYWORDS_SELECTORS = ['[class*="applyFormModuleWrapper__"]', '[class*="createFormSection__"]'];
// sites/tiktok/operations
export const OTHERS_FIELD_LABEL_KEYWORDS = ["which social networking platform", "where else did you hear"];
// sites/tiktok/rules
export const TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION = 'Use YYYY-MM format. Return the start date and explicit graduation or expected graduation date as "YYYY-MM / YYYY-MM". For current education, retain the applicant\'s explicit expected graduation date. Do not use Present or invent an end date; leave the end missing if no explicit date is available.';
export const TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION = "Select the country calling code. Return one complete option text exactly as displayed.";
export const TIKTOK_MOBILE_DESCRIPTION = "Enter the mobile number exactly as returned. Do not add, remove, or transform digits.";
