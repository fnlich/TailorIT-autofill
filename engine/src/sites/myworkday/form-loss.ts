import { WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE } from "../../constants/sites/myworkday";
export { WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE };
export function isWorkdayNoFormFieldsError(error) {
  return error instanceof Error && error.message === WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE;
}
