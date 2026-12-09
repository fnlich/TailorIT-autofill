import { FIELD_TYPE } from "../../constants/core-enums";
export function getOracleQuickRecordValues(rule, values) {
  if (rule.type !== FIELD_TYPE.EMPLOYMENT || !rule.$quickRecordRoot || typeof values.isCurrent !== "boolean") return values;
  const children = rule.children || [];
  const currentJobFields = children.filter(child => child.label === "Current Job");
  if (currentJobFields.length !== 1) return values;
  const currentJobField = currentJobFields[0];
  const checkbox = currentJobField.$checkboxs?.[0];
  return currentJobField.type === FIELD_TYPE.CHECKBOX && currentJobField.$checkboxs?.length === 1 && checkbox && checkbox === currentJobField.$input && checkbox.tagName === "INPUT" && checkbox.type === "checkbox" && currentJobField.options?.length === 1 && typeof currentJobField.options[0] === "string" && currentJobField.options[0].trim() ? {
    ...values,
    [currentJobField.label]: [values.isCurrent ? "Yes" : "No"]
  } : values;
}
