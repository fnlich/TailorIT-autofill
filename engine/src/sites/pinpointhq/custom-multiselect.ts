import { checkpoint } from "../../fill/methods/cancellation";
import { delay } from "../../utils/delay";
import { MULTISELECT_COMPONENT_NAME } from "../../constants/sites/pinpointhq";
const normalizeText = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export function getPinpointCustomMultiselect(input) {
  if (!input?.isConnected) return null;
  for (const script of document.querySelectorAll<HTMLScriptElement>(`script[data-component-name="${MULTISELECT_COMPONENT_NAME}"]`)) {
    const root = document.getElementById(script.dataset.domId || "");
    if (root?.contains(input)) try {
      const props = JSON.parse(script.textContent || "");
      if (typeof props.name !== "string" || !props.name.endsWith("[answer_options_attributes]") || props.attributeName !== "text" || !Array.isArray(props.options) || props.maxNumAnswerOptions != null && (!Number.isInteger(props.maxNumAnswerOptions) || props.maxNumAnswerOptions < 1)) return null;
      const options = props.options.map(option => ({
        label: option.label,
        value: option.value
      }));
      if (!options.length || options.some(option => typeof option.label !== "string" || typeof option.value !== "string" || !normalizeText(option.label) || !normalizeText(option.value)) || new Set(options.map(option => normalizeText(option.label))).size !== options.length || new Set(options.map(option => option.value)).size !== options.length) return null;
      return {
        root,
        input,
        options,
        name: props.name,
        max: typeof props.maxNumAnswerOptions === "number" ? props.maxNumAnswerOptions : null
      };
    } catch {
      break;
    }
  }
  return null;
}
function readCommittedValues(multiselect) {
  const {
    root,
    options,
    name: fieldName
  } = multiselect;
  const chipLabels = Array.from(root.querySelectorAll(".react-select__multi-value__label"));
  const selectedValues = chipLabels.map(chipLabel => options.find(option => normalizeText(option.label) === normalizeText(chipLabel.textContent))?.value);
  if (selectedValues.some(value => value === undefined) || new Set(selectedValues).size !== selectedValues.length) return null;
  const submittedValues = Array.from(root.querySelectorAll('input[type="hidden"]')).filter(hiddenInput => hiddenInput.name.startsWith(`${fieldName}[`) && hiddenInput.name.endsWith("[text]")).map(hiddenInput => hiddenInput.value);
  const haveSameMembers = (left, right) => left.length === right.length && left.every(item => right.includes(item));
  return haveSameMembers(selectedValues, submittedValues) ? selectedValues : null;
}
export function getPinpointCustomMultiselectSnapshot(input) {
  const multiselect = getPinpointCustomMultiselect(input);
  if (!multiselect) return "";
  const committedValues = readCommittedValues(multiselect);
  return committedValues ? JSON.stringify(committedValues.map(value => multiselect.options.find(option => option.value === value).label)) : "";
}
export async function fillPinpointCustomMultiselect(rule, answers) {
  checkpoint();
  const multiselect = getPinpointCustomMultiselect(rule.$input);
  if (!multiselect || !Array.isArray(answers) || !answers.length || answers.some(answer => typeof answer !== "string" || !normalizeText(answer))) return false;
  const isInteractive = () => multiselect.input.isConnected && multiselect.root.contains(multiselect.input) && !multiselect.input.readOnly && !multiselect.input.matches(":disabled") && !multiselect.input.closest('[inert], [aria-disabled="true"]') && !multiselect.root.closest('[inert], [aria-disabled="true"]') && !multiselect.root.querySelector(".react-select__control--is-disabled");
  const matchesPerAnswer = answers.map(answer => multiselect.options.filter(option => normalizeText(option.label) === normalizeText(answer) || normalizeText(option.value) === normalizeText(answer)));
  if (matchesPerAnswer.some(matches => matches.length !== 1)) return false;
  const targetValues = new Set(matchesPerAnswer.map(matches => matches[0].value));
  if (targetValues.size !== answers.length || multiselect.max !== null && targetValues.size > multiselect.max || !isInteractive() || readCommittedValues(multiselect) === null || (multiselect.input.focus(), await delay(50), checkpoint(), !isInteractive())) return false;
  for (const chip of Array.from(multiselect.root.querySelectorAll(".react-select__multi-value"))) {
    const chipText = chip.querySelector(".react-select__multi-value__label")?.textContent;
    const chipValue = multiselect.options.find(option => normalizeText(option.label) === normalizeText(chipText))?.value;
    if (!chipValue || targetValues.has(chipValue)) continue;
    const removeButton = chip.querySelector<HTMLButtonElement>(".react-select__multi-value__remove");
    if (!removeButton || !isInteractive() || removeButton.getAttribute("aria-disabled") === "true" || (checkpoint(), removeButton.click(), await delay(100), readCommittedValues(multiselect)?.includes(chipValue) !== false)) return false;
  }
  for (const targetValue of targetValues) {
    if (!isInteractive()) return false;
    if (readCommittedValues(multiselect)?.includes(targetValue)) continue;
    const control = multiselect.root.querySelector(".react-select__control");
    if (!control || (multiselect.input.focus(), await delay(50), checkpoint(), !isInteractive())) return false;
    if (multiselect.input.getAttribute("aria-expanded") !== "true") {
      control.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        button: 0
      }));
      control.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true,
        button: 0
      }));
    }
    await delay(100);
    const listboxId = multiselect.input.getAttribute("aria-controls") || multiselect.input.getAttribute("aria-owns");
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    if (!listbox || !multiselect.root.contains(listbox)) return false;
    const targetOption = multiselect.options.find(option => option.value === targetValue);
    const optionElements = Array.from(listbox.querySelectorAll<HTMLElement>(".react-select__option")).filter(optionElement => normalizeText(optionElement.textContent) === normalizeText(targetOption.label));
    if (optionElements.length !== 1 || optionElements[0].getAttribute("aria-disabled") === "true" || !isInteractive() || (checkpoint(), optionElements[0].click(), await delay(100), !readCommittedValues(multiselect)?.includes(targetValue))) return false;
  }
  multiselect.input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true
  }));
  multiselect.input.blur();
  await delay(100);
  const finalValues = readCommittedValues(multiselect);
  return isInteractive() && finalValues !== null && finalValues.length === targetValues.size && finalValues.every(value => targetValues.has(value));
}
