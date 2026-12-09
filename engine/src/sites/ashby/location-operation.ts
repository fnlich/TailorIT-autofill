import { locationResolve } from "./rules-contract";
import { FIELD_TYPE } from "../../constants/core-enums";
export function isAshbyGeoLocationRule(rule) {
  return rule.type === FIELD_TYPE.ASHBY_SEARCH && (!!rule.$input.closest(locationResolve.systemFieldPathCss()) || rule.$input.getAttribute("data-ti-ashby-field-type") === "location");
}
export function getAshbyGeoLocationTypes(rule) {
  const defaultLocationTypes = locationResolve.locationTypes();
  const locationTypesAttr = rule.$input.getAttribute("data-ti-ashby-location-types");
  if (!locationTypesAttr) return [...defaultLocationTypes];
  try {
    const parsedTypes = JSON.parse(locationTypesAttr);
    if (!Array.isArray(parsedTypes)) return [...defaultLocationTypes];
    const allowedTypes = new Set(defaultLocationTypes);
    const validTypes = parsedTypes.filter(locationType => typeof locationType === "string" && allowedTypes.has(locationType));
    return validTypes.length > 0 ? validTypes : [...defaultLocationTypes];
  } catch {
    return [...defaultLocationTypes];
  }
}
export function buildAshbyLocationOperation({
  currentUrl,
  originalAnswer,
  locationTypes = locationResolve.locationTypes()
}) {
  const operationName = locationResolve.operationName();
  const endpointUrl = new URL(locationResolve.endpointPath(), currentUrl);
  endpointUrl.searchParams.set(locationResolve.opParam(), operationName);
  return {
    field_type: "location",
    question: locationResolve.question(),
    description: locationResolve.description(),
    original_answer: originalAnswer,
    search_request_schema: {
      url: endpointUrl.toString(),
      allowed_methods: ["GET"],
      headers: {
        accept: "application/json",
        referer: currentUrl
      },
      params: [{
        name: "operationName",
        location: "query",
        description: locationResolve.operationNameParamDesc(),
        default_value: operationName,
        isMetaParam: true
      }, {
        name: "variables",
        location: "query",
        description: locationResolve.variablesParamDesc(JSON.stringify(locationTypes)),
        default_value: JSON.stringify({
          text: "",
          locationTypes
        }),
        isSearchParam: true
      }, {
        name: "query",
        location: "query",
        description: locationResolve.queryParamDesc(),
        default_value: locationResolve.query(),
        isMetaParam: true
      }]
    }
  };
}
export function getAshbyResolvedLocationValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS" || !Array.isArray(response.result.selected_values) || response.result.selected_values.length !== 1) return "";
  const selectedValue = response.result.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}
