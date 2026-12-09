// Constant values of fill/methods: each defined here once and imported where it is used.
// fill/methods/answer
export const REQUEST_OMITTED_RULE_KEYS = ["$input", "$label", "$fieldRow", "children", "$checkboxs", "$radioParent", "$radios", "__careerHub", "__eightfoldConditional", "__zohoClusterRoot", "__zohoSemanticType", "__recruiteePhoneField", "__recruiteePhoneCountries", "__recruiteePhoneState", "__ultiproDialogSection", "optionsMode"];
export const SPECIAL_CHARACTERS_REGEX = /[^\p{L}\p{M}\p{N}\s]/gu;
export const NO_RESUME_FOUND_ERROR = "No resume found";
export const EDUCATION_TITLE_KEYS = ["School", "School Name", "School or University", "University", "Institution", "Institution Name", "Organization", "organization", "school", "rawSchool"];
export const EDUCATION_SUBTITLE_KEYS = ["Degree", "Field of Study", "Discipline", "Major", "Study", "degree", "major"];
export const EMPLOYMENT_TITLE_KEYS = ["Company", "Company Name", "Employer Name", "Employer", "Organization", "organization", "company", "employerName"];
export const EMPLOYMENT_SUBTITLE_KEYS = ["Job Title", "Title", "Position", "Role", "jobTitle", "title"];
// fill/methods/autofill-stream-answer
export const SECTION_PROFILE_KEYS = {
  employment: "Employment",
  education: "Education"
};
// fill/methods/cover-letter
export const DEFAULT_AUTOFILL_COVER_LETTER_PROMPT = "Write a tailored cover letter for this job application using the candidate's resume and the job description. Keep it concise, specific, and employer-facing: open with clear interest in the role, connect the candidate's most relevant experience to the company's needs, and close with a confident next step. Do not invent facts, do not include placeholders, and output only the cover letter text.";
// one value for fill/methods/dom, sites/workable/operations
export const CHOICE_ALIASES = {
  true: "yes",
  false: "no",
  linkedin: "linkedin.com",
  indeed: "indeed.com"
};
// fill/methods/runtime-error
export const CONTEXT_INVALIDATED_MESSAGES = ["extension context invalidated", "message channel closed before a response was received", "the message port closed before a response was received", "receiving end does not exist"];
// fill/methods/submit-success-observer
export const DEFAULT_SUBMIT_SUCCESS_TIMEOUT = 30000;
export const RECHECK_DELAY_MS = 100;
// one value for sites/isolved/answer, sites/kula/operations, fill/methods/answer, sites/recruiterflow/operations
export const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
