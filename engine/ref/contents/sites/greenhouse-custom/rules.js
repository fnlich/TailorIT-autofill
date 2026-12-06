var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildGreenhouseCustomRules", () => buildGreenhouseCustomRules);
var _enums = require("~core/enums");
function buildGreenhouseCustomRules(fields) {
  return fields.filter(candidateField => "file" !== candidateField.kind)
    .map(field => {
      let type = "select" === field.kind
          ? _enums.FIELD_TYPE.SELECT
          : "radio" === field.kind
            ? _enums.FIELD_TYPE.RADIO
            : "checkbox" === field.kind ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT,
        rule = {
          type: type,
          label: field.label,
          required: field.required,
          $input: "radio" === field.kind ? field.inputs : field.input,
          $label: field.input.labels?.[0] || field.input,
          $checkboxs: "checkbox" === field.kind ? field.inputs : undefined,
          options: field.options.map(option => option.label)
        };
      return Object.defineProperty(rule, "greenhouseCustomField", { value: field }),
        rule
    })
}
