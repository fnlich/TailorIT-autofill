import { delay } from "../../utils/delay";
function isCheckboxEnabled(element) {
  return !!element?.isConnected && !element.matches(":disabled") && !("readOnly" in element && element.readOnly) && element.getAttribute("aria-disabled") !== "true" && (element.tagName === "INPUT" || !element.closest("fieldset:disabled"));
}
function isCheckboxChecked(checkbox) {
  return "checked" in checkbox ? !!checkbox.checked : !!checkbox.querySelector(".gh-widget-checkbox-checked");
}
export async function fillCheckboxField(rule, values) {
  const targetOption = values?.[0]?.replace(/\s+/g, " ").trim().toLowerCase();
  if (!targetOption) return false;
  const matchedOptions = rule.options.map((option, index) => ({
    option,
    index
  })).filter(({
    option
  }) => option.toLowerCase() === targetOption);
  if (matchedOptions.length !== 1) return false;
  const checkboxes = rule.$checkboxs;
  const targetCheckbox = checkboxes?.[matchedOptions[0].index];
  if (!targetCheckbox || checkboxes.some(checkbox => !isCheckboxEnabled(checkbox))) return false;
  for (const checkbox of checkboxes) {
    const shouldBeChecked = checkbox === targetCheckbox;
    if (isCheckboxChecked(checkbox) !== shouldBeChecked) {
      checkbox.click();
      await delay(100);
    }
  }
  return checkboxes.every(checkbox => isCheckboxEnabled(checkbox) && isCheckboxChecked(checkbox) === (checkbox === targetCheckbox));
}
