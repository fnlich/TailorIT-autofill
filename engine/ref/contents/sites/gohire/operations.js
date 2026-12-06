var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputField", () => fillInputField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _filler = require("~contents/shared/filler"),
  _delay = require("~utils/delay");
async function fillInputField(rule, value) {
  let input = rule.$input;
  input
    && value
    && (input.focus(),
      input.value = value,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(50),
      input.blur())
}
async function fillSelectField(rule, values) {
  let select = rule.$input;
  if (!Array.isArray(values) || !values.length || values.some(value => "string" != typeof value || !value.trim())) return false;
  let uniqueValues = [...new Set(values.map(value => value.trim()))],
    isSelectEnabled = () => select?.isConnected && !select.disabled && !select.matches(":disabled");
  if (!isSelectEnabled() || !uniqueValues.length || !select.multiple && 1 !== uniqueValues.length) return false;
  let targetOptions = new Set;
  for (let targetValue of uniqueValues) {
    let lowerValue = targetValue.toLowerCase(),
      matchedOptions = Array.from(select.options)
        .filter(option => option.textContent?.replace(/\s+/g, " ").trim().toLowerCase() === lowerValue
          || option.value.toLowerCase() === lowerValue);
    if (1 !== matchedOptions.length) return false;
    targetOptions.add(matchedOptions[0])
  }
  let isOptionSelectable = option => false !== option.isConnected && !option.disabled && !option.closest("optgroup")?.disabled;
  if ([...targetOptions].some(option => !isOptionSelectable(option))
    || select.multiple
      && Array.from(select.options)
        .some(option => option.selected !== targetOptions.has(option) && !isOptionSelectable(option))
    || (select.focus(),
      !isSelectEnabled() || [...targetOptions].some(option => !isOptionSelectable(option))))
    return false;
  if (select.multiple) for (let option of Array.from(select.options)) option.selected = targetOptions.has(option);
  else select.value = [...targetOptions][0].value;
  select.dispatchEvent(new Event("input", { bubbles: true })),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    select.blur(),
    await (0, _delay.delay)(100);
  let selectedOptions = Array.from(select.selectedOptions);
  return !!(isSelectEnabled()
    && [...targetOptions].every(isOptionSelectable)
    && selectedOptions.length === targetOptions.size
    && selectedOptions.every(option => targetOptions.has(option))
    && select.checkValidity())
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = null;
  for (let attempt = 0; attempt < 50
    && !(fileInput = document.querySelector('input#attach[type="file"]')
      || document.querySelector('input[type="file"][name*="resume" i], input[type="file"][name*="cv" i]')
      || document.querySelector('input[type="file"]')); attempt++)
    await (0, _delay.delay)(100);
  if (!fileInput) throw new _filler.FillError("(GoHire) Resume file input not found");
  await (0, _dom.uploadFiles)(
    fileInput,
    await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV",
    true
  )
}
