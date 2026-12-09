export { readExplicitSsn } from "../../fill/shared/explicit-ssn";
export function fillExplicitSsn(root, ssn) {
  if (!ssn || !/^\d{9}$/.test(ssn)) return false;
  const inputGroups = ["SSN", "SSNConfirm"].map(fieldId => Array.from(root.querySelectorAll(`input[id="${fieldId}"]`)).filter(input => input.getClientRects().length > 0 && getComputedStyle(input).visibility !== "hidden" && !input.disabled && !input.readOnly));
  if (inputGroups.some(group => group.length !== 1)) return false;
  const ssnInputs = inputGroups.map(group => group[0]);
  if (ssnInputs.some(input => input.value && input.value.replace(/-/g, "") !== ssn)) return false;
  for (const input of ssnInputs) if (!input.value) {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(input, ssn);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("blur"));
  }
  return ssnInputs.every(input => input.value.replace(/-/g, "") === ssn);
}
export function normalizeExistingDob(root) {
  const dobInput = root.querySelector('input#DOB[placeholder="mm/dd/yyyy"]');
  const isoMatch = dobInput?.value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dobInput || !isoMatch || dobInput.disabled || dobInput.readOnly) return;
  const [, year, month, day] = isoMatch;
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  if (Number.isFinite(date.getTime()) && date.getUTCFullYear() === Number(year) && date.getUTCMonth() + 1 === Number(month) && date.getUTCDate() === Number(day)) {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(dobInput), "value")?.set?.call(dobInput, `${month}/${day}/${year}`);
    dobInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    dobInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    dobInput.dispatchEvent(new Event("blur"));
  }
}
