var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillGreenhouseCustomField", () => fillGreenhouseCustomField),
  parcelHelpers.export(
    exports,
    "getGreenhouseCustomSnapshot",
    () => getGreenhouseCustomSnapshot
  );
var _greenhouseCustom = require("~core/greenhouse-custom"),
  _delay = require("~utils/delay");
let normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
function toAnswerValues(answer) {
  let values = Array.isArray(answer) ? answer : [answer];
  return values.some(value => !["string", "number", "boolean"].includes(typeof value))
    ? []
    : [...new Set(values.map(String).map(text => text.trim()).filter(Boolean))]
}
function isFieldEditable(field) {
  return (0, _greenhouseCustom.isGreenhouseCustomFieldCurrent)(field)
    && field.inputs.every(input => !input.matches(":disabled, [readonly], [aria-disabled=true], [aria-readonly=true]")
      && !input.closest("[inert], [aria-disabled=true]"))
}
let isFieldValid = field => field.inputs.every(input => "true" !== input.getAttribute("aria-invalid") && input.checkValidity());
async function fillGreenhouseCustomField(field, answer) {
  let values = toAnswerValues(answer);
  if (!values.length || !isFieldEditable(field)) return false;
  if ("text" === field.kind || "textarea" === field.kind) {
    if (1 !== values.length) return false;
    let input = field.input, probeInput = input.cloneNode(false);
    if (probeInput.value = values[0],
      probeInput.value !== values[0] || !probeInput.checkValidity() || (input.focus(), !isFieldEditable(field))) return false;
    let prototype = "TEXTAREA" === input.tagName ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    return !!valueSetter
      && (valueSetter.call(input, values[0]),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        !!isFieldEditable(field)
          && (input.dispatchEvent(new Event("change", { bubbles: true })),
            input.blur(),
            await (0, _delay.delay)(100),
            isFieldEditable(field) && input.value === values[0] && isFieldValid(field)))
  }
  if ("file" === field.kind) return false;
  let selectedOptions = new Set;
  for (let value of values) {
    let matchingOptions = field.options.filter(option => normalizeText(option.label) === normalizeText(value) || option.value === value);
    if (1 !== matchingOptions.length) return false;
    selectedOptions.add(matchingOptions[0])
  }
  if (("radio" === field.kind || "select" === field.kind && !field.input.multiple) && 1 !== selectedOptions.size
    || (field.input.focus(), !isFieldEditable(field)))
    return false;
  if ("select" === field.kind) {
    let select = field.input;
    for (let optionElement of Array.from(select.options))
      optionElement.selected = field.options.some(fieldOption => selectedOptions.has(fieldOption) && fieldOption.value === optionElement.value);
    select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true }))
  } else
    for (let choice of field.options) {
      let choiceInput = choice.input;
      if (choiceInput.checked !== selectedOptions.has(choice) && (choiceInput.click(), !isFieldEditable(field))) return false
    }
  if (field.input.blur(),
    await (0, _delay.delay)(100),
    !isFieldEditable(field) || !isFieldValid(field)) return false;
  if ("select" === field.kind) {
    let selectedElements = Array.from(field.input.selectedOptions);
    return selectedElements.length === selectedOptions.size
      && selectedElements.every(selectedElement => field.options.some(selectedOption => selectedOptions.has(selectedOption) && selectedOption.value === selectedElement.value))
  }
  return field.options.every(checkableOption => checkableOption.input.checked === selectedOptions.has(checkableOption))
}
function getGreenhouseCustomSnapshot(fields) {
  let snapshot = {};
  for (let field of fields)
    (0, _greenhouseCustom.isGreenhouseCustomFieldCurrent)(field)
      && ("file" === field.kind
        ? snapshot[field.label] = Array.from(field.input.files || []).map(file => file.name)
        : "select" === field.kind
          ? snapshot[field.label] = Array
            .from(field.input.selectedOptions)
            .filter(optionElement => optionElement.value)
            .map(selectedElement => selectedElement.textContent?.trim() || "")
          : "radio" === field.kind || "checkbox" === field.kind
            ? snapshot[field.label] = field.options.filter(option => option.input.checked).map(checkedOption => checkedOption.label)
            : snapshot[field.label] = field.input.value);
  return snapshot
}
