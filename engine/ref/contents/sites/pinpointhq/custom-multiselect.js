var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPinpointCustomMultiselect",
    () => getPinpointCustomMultiselect
  ),
  parcelHelpers.export(
    exports,
    "getPinpointCustomMultiselectSnapshot",
    () => getPinpointCustomMultiselectSnapshot
  ),
  parcelHelpers.export(
    exports,
    "fillPinpointCustomMultiselect",
    () => fillPinpointCustomMultiselect
  );
var _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay");
let MULTISELECT_COMPONENT_NAME = "Shared::Form::Questions::Multiselect",
  normalizeText = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
function getPinpointCustomMultiselect(input) {
  if (!input?.isConnected) return null;
  for (let script of document.querySelectorAll(`script[data-component-name="${MULTISELECT_COMPONENT_NAME}"]`)) {
    let root = document.getElementById(script.dataset.domId || "");
    if (root?.contains(input))
      try {
        let props = JSON.parse(script.textContent || "");
        if ("string" != typeof props.name
          || !props.name.endsWith("[answer_options_attributes]")
          || "text" !== props.attributeName
          || !Array.isArray(props.options)
          || null != props.maxNumAnswerOptions && (!Number.isInteger(props.maxNumAnswerOptions) || props.maxNumAnswerOptions < 1))
          return null;
        let options = props.options.map(option => ({ label: option.label, value: option.value }));
        if (!options.length
          || options.some(option => "string" != typeof option.label
            || "string" != typeof option.value
            || !normalizeText(option.label)
            || !normalizeText(option.value))
          || new Set(options.map(option => normalizeText(option.label))).size !== options.length
          || new Set(options.map(option => option.value)).size !== options.length)
          return null;
        return {
          root: root,
          input: input,
          options: options,
          name: props.name,
          max: "number" == typeof props.maxNumAnswerOptions ? props.maxNumAnswerOptions : null
        }
      } catch {
        break
      }
  }
  return null
}
function readCommittedValues(multiselect) {
  let{ root: root, options: options, name: fieldName } = multiselect,
    chipLabels = Array.from(root.querySelectorAll(".react-select__multi-value__label")),
    selectedValues = chipLabels.map(chipLabel => options.find(option => normalizeText(option.label) === normalizeText(chipLabel.textContent))?.value);
  if (selectedValues.some(value => undefined === value) || new Set(selectedValues).size !== selectedValues.length) return null;
  let submittedValues = Array
      .from(root.querySelectorAll('input[type="hidden"]'))
      .filter(hiddenInput => hiddenInput.name.startsWith(`${fieldName}[`) && hiddenInput.name.endsWith("[text]"))
      .map(hiddenInput => hiddenInput.value),
    haveSameMembers = (left, right) => left.length === right.length && left.every(item => right.includes(item));
  return haveSameMembers(selectedValues, submittedValues) ? selectedValues : null
}
function getPinpointCustomMultiselectSnapshot(input) {
  let multiselect = getPinpointCustomMultiselect(input);
  if (!multiselect) return "";
  let committedValues = readCommittedValues(multiselect);
  return committedValues
    ? JSON.stringify(committedValues.map(value => multiselect.options.find(option => option.value === value).label))
    : ""
}
async function fillPinpointCustomMultiselect(rule, answers) {
  (0, _cancellation.checkpoint)();
  let multiselect = getPinpointCustomMultiselect(rule.$input);
  if (!multiselect
    || !Array.isArray(answers)
    || !answers.length
    || answers.some(answer => "string" != typeof answer || !normalizeText(answer))) return false;
  let isInteractive = () => multiselect.input.isConnected
      && multiselect.root.contains(multiselect.input)
      && !multiselect.input.readOnly
      && !multiselect.input.matches(":disabled")
      && !multiselect.input.closest('[inert], [aria-disabled="true"]')
      && !multiselect.root.closest('[inert], [aria-disabled="true"]')
      && !multiselect.root.querySelector(".react-select__control--is-disabled"),
    matchesPerAnswer = answers.map(answer => multiselect.options.filter(option => normalizeText(option.label) === normalizeText(answer) || normalizeText(option.value) === normalizeText(answer)));
  if (matchesPerAnswer.some(matches => 1 !== matches.length)) return false;
  let targetValues = new Set(matchesPerAnswer.map(matches => matches[0].value));
  if (targetValues.size !== answers.length
    || null !== multiselect.max && targetValues.size > multiselect.max
    || !isInteractive()
    || null === readCommittedValues(multiselect)
    || (multiselect.input.focus(),
      await (0, _delay.delay)(50),
      (0, _cancellation.checkpoint)(),
      !isInteractive()))
    return false;
  for (let chip of Array.from(multiselect.root.querySelectorAll(".react-select__multi-value"))) {
    let chipText = chip.querySelector(".react-select__multi-value__label")?.textContent,
      chipValue = multiselect.options.find(option => normalizeText(option.label) === normalizeText(chipText))?.value;
    if (!chipValue || targetValues.has(chipValue)) continue;
    let removeButton = chip.querySelector(".react-select__multi-value__remove");
    if (!removeButton
      || !isInteractive()
      || "true" === removeButton.getAttribute("aria-disabled")
      || ((0, _cancellation.checkpoint)(),
        removeButton.click(),
        await (0, _delay.delay)(100),
        readCommittedValues(multiselect)?.includes(chipValue) !== false))
      return false
  }
  for (let targetValue of targetValues) {
    if (!isInteractive()) return false;
    if (readCommittedValues(multiselect)?.includes(targetValue)) continue;
    let control = multiselect.root.querySelector(".react-select__control");
    if (!control
      || (multiselect.input.focus(),
        await (0, _delay.delay)(50),
        (0, _cancellation.checkpoint)(),
        !isInteractive())) return false;
    "true" !== multiselect.input.getAttribute("aria-expanded")
      && (control.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 })),
        control.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0 }))),
      await (0, _delay.delay)(100);
    let listboxId = multiselect.input.getAttribute("aria-controls") || multiselect.input.getAttribute("aria-owns"),
      listbox = listboxId ? document.getElementById(listboxId) : null;
    if (!listbox || !multiselect.root.contains(listbox)) return false;
    let targetOption = multiselect.options.find(option => option.value === targetValue),
      optionElements = Array.from(listbox.querySelectorAll(".react-select__option"))
        .filter(optionElement => normalizeText(optionElement.textContent) === normalizeText(targetOption.label));
    if (1 !== optionElements.length
      || "true" === optionElements[0].getAttribute("aria-disabled")
      || !isInteractive()
      || ((0, _cancellation.checkpoint)(),
        optionElements[0].click(),
        await (0, _delay.delay)(100),
        !readCommittedValues(multiselect)?.includes(targetValue)))
      return false
  }
  multiselect.input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })),
    multiselect.input.blur(),
    await (0, _delay.delay)(100);
  let finalValues = readCommittedValues(multiselect);
  return isInteractive()
    && null !== finalValues
    && finalValues.length === targetValues.size
    && finalValues.every(value => targetValues.has(value))
}
