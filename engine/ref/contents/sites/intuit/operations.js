// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "prefillRegularFields", () => prefillRegularFields),
  parcelHelpers.export(exports, "getIntuitDropdownOptions", () => getIntuitDropdownOptions),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillMultiselectField", () => fillMultiselectField);
var _choiceMatch = require("~contents/methods/choice-match"),
  _filler = require("~contents/shared/filler"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
async function preFillForm() {
  let processedCount = 0;
  for (;;) {
    let dropdownInputs = (0, _xpath.getOrderedNodesSafe)('//input[contains(@class, "ehpDropdownTextField")]'),
      dropdownCount = dropdownInputs.length;
    if (0 === dropdownCount || dropdownCount === processedCount) break;
    for (let dropdownInput of dropdownInputs.slice(processedCount))
      await selectDropdownOption(dropdownInput, true),
        processedCount++,
        await new Promise(resolve => setTimeout(resolve, 1e3))
  }
}
async function prefillRegularFields(answer) {
  let regularAnswers = answer?.regular || {},
    questionContainers = (0, _xpath.getOrderedNodesSafe)('//div[@class="question-content"][.//input[contains(@class, "ehpDropdownTextField")]]');
  for (let i = 0; i < questionContainers.length; i++) {
    let questionContainer = questionContainers[i],
      labelText = questionContainer.previousElementSibling?.textContent,
      label = labelText?.replaceAll("*", "").trim() || "";
    if (["No experience", "None"].includes(regularAnswers[label]) && questionContainers[i + 1]) {
      let nextQuestion = questionContainers[i + 1],
        nextLabelText = nextQuestion.previousElementSibling?.textContent,
        nextLabel = nextLabelText?.replaceAll("*", "").trim() || "";
      nextLabel && answer?.regular && delete answer.regular[nextLabel]
    }
    await new Promise(resolve => setTimeout(resolve, 1e3))
  }
}
function getIntuitDropdownOptions(input) {
  let isSelectableOption = option => option.isConnected
      && !option.matches(':disabled, [aria-disabled="true"]')
      && !option.closest('[hidden], [aria-hidden="true"]')
      && option.getClientRects().length > 0
      && "hidden" !== getComputedStyle(option).visibility,
    controlledIds = (input.getAttribute("aria-controls") || "").split(/\s+/).filter(Boolean),
    listboxes = controlledIds.map(id => document.getElementById(id)).filter(Boolean);
  if (!listboxes.length) {
    let questionContainer = input.closest('.question-content, [role="listbox"]');
    questionContainer?.querySelector('[role="option"], .styled-option-item') && (listboxes = [questionContainer])
  }
  if (!listboxes.length && !controlledIds.length) {
    let visibleListboxes = Array.from(document.querySelectorAll('[role="listbox"]'))
      .filter(listbox => listbox.querySelector('[role="option"], .styled-option-item')
        && listbox.getClientRects().length > 0
        && !listbox.closest('[hidden], [aria-hidden="true"]')
        && "hidden" !== getComputedStyle(listbox).visibility);
    1 === visibleListboxes.length && (listboxes = visibleListboxes)
  }
  return listboxes.flatMap(listbox => Array.from(listbox.querySelectorAll('[role="option"], .styled-option-item')))
    .filter(isSelectableOption)
}
async function selectDropdownOption(input, selectFirst) {
  if (!(input instanceof HTMLInputElement)) {
    console.warn("The element passed in is not of type HTMLInputElement" /*zh*/);
    return
  }
  try {
    input.click(),
      input.focus(),
      await new Promise(resolve => setTimeout(resolve, 600));
    let options = getIntuitDropdownOptions(input);
    if (options.length > 0) {
      let targetOption = selectFirst ? options[0] : options[options.length - 1];
      targetOption.click()
    }
    input.blur()
  } catch (error) {
    console.error("Failed to operate the dropdown:" /*zh*/, error)
  }
}
async function fillInputTextField(input, value) {
  let isWritable = () => input?.isConnected && !input.matches(":disabled") && !input.readOnly;
  if (!isWritable() || "string" != typeof value) throw new _filler.FillError("(Text) Field is not writable");
  input.focus(),
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
    await (0, _delay.delay)(100);
  let valueSetter = Object.getOwnPropertyDescriptor(
    input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  if (valueSetter ? valueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(50),
    valueSetter ? valueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    await (0, _delay.delay)(100),
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
    input.blur(),
    await (0, _delay.delay)(100),
    !isWritable() || input.value !== value || !input.checkValidity())
    throw new _filler.FillError("(Text) Value did not commit")
}
async function fillSelectField(rule, answers) {
  let label = rule.label,
    normalizedAnswers = (answers || []).map(answer => "string" == typeof answer ? answer.trim() : "");
  if (0 === normalizedAnswers.length
    || normalizedAnswers.some(answer => !answer)
    || 1 !== new Set(normalizedAnswers.map(answer => answer.toLowerCase())).size)
    throw new _filler.FillError(`(Select) Expected one complete answer for label: "${label}"`);
  let targetAnswer = normalizedAnswers[0], input = rule.$input;
  if (!input) throw new _filler.FillError(`(Select) Could not find field for label: "${label}"`);
  if (!input.isConnected || input.matches(":disabled"))
    throw new _filler.FillError(`(Select) Field is disabled for label: "${label}"`);
  if (input instanceof HTMLInputElement) {
    input.click(),
      input.focus(),
      await new Promise(resolve => setTimeout(resolve, 600));
    let options = getIntuitDropdownOptions(input);
    if (0 === options.length)
      throw new _filler.FillError(`(Select) No options found in dropdown for label: "${label}"`);
    let optionList = Array.from(options),
      matchedOptions = optionList.filter(option => {
        let optionText = option.textContent?.trim().toLowerCase() || "",
          targetText = targetAnswer.toLowerCase();
        return (0, _choiceMatch.isExactChoiceMatch)(optionText, targetText)
      }),
      matchedOption = 1 === matchedOptions.length ? matchedOptions[0] : null;
    if (!matchedOption)
      throw input.blur(),
        new _filler.FillError(`(Select) Option not found: "${targetAnswer}" for label: "${label}"`);
    matchedOption.click(),
      input.blur(),
      await (0, _delay.delay)(100);
    let isCommitted = (0, _choiceMatch.isExactChoiceMatch)(input.value, targetAnswer)
      || matchedOption.isConnected && "true" === matchedOption.getAttribute("aria-selected");
    if (!input.isConnected || input.matches(":disabled") || !isCommitted || !input.checkValidity())
      throw new _filler.FillError(`(Select) Value did not commit for label: "${label}"`);
    return
  }
  if (input instanceof HTMLSelectElement) {
    input.focus(), await (0, _delay.delay)(100);
    let matchingSelectOptions = (0, _xpath.getOrderedNodesSafe)(".//option", input)
        .filter(option => !option.disabled
          && !option.closest("optgroup[disabled]")
          && ((0, _choiceMatch.isExactChoiceMatch)(option.textContent, targetAnswer)
            || (0, _choiceMatch.isExactChoiceMatch)(option.value, targetAnswer))),
      selectOption = 1 === matchingSelectOptions.length ? matchingSelectOptions[0] : null;
    if (selectOption) {
      if (input.value = selectOption.value,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        input.blur(),
        await (0, _delay.delay)(100),
        !input.isConnected
          || input.matches(":disabled")
          || selectOption.disabled
          || selectOption.closest("optgroup[disabled]")
          || input.selectedOptions[0] !== selectOption
          || !input.checkValidity())
        throw new _filler.FillError(`(Select) Value did not commit for label: "${label}"`)
    } else
      throw new _filler.FillError(`(Select) Option not found: "${targetAnswer}" for label: "${label}"`)
  }
}
async function fillRadioGroupFiled(rule, answers) {
  let label = rule.label, answer = answers?.[0];
  if (!answer) return;
  let matchedRadio = null;
  if (rule.$radioParent) {
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', rule.$radioParent);
    matchedRadio = (0, _choiceMatch.findExactChoice)(
        radios.filter(radio => radio.isConnected && !radio.matches(":disabled")),
        answer,
        radio => radio.closest("label")?.textContent,
        radio => radio.value
      )
      || null
  }
  if (matchedRadio && !matchedRadio.checked)
    matchedRadio.focus(),
      await (0, _delay.delay)(50),
      matchedRadio.click(),
      await (0, _delay.delay)(100),
      matchedRadio.blur(),
      await (0, _delay.delay)(50);
  else if (!matchedRadio) throw new _filler.FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  if (!matchedRadio?.isConnected
    || matchedRadio.matches(":disabled")
    || !matchedRadio.checked
    || !matchedRadio.checkValidity())
    throw new _filler.FillError(`(Radio) Value did not commit for label: "${label}"`)
}
async function fillMultiselectField(rule, answers) {
  if (!answers || 0 === answers.length) return;
  let label = rule.label, input = rule.$input;
  if (!input) throw new _filler.FillError(`(Select) Could not find field for label: "${label}"`);
  if (input.matches(":disabled"))
    throw new _filler.FillError(`(Select) Field is disabled for label: "${label}"`);
  if (input instanceof HTMLInputElement) {
    for (let answer of answers) {
      input.click(),
        input.focus(),
        await new Promise(resolve => setTimeout(resolve, 600));
      let options = getIntuitDropdownOptions(input);
      if (0 === options.length)
        throw new _filler.FillError(`(Select) No options found in dropdown for label: "${label}"`);
      let optionList = Array.from(options),
        targetText = answer.toLowerCase(),
        matchedOption = optionList.find(option => {
          let optionText = option.textContent?.trim().toLowerCase() || "";
          return (0, _choiceMatch.isExactChoiceMatch)(optionText, targetText)
        });
      if (!matchedOption)
        throw input.blur(),
          new _filler.FillError(`(Select) Option not found: "${answer}" for label: "${label}"`);
      matchedOption.click(),
        input.blur(),
        await (0, _delay.delay)(100)
    }
    return
  }
}
