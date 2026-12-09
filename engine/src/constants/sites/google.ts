// Constant values of sites/google: each defined here once and imported where it is used.
// sites/google/answer
export const RULE_INTERNAL_KEYS = ["$input", "$label", "children", "$checkboxs", "$radioParent", "__originalRowIndex"];
export const GOOGLE_PREFERRED_LOCATIONS_DESCRIPTION = "The role is offered in multiple locations. Please select one preferred location from the list below. *";
export const LABEL_ALIASES = {
  "Do you currently need, or will you someday require, Google to sponsor work authorization for you to work in the country of employment?": "Do you need work sponsor in the country of employment?",
  "Have you worked at Alphabet before?": "Alphabet experience",
  "State / province": "State"
};
export const PREFERRED_WORK_LOCATION_LABELS = ["Which locations(s) do you prefer working out of?", "Which location(s) do you prefer working out of?"];
export const US_STATE_CODES = new Set(["al", "ak", "az", "ar", "ca", "co", "ct", "de", "fl", "ga", "hi", "id", "il", "in", "ia", "ks", "ky", "la", "me", "md", "ma", "mi", "mn", "ms", "mo", "mt", "ne", "nv", "nh", "nj", "nm", "ny", "nc", "nd", "oh", "ok", "or", "pa", "ri", "sc", "sd", "tn", "tx", "ut", "vt", "va", "wa", "wv", "wi", "wy", "dc"]);
export const CA_PROVINCE_CODES = new Set(["ab", "bc", "mb", "nb", "nl", "ns", "on", "pe", "qc", "sk", "nt", "nu", "yt"]);
export const STATE_PROVINCE_NAME_TO_CODE = {
  alabama: "al",
  alaska: "ak",
  arizona: "az",
  arkansas: "ar",
  california: "ca",
  colorado: "co",
  connecticut: "ct",
  delaware: "de",
  florida: "fl",
  georgia: "ga",
  hawaii: "hi",
  idaho: "id",
  illinois: "il",
  indiana: "in",
  iowa: "ia",
  kansas: "ks",
  kentucky: "ky",
  louisiana: "la",
  maine: "me",
  maryland: "md",
  massachusetts: "ma",
  michigan: "mi",
  minnesota: "mn",
  mississippi: "ms",
  missouri: "mo",
  montana: "mt",
  nebraska: "ne",
  nevada: "nv",
  "new hampshire": "nh",
  "new jersey": "nj",
  "new mexico": "nm",
  "new york": "ny",
  "north carolina": "nc",
  "north dakota": "nd",
  ohio: "oh",
  oklahoma: "ok",
  oregon: "or",
  pennsylvania: "pa",
  "rhode island": "ri",
  "south carolina": "sc",
  "south dakota": "sd",
  tennessee: "tn",
  texas: "tx",
  utah: "ut",
  vermont: "vt",
  virginia: "va",
  washington: "wa",
  "west virginia": "wv",
  wisconsin: "wi",
  wyoming: "wy",
  "district of columbia": "dc",
  alberta: "ab",
  "british columbia": "bc",
  manitoba: "mb",
  "new brunswick": "nb",
  "newfoundland and labrador": "nl",
  "nova scotia": "ns",
  ontario: "on",
  "prince edward island": "pe",
  quebec: "qc",
  saskatchewan: "sk",
  "northwest territories": "nt",
  nunavut: "nu",
  yukon: "yt"
};
// sites/google/answer (in pickSchoolName)
export const SCHOOL_KEYS = ["School", "school", "schoolName", "School Name", "Institution", "Institution Name", "University", "College"];
// sites/google/answer (in pickEmployerName)
export const EMPLOYER_KEYS = ["Company", "company", "Employer", "Employer name", "companyName"];
export const DEGREE_STATUS_OPTIONS = ["Graduated", "Incomplete", "Now attending"];
export const DEGREE_KEYWORDS = ["bachelor", "master", "phd", "doctorate", "associate", "b.s.", "m.s.", "b.a.", "m.a.", "bachelor's", "master's", "ph.d.", "mba", "bs", "ms", "ba", "ma"];
// sites/google/answer (in normalizeRegularAnswers)
export const ADDITIONAL_LOCATION_KEYS = ["Additional location(s)", "additionalLocations", "Additional locations", "additional_locations"];
export const PHONE_COUNTRY_PREFIXES = [{
  prefix: "1",
  minTotal: 11
}, {
  prefix: "86",
  minTotal: 13
}, {
  prefix: "44",
  minTotal: 12
}, {
  prefix: "372",
  minTotal: 10
}, {
  prefix: "33",
  minTotal: 11
}, {
  prefix: "49",
  minTotal: 12
}, {
  prefix: "81",
  minTotal: 12
}, {
  prefix: "91",
  minTotal: 12
}, {
  prefix: "353",
  minTotal: 12
}, {
  prefix: "358",
  minTotal: 12
}, {
  prefix: "370",
  minTotal: 11
}, {
  prefix: "371",
  minTotal: 11
}, {
  prefix: "32",
  minTotal: 11
}, {
  prefix: "31",
  minTotal: 11
}, {
  prefix: "61",
  minTotal: 11
}, {
  prefix: "82",
  minTotal: 12
}, {
  prefix: "65",
  minTotal: 10
}, {
  prefix: "852",
  minTotal: 11
}, {
  prefix: "886",
  minTotal: 12
}];
export const PHONE_FIELD_KEYS = ["Phone number", "Primary phone", "Mobile phone number", "Phone", "phone number", "Primary phone number"];
// sites/google/index (in doFillForm)
export const DEFAULT_RADIO_ANSWERS = {
  "Attended university degree program?": "yes",
  "Applying for your first job?": "no"
};
export const COUNTRY_CODE_SETTLE_DELAY_MS = 1500;
// sites/google/index (in fillCareersEducationIfNeeded)
export const DEGREE_QUESTION_LABEL = "Attended university degree program?";
// sites/google/operations
export const MATERIAL_INPUT_JSNAME = "YPqjbf";
export const MATERIAL_INPUT_CLASS = "VfPpkd-fmcmS-wGMbrd";
export const TEXT_FIELD_WRAPPER_SELECTOR = '[jsname="vhZMvf"], .Ufn6O';
export const STATE_SELECT_RENDER_DELAY_MS = 300;
// sites/google/operations (in waitForRemountedPhoneInput)
export const TIMEOUT_MS = 6500;
// sites/google/operations (in fillSelectField)
export const MAX_SCROLL_STEPS = 12;
export const RESUME_FILE_INPUT_SELECTORS = ['input[type="file"][accept*=".pdf"]', 'input[type="file"][accept*="pdf"]', 'input[type="file"][accept*="docx"]', 'input[type="file"]'];
export const SOURCE_INPUT_ID = "__ti_resume_source";
export const MAX_CLICKS = 15;
// sites/google/operations (in preFillForm)
export const REMOVE_BUTTON_SELECTOR = 'button[data-mdc-deletable="true"], button[aria-label="REMOVE THIS JOB"], button[jsname="ZDV2Ke"], button[aria-label="REMOVE THIS DEGREE"], button[jsname="iwpXq"]';
// sites/google/operations (in preFillForm)
export const MAX_PASSES = 8;
// sites/google/rules
export const LISTBOX_UL_JSNAME = "rymPhb";
export const AUTOCOMPLETE_LISTBOX_JSNAME = "hsfjDf";
export const JSNAME_ATTR = "jsname";
export const OPTION_LABEL_JSNAME = "K4r5Ff";
export const LISTBOX_WRAPPER_JSNAME = "xl07Ob";
// sites/google/rules (in getGooglePhoneCountryCodeScope)
export const PHONE_INPUT_SELECTOR = 'input[aria-label="Phone number"]';
export const HIGHER_EDUCATION_TITLE = "Higher education";
export const WORK_EXPERIENCE_TITLE = "Work experience";
export const WORK_EXPERIENCE_CITY_DEBUG_ID = "work-experience-city-input";
export const WORK_EXPERIENCE_LIST_SELECTOR = `ul:has(input[debugid="${WORK_EXPERIENCE_CITY_DEBUG_ID}"])`;
export const ACTION_BAR_SELECTORS = [".Rwgx2d", ".dWXgBe", ".wvIRqb", ".fg78g", ".ltQAf", ".gFnO5d"];
// sites/google/skills-operation
export const GOOGLE_SKILLS_LABEL = "What skills do you have? You can add up to 25 skills";
