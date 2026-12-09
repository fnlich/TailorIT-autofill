// Constant values of sites/freshteam: each defined here once and imported where it is used.
// sites/freshteam/index
export const SUBMIT_BUTTON_XPATH = '//input[@id="submit-button" and @type="submit"] | //input[@type="submit" and @value="Submit Application"] | //button[contains(@type, "submit")] | //button[contains(@class, "submit")]';
// sites/freshteam/operations
export const COVER_LETTER_INPUT_SELECTOR = 'input[type="file"]#uploadCoverLetter, input[type="file"].upload-cover, input[type="file"][name*="cover_letters_attributes"], input[type="file"][name*="cover_letter"]';
// sites/freshteam/rules
export const EMPLOYMENT_KEYWORDS = ["employer", "employment"];
export const PHONE_FIELD_ATTRIBUTES = {
  mobile: {
    id: "applicant_lead_attributes[mobile]",
    name: "applicant[lead_attributes[mobile]]"
  },
  phone: {
    id: "applicant_lead_attributes[phone]",
    name: "applicant[lead_attributes[phone]]"
  }
};
