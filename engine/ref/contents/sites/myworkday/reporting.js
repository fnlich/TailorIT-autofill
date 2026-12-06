var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldReportWorkdayPreferredNameField",
    () => shouldReportWorkdayPreferredNameField
  ),
  parcelHelpers.export(
    exports,
    "filterWorkdayReportingSnapshot",
    () => filterWorkdayReportingSnapshot
  );
var _fieldLabel = require("~utils/fieldLabel");
function shouldReportWorkdayPreferredNameField(fieldLabel) {
  return "i have a preferred name" !== (0, _fieldLabel.normalizeFieldLabel)(fieldLabel).replace(/[:\uff1a]\s*$/, "").trim()  // \uff1a = full-width :
}
function filterWorkdayReportingSnapshot(snapshot) {
  return Object.fromEntries(Object.entries(snapshot).filter(([fieldLabel]) => shouldReportWorkdayPreferredNameField(fieldLabel)))
}
