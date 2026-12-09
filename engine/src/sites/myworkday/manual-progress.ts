import { getWorkdayDatePartsForField } from "./date-parts";
import { isWorkdaySelfIdentifyLabel, isWorkdaySelfIdentifyInputSelected } from "./rules";
import { hasCommittedWorkdayBooleanValue } from "./boolean-checkbox";
export function hasCommittedWorkdaySelfIdentifyValue(rule) {
  const committedBooleanValue = hasCommittedWorkdayBooleanValue(rule);
  if (committedBooleanValue !== undefined) return committedBooleanValue;
  if (!isWorkdaySelfIdentifyLabel(rule.label)) return;
  const checkboxes = rule.$checkboxs ?? [];
  const disabilityCheckboxes = checkboxes.filter(checkbox => checkbox instanceof HTMLInputElement && checkbox.type === "checkbox" && (checkbox.id.includes("disabilityStatus") || checkbox.name.includes("disabilityStatus")));
  if (disabilityCheckboxes.length) return disabilityCheckboxes.some(disabilityCheckbox => disabilityCheckbox.isConnected && isWorkdaySelfIdentifyInputSelected(disabilityCheckbox));
}
export function hasCommittedWorkdayDateValue(rule) {
  const dateInput = rule.$input;
  if (!dateInput?.isConnected || dateInput.getAttribute("aria-invalid") === "true") return false;
  const sectionInputs = ["Month", "Day", "Year"].map(sectionName => dateInput.querySelector(`[data-automation-id="dateSection${sectionName}-input"]`));
  const [monthInput, dayInput, yearInput] = sectionInputs;
  if (!yearInput || dayInput && !monthInput) return false;
  for (const sectionInput of sectionInputs) if (sectionInput && (!sectionInput.isConnected || !/^\d+$/.test(sectionInput.value.trim()) || sectionInput.getAttribute("aria-invalid") === "true" || !sectionInput.checkValidity())) return false;
  const yearValue = yearInput.value.trim();
  if (!/^\d{4}$/.test(yearValue) || Number(yearValue) < 1) return false;
  const dateValue = [yearValue, monthInput?.value.trim(), dayInput?.value.trim()].filter(part => part !== undefined).join("-");
  return !!getWorkdayDatePartsForField(dateInput, dateValue).year;
}
