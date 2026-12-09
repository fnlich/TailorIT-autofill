import { FIELD_TYPE } from "../../constants/core-enums";
export function createIcimsUploadProgress(rules, hasResume) {
  const fieldRequiredStatus = [];
  const seenLabels = new Set();
  const addField = field => {
    if (!(!field.label || seenLabels.has(field.label))) {
      seenLabels.add(field.label);
      fieldRequiredStatus.push({
        label: field.label,
        required: field.required ?? null,
        type: field.type
      });
    }
  };
  for (const rule of rules) if (rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children)) rule.children.forEach(addField);else addField(rule.type === FIELD_TYPE.EMPLOYMENT ? {
    ...rule,
    label: rule.options?.[0]?.label || rule.label
  } : rule);
  addField({
    label: "Resume/CV",
    type: "file"
  });
  return {
    fieldRequiredStatus,
    filledFields: hasResume ? ["Resume/CV"] : [],
    missingFields: [],
    currentField: "Resume/CV"
  };
}
