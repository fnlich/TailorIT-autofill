var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildGreenhouseEducationOptionDescriptors",
    () => buildGreenhouseEducationOptionDescriptors
  );
var _enums = require("~core/enums"),
  _rulesContract = require("./rules-contract");
function buildGreenhouseEducationOptionDescriptors(fields) {
  return fields.map(field => {
    let descriptor = { type: field.type, label: field.label },
      normalizedLabel = field.label?.toLowerCase().trim(),
      isEmptySchoolSearch = "school" === normalizedLabel
        && field.type === _enums.FIELD_TYPE.SEARCH
        && Array.isArray(field.options)
        && 0 === field.options.length,
      options = Array.isArray(field.options) ? [...field.options] : undefined;
    return "degree" !== normalizedLabel
      || options && 0 !== options.length
      || (options = (0, _rulesContract.optionLists).degreeFallbackOptions()),
      "discipline" !== normalizedLabel
        || options && 0 !== options.length
        || (options = (0, _rulesContract.optionLists).disciplineFallbackOptions()),
      isEmptySchoolSearch && (options = []),
      options && options.length > 0 && (descriptor.options = options),
      isEmptySchoolSearch && (descriptor.options = []),
      descriptor
  })
}
