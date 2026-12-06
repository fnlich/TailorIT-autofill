var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "prepareAdpMyJobsEducationRecord",
    () => prepareAdpMyJobsEducationRecord
  );
let EDUCATION_LABEL_ALIASES = { "School/University Name": "School", "Education Level": "Degree" };
function prepareAdpMyJobsEducationRecord(rule, record) {
  if (Object.prototype.hasOwnProperty.call(record, rule.label)) return record;
  let aliasLabel = EDUCATION_LABEL_ALIASES[rule.label];
  return aliasLabel && Object.prototype.hasOwnProperty.call(record, aliasLabel)
    ? { ...record, [rule.label]: record[aliasLabel] }
    : record
}
