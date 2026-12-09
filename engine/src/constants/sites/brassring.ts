// Constant values of sites/brassring: each defined here once and imported where it is used.
// sites/brassring/index
export const RESUME_PARSER_TIMEOUT_MESSAGE = "BrassRing resume parsing did not complete. Please retry Autofill.";
// one value for sites/brassring/operations, sites/brassring/rules
export const IMMERSIVE_TRANSLATE_SELECTOR = ".immersive-translate-target-wrapper, [data-immersive-translate-translation-element-mark]";
// one value for sites/brassring/operations, sites/brassring/rules
export const FIELD_CONTAINER_SELECTOR = ".fieldcontain";
// one value for sites/brassring/operations, sites/brassring/rules
export const ATTACHMENT_CATEGORY_SELECTOR = "#AttachementCatagory";
// sites/brassring/operations
export const LETTER_OF_RECOMMENDATION_CATEGORY = "Letter of Recommendation";
export const COMPOSITE_SECTION_CONFIG = {
  education: {
    addSelector: "#addEdu, a[aria-label*='Education history']",
    listSelector: "ul.educationList, ul[class*='educationList'], ul[aria-label^='Education history']",
    removeClickToken: "addRemoveEducation",
    updateClickToken: "updateEducation",
    doneContainerSelector: ".eduButtonContainer",
    maxCount: 3
  },
  experience: {
    addSelector: "#addExp, a[aria-label*='Work experience']",
    listSelector: "ul.experienceList, ul[class*='experienceList'], ul[aria-label^='Work experience'], ul[aria-label^='Experience']",
    removeClickToken: "addRemoveExperience",
    updateClickToken: "updateExperience",
    doneContainerSelector: ".expButtonContainer, .experienceButtonContainer",
    maxCount: 7
  }
};
export const DEGREE_OPTION_RULES = [{
  pattern: /\b(juris\s+doctor|j\s*d)\b/,
  optionLabels: ["Juris Doctor"]
}, {
  pattern: /\bprofessional\s+doctorate\b/,
  optionLabels: ["Professional Doctorate"]
}, {
  pattern: /\b(ph\s*d|phd|doctorate|doctoral|doctor)\b/,
  optionLabels: ["Doctorate awarded"]
}, {
  pattern: /\b(masters?|m\s*s|m\s*sc|msc|m\s*a|mba|m\s*b\s*a|m\s*eng|meng|m\s*se|mse)\b/,
  optionLabels: ["Master's degree"]
}, {
  pattern: /\b(bachelors?|b\s*s|b\s*a|b\s*sc|bsc|b\s*eng|beng)\b/,
  optionLabels: ["Bachelor's degree"]
}, {
  pattern: /\b(associates?|a\s*s|a\s*a)\b/,
  optionLabels: ["Associate's degree"]
}, {
  pattern: /\bhigh\s+school\b/,
  optionLabels: ["High School"]
}, {
  pattern: /\bpost\s+graduate\s+certificate\b/,
  optionLabels: ["Post Graduate Certificate"]
}, {
  pattern: /\b(no\s+degree|none|no\s+final\s+certificate)\b/,
  optionLabels: ["No final certificate"]
}, {
  pattern: /\b(certificate|certification|cert)\b/,
  optionLabels: ["Certificate"]
}, {
  pattern: /\bdiploma\b/,
  optionLabels: ["Diploma"]
}];
export const BRASSRING_RESUME_LABEL = "Résumé/CV";
export const RESUME_PARSER_STATUS_SELECTOR = "[data-resume-parser-status], [data-parser-status], #resumewidget [role='status'], #resumewidget [aria-live], [id*='resume'][id*='pars'], [class*='resume'][class*='pars'], .ImportProfile [role='status'], .ImportProfile [aria-live]";
export const RESUME_PARSER_TIMEOUT_MS = 12000;
export const RESUME_PARSER_INTERVAL_MS = 100;
export const RESUME_PARSER_QUIET_MS = 800;
export const RESUME_PARSER_NO_PARSER_GRACE_MS = 750;
export const SCALAR_INPUT_TYPES = new Set(["text", "email", "tel", "search", "url", "number", "date"]);
// sites/brassring/operations (in bytesToBase64)
export const CHUNK_SIZE = 32768;
// sites/brassring/rules
export const RESUME_WIDGET_SELECTOR = "#resumewidget.resumesection";
export const EDUCATION_LIST_SELECTOR = "ul.educationList, ul[class*='educationList'], ul[aria-label^='Education history']";
export const EXPERIENCE_LIST_SELECTOR = "ul.experienceList, ul[class*='experienceList'], ul[aria-label^='Work experience'], ul[aria-label^='Experience']";
export const DISABILITY_SIGNATURE_DATE_DESCRIPTION = "This is the signature date for Voluntary Self-Identification of Disability. Return today's date.";
export const MOST_RECENT_EDUCATION_LABEL = "This is my most recent education";
export const PLACEHOLDER_OPTION_TEXTS = new Set(["choose...", "placeholder_choose", "select", "select one", "- select -", "-- select --", "no matches"]);
export const FULL_PAGE_SIZE = 1000;
export const SKIPPED_STANDALONE_LABELS = new Set(["major area of study", "responsibilities"]);
export const EMPLOYER_FIELD_PATTERN = /^Employer(\d+)$/i;
export const EMPLOYER_JOB_TITLE_FIELD_PATTERN = /^Employer(\d+)JobTitle$/i;
// sites/brassring/rules (in getEducationSummary)
export const LABELS = ["Graduation year", "Major area of study", "Degree", "GPA"];
