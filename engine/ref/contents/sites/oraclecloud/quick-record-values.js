var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getOracleQuickRecordValues", () => getOracleQuickRecordValues);
var _enums = require("~core/enums");
function getOracleQuickRecordValues(rule, values) {
  if (rule.type !== _enums.FIELD_TYPE.EMPLOYMENT || !rule.$quickRecordRoot || "boolean" != typeof values.isCurrent)
    return values;
  let children = rule.children || [],
    currentJobFields = children.filter(child => "Current Job" === child.label);
  if (1 !== currentJobFields.length) return values;
  let currentJobField = currentJobFields[0],
    checkbox = currentJobField.$checkboxs?.[0];
  return currentJobField.type === _enums.FIELD_TYPE.CHECKBOX
    && currentJobField.$checkboxs?.length === 1
    && checkbox
    && checkbox === currentJobField.$input
    && "INPUT" === checkbox.tagName
    && "checkbox" === checkbox.type
    && currentJobField.options?.length === 1
    && "string" == typeof currentJobField.options[0]
    && currentJobField.options[0].trim()
    ? { ...values, [currentJobField.label]: [values.isCurrent ? "Yes" : "No"] }
    : values
}
