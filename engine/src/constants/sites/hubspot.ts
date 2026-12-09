// Constant values of sites/hubspot: each defined here once and imported where it is used.
// sites/hubspot/operations
export const UPLOAD_SLOTS = {
  resume: {
    slotSelector: ".hs-field__resume",
    inputSelector: 'input#resume[name="resume"][type="file"]',
    fieldLabel: "Resume/CV",
    required: true
  },
  coverLetter: {
    slotSelector: ".hs-field__cover_letter",
    inputSelector: 'input#cover_letter[name="cover_letter"][type="file"]',
    fieldLabel: "Cover Letter",
    required: true
  }
};
// sites/hubspot/rules
export const FIELD_SELECTOR = ".hs-form-field";
