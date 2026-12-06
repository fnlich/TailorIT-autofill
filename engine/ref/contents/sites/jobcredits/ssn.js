var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readExplicitSsn", () => _explicitSsn.readExplicitSsn),
  parcelHelpers.export(exports, "fillExplicitSsn", () => fillExplicitSsn),
  parcelHelpers.export(exports, "normalizeExistingDob", () => normalizeExistingDob);
var _explicitSsn = require("~contents/shared/explicit-ssn");
function fillExplicitSsn(root, ssn) {
  if (!ssn || !/^\d{9}$/.test(ssn)) return false;
  let inputGroups = ["SSN", "SSNConfirm"].map(fieldId => Array.from(root.querySelectorAll(`input[id="${fieldId}"]`))
    .filter(input => input.getClientRects().length > 0
      && "hidden" !== getComputedStyle(input).visibility
      && !input.disabled
      && !input.readOnly));
  if (inputGroups.some(group => 1 !== group.length)) return false;
  let ssnInputs = inputGroups.map(group => group[0]);
  if (ssnInputs.some(input => input.value && input.value.replace(/-/g, "") !== ssn)) return false;
  for (let input of ssnInputs)
    input.value
      || (Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(
        input,
        ssn
      ),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        input.dispatchEvent(new Event("blur")));
  return ssnInputs.every(input => input.value.replace(/-/g, "") === ssn)
}
function normalizeExistingDob(root) {
  let dobInput = root.querySelector('input#DOB[placeholder="mm/dd/yyyy"]'),
    isoMatch = dobInput?.value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dobInput || !isoMatch || dobInput.disabled || dobInput.readOnly) return;
  let[, year, month, day] = isoMatch,
    date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  Number.isFinite(date.getTime())
    && date.getUTCFullYear() === Number(year)
    && date.getUTCMonth() + 1 === Number(month)
    && date.getUTCDate() === Number(day)
    && (Object.getOwnPropertyDescriptor(Object.getPrototypeOf(dobInput), "value")?.set?.call(
      dobInput,
      `${month}/${day}/${year}`
    ),
      dobInput.dispatchEvent(new Event("input", { bubbles: true })),
      dobInput.dispatchEvent(new Event("change", { bubbles: true })),
      dobInput.dispatchEvent(new Event("blur")))
}
