import { FIELD_TYPE } from "../../constants/core-enums";
export function buildGreenhouseCustomRules(fields) {
  return fields.filter(candidateField => candidateField.kind !== "file").map(field => {
    const type = field.kind === "select" ? FIELD_TYPE.SELECT : field.kind === "radio" ? FIELD_TYPE.RADIO : field.kind === "checkbox" ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT;
    const rule = {
      type,
      label: field.label,
      required: field.required,
      $input: field.kind === "radio" ? field.inputs : field.input,
      $label: field.input.labels?.[0] || field.input,
      $checkboxs: field.kind === "checkbox" ? field.inputs : undefined,
      options: field.options.map(option => option.label)
    };
    Object.defineProperty(rule, "greenhouseCustomField", {
      value: field
    });
    return rule;
  });
}
