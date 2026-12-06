var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "createIcimsUploadProgress", () => createIcimsUploadProgress);
var _enums = require("~core/enums");
function createIcimsUploadProgress(rules, hasResume) {
  let fieldRequiredStatus = [],
    seenLabels = new Set,
    addField = field => {
      !field.label
        || seenLabels.has(field.label)
        || (seenLabels.add(field.label),
          fieldRequiredStatus.push({ label: field.label, required: field.required ?? null, type: field.type }))
    };
  for (let rule of rules)
    rule.type === _enums.FIELD_TYPE.SECTION && Array.isArray(rule.children)
      ? rule.children.forEach(addField)
      : addField(rule.type === _enums.FIELD_TYPE.EMPLOYMENT ? { ...rule, label: rule.options?.[0]?.label || rule.label } : rule);
  return addField({ label: "Resume/CV", type: "file" }),
    {
      fieldRequiredStatus: fieldRequiredStatus,
      filledFields: hasResume ? ["Resume/CV"] : [],
      missingFields: [],
      currentField: "Resume/CV"
    }
}
