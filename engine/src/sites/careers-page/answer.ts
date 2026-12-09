import { applyCoverLetterTextToAnswer } from "../../fill/methods/cover-letter";
import { APPLY_SUBMIT_BUTTON_XPATH, END_DATE_LABEL_ALIASES, EDUCATION_START_DATE_SELECTORS, EDUCATION_END_DATE_SELECTORS, EDUCATION_PREFERRED_END_DATE_QUERY, EXPERIENCE_START_DATE_SELECTORS, EXPERIENCE_END_DATE_SELECTORS, EXPERIENCE_PREFERRED_END_DATE_QUERY } from "../../constants/sites/careers-page";
import { MONTH_NAMES } from "../../constants/sites/shared";
export { MONTH_NAMES };
export { APPLY_SUBMIT_BUTTON_XPATH };
export { END_DATE_LABEL_ALIASES };
export { EDUCATION_START_DATE_SELECTORS };
export { EDUCATION_END_DATE_SELECTORS };
export { EDUCATION_PREFERRED_END_DATE_QUERY };
export { EXPERIENCE_START_DATE_SELECTORS };
export { EXPERIENCE_END_DATE_SELECTORS };
export { EXPERIENCE_PREFERRED_END_DATE_QUERY };
export function formatAnswer(answer, coverLetter?) {
  return applyCoverLetterTextToAnswer(answer, coverLetter, ["Cover Letter", "Add cover letter"]);
}
