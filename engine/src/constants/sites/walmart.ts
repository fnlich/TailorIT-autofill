// Constant values of sites/walmart: each defined here once and imported where it is used.
import { FIELD_TYPE } from "../core-enums";
// sites/walmart/composite
export const BUTTON_SELECTOR = 'button, [role="button"], input[type="button"], input[type="submit"]';
export const SECTION_KIND_PATTERNS = {
  employment: /\b(employment history|work)\b/i,
  education: /\beducation\b/i
};
export const OTHER_SECTION_PATTERNS = {
  employment: /\b(education|languages?|website)\b/i,
  education: /\b(employment history|work|languages?|website)\b/i
};
export const EDIT_BUTTON_PATTERN = /^edit\b/i;
export const COMPOSITE_SECTION_CONFIGS = {
  employment: {
    label: "Work",
    type: FIELD_TYPE.EMPLOYMENT,
    addPattern: /add work experience/i,
    children: [{
      label: "Company name",
      type: FIELD_TYPE.TEXT,
      required: true
    }, {
      label: "Location",
      type: FIELD_TYPE.TEXT,
      required: false
    }, {
      label: "Role title",
      type: FIELD_TYPE.TEXT,
      required: true
    }, {
      label: "Role description",
      type: FIELD_TYPE.TEXT,
      required: false
    }, {
      label: "Start date (mm/yyyy)",
      type: FIELD_TYPE.TEXT,
      required: true
    }, {
      label: "I currently work here",
      type: FIELD_TYPE.CHECKBOX,
      required: false
    }, {
      label: "End date (mm/yyyy)",
      type: FIELD_TYPE.TEXT,
      required: true
    }]
  },
  education: {
    label: "Education",
    type: FIELD_TYPE.EDUCATION,
    addPattern: /add education/i,
    children: [{
      label: "School or university",
      type: FIELD_TYPE.TEXT,
      required: true
    }, {
      label: "Degree",
      type: FIELD_TYPE.SELECT,
      required: true
    }, {
      label: "Field of study",
      type: FIELD_TYPE.SELECT,
      required: true
    }, {
      label: "Overall result (GPA)",
      type: FIELD_TYPE.TEXT,
      required: false
    }, {
      label: "Start date (mm/dd/yyyy)",
      type: FIELD_TYPE.TEXT,
      required: false
    }, {
      label: "End date, actual or expected (mm/dd/yyyy)",
      type: FIELD_TYPE.TEXT,
      required: false
    }]
  }
};
export const CERTIFICATES_SECTION_LABEL = "Certificates and licenses";
export const ADD_CERTIFICATES_PATTERN = /add certificates and licenses/i;
export const WALMART_DEGREE_OPTIONS = ["Associate Degree", "Bachelor's Degree", "Doctorate or Professional Degree", "GED", "High School Diploma", "Juris Doctor (J.D.)", "Master's Degree", "Other", "Trade or Technical Certificate"];
export const FULL_MONTH_NAMES = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// sites/walmart/composite (in getKindFromSectionText)
export const LANGUAGE_PATTERN = /\blanguages?\b/i;
// sites/walmart/date
export const WALMART_WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// sites/walmart/navigation
export const ADVANCE_BUTTON_SELECTOR = 'button, input[type="submit"], input[type="button"], [role="button"]';
// sites/walmart/rules
export const EXCLUDED_CONTAINER_SELECTOR = '[role="search"], [role="navigation"], header, nav, footer, #tailorit-helper-id, #tailorit-helper-plugin';
export const ADDRESS_LABEL_PATTERNS = [/^address line 1$/i, /^address line 2/i, /^city$/i, /^state$/i, /^zip code$/i, /^postal code$/i];
export const APPLICATION_SECTION_LABEL_PATTERNS = [/^website/i, /^url\b/i, /^work$/i, /work experience/i, /employment history/i, /^education$/i, /^languages?$/i];
export const APPLICATION_STEP_PATTERNS = [/resume/i, /cover letter/i, /application/i, /submit/i, /apply/i, /work and education/i, /employment history/i, /work experience/i, /add work experience/i, /add education/i, /add language/i, /add languages/i, /military service/i, /wotc/i, /work opportunity tax credit/i, /voluntary disclosure/i, /website/i];
export const SEARCH_CONTROL_PATTERNS = [/search by team/i, /^search$/i, /keyword/i, /^(?:career areas|brands|resources|about us|open menu|user account(?: icon)?)$/i];
export const NAVIGATION_LABEL_PATTERNS = [/^user account icon$/i, /\baccount icon\b/i, /^career areas$/i, /^brands$/i, /^resources$/i, /^about us$/i, /^open menu$/i, /^user account$/i, /^military$/i];
export const ACTION_BUTTON_LABEL_PATTERNS = [/^remove$/i, /^delete$/i, /^add another website$/i, /^add website$/i, /^continue$/i, /^back$/i, /^submit$/i];
export const FILE_HINT_LABEL_PATTERNS = [/^(?:resume(?:\/cv)?|cv|cover letter)?\s*maximum\s+\d+(?:\.\d+)?\s*(?:kb|mb|gb)(?:\b.*)?$/i, /^(?:resume(?:\/cv)?|cv|cover letter)\s+(?:file\s+)?(?:max|maximum)\s+\d+(?:\.\d+)?\s*(?:kb|mb|gb)(?:\b.*)?$/i, /^(?:resume|resume\/cv|cv)$/i];
export const MAX_ANCESTOR_DEPTH = 10;
export const MAX_SHORT_LABEL_LENGTH = 260;
export const MAX_LABEL_LENGTH = 2000;
