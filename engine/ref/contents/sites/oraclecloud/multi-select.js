var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isOracleMultiSelectInput(input) {
  return input?.classList?.contains("cx-multi-select-input") === true
    || String(input?.className ?? "").split(/\s+/).includes("cx-multi-select-input")
}
function getOracleMultiSelectContainer(input) {
  let multiSelectContainer = input.closest?.(".cx-multi-select-container");
  if (!multiSelectContainer) return null;
  let parentContainer = multiSelectContainer.parentElement,
    multiSelectInputs = parentContainer?.querySelectorAll("input.cx-multi-select-input");
  return multiSelectInputs?.length === 1 && multiSelectInputs[0] === input ? parentContainer : multiSelectContainer
}
function getOracleMultiSelectValues(input) {
  if (!isOracleMultiSelectInput(input) || false === input.isConnected) return [];
  let container = getOracleMultiSelectContainer(input);
  return Array
    .from(container?.querySelectorAll(".cx-multi-select-pill__value-text") ?? [])
    .map(pillText => (pillText.textContent ?? "").trim().replace(/\s+/g, " "))
    .filter(Boolean)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isOracleMultiSelectInput", () => isOracleMultiSelectInput),
  parcelHelpers.export(
    exports,
    "getOracleMultiSelectContainer",
    () => getOracleMultiSelectContainer
  ),
  parcelHelpers.export(exports, "getOracleMultiSelectValues", () => getOracleMultiSelectValues)
