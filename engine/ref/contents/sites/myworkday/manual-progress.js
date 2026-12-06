var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasCommittedWorkdaySelfIdentifyValue",
    () => hasCommittedWorkdaySelfIdentifyValue
  ),
  parcelHelpers.export(
    exports,
    "hasCommittedWorkdayDateValue",
    () => hasCommittedWorkdayDateValue
  );
var _dateParts = require("./date-parts"),
  _rules = require("./rules"),
  _booleanCheckbox = require("./boolean-checkbox");
function hasCommittedWorkdaySelfIdentifyValue(rule) {
  let committedBooleanValue = (0, _booleanCheckbox.hasCommittedWorkdayBooleanValue)(rule);
  if (undefined !== committedBooleanValue) return committedBooleanValue;
  if (!(0, _rules.isWorkdaySelfIdentifyLabel)(rule.label)) return;
  let checkboxes = rule.$checkboxs ?? [],
    disabilityCheckboxes = checkboxes.filter(checkbox => checkbox instanceof HTMLInputElement
      && "checkbox" === checkbox.type
      && (checkbox.id.includes("disabilityStatus") || checkbox.name.includes("disabilityStatus")));
  if (disabilityCheckboxes.length) return disabilityCheckboxes.some(disabilityCheckbox => disabilityCheckbox.isConnected && (0, _rules.isWorkdaySelfIdentifyInputSelected)(disabilityCheckbox))
}
function hasCommittedWorkdayDateValue(rule) {
  let dateInput = rule.$input;
  if (!dateInput?.isConnected || "true" === dateInput.getAttribute("aria-invalid")) return false;
  let sectionInputs = ["Month", "Day", "Year"].map(sectionName => dateInput.querySelector(`[data-automation-id="dateSection${sectionName}-input"]`)),
    [monthInput, dayInput, yearInput] = sectionInputs;
  if (!yearInput || dayInput && !monthInput) return false;
  for (let sectionInput of sectionInputs)
    if (sectionInput
      && (!sectionInput.isConnected
        || !/^\d+$/.test(sectionInput.value.trim())
        || "true" === sectionInput.getAttribute("aria-invalid")
        || !sectionInput.checkValidity()))
      return false;
  let yearValue = yearInput.value.trim();
  if (!/^\d{4}$/.test(yearValue) || 1 > Number(yearValue)) return false;
  let dateValue = [yearValue, monthInput?.value.trim(), dayInput?.value.trim()].filter(part => undefined !== part)
    .join("-");
  return !!(0, _dateParts.getWorkdayDatePartsForField)(dateInput, dateValue).year
}
