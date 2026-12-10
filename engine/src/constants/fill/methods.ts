// Constant values of fill/methods: each defined here once and imported where it is used.
// fill/methods/answer
export const REQUEST_OMITTED_RULE_KEYS = ["$input", "$label", "$fieldRow", "children", "$checkboxs", "$radioParent", "$radios", "__careerHub", "__eightfoldConditional", "__zohoClusterRoot", "__zohoSemanticType", "__recruiteePhoneField", "__recruiteePhoneCountries", "__recruiteePhoneState", "__ultiproDialogSection", "optionsMode"];
export const SPECIAL_CHARACTERS_REGEX = /[^\p{L}\p{M}\p{N}\s]/gu;
export const NO_RESUME_FOUND_ERROR = "No resume found";
export const EDUCATION_TITLE_KEYS = ["School", "School Name", "School or University", "University", "Institution", "Institution Name", "Organization", "organization", "school", "rawSchool"];
export const EDUCATION_SUBTITLE_KEYS = ["Degree", "Field of Study", "Discipline", "Major", "Study", "degree", "major"];
export const EMPLOYMENT_TITLE_KEYS = ["Company", "Company Name", "Employer Name", "Employer", "Organization", "organization", "company", "employerName"];
export const EMPLOYMENT_SUBTITLE_KEYS = ["Job Title", "Title", "Position", "Role", "jobTitle", "title"];
// fill/methods/answer (in serializeRuleForRequest)
/** 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"): the types of an input whose text is one line and whose
 *  maxlength the request's copy of its rule keeps (none named is "text"). */
export const TEXT_INPUT_TYPE_REGEX = /^(?:text|email|tel|url|search)?$/i;
// fill/methods/autofill-stream-answer
export const SECTION_PROFILE_KEYS = {
  employment: "Employment",
  education: "Education"
};
// fill/methods/cancellation (2026-12-09, TailorIT: the waits a hidden document's fillers have the worker time)
/** The reference's background message that answers after `ms` by the worker's own timer (its Workday delay's), asked
 *  since 2026-12-09 by every wait of every site while its document is hidden. */
export const WORKER_DELAY_MESSAGE = "workdayDelay";
// one value for fill/methods/cancellation, background/handlers/workdayDelay
/** One worker-timed wait covers at most this long (the worker answers no longer one); a longer wait asks again for what
 *  is left. */
export const WORKER_TIMED_WAIT_MAX_MS = 30000;
// fill/methods/cover-letter
export const DEFAULT_AUTOFILL_COVER_LETTER_PROMPT = "Write a tailored cover letter for this job application using the candidate's resume and the job description. Keep it concise, specific, and employer-facing: open with clear interest in the role, connect the candidate's most relevant experience to the company's needs, and close with a confident next step. Do not invent facts, do not include placeholders, and output only the cover letter text.";
// one value for fill/methods/dom, sites/workable/operations
export const CHOICE_ALIASES = {
  true: "yes",
  false: "no",
  linkedin: "linkedin.com",
  indeed: "indeed.com"
};
// fill/methods/observer (2026-12-09, TailorIT)
/** While its document is hidden, a waitForCondition's poll timed by the worker runs at most this often. */
export const HIDDEN_POLL_MIN_MS = 100;
// fill/methods/runtime-error
export const CONTEXT_INVALIDATED_MESSAGES = ["extension context invalidated", "message channel closed before a response was received", "the message port closed before a response was received", "receiving end does not exist"];
// fill/methods/submit-success-observer
export const DEFAULT_SUBMIT_SUCCESS_TIMEOUT = 30000;
export const RECHECK_DELAY_MS = 100;
// one value for sites/isolved/answer, sites/kula/operations, fill/methods/answer, sites/recruiterflow/operations
export const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
