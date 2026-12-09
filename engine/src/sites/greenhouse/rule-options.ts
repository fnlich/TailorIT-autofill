import { FIELD_TYPE } from "../../constants/core-enums";
import { optionLists } from "./rules-contract";
export function buildGreenhouseEducationOptionDescriptors(fields) {
  return fields.map(field => {
    const descriptor: Record<string, any> = {
      type: field.type,
      label: field.label
    };
    const normalizedLabel = field.label?.toLowerCase().trim();
    const isEmptySchoolSearch = normalizedLabel === "school" && field.type === FIELD_TYPE.SEARCH && Array.isArray(field.options) && field.options.length === 0;
    let options = Array.isArray(field.options) ? [...field.options] : undefined;
    if (!(normalizedLabel !== "degree" || options && options.length !== 0)) options = optionLists.degreeFallbackOptions();
    if (!(normalizedLabel !== "discipline" || options && options.length !== 0)) options = optionLists.disciplineFallbackOptions();
    if (isEmptySchoolSearch) options = [];
    if (options && options.length > 0) descriptor.options = options;
    if (isEmptySchoolSearch) descriptor.options = [];
    return descriptor;
  });
}
