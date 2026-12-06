var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAshbyGeoLocationRule", () => isAshbyGeoLocationRule),
  parcelHelpers.export(exports, "getAshbyGeoLocationTypes", () => getAshbyGeoLocationTypes),
  parcelHelpers.export(
    exports,
    "buildAshbyLocationOperation",
    () => buildAshbyLocationOperation
  ),
  parcelHelpers.export(
    exports,
    "getAshbyResolvedLocationValue",
    () => getAshbyResolvedLocationValue
  );
var _rulesContract = require("~contents/sites/ashby/rules-contract"),
  _enums = require("~core/enums");
function isAshbyGeoLocationRule(rule) {
  return rule.type === _enums.FIELD_TYPE.ASHBY_SEARCH
    && (!!rule.$input.closest((0, _rulesContract.locationResolve).systemFieldPathCss())
      || "location" === rule.$input.getAttribute("data-ti-ashby-field-type"))
}
function getAshbyGeoLocationTypes(rule) {
  let defaultLocationTypes = (0, _rulesContract.locationResolve).locationTypes(),
    locationTypesAttr = rule.$input.getAttribute("data-ti-ashby-location-types");
  if (!locationTypesAttr) return [...defaultLocationTypes];
  try {
    let parsedTypes = JSON.parse(locationTypesAttr);
    if (!Array.isArray(parsedTypes)) return [...defaultLocationTypes];
    let allowedTypes = new Set(defaultLocationTypes),
      validTypes = parsedTypes.filter(locationType => "string" == typeof locationType && allowedTypes.has(locationType));
    return validTypes.length > 0 ? validTypes : [...defaultLocationTypes]
  } catch {
    return [...defaultLocationTypes]
  }
}
function buildAshbyLocationOperation({
  currentUrl: currentUrl,
  originalAnswer: originalAnswer,
  locationTypes: locationTypes = (0, _rulesContract.locationResolve).locationTypes()
}) {
  let operationName = (0, _rulesContract.locationResolve).operationName(),
    endpointUrl = new URL((0, _rulesContract.locationResolve).endpointPath(), currentUrl);
  return endpointUrl.searchParams.set((0, _rulesContract.locationResolve).opParam(), operationName),
    {
      field_type: "location",
      question: (0, _rulesContract.locationResolve).question(),
      description: (0, _rulesContract.locationResolve).description(),
      original_answer: originalAnswer,
      search_request_schema: {
        url: endpointUrl.toString(),
        allowed_methods: ["GET"],
        headers: { accept: "application/json", referer: currentUrl },
        params: [
          {
            name: "operationName",
            location: "query",
            description: (0, _rulesContract.locationResolve).operationNameParamDesc(),
            default_value: operationName,
            isMetaParam: true
          },
          {
            name: "variables",
            location: "query",
            description: (0, _rulesContract.locationResolve).variablesParamDesc(JSON.stringify(locationTypes)),
            default_value: JSON.stringify({ text: "", locationTypes: locationTypes }),
            isSearchParam: true
          },
          {
            name: "query",
            location: "query",
            description: (0, _rulesContract.locationResolve).queryParamDesc(),
            default_value: (0, _rulesContract.locationResolve).query(),
            isMetaParam: true
          }
        ]
      }
    }
}
function getAshbyResolvedLocationValue(response) {
  if (response?.result?.action !== "SELECT_OPTIONS"
    || !Array.isArray(response.result.selected_values)
    || 1 !== response.result.selected_values.length)
    return "";
  let selectedValue = response.result.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
