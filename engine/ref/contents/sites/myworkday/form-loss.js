var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE",
    () => WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE
  ),
  parcelHelpers.export(exports, "isWorkdayNoFormFieldsError", () => isWorkdayNoFormFieldsError);
let WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE = "No form fields found";
function isWorkdayNoFormFieldsError(error) {
  return error instanceof Error && error.message === WORKDAY_NO_FORM_FIELDS_ERROR_MESSAGE
}
