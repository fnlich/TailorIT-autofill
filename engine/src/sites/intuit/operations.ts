// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { FillError } from "../../fill/shared/filler";
import { getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
export async function preFillForm() {
  let processedCount = 0;
  for (;;) {
    const dropdownInputs = getOrderedNodesSafe('//input[contains(@class, "ehpDropdownTextField")]');
    const dropdownCount = dropdownInputs.length;
    if (dropdownCount === 0 || dropdownCount === processedCount) break;
    for (const dropdownInput of dropdownInputs.slice(processedCount)) {
      await selectDropdownOption(dropdownInput, true);
      processedCount++;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}
export async function prefillRegularFields(answer) {
  const regularAnswers = answer?.regular || {};
  const questionContainers = getOrderedNodesSafe('//div[@class="question-content"][.//input[contains(@class, "ehpDropdownTextField")]]');
  for (let i = 0; i < questionContainers.length; i++) {
    const questionContainer = questionContainers[i];
    const labelText = questionContainer.previousElementSibling?.textContent;
    const label = labelText?.replaceAll("*", "").trim() || "";
    if (["No experience", "None"].includes(regularAnswers[label]) && questionContainers[i + 1]) {
      const nextQuestion = questionContainers[i + 1];
      const nextLabelText = nextQuestion.previousElementSibling?.textContent;
      const nextLabel = nextLabelText?.replaceAll("*", "").trim() || "";
      if (nextLabel && answer?.regular) delete answer.regular[nextLabel];
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}
export function getIntuitDropdownOptions(input) {
  const isSelectableOption = option => option.isConnected && !option.matches(':disabled, [aria-disabled="true"]') && !option.closest('[hidden], [aria-hidden="true"]') && option.getClientRects().length > 0 && getComputedStyle(option).visibility !== "hidden";
  const controlledIds = (input.getAttribute("aria-controls") || "").split(/\s+/).filter(Boolean);
  let listboxes = controlledIds.map(id => document.getElementById(id)).filter(Boolean);
  if (!listboxes.length) {
    const questionContainer = input.closest('.question-content, [role="listbox"]');
    if (questionContainer?.querySelector('[role="option"], .styled-option-item')) listboxes = [questionContainer];
  }
  if (!listboxes.length && !controlledIds.length) {
    const visibleListboxes = Array.from(document.querySelectorAll('[role="listbox"]')).filter(listbox => listbox.querySelector('[role="option"], .styled-option-item') && listbox.getClientRects().length > 0 && !listbox.closest('[hidden], [aria-hidden="true"]') && getComputedStyle(listbox).visibility !== "hidden");
    if (visibleListboxes.length === 1) listboxes = visibleListboxes;
  }
  return listboxes.flatMap(listbox => Array.from(listbox.querySelectorAll('[role="option"], .styled-option-item'))).filter(isSelectableOption);
}
async function selectDropdownOption(input, selectFirst) {
  if (!(input instanceof HTMLInputElement)) {
    console.warn("The element passed in is not of type HTMLInputElement" /*zh*/);
    return;
  }
  try {
    input.click();
    input.focus();
    await new Promise(resolve => setTimeout(resolve, 600));
    const options = getIntuitDropdownOptions(input);
    if (options.length > 0) {
      const targetOption = selectFirst ? options[0] : options[options.length - 1];
      targetOption.click();
    }
    input.blur();
  } catch (error) {
    console.error("Failed to operate the dropdown:" /*zh*/, error);
  }
}
export async function fillInputTextField(input, value) {
  const isWritable = () => input?.isConnected && !input.matches(":disabled") && !input.readOnly;
  if (!isWritable() || typeof value !== "string") throw new FillError("(Text) Field is not writable");
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await delay(100);
  const valueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(50);
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  await delay(100);
  input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  }));
  input.blur();
  await delay(100);
  if (!isWritable() || input.value !== value || !input.checkValidity()) throw new FillError("(Text) Value did not commit");
}
export async function fillSelectField(rule, answers) {
  const label = rule.label;
  const normalizedAnswers = (answers || []).map(answer => typeof answer === "string" ? answer.trim() : "");
  if (normalizedAnswers.length === 0 || normalizedAnswers.some(answer => !answer) || new Set(normalizedAnswers.map(answer => answer.toLowerCase())).size !== 1) throw new FillError(`(Select) Expected one complete answer for label: "${label}"`);
  const targetAnswer = normalizedAnswers[0];
  const input = rule.$input;
  if (!input) throw new FillError(`(Select) Could not find field for label: "${label}"`);
  if (!input.isConnected || input.matches(":disabled")) throw new FillError(`(Select) Field is disabled for label: "${label}"`);
  if (input instanceof HTMLInputElement) {
    input.click();
    input.focus();
    await new Promise(resolve => setTimeout(resolve, 600));
    const options = getIntuitDropdownOptions(input);
    if (options.length === 0) throw new FillError(`(Select) No options found in dropdown for label: "${label}"`);
    const optionList = Array.from(options);
    const matchedOptions = optionList.filter(option => {
      const optionText = option.textContent?.trim().toLowerCase() || "";
      const targetText = targetAnswer.toLowerCase();
      return isExactChoiceMatch(optionText, targetText);
    });
    const matchedOption = matchedOptions.length === 1 ? matchedOptions[0] : null;
    if (!matchedOption) {
      input.blur();
      throw new FillError(`(Select) Option not found: "${targetAnswer}" for label: "${label}"`);
    }
    matchedOption.click();
    input.blur();
    await delay(100);
    const isCommitted = isExactChoiceMatch(input.value, targetAnswer) || matchedOption.isConnected && matchedOption.getAttribute("aria-selected") === "true";
    if (!input.isConnected || input.matches(":disabled") || !isCommitted || !input.checkValidity()) throw new FillError(`(Select) Value did not commit for label: "${label}"`);
    return;
  }
  if (input instanceof HTMLSelectElement) {
    input.focus();
    await delay(100);
    const matchingSelectOptions = getOrderedNodesSafe(".//option", input).filter(option => !option.disabled && !option.closest("optgroup[disabled]") && (isExactChoiceMatch(option.textContent, targetAnswer) || isExactChoiceMatch(option.value, targetAnswer)));
    const selectOption = matchingSelectOptions.length === 1 ? matchingSelectOptions[0] : null;
    if (selectOption) {
      input.value = selectOption.value;
      input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
      input.blur();
      await delay(100);
      if (!input.isConnected || input.matches(":disabled") || selectOption.disabled || selectOption.closest("optgroup[disabled]") || input.selectedOptions[0] !== selectOption || !input.checkValidity()) throw new FillError(`(Select) Value did not commit for label: "${label}"`);
    } else throw new FillError(`(Select) Option not found: "${targetAnswer}" for label: "${label}"`);
  }
}
export async function fillRadioGroupFiled(rule, answers) {
  const label = rule.label;
  const answer = answers?.[0];
  if (!answer) return;
  let matchedRadio = null;
  if (rule.$radioParent) {
    const radios = getOrderedNodesSafe('.//input[@type="radio"]', rule.$radioParent);
    matchedRadio = findExactChoice(radios.filter(radio => radio.isConnected && !radio.matches(":disabled")), answer, radio => radio.closest("label")?.textContent, radio => radio.value) || null;
  }
  if (matchedRadio && !matchedRadio.checked) {
    matchedRadio.focus();
    await delay(50);
    matchedRadio.click();
    await delay(100);
    matchedRadio.blur();
    await delay(50);
  } else if (!matchedRadio) throw new FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  if (!matchedRadio?.isConnected || matchedRadio.matches(":disabled") || !matchedRadio.checked || !matchedRadio.checkValidity()) throw new FillError(`(Radio) Value did not commit for label: "${label}"`);
}
export async function fillMultiselectField(rule, answers) {
  if (!answers || answers.length === 0) return;
  const label = rule.label;
  const input = rule.$input;
  if (!input) throw new FillError(`(Select) Could not find field for label: "${label}"`);
  if (input.matches(":disabled")) throw new FillError(`(Select) Field is disabled for label: "${label}"`);
  if (input instanceof HTMLInputElement) {
    for (const answer of answers) {
      input.click();
      input.focus();
      await new Promise(resolve => setTimeout(resolve, 600));
      const options = getIntuitDropdownOptions(input);
      if (options.length === 0) throw new FillError(`(Select) No options found in dropdown for label: "${label}"`);
      const optionList = Array.from(options);
      const targetText = answer.toLowerCase();
      const matchedOption = optionList.find(option => {
        const optionText = option.textContent?.trim().toLowerCase() || "";
        return isExactChoiceMatch(optionText, targetText);
      });
      if (!matchedOption) {
        input.blur();
        throw new FillError(`(Select) Option not found: "${answer}" for label: "${label}"`);
      }
      matchedOption.click();
      input.blur();
      await delay(100);
    }
    return;
  }
}
