// Constant values of sites/dayforce: each defined here once and imported where it is used.
import { FIELD_TYPE } from "../core-enums";
// sites/dayforce/agreements
export const DAYFORCE_AGREEMENT_CHECKBOX_LABEL = "I agree to Dayforce's Global Privacy Statement and to the Terms of Use, I clicked the links above and reviewed these documents.";
// sites/dayforce/agreements (in findAgreementControls)
export const CHECKBOX_SELECTOR = `input[type="checkbox"][role="checkbox"][aria-label="${DAYFORCE_AGREEMENT_CHECKBOX_LABEL}"]`;
// sites/dayforce/answer
export const FLAG_EMOJI_PREFIX_REGEX = /^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u;
export const DIAL_CODE_PREFIX_REGEX = /^\+\d{1,4}\s+/;
export const DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL = "Home Phone Country Code";
export const DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL = "Mobile Country Code";
export const DAYFORCE_PHONE_COUNTRY_CODE_LABELS = [DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL, DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL];
export const COUNTRY_DIALING_CODE_LABEL = "Country dialing code";
export const DAYFORCE_PHONE_DIALING_CODE_LABELS = [`Home Phone Number ${COUNTRY_DIALING_CODE_LABEL}`, `Mobile Phone Number ${COUNTRY_DIALING_CODE_LABEL}`];
export const DAYFORCE_PHONE_NUMBER_LABELS = ["Home Phone Number", "Mobile Phone Number"];
export const GENERIC_PHONE_NUMBER_LABEL = "Phone Number";
export const PHONE_NUMBER_TO_COUNTRY_CODE_LABEL = {
  "Home Phone Number": DAYFORCE_HOME_PHONE_COUNTRY_CODE_LABEL,
  "Mobile Phone Number": DAYFORCE_MOBILE_PHONE_COUNTRY_CODE_LABEL
};
export const COUNTRY_ALIASES = {
  ca: "canada",
  can: "canada",
  canada: "canada",
  unitedstates: "unitedstates",
  unitedstatesamerica: "unitedstates",
  unitedstatesofamerica: "unitedstates",
  us: "unitedstates",
  usa: "unitedstates"
};
// sites/dayforce/answer (in normalizeStateAnswers)
export const STATE_PROVINCE_LABELS = ["State/Province", "State / Province"];
// sites/dayforce/index (in fillAuthForm)
export const ROLE_LABELS = {
  email: "Email",
  confirmEmail: "Confirm Email Address",
  password: "Password",
  confirmPassword: "Confirm Password"
};
// sites/dayforce/index (in fillAuthForm)
export const AGREEMENT_LABEL = "Privacy Statement and Terms of Use";
// sites/dayforce/operations
export const SETTLE_MINIMUM_WAIT_MS = 800;
export const SETTLE_QUIET_PERIOD_MS = 400;
export const SETTLE_MAX_WAIT_MS = 5000;
export const SETTLE_POLL_INTERVAL_MS = 100;
export const SUMMARY_RECORD_SELECTORS = {
  Education: 'form[test-id*="educationhistory-record" i]',
  Employment: 'form[test-id*="workhistory-record" i]'
};
export const DELETE_RECORD_BUTTON_SELECTOR = 'button[aria-label="Delete Record"], button[title="Delete Record"], button[test-id*="delete-button" i]';
export const CANCEL_BUTTON_SELECTORS = {
  Education: '[test-id="educationHistory-cancel-button"]',
  Employment: '[test-id="workHistory-cancel-button"]'
};
// sites/dayforce/rules
export const DAYFORCE_SECTIONS = {
  education: {
    label: "Education",
    type: FIELD_TYPE.EDUCATION,
    containerSelector: '[test-id*="education-history"]',
    rowSelector: 'form[id*="educationHistory"]',
    addButtonSelector: 'button[test-id*="add-educationhistory-record"]',
    fields: [{
      key: "Degree",
      selector: 'input[id*="degreeName"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "isCurrent",
      alternateKey: "isCurrent",
      selector: 'input[id*="notCompleted"]',
      isCheckbox: true,
      type: FIELD_TYPE.CHECKBOX
    }, {
      key: "Major",
      alternateKey: "Study",
      selector: 'input[id*="majorName"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Minor",
      selector: 'input[id*="minorName"], input[id*="Minor"], input[name*="Minor"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Start Date",
      alternateKey: "Start",
      selector: 'input[id*="effectiveStart"]',
      type: FIELD_TYPE.DATE
    }, {
      key: "End Date",
      alternateKey: "End",
      selector: 'input[id*="effectiveEnd"]',
      type: FIELD_TYPE.DATE
    }, {
      key: "School",
      selector: 'input[id*="schoolName"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Country",
      selector: 'input[id*="countryCode"], input[name*="Country"]',
      type: FIELD_TYPE.DROPDOWN
    }, {
      key: "State / Province",
      selector: 'input[id*="stateCode"], input[id*="StateProvince"], input[name*="StateProvince"]',
      type: FIELD_TYPE.DROPDOWN
    }, {
      key: "City",
      selector: 'input[id*="city" i], input[name*="City" i]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "G.P.A",
      alternateKey: "gpa",
      alternateKeys: ["G.P.A."],
      selector: 'input[id*="gpa"], input[id*="GPA"], input[name*="GPA"]',
      type: FIELD_TYPE.TEXT
    }]
  },
  workExperience: {
    label: "Employment",
    type: FIELD_TYPE.EMPLOYMENT,
    containerSelector: '[test-id*="work-history"]',
    rowSelector: 'form[id*="workHistory"]',
    addButtonSelector: 'button[test-id*="add-workhistory-record"]',
    fields: [{
      key: "Position Title",
      alternateKey: "jobTitle",
      selector: 'input[id*="title"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "isCurrent",
      selector: 'input[id*="isCurrent"]',
      isCheckbox: true,
      type: FIELD_TYPE.CHECKBOX
    }, {
      key: "Employer Name",
      alternateKey: "organization",
      selector: 'input[id*="companyName"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Start Date",
      alternateKey: "Start",
      selector: 'input[id*="effectiveStart"]',
      type: FIELD_TYPE.DATE
    }, {
      key: "End Date",
      alternateKey: "End",
      selector: 'input[id*="effectiveEnd"]',
      type: FIELD_TYPE.DATE
    }, {
      key: "Country",
      selector: 'input[id*="countryCode"], input[id*="Country"]',
      type: FIELD_TYPE.DROPDOWN
    }, {
      key: "State / Province",
      alternateKey: "State/Province",
      selector: 'input[id*="stateCode"], input[id*="StateProvince"], input[name*="StateProvince"]',
      type: FIELD_TYPE.DROPDOWN
    }, {
      key: "Address Line 1",
      alternateKey: "location",
      selector: 'input[name*="Address1"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "City",
      alternateKey: "City",
      selector: 'input[id*="city"], input[name*="City"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Division / Dept.",
      alternateKey: "Division",
      selector: 'input[id*="department"], input[name*="DivisionDept"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Supervisor",
      alternateKey: "Supervisor",
      selector: 'input[name*="SupervisorName"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Reason for Leaving",
      alternateKey: "Reason for Leaving",
      selector: 'textarea[id*="reasonForLeaving"], input[name*="ReasonForLeaving"], textarea[test-id*="reasonforleaving"]',
      type: FIELD_TYPE.TEXT
    }, {
      key: "Duties and Responsibilities",
      alternateKey: "Duties and Responsibilities",
      selector: 'textarea[id*="description"], input[name*="DutiesResponsibilities"], textarea[test-id*="dutiesandresponsibilities"]',
      type: FIELD_TYPE.TEXT
    }]
  }
};
export const PHONE_INPUT_SELECTORS = {
  "Home Phone Number": 'input[test-id="personal-info-home-phone-text-input"]',
  "Mobile Phone Number": 'input[test-id="personal-info-mobile-phone-text-input"]'
};
export const DAYFORCE_SUBMIT_BUTTON_SELECTOR = 'button[test-id="application-submit"], button[test-id="application-next-step"]';
