// Constant values of sites/metacareers: each defined here once and imported where it is used.
// sites/metacareers/operations
export const WORK_EXPERIENCE_XPATHS = {
  Position: ".//label[text()='Position']/following-sibling::div/button",
  Location: ".//div[text()='Location']/parent::div/following-sibling::div//input",
  "Start (MM/YYYY)": ".//div[text()='Start (MM/YYYY)']/following::input[1]",
  "End (MM/YYYY)": ".//div[text()='End (MM/YYYY)']/following::input[1]",
  Description: ".//div[text()='Description']/following::textarea[1]"
};
// sites/metacareers/operations (in fillWorkExperienceSection)
export const CHECKBOX_XPATH = ".//input[@type='checkbox']";
// sites/metacareers/operations (in fillWorkExperience)
export const EMPLOYER_XPATH = ".//label[text()='Employer name']/following-sibling::div/button";
// sites/metacareers/rules
export const IGNORED_LABELS = ["Password", "Confirm password"];
export const SECTION_HEADINGS = ["Education", "Experience"];
export const STANDALONE_SECTION_LABELS = ["High school name", "Are you applying for your first job?", "Skills (optional)"];
export const PHONE_NUMBER_LABEL_XPATH = 'span[translate(normalize-space(text()), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz") = "phone number" and following-sibling::*//input[(@inputmode="numeric" or @type="tel") and not(@type="hidden")]]';
export const PHONE_INPUT_SELECTOR = 'input[inputmode="numeric"]:not([type="hidden"]), input[type="tel"]:not([type="hidden"]), input[type="text"]:not([type="hidden"]), textarea';
export const PHONE_CODE_BUTTON_SELECTOR = 'button[aria-label="Code"][aria-controls*="popover"], button[role="combobox"][aria-label="Code"]';
export const NAME_FIELD_DESCRIPTIONS = {
  "first name": "First name can't be in all lowercase letters.",
  "last name": "Last name can't be in all lowercase letters."
};
// sites/metacareers/rules (in extractSelectRule)
export const INPUT = null;
// sites/metacareers/rules (in getWorkExperienceSnapshot)
export const GET_WORK_EXPERIENCE_SNAPSHOT_FIELD_XPATHS = {
  Position: ".//label[text()='Position']/following-sibling::div/button",
  Location: ".//div[text()='Location']/parent::div/following-sibling::div//input",
  "Start (MM/YYYY)": ".//div[text()='Start (MM/YYYY)']/following::input[1]",
  "End (MM/YYYY)": ".//div[text()='End (MM/YYYY)']/following::input[1]",
  Description: ".//div[text()='Description']/following::textarea[1]",
  "Employer name": ".//label[text()='Employer name']/following-sibling::div/button",
  "I currently work here": ".//input[@type='checkbox']"
};
// sites/metacareers/rules (in getEducationSnapshot)
export const GET_EDUCATION_SNAPSHOT_FIELD_XPATHS = {
  "School name": ".//label[text()='School name']/following-sibling::div/button",
  Degree: ".//div[text()='Degree']/following::div[@role='combobox'][1]/div[1]",
  "Concentration 1": "(.//div[text()='Concentration'])[1]/ancestor::label//input",
  "Concentration 2": "(.//div[text()='Concentration'])[2]/ancestor::label//input"
};
