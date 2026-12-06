var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "MONTH_NAMES", () => MONTH_NAMES),
  parcelHelpers.export(exports, "APPLY_SUBMIT_BUTTON_XPATH", () => APPLY_SUBMIT_BUTTON_XPATH),
  parcelHelpers.export(exports, "END_DATE_LABEL_ALIASES", () => END_DATE_LABEL_ALIASES),
  parcelHelpers.export(
    exports,
    "EDUCATION_START_DATE_SELECTORS",
    () => EDUCATION_START_DATE_SELECTORS
  ),
  parcelHelpers.export(
    exports,
    "EDUCATION_END_DATE_SELECTORS",
    () => EDUCATION_END_DATE_SELECTORS
  ),
  parcelHelpers.export(
    exports,
    "EDUCATION_PREFERRED_END_DATE_QUERY",
    () => EDUCATION_PREFERRED_END_DATE_QUERY
  ),
  parcelHelpers.export(
    exports,
    "EXPERIENCE_START_DATE_SELECTORS",
    () => EXPERIENCE_START_DATE_SELECTORS
  ),
  parcelHelpers.export(
    exports,
    "EXPERIENCE_END_DATE_SELECTORS",
    () => EXPERIENCE_END_DATE_SELECTORS
  ),
  parcelHelpers.export(
    exports,
    "EXPERIENCE_PREFERRED_END_DATE_QUERY",
    () => EXPERIENCE_PREFERRED_END_DATE_QUERY
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _coverLetter = require("~contents/methods/cover-letter");
let MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"
  ],
  APPLY_SUBMIT_BUTTON_XPATH = './/button[@type="submit" and (@id="submit-id-submit" or @name="submit" or contains(normalize-space(.), "Apply") or contains(@class, "btn-apply"))]',
  END_DATE_LABEL_ALIASES = ["End Date", "ended_at", "End"],
  EDUCATION_START_DATE_SELECTORS = ['input[name="started_at"]', "input.education_started_at", 'input[placeholder*="Start Date"]'],
  EDUCATION_END_DATE_SELECTORS = ['input[name="ended_at"]', "input.education_ended_at", 'input[placeholder*="End Date"]'],
  EDUCATION_PREFERRED_END_DATE_QUERY = ["input.education_ended_at", ...EDUCATION_END_DATE_SELECTORS].join(", "),
  EXPERIENCE_START_DATE_SELECTORS = ['input[name="started_at"]', "input.experience_started_at", 'input[placeholder*="Start Date"]'],
  EXPERIENCE_END_DATE_SELECTORS = ['input[name="ended_at"]', "input.experience_ended_at", 'input[placeholder*="End Date"]'],
  EXPERIENCE_PREFERRED_END_DATE_QUERY = ["input.experience_ended_at", ...EXPERIENCE_END_DATE_SELECTORS].join(", ");
function formatAnswer(answer, coverLetter) {
  return (0, _coverLetter.applyCoverLetterTextToAnswer)(
    answer,
    coverLetter,
    ["Cover Letter", "Add cover letter"]
  )
}
