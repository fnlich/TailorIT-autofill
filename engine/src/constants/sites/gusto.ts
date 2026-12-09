// Constant values of sites/gusto: each defined here once and imported where it is used.
// sites/gusto/operations
export const RESUME_INPUT_SELECTOR = 'form#job-applicant-form input[type="file"]#job_applicant_resume[name="job_applicant[resume]"][data-file-upload-target="input"]';
export const COVER_LETTER_INPUT_SELECTOR = 'form#job-applicant-form input[type="file"]#job_applicant_cover_letter[name="job_applicant[cover_letter]"][data-file-upload-target="input"]';
// sites/gusto/operations (in fillCheckboxField)
export const TRUTHY_VALUES = ["true", "yes", "y", "1", "checked"];
// sites/gusto/operations (in fillCheckboxField)
export const FALSY_VALUES = ["false", "no", "n", "0", "unchecked"];
// sites/gusto/rules
export const FORM_SELECTOR = 'form#job-applicant-form[action^="/postings/"][method="post"][enctype="multipart/form-data"]';
export const FIELD_SELECTOR = 'input[name^="job_applicant["]:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]), select[name^="job_applicant["], textarea[name^="job_applicant["]';
export const QUESTION_UUID_INPUT_SELECTOR = 'input[type="hidden"][name*="[custom_form_response_attributes][answers_attributes]"][name$="[question_uuid]"]';
