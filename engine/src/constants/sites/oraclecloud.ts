// Constant values of sites/oraclecloud: each defined here once and imported where it is used.
// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { FIELD_TYPE } from "../core-enums";
// sites/oraclecloud/address-operation
export const ORACLE_GEOCODER_SEARCH_URL = "https://elocation.oracle.com/AppIDGC000001/geocoder/resources/gcsearch";
export const ORACLE_GEOCODER_HEADERS = {
  accept: "*/*",
  "accept-language": "en",
  "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36"
};
export const ADDRESS_LINE1_KEYS = new Set(["address", "address1", "addressline", "addressline1", "streetaddress"]);
// one value for sites/oraclecloud/address-operation, sites/oraclecloud/answer
export const CITY_KEYS = new Set(["city", "townorcity"]);
// sites/oraclecloud/address-operation
export const STATE_KEYS = new Set(["state", "stateprovince", "province", "region2"]);
export const COUNTRY_KEYS = new Set(["country"]);
export const ORACLE_ADDRESS_OWNER_SELECTOR = "address-form-v2, address-form, .apply-flow-block--personal-information-address, .apply-flow-block--personal-information-address-v2";
// one value for sites/oraclecloud/address-operation, sites/oraclecloud/index, sites/oraclecloud/rules
export const DEBUG_KEY = "tailorit_oraclecloud_combobox_debug";
// sites/oraclecloud/address-operation
export const ADDRESS_OPERATION_STREET_SUFFIX_ABBREVIATIONS = {
  st: "street",
  rd: "road",
  ave: "avenue",
  blvd: "boulevard",
  dr: "drive",
  ln: "lane",
  ct: "court",
  pl: "place"
};
// one value for sites/oraclecloud/address-recovery, sites/oraclecloud/record-independent-fields, sites/oraclecloud/record-save-guard
export const RECORD_EDITOR_SELECTOR = ".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content";
// sites/oraclecloud/address-recovery
export const INDEPENDENT_ADDRESS_FIELD_NAMES = new Set(["addressLine1", "postalCode", "city", "region2"]);
// sites/oraclecloud/answer
export const ADDRESS_SELECT_FIELD_NAMES = new Set(["country", "address1", "addressLine1", "city", "region2", "postalCode", "region1"]);
export const ADDRESS_FIELD_ORDER = new Map([["country", 0], ["address1", 1], ["addressline1", 1], ["address2", 2], ["addressline2", 2], ["address3", 3], ["addressline3", 3], ["state", 4], ["stateprovince", 4], ["province", 4], ["region2", 4], ["region3", 4], ["city", 5], ["townorcity", 5], ["postalcode", 6], ["postcode", 6], ["zipcode", 6], ["zip", 6], ["county", 7], ["region1", 7]]);
export const NATIONALITY_ALIASES = [["united states", "united states of america", "us", "usa", "u s", "u s a", "american"], ["united kingdom", "great britain", "uk", "gb", "u k", "g b", "british"], ["canada", "canadian"], ["china", "chinese"], ["india", "indian"], ["uzbekistan", "uzbekistani", "uzbek"], ["australia", "australian"], ["france", "french"], ["germany", "german"]];
export const ANSWER_STREET_SUFFIX_ABBREVIATIONS = new Map([["aly", "alley"], ["ave", "avenue"], ["av", "avenue"], ["blvd", "boulevard"], ["cir", "circle"], ["ct", "court"], ["dr", "drive"], ["hwy", "highway"], ["ln", "lane"], ["pkwy", "parkway"], ["pl", "place"], ["rd", "road"], ["sq", "square"], ["st", "street"], ["ter", "terrace"]]);
export const STREET_SUFFIXES = new Set(["alley", "avenue", "boulevard", "circle", "court", "drive", "highway", "lane", "parkway", "place", "road", "square", "street", "terrace"]);
export const HISPANIC_OR_LATINO_OPTION = "I am Hispanic or Latino.";
export const IGNORED_ADDRESS_TOKENS = new Set(["canada", "us", "usa", "united", "states", "america"]);
export const SECONDARY_ADDRESS_LINE_KEYS = new Set(["address2", "addressline2", "address3", "addressline3"]);
export const ADDRESS_DEPENDENT_KEYS = new Set(["city", "townorcity", "state", "stateprovince", "province", "region2", "region3", "postalcode", "postcode", "zipcode", "zip", "county", "region1"]);
export const POSTAL_CODE_KEYS = new Set(["postalcode", "postcode", "zipcode", "zip"]);
// sites/oraclecloud/answer (in applyRecruitmentSourceFallback)
export const GENERIC_SOURCE_NAMES = new Set(["tailorit", "external", "other", "job boards", "job board", "website", "not listed"]);
// sites/oraclecloud/degree-study
export const ORACLE_DEGREE_STUDY_OPTIONS = ["Double", "Double with Honours", "Masters", "Other", "PhD", "Single", "Single with Honours"];
// sites/oraclecloud/education-resume (in matchesSchoolCatalogAliasRow)
export const ALLOWED_LABELS = ["School", "Degree", "Major", "Graduated", "Most recent or current education", "GPA"];
// sites/oraclecloud/education-resume (in matchesFlatDegree)
export const MATCHES_FLAT_DEGREE_REQUIRED_LABELS = ["Degree", "Major", "Country", "City"];
// sites/oraclecloud/education-resume (in matchOracleMissingMajor)
export const MATCH_ORACLE_MISSING_MAJOR_REQUIRED_LABELS = ["School", "Degree", "Country", "City", "Graduated"];
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const EDUCATOR_LABELS = ["Educator", "Degree", "Major", "Start Date", "End Date"];
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const EDUCATOR_DEGREE_LABELS = ["Educator", "Degree", "Major", "Start Date", "End Date", "Country", "Year Acquired", "GPA", "Graduated", "Terminal Degree for Discipline"];
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const SCHOOL_LABEL = "School / College / University";
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const LEVEL_LABEL = "Please select your highest level of education";
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const LEVEL_DETAIL_LABEL = "Please tell us more about your highest level of education";
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const SUBJECT_LABEL = "Please list the name of your subject(s) in full based on the highest level of education you have selected in the above section";
// sites/oraclecloud/education-resume (in planOracleEducationResume)
export const UNDATED_LABELS = ["School", "Degree", "Major", "Country", "City", "Graduated"];
// sites/oraclecloud/form-readiness
export const BLOCK_HEADING_SELECTOR = ".apply-flow-block__header h2, .apply-flow-block__header h3";
export const FORM_CONTROL_SELECTOR = 'input:not([type="hidden"]), textarea, select, button, [role="radio"]';
// sites/oraclecloud/index
export const SUBMIT_BUTTON_AUTOMATION_IDS = new Set(["pageFooterNextButton", "bottom-navigation-next-button"]);
// sites/oraclecloud/index (in canTrackSubmitWithoutAutofill)
export const SECTION_PATH_PATTERN = /\/section\/\d+(?:\/block\/\d+)?$/;
// sites/oraclecloud/operations (in cleanEduAndExp)
export const DIALOG_SELECTOR = "[role='dialog'], app-dialog, oj-dialog, .app-dialog, .oj-dialog";
// sites/oraclecloud/operations (in cleanEduAndExp)
export const TIMELINE_BLOCK_X_PATH = "//div[contains(@class, 'apply-flow-block--work-and-education-timeline')]";
// sites/oraclecloud/operations (in cleanEduAndExp)
export const TIMELINE_BLOCK_SELECTOR = ".apply-flow-block--work-and-education-timeline";
// sites/oraclecloud/operations (in fillTimelineDateSelects)
export const DATE_PARTS = ["month", "day", "year"];
export const LINK_INPUT_XPATH = `//apply-flow-block[
  .//*[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'supporting documents and urls')]
]//div[contains(@class, 'input-row')][
  .//label[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'link')]
]//input[not(@type='hidden') and not(@type='file')]`;
export const ADD_LINK_BUTTON_XPATH = `//apply-flow-block[
  .//*[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'supporting documents and urls')]
]//button[
  contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'add another link')
]`;
export const COMBOBOX_OPTION_XPATH = `.//div[@role='row']//div[@role='gridcell']//span[contains(@class,'cx-select__list-item--content')]
  | .//div[@role='row']//div[@role='gridcell'][normalize-space()]
  | .//*[@role='option'][normalize-space()]`;
// sites/oraclecloud/operations (in fillSelectField)
export const OPTION_X_PATH = `.//div[@role='row']//div[@role='gridcell']//span[contains(@class,'cx-select__list-item--content')]
      | .//div[@role='row']//div[@role='gridcell'][normalize-space()]
      | .//*[@role='option'][normalize-space()]`;
// sites/oraclecloud/operations (in getScrollPositions)
export const STEP = 400;
// sites/oraclecloud/operations (in reportFailure)
export const KNOWN_DEGREE_KEYS = new Set(["mba", "highschool", "ged", "associate", "bachelor", "master", "doctor", "jd", "postgraduatediploma", "collegediploma", "trade", "other", "none"]);
export const CLOSED_STABLE_MS = 200;
// sites/oraclecloud/operations (in matchesCombinedTimelineEditor)
export const EDITOR_SELECTOR = "timeline-form-builder.timeline-form-dialog__content";
export const ATTACHMENT_SLOTS = {
  resume: {
    rootSelector: "resume-upload-button",
    fieldLabel: "Resume/CV",
    logKey: "resume"
  },
  coverLetter: {
    rootSelector: "cover-letter-upload-button",
    fieldLabel: "Cover Letter",
    logKey: "cover-letter"
  }
};
// sites/oraclecloud/page-ready
export const QUICK_APPLY_BLOCK_SELECTOR = "quick-apply-flow-block > .apply-flow-block";
export const BLOCK_TITLE_SELECTOR = "quick-apply-flow-block-title h2, quick-apply-flow-block-title h3, h2.apply-flow-block__title, h3.apply-flow-block__title";
export const INTERACTIVE_CONTROL_SELECTOR = "input:not([type='hidden']):not([type='submit']), textarea, select, [role='listbox'], button.apply-flow-profile-item-tile__new-tile, ul.cx-select-pills-container button[role='radio'], ul.cx-select-pills-container button[role='checkbox']";
// sites/oraclecloud/phone-validation-recovery
export const UK_PHONE_VALIDATION_REGEX = /UK phone numbers should start with 0 or \(0\) followed by another 10 digits/i;
// sites/oraclecloud/question-label
export const REPEATED_PHONE_LABEL = "Phone Number (Additional Information)";
// sites/oraclecloud/question-label (in qualifyOracleResponseRule)
export const SCHEME_QUESTION_PATTERN = /^would you consider your application to sit within this scheme\?\s*\*?$/i;
// sites/oraclecloud/record-independent-fields
export const RECORD_CONTAINER_SELECTOR = `${RECORD_EDITOR_SELECTOR}, .apply-flow-profile-item-tile, .beautiful-timeline-item`;
export const ADDRESS_FORM_SELECTOR = "address-form-v2, .apply-flow-block--personal-information-address, .apply-flow-block--personal-information-address-v2";
export const INDEPENDENT_FIELD_TYPES = new Set([FIELD_TYPE.TEXT, FIELD_TYPE.NUMBER, FIELD_TYPE.SELECT, FIELD_TYPE.SELECT_ORIGINAL, FIELD_TYPE.CHECKBOX, FIELD_TYPE.RADIO, FIELD_TYPE.RADIOGROUP, FIELD_TYPE.LISTBOX, FIELD_TYPE.MULTI_SELECT, FIELD_TYPE.DATE, FIELD_TYPE.DROPDOWN, FIELD_TYPE.SEARCH]);
// sites/oraclecloud/rules
export const RADIO_GROUP_XPATH = ".//div[contains(@class, 'input-row--radiogroup')]";
export const INPUT_XPATH = ".//input[not(@type='submit') and not(@type='hidden') and not(ancestor::*[contains(@class, 'input-row--radiogroup')]) and not(ancestor::*[contains(@class, 'quick-apply-flow-datepicker-row')]) and not(ancestor::*[contains(@class, 'datepicker-row')])  and not(contains(@class, 'oj-component-initnode'))]";
export const TEXTAREA_XPATH = ".//textarea[not(contains(@class, 'input-row__control--helper'))]";
export const SELECT_XPATH = ".//select";
export const PILLS_LIST_XPATH = ".//ul[(@role='list' or @role='radiogroup') and contains(@class, 'cx-select-pills-container')]";
export const DATEPICKER_ROW_XPATH = ".//div[contains(@class, 'quick-apply-flow-datepicker-row')] | .//div[contains(@class, 'datepicker-row')]";
export const FIELD_XPATH = `${DATEPICKER_ROW_XPATH} | ${RADIO_GROUP_XPATH} | ${INPUT_XPATH} | ${TEXTAREA_XPATH} | ${SELECT_XPATH} | ${PILLS_LIST_XPATH}`;
export const SKILLS_RULE_FLAG = "__oracleCloudSkillsRule";
export const ADDITIONAL_SKILLS_ONLY_FLAG = "__oracleCloudAdditionalSkillsOnly";
export const LANGUAGES_RULE_FLAG = "__oracleCloudLanguagesRule";
export const TIMELINE_RULES_TIMEOUT_MS = 6000;
export const TIMELINE_RULES_POLL_INTERVAL_MS = 250;
export const DEGREE_FALLBACK_OPTIONS = ["High School", "None", "GED", "Associate", "Master", "Bachelor", "Doctor", "J.D.", "Other", "Trade"];
export const APPLY_FLOW_BLOCK_XPATH = "//apply-flow-block";
export const BLOCK_TITLE_XPATH = ".//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h3 | .//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h2";
export const INPUT_ROW_LABEL_XPATH = `.//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__linebreak")] |
   .//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__label-text")] |
   .//label[contains(@class, "apply-flow-input-checkbox")]//span[contains(@class, "apply-flow-input-checkbox__label")]`;
export const SCHOOL_FIELD_LABELS = ["school", "school name", "school or university", "university", "university name", "institution", "educator", "awarding body", "college", "educational establishment"];
export const DEGREE_FIELD_LABELS = ["degree", "qualification", "degree type", "education level", "highest degree", "accreditation", "major", "major or area of concentration", "field of study", "study", "discipline"];
// sites/oraclecloud/rules (in getFieldNameKey)
export const NAME_KEY_MAP = {
  educationalEstablishment: "school",
  educator: "school",
  schoolName: "school",
  degree: "degree",
  major: "major",
  educationLevel: "education level",
  employerName: "employer name",
  jobTitle: "job title"
};
// sites/oraclecloud/rules (in getOracleEducationDependentFields)
export const FORM_SELECTOR = ".profile-item-content--form, timeline-form-builder.timeline-form-dialog__content";
// sites/oraclecloud/rules (in probeComboboxOptions)
export const OPTION_SELECTORS = ["[role='gridcell']", "[role='option']", "[role='listitem']", "li"];
// sites/oraclecloud/school-catalog-alias
export const ORACLE_SCHOOL_CATALOG_ALIASES = [{
  source: "The University of Wisconsin at Madison",
  label: "University of Wisconsin, Madison",
  search: "Wisconsin"
}, {
  source: "The University of Hong Kong",
  label: "The University of Hong Kong (HKU) University of Hong Kong" /*zh*/,
  search: "The University of Hong Kong"
}];
// sites/oraclecloud/text-input (in createProfileTextCommitCheck)
export const FORM_CONTAINER_SELECTOR = "timeline-form-builder.timeline-form-dialog__content, .profile-item-content--form";
// sites/oraclecloud/url
export const APPLY_PATH_PATTERN = /(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)(?=\/|$)/;
