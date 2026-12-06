var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "waitForJacobsSelectFieldEnabled",
    () => waitForJacobsSelectFieldEnabled
  ),
  parcelHelpers.export(exports, "getResumeRemoveButton", () => getResumeRemoveButton),
  parcelHelpers.export(
    exports,
    "resolveJacobsSubmitButtonFromTarget",
    () => resolveJacobsSubmitButtonFromTarget
  ),
  parcelHelpers.export(exports, "isEducationSchoolRule", () => isEducationSchoolRule),
  parcelHelpers.export(exports, "getJacobsSelect2Candidate", () => getJacobsSelect2Candidate),
  parcelHelpers.export(
    exports,
    "closeJacobsEducationSelect2Search",
    () => closeJacobsEducationSelect2Search
  ),
  parcelHelpers.export(
    exports,
    "captureJacobsEducationSelect2Candidates",
    () => captureJacobsEducationSelect2Candidates
  ),
  parcelHelpers.export(
    exports,
    "fillResolvedJacobsEducationSelect2Candidate",
    () => fillResolvedJacobsEducationSelect2Candidate
  ),
  parcelHelpers.export(
    exports,
    "getOtherSchoolInputForSelect",
    () => getOtherSchoolInputForSelect
  ),
  parcelHelpers.export(
    exports,
    "fillSelect2FieldWithOtherFallback",
    () => fillSelect2FieldWithOtherFallback
  ),
  parcelHelpers.export(
    exports,
    "fillJacobsSchoolOtherFallback",
    () => fillJacobsSchoolOtherFallback
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillMultiSelectField", () => fillMultiSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "adaptEducationSectionCount", () => adaptEducationSectionCount),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(
    exports,
    "adaptEmploymentSectionCount",
    () => adaptEmploymentSectionCount
  );
var _constants = require("~constants"),
  _filler = require("~contents/shared/filler"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _answer = require("./answer"),
  _date = require("./date"),
  _rules = require("./rules");
let LOWERCASE_TEXT_XPATH = `translate(normalize-space(.), '${_rules.UPPERCASE_XPATH}', '${_rules.LOWERCASE_XPATH}')`,
  REMOVE_TEXT_XPATH_CONDITION = `contains(${LOWERCASE_TEXT_XPATH}, "remove") or contains(${LOWERCASE_TEXT_XPATH}, "delete")`,
  SUBMIT_BUTTON_SELECTOR = 'form.tpt_wizard button[name="save"][type="submit"], form.tpt_wizard button.saveButton[type="submit"], form.tpt_wizard button[name="goto"][type="submit"], form.tpt_wizard button.gotoButton[type="submit"]',
  FIELD_ENABLED_TIMEOUT_MS = 2e3,
  FIELD_ENABLED_POLL_INTERVAL_MS = 100,
  SELECT2_SEARCH_SETTLE_DELAY_MS = 1100,
  SELECT2_RESULTS_POLL_INTERVAL_MS = 100,
  SELECT2_RESULTS_MAX_POLLS = 40;
function stripSpecialCharacters(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "")
}
function isTextMatch(text, target) {
  if (!text || !target) return false;
  let normalizedText = stripSpecialCharacters(text).replace(/\s*\*\s*/g, "").toLowerCase().trim(),
    normalizedTarget = stripSpecialCharacters(target).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  return !!normalizedText && !!normalizedTarget && normalizedText === normalizedTarget
}
function isPlaceholderOptionText(text) {
  return /^(select an option|not required)$/i.test(text.trim())
}
function isStateOrProvinceRule(rule) {
  let normalizedLabel = (0, _answer.normalizeTextLower)(rule.label).replace(/[^a-z0-9]/g, "");
  return normalizedLabel.includes("state") || normalizedLabel.includes("province")
}
function getSelectAnswerCandidates(rule, answer) {
  let candidates = [answer];
  if (isStateOrProvinceRule(rule)) {
    let stateCode = answer.replace(/\./g, "").toUpperCase(),
      stateName = _constants.STATE_MAP[stateCode];
    stateName && !candidates.includes(stateName) && candidates.push(stateName)
  }
  return candidates
}
function toAnswerList(answer) {
  if (Array.isArray(answer)) return answer.map(item => String(item ?? "").trim()).filter(item => item.length > 0);
  let text = String(answer ?? "").trim();
  return text ? [text] : []
}
function isTruthyAnswer(answer) {
  let firstValue = Array.isArray(answer) ? answer[0] : answer,
    normalizedValue = (0, _answer.normalizeTextLower)(String(firstValue ?? ""));
  return true === firstValue
    || "true" === normalizedValue
    || "yes" === normalizedValue
    || "y" === normalizedValue
    || "1" === normalizedValue
    || "checked" === normalizedValue
    || "selected" === normalizedValue
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
function isElementDisabled(element) {
  let disableableElement = element;
  return true === disableableElement.disabled
    || element.hasAttribute?.("disabled")
    || element.getAttribute?.("aria-disabled") === "true"
}
async function waitForFieldEnabled(element, timeoutMs = FIELD_ENABLED_TIMEOUT_MS) {
  let maxAttempts = Math.ceil(timeoutMs / FIELD_ENABLED_POLL_INTERVAL_MS);
  for (let attempt = 0; attempt < maxAttempts && isElementDisabled(element); attempt++)
    await (0, _delay.delay)(FIELD_ENABLED_POLL_INTERVAL_MS);
  return !isElementDisabled(element)
}
async function waitForJacobsSelectFieldEnabled(selectElement) {
  return await waitForFieldEnabled(selectElement)
}
function dispatchKeyboardEvent(element, eventType) {
  element.dispatchEvent(new KeyboardEvent(eventType, { bubbles: true, cancelable: true, key: "a", keyCode: 65, which: 65 }))
}
function setNativeValue(input, value) {
  let elementPrototype = Object.getPrototypeOf(input),
    valueDescriptor = Object.getOwnPropertyDescriptor(elementPrototype, "value");
  valueDescriptor?.set ? valueDescriptor.set.call(input, value) : input.value = value
}
function getPageJQuery() {
  if ("undefined" == typeof window) return null;
  let pageWindow = window;
  return pageWindow.jQuery || pageWindow.$
}
async function dismissSelect2Dropdown() {
  let container = document.body || document.documentElement;
  if (!container) return;
  let overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true"),
    overlay.style.position = "fixed",
    overlay.style.left = "0",
    overlay.style.top = "0",
    overlay.style.width = "1px",
    overlay.style.height = "1px",
    overlay.style.opacity = "0",
    overlay.style.pointerEvents = "auto",
    overlay.style.zIndex = "2147483647",
    container.appendChild(overlay);
  try {
    simulateClick(overlay), await (0, _delay.delay)(50)
  } finally {
    overlay.remove()
  }
}
function typeSearchText(input, text) {
  let jquery = getPageJQuery();
  if (setNativeValue(input, text), "function" == typeof jquery)
    try {
      jquery(input).val(text).trigger("input").trigger("keyup");
      return
    } catch {}
  "undefined" != typeof InputEvent
    ? input.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "insertText", data: text }))
    : dispatchInputAndChange(input),
    dispatchKeyboardEvent(input, "keydown"),
    dispatchKeyboardEvent(input, "keyup")
}
function simulateClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
function findMatchingOption(selectElement, candidates) {
  return Array.from(selectElement.options)
      .find(option => {
        let optionText = option.textContent?.trim() || "";
        return !isPlaceholderOptionText(optionText)
          && candidates.some(candidate => isTextMatch(optionText, candidate) || isTextMatch(option.value, candidate))
      })
    || null
}
async function waitForMatchingOption(selectElement, candidates) {
  for (let attempt = 0; attempt < 20; attempt++) {
    let option = findMatchingOption(selectElement, candidates);
    if (option) return option;
    await (0, _delay.delay)(150)
  }
  return null
}
function getLabelForId(id) {
  return id ? (0, _xpath.getFirstOrderedNodeSafe)(`//label[@for=${(0, _xpath.escapeXPath)(id)}][1]`) : null
}
function getChoiceLabel(input) {
  let label = getLabelForId(input.id);
  return (input.getAttribute("data-option-name") || label?.textContent?.trim() || input.value || "").trim()
}
function isChoiceChecked(input) {
  return input.checked || "true" === input.getAttribute("aria-checked")
}
function getSectionRows(sectionType) {
  return (0, _xpath.getOrderedNodesSafe)("education" === sectionType ? _rules.jacobsXpaths.educationRows : _rules.jacobsXpaths.experienceRows)
}
function getSectionAddButton(sectionType) {
  return (0, _xpath.getFirstOrderedNodeSafe)("education" === sectionType ? _rules.jacobsXpaths.educationAddButton : _rules.jacobsXpaths.experienceAddButton)
}
function getEmploymentRemoveButton(row) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[contains(concat(" ", normalize-space(@class), " "), " datasetField__button--remove ")]//a[contains(concat(" ", normalize-space(@class), " "), " action--remove ") and @role="button"]',
    row
  )
}
function getEducationRemoveButton(row) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[contains(concat(" ", normalize-space(@class), " "), " datasetField__button--remove ")]//a[contains(concat(" ", normalize-space(@class), " "), " action--remove ") and @role="button"]',
    row
  )
}
function getResumeFileInput() {
  return (0, _xpath.getFirstOrderedNodeSafe)(_rules.jacobsXpaths.resumeFileInput)
    || (0, _xpath.getFirstOrderedNodeSafe)(_rules.jacobsXpaths.additionalFileInput)
}
function getResumeFieldContainer() {
  let fileInput = getResumeFileInput();
  return fileInput
    ? getFieldSpecContainer(fileInput)
    : (0, _xpath.getFirstOrderedNodeSafe)(_rules.jacobsXpaths.attachmentFileField)
}
function getFieldSpecContainer(element) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './ancestor::div[contains(concat(" ", normalize-space(@class), " "), " fieldSpec ")][1]',
    element
  )
}
function getResumeRemoveButton() {
  let resumeField = getResumeFieldContainer();
  return resumeField
    ? (0, _xpath.getFirstOrderedNodeSafe)(
      `.//*[self::button or self::a][${REMOVE_TEXT_XPATH_CONDITION}][not(ancestor::fieldset[contains(concat(" ", normalize-space(@class), " "), " datasetField__row ")])]`,
      resumeField
    )
    : null
}
function resolveJacobsSubmitButtonFromTarget(target) {
  let submitButton = target.closest?.(SUBMIT_BUTTON_SELECTOR);
  return submitButton
}
function isEducationSchoolRule(rule) {
  let normalizedLabel = (0, _answer.normalizeTextLower)(rule.label),
    input = rule.$input,
    fieldSpec = input ? getFieldSpecContainer(input) : null,
    schemaFieldId = fieldSpec?.getAttribute("data-schema-field-id"),
    isSchoolLabel = normalizedLabel.startsWith("college/university name"),
    isSchoolSchemaField = "2021" === schemaFieldId;
  return isSchoolLabel || isSchoolSchemaField
}
function getSelect2Container(selectElement) {
  if (!selectElement.id) return null;
  let fieldSpec = getFieldSpecContainer(selectElement),
    container = (0, _xpath.getFirstOrderedNodeSafe)(
      `.//span[contains(concat(" ", normalize-space(@class), " "), " select2 ") and (.//*[@id=${(0, _xpath.escapeXPath)(`select2-${selectElement.id}-container`)} or @aria-labelledby=${(0, _xpath.escapeXPath)(`select2-${selectElement.id}-container`)}])]`,
      fieldSpec
    );
  return container
    || (0, _xpath.getFirstOrderedNodeSafe)(
      './following-sibling::span[contains(concat(" ", normalize-space(@class), " "), " select2 ")][1]',
      selectElement
    )
}
function getSelect2ResultsId(selectElement) {
  return selectElement.id ? `select2-${selectElement.id}-results` : ""
}
function getSelect2Selection(container) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
      './/span[contains(concat(" ", normalize-space(@class), " "), " select2-selection ")][1]',
      container
    )
    || container
}
function getSelect2SearchInput(selectElement) {
  let resultsId = getSelect2ResultsId(selectElement);
  if (resultsId) {
    let controlledSearchInput = (0, _xpath.getFirstOrderedNodeSafe)(`//input[contains(concat(" ", normalize-space(@class), " "), " select2-search__field ") and (@aria-controls=${(0, _xpath.escapeXPath)(resultsId)} or @aria-owns=${(0, _xpath.escapeXPath)(resultsId)})][1]`);
    if (controlledSearchInput) return controlledSearchInput;
    let openSearchInput = (0, _xpath.getFirstOrderedNodeSafe)(`//ul[@id=${(0, _xpath.escapeXPath)(resultsId)}]/ancestor::*[contains(concat(" ", normalize-space(@class), " "), " select2-container--open ")][1]//input[contains(concat(" ", normalize-space(@class), " "), " select2-search__field ")][1]`);
    if (openSearchInput) return openSearchInput
  }
  let container = getSelect2Container(selectElement);
  return container
    ? (0, _xpath.getFirstOrderedNodeSafe)(
      './/input[contains(concat(" ", normalize-space(@class), " "), " select2-search__field ")][1]',
      container
    )
    : null
}
async function waitForSelect2SearchInput(selectElement) {
  for (let attempt = 0; attempt < 10; attempt++) {
    let searchInput = getSelect2SearchInput(selectElement);
    if (searchInput) return searchInput;
    await (0, _delay.delay)(50)
  }
  return null
}
function getSelect2ResultItems(selectElement, itemCondition) {
  let resultsId = getSelect2ResultsId(selectElement);
  return resultsId
    ? (0, _xpath.getOrderedNodesSafe)(`//ul[@id=${(0, _xpath.escapeXPath)(resultsId)}]//li[${itemCondition}]`)
    : (0, _xpath.getOrderedNodesSafe)(`//span[contains(concat(" ", normalize-space(@class), " "), " select2-container--open ")]//li[${itemCondition}]`)
}
function getSelect2OptionItems(selectElement) {
  return getSelect2ResultItems(
    selectElement,
    'contains(concat(" ", normalize-space(@class), " "), " select2-results__option ") and not(@aria-disabled="true") and not(contains(concat(" ", normalize-space(@class), " "), " loading-results ")) and not(contains(concat(" ", normalize-space(@class), " "), " select2-results__message "))'
  )
}
function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim()
}
function getJacobsSelect2Candidate(optionItem, index) {
  let value = optionItem.getAttribute("data-select2-id")?.trim() || optionItem.id?.trim() || "",
    text = normalizeWhitespace(optionItem.textContent);
  return value && text ? { candidate_key: `candidate-${index + 1}`, value: value, text: text } : null
}
function getSelect2Candidates(selectElement) {
  return getSelect2OptionItems(selectElement).map(getJacobsSelect2Candidate).filter(candidate => !!candidate)
}
async function closeJacobsEducationSelect2Search() {
  await dismissSelect2Dropdown()
}
async function captureJacobsEducationSelect2Candidates(selectElement, searchText, keepOpen = false) {
  try {
    let container = getSelect2Container(selectElement);
    if (!container) return { status: "failed", candidates: [] };
    isSelect2Open(selectElement) || (simulateClick(getSelect2Selection(container)),
      await (0, _delay.delay)(200));
    let searchInput = getSelect2SearchInput(selectElement) ?? await waitForSelect2SearchInput(selectElement);
    if (!searchInput) return { status: "failed", candidates: [] };
    searchInput.focus(),
      searchInput.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      typeSearchText(searchInput, searchText),
      await (0, _delay.delay)(SELECT2_SEARCH_SETTLE_DELAY_MS);
    let candidates = [], previousSignature = "", stableCount = 0;
    for (let attempt = 0; attempt < SELECT2_RESULTS_MAX_POLLS; attempt += 1) {
      let isLoading = isSelect2Loading(selectElement),
        hasNoResults = hasSelect2NoResults(selectElement);
      candidates = getSelect2Candidates(selectElement);
      let signature = candidates.map(candidate => `${candidate.value}\u0000${candidate.text}`).join("\x01");
      if (stableCount = isLoading || signature !== previousSignature ? 0 : stableCount + 1,
        previousSignature = signature,
        !isLoading && (hasNoResults || stableCount >= 2)) return { status: hasNoResults ? "no-results" : "ready", candidates: candidates };
      await (0, _delay.delay)(SELECT2_RESULTS_POLL_INTERVAL_MS)
    }
    return {
      status: hasSelect2NoResults(selectElement) ? "no-results" : "ready",
      candidates: candidates
    }
  } catch {
    return { status: "failed", candidates: [] }
  } finally {
    keepOpen || await closeJacobsEducationSelect2Search()
  }
}
async function fillResolvedJacobsEducationSelect2Candidate(selectElement, candidate, searchText) {
  try {
    let captureResult = await captureJacobsEducationSelect2Candidates(selectElement, searchText || candidate.text, true);
    if ("failed" === captureResult.status) return false;
    let matchingCandidates = captureResult.candidates.filter(capturedCandidate => capturedCandidate.value === candidate.value && capturedCandidate.text === candidate.text);
    if (1 !== matchingCandidates.length) return false;
    let matchingItems = getSelect2OptionItems(selectElement)
      .filter((optionItem, index) => {
        let itemCandidate = getJacobsSelect2Candidate(optionItem, index);
        return itemCandidate?.value === candidate.value && itemCandidate.text === candidate.text
      });
    if (1 !== matchingItems.length) return false;
    simulateClick(matchingItems[0]),
      await (0, _delay.delay)(250),
      dispatchInputAndChange(selectElement);
    let selectedOption = selectElement.selectedOptions[0],
      selectedText = normalizeWhitespace(selectedOption?.textContent);
    return !!selectedOption && selectedOption.value === candidate.value && selectedText === candidate.text
  } catch {
    return false
  } finally {
    await closeJacobsEducationSelect2Search()
  }
}
function getOtherSchoolInputForSelect(selectElement) {
  let row = (0, _xpath.getFirstOrderedNodeSafe)(
    './ancestor::fieldset[contains(concat(" ", normalize-space(@class), " "), " datasetField__row ")][1]',
    selectElement
  );
  return row
    ? (0, _xpath.getFirstOrderedNodeSafe)(
      './/div[@data-schema-field-id="2104" and not(@hidden) and not(ancestor::*[@hidden])]//input[not(@type="hidden") and not(@hidden) and not(ancestor::*[@hidden])][1]',
      row
    )
    : null
}
async function waitForOtherSchoolInput(selectElement) {
  for (let attempt = 0; attempt < 10; attempt++) {
    let otherInput = getOtherSchoolInputForSelect(selectElement);
    if (otherInput) return otherInput;
    await (0, _delay.delay)(150)
  }
  return null
}
function isSelect2Open(selectElement) {
  let container = getSelect2Container(selectElement);
  if (container?.classList.contains("select2-container--open")) return true;
  let resultsId = getSelect2ResultsId(selectElement);
  return !!resultsId
    && !!(0, _xpath.getFirstOrderedNodeSafe)(`//span[contains(concat(" ", normalize-space(@class), " "), " select2-container--open ")][.//ul[@id=${(0, _xpath.escapeXPath)(resultsId)}]]`)
}
function isSelect2Loading(selectElement) {
  let resultsId = getSelect2ResultsId(selectElement);
  return !!resultsId
    && !!(0, _xpath.getFirstOrderedNodeSafe)(`//ul[@id=${(0, _xpath.escapeXPath)(resultsId)}]//li[contains(concat(" ", normalize-space(@class), " "), " loading-results ")]`)
}
function hasSelect2NoResults(selectElement) {
  let messageItems = getSelect2ResultItems(
    selectElement,
    'contains(concat(" ", normalize-space(@class), " "), " select2-results__message ")'
  );
  return messageItems.some(item => "no results found" === (0, _answer.normalizeTextLower)(item.textContent))
}
async function waitForSelect2LoadingDone(selectElement, maxAttempts) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (!isSelect2Loading(selectElement)) return;
    await (0, _delay.delay)(150)
  }
}
async function waitForSelect2MatchingOption(selectElement, text, isAutoComplete) {
  let maxAttempts = isAutoComplete ? 30 : 15;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let optionItems = getSelect2OptionItems(selectElement),
      matchingItem = optionItems.find(item => isTextMatch(item.textContent?.trim() || "", text));
    if (matchingItem) return matchingItem;
    if (hasSelect2NoResults(selectElement)) break;
    await (0, _delay.delay)(150)
  }
  return null
}
async function searchSelect2Option(selectElement, text) {
  let container = getSelect2Container(selectElement);
  if (!container) return null;
  let isAutoComplete = (0, _rules.isAutoCompleteSelect)(selectElement);
  isSelect2Open(selectElement) || (simulateClick(getSelect2Selection(container)),
    await (0, _delay.delay)(200)),
    isAutoComplete && await waitForSelect2LoadingDone(selectElement, 20);
  let searchInput = getSelect2SearchInput(selectElement);
  if (searchInput || (searchInput = await waitForSelect2SearchInput(selectElement)),
    searchInput) {
    searchInput.focus(),
      searchInput.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    let jquery = getPageJQuery();
    if ("function" == typeof jquery) try {
      jquery(searchInput).val("").trigger("input")
    } catch {}
    else setNativeValue(searchInput, ""),
      dispatchInputAndChange(searchInput);
    await (0, _delay.delay)(50),
      typeSearchText(searchInput, text),
      isAutoComplete
        ? (await (0, _delay.delay)(100),
          await waitForSelect2LoadingDone(selectElement, 30))
        : await (0, _delay.delay)(300)
  }
  return await waitForSelect2MatchingOption(selectElement, text, isAutoComplete)
}
async function selectSelect2Option(selectElement, text) {
  let optionItem = await searchSelect2Option(selectElement, text);
  return optionItem
    ? (simulateClick(optionItem),
      await (0, _delay.delay)(250),
      dispatchInputAndChange(selectElement),
      await dismissSelect2Dropdown(),
      true)
    : (await dismissSelect2Dropdown(), false)
}
async function fillSelect2Field(selectElement, values) {
  if (!selectElement.multiple) {
    let isAnySelected = false;
    for (let value of values)
      await selectSelect2Option(selectElement, value) && (isAnySelected = true);
    return isAnySelected
  }
  let isSelectUsable = () => selectElement.isConnected && !isElementDisabled(selectElement) && !selectElement.matches(":disabled");
  if (!values.length || !isSelectUsable()) return false;
  let initialSelectedOptions = new Set(Array.from(selectElement.selectedOptions)),
    isOptionMatch = (option, value) => isTextMatch(option.textContent?.trim() || "", value) || isTextMatch(option.value, value),
    restoreSelection = () => {
      for (let option of Array.from(selectElement.options))
        option.selected = initialSelectedOptions.has(option);
      dispatchInputAndChange(selectElement)
    };
  try {
    for (let value of values)
      if (!Array.from(selectElement.selectedOptions).some(option => isOptionMatch(option, value))
        && !await selectSelect2Option(selectElement, value)) return restoreSelection(), false;
    if (!isSelectUsable()) return restoreSelection(), false;
    let selectedOptions = Array.from(selectElement.selectedOptions),
      matchedOptionGroups = values.map(value => selectedOptions.filter(option => isOptionMatch(option, value)));
    if (matchedOptionGroups.some(matches => 1 !== matches.length || matches[0].disabled || matches[0].closest("optgroup")?.disabled))
      return restoreSelection(), false;
    let targetOptions = new Set(matchedOptionGroups.map(matches => matches[0]));
    for (let option of Array.from(selectElement.options))
      option.selected = targetOptions.has(option);
    dispatchInputAndChange(selectElement),
      await (0, _delay.delay)(100);
    let finalSelectedOptions = Array.from(selectElement.selectedOptions);
    if (isSelectUsable()
      && selectElement.checkValidity()
      && finalSelectedOptions.length === targetOptions.size
      && finalSelectedOptions.every(option => targetOptions.has(option)
        && option.isConnected
        && selectElement.contains(option)
        && !option.disabled
        && !option.closest("optgroup")?.disabled))
      return true;
    return restoreSelection(), false
  } catch {
    return restoreSelection(), false
  }
}
async function fillSelect2FieldWithOtherFallback(selectElement, values) {
  let value = values[0];
  return !!value
    && (!!await selectSelect2Option(selectElement, value) || await fillJacobsSchoolOtherFallback(selectElement, value))
}
async function fillJacobsSchoolOtherFallback(selectElement, schoolName) {
  if (!schoolName || !await selectSelect2Option(selectElement, "Other")) return false;
  let otherInput = await waitForOtherSchoolInput(selectElement);
  return !!otherInput && await fillInputTextField(otherInput, schoolName)
}
async function fillInputTextField(input, value) {
  if (!input?.isConnected || input.readOnly || !await waitForFieldEnabled(input)) return false;
  let isInputUsable = () => input.isConnected && !input.readOnly && !isElementDisabled(input) && !input.matches(":disabled");
  if (!isInputUsable()) return false;
  let normalizedValue = input instanceof HTMLInputElement && "month" === input.type ? (0, _date.normalizeJacobsMonthValue)(value) : value;
  return (!(input instanceof HTMLInputElement) || "month" !== input.type || "" === value.trim() || !!normalizedValue)
    && (input.focus(),
      input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      await (0, _delay.delay)(100),
      !!isInputUsable()
        && (setNativeValue(input, ""),
          dispatchInputAndChange(input),
          await (0, _delay.delay)(100),
          !!isInputUsable()
            && (setNativeValue(input, normalizedValue),
              dispatchInputAndChange(input),
              input.blur(),
              input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
              await (0, _delay.delay)(100),
              isInputUsable() && input.value === normalizedValue && input.checkValidity())))
}
async function fillSelectField(rule, answer) {
  let answers = toAnswerList(answer);
  if (!answers.length) return;
  let selectElement = rule.$input;
  if (!selectElement || !await waitForFieldEnabled(selectElement)) return false;
  if (selectElement.classList.contains("select2-hidden-accessible")) {
    let isSchoolRule = isEducationSchoolRule(rule);
    return isSchoolRule
      ? await fillSelect2FieldWithOtherFallback(selectElement, [answers[0]])
      : await fillSelect2Field(selectElement, [answers[0]])
  }
  let answerValue = answers[0];
  if (isPlaceholderOptionText(answerValue)) return false;
  let candidates = getSelectAnswerCandidates(rule, answerValue),
    matchedOption = await waitForMatchingOption(selectElement, candidates);
  if (!matchedOption) return false;
  selectElement.value = matchedOption.value,
    matchedOption.selected = true,
    dispatchInputAndChange(selectElement),
    await (0, _delay.delay)(100);
  let selectedOption = selectElement.selectedOptions[0],
    selectedText = selectedOption?.textContent?.trim() || "";
  if (!selectedOption
    || isPlaceholderOptionText(selectedText)
    || !candidates.some(candidate => isTextMatch(selectedText, candidate) || isTextMatch(selectedOption.value, candidate))) return false
}
function isElementInteractable(element) {
  return !!element?.isConnected
    && !element.disabled
    && !element.readOnly
    && !element.matches(":disabled")
    && "true" !== element.getAttribute("aria-disabled")
}
async function fillMultiSelectField(rule, answer) {
  let values = (0, _answer.toMultiValueArray)(answer);
  if (!values.length) return false;
  let selectElement = rule.$input;
  if (!selectElement || !await waitForFieldEnabled(selectElement)) return false;
  if (selectElement.classList.contains("select2-hidden-accessible")) return await fillSelect2Field(selectElement, values);
  if (!selectElement.multiple || !isElementInteractable(selectElement)) return false;
  let matchedOptions = values.map(value => {
    let matches = Array.from(selectElement.options)
      .filter(option => !isPlaceholderOptionText(option.textContent?.trim() || "")
        && (isTextMatch(option.textContent || "", value) || isTextMatch(option.value, value)));
    return 1 === matches.length ? matches[0] : undefined
  });
  if (matchedOptions.some(option => !option || option.disabled || option.closest("optgroup")?.disabled)) return false;
  let targetOptions = new Set(matchedOptions);
  for (let option of Array.from(selectElement.options))
    option.selected = targetOptions.has(option);
  return dispatchInputAndChange(selectElement),
    await (0, _delay.delay)(100),
    isElementInteractable(selectElement)
      && selectElement.checkValidity()
      && matchedOptions.every(option => option.isConnected && selectElement.contains(option) && !option.disabled && !option.closest("optgroup")?.disabled)
      && Array.from(selectElement.options).every(option => option.selected === targetOptions.has(option))
}
async function fillCheckboxField(rule, answer) {
  let checkboxes = Array.from(rule.$checkboxs || (rule.$input ? [rule.$input] : []))
    .filter(element => element instanceof HTMLInputElement);
  if (!checkboxes.length || checkboxes.some(checkbox => !isElementInteractable(checkbox))) return false;
  let answers = toAnswerList(answer);
  if (!answers.length) return false;
  let checkboxesToCheck = new Set;
  if (1 === checkboxes.length) {
    let normalizedAnswer = (0, _answer.normalizeTextLower)(String(Array.isArray(answer) ? answer[0] : answer)),
      isBooleanAnswer = ["true", "yes", "y", "1", "checked", "selected", "false", "no", "n", "0", "unchecked", "unselected"].includes(normalizedAnswer),
      isLabelMatch = !isBooleanAnswer
        && 1 === answers.length
        && (isTextMatch(getChoiceLabel(checkboxes[0]), answers[0]) || isTextMatch(checkboxes[0].value, answers[0]));
    if (!isBooleanAnswer && !isLabelMatch) return false;
    (isLabelMatch || isTruthyAnswer(answer)) && checkboxesToCheck.add(checkboxes[0])
  } else
    for (let answerValue of answers) {
      let matchingCheckboxes = checkboxes.filter(checkbox => isTextMatch(getChoiceLabel(checkbox), answerValue) || isTextMatch(checkbox.value, answerValue));
      if (1 !== matchingCheckboxes.length) return false;
      checkboxesToCheck.add(matchingCheckboxes[0])
    }
  for (let checkbox of checkboxes) {
    if (!isElementInteractable(checkbox)) return false;
    checkbox.checked !== checkboxesToCheck.has(checkbox) && simulateClick(checkbox)
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => isElementInteractable(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity())
}
async function fillRadioGroupFiled(rule, answer) {
  let answerValue = toAnswerList(answer)[0];
  if (!answerValue) return;
  let radios = Array.from(rule.$radios || (rule.$input ? [rule.$input] : []))
    .filter(element => element instanceof HTMLInputElement);
  if (!radios.length) return false;
  let matchedRadio = radios.find(radio => {
    let radioLabel = getChoiceLabel(radio);
    return isTextMatch(radio.value, answerValue) || isTextMatch(radioLabel, answerValue)
  });
  if (!matchedRadio)
    throw new _filler.FillError(`(RadioGroup) No option "${answerValue}" found for label: "${rule.label}"`);
  if (!isChoiceChecked(matchedRadio)) {
    if (!await waitForFieldEnabled(matchedRadio)) return false;
    simulateClick(matchedRadio), await (0, _delay.delay)(100)
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = getResumeFileInput();
  if (!fileInput) return;
  let{ fetchPdfAsBlob: fetchPdfAsBlob } = await require("9e0fd0fecdcdba85"),  // src/contents/methods/answer.js
    { uploadFiles: uploadFiles } = await require("a02371f5412f50f4");  // src/contents/methods/dom.js
  await uploadFiles(
    fileInput,
    await fetchPdfAsBlob(resumeInfo),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV"
  ),
    await (0, _delay.delay)(500)
}
async function removeResume() {
  let removeButton = getResumeRemoveButton();
  removeButton && (simulateClick(removeButton), await (0, _delay.delay)(500));
  let fileInput = getResumeFileInput();
  fileInput?.value && (fileInput.value = "",
    fileInput.dispatchEvent(new Event("change", { bubbles: true })))
}
async function preFillForm() {
  let acceptButton = (0, _xpath.getFirstOrderedNodeSafe)(`//*[self::button or self::a][contains(translate(normalize-space(.), '${_rules.UPPERCASE_XPATH}', '${_rules.LOWERCASE_XPATH}'), "accept")]`);
  acceptButton?.click();
  let applyButton = (0, _xpath.getFirstOrderedNodeSafe)(`//*[self::button or self::a or @role="button"][contains(translate(normalize-space(.), '${_rules.UPPERCASE_XPATH}', '${_rules.LOWERCASE_XPATH}'), "apply") and not(contains(translate(normalize-space(.), '${_rules.UPPERCASE_XPATH}', '${_rules.LOWERCASE_XPATH}'), "submit"))]`);
  applyButton
    && !(0, _xpath.getFirstOrderedNodeSafe)(_rules.jacobsXpaths.form)
    && (simulateClick(applyButton), await (0, _delay.delay)(500)),
    await (0, _delay.delay)(500)
}
async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  let currentCount = getSectionRows("education").length;
  if (!(currentCount >= targetCount))
    for (; currentCount < targetCount;) {
      let addButton = getSectionAddButton("education");
      if (!addButton) return;
      simulateClick(addButton), await (0, _delay.delay)(300);
      let newCount = getSectionRows("education").length;
      if (newCount <= currentCount) return;
      currentCount = newCount
    }
}
async function adaptEducationSectionCount(targetCount) {
  if (targetCount < 0) return;
  let rows = getSectionRows("education");
  for (; rows.length > targetCount;) {
    let lastRow = rows[rows.length - 1],
      removeButton = getEducationRemoveButton(lastRow);
    if (!removeButton) return;
    simulateClick(removeButton), await (0, _delay.delay)(300);
    let updatedRows = getSectionRows("education");
    if (updatedRows.length >= rows.length) return;
    rows = updatedRows
  }
  await addEducationSection(targetCount)
}
async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  let currentCount = getSectionRows("employment").length;
  if (!(currentCount >= targetCount))
    for (; currentCount < targetCount;) {
      let addButton = getSectionAddButton("employment");
      if (!addButton) return;
      simulateClick(addButton), await (0, _delay.delay)(300);
      let newCount = getSectionRows("employment").length;
      if (newCount <= currentCount) return;
      currentCount = newCount
    }
}
async function adaptEmploymentSectionCount(targetCount) {
  if (targetCount < 0) return;
  let rows = getSectionRows("employment");
  for (; rows.length > targetCount;) {
    let lastRow = rows[rows.length - 1],
      removeButton = getEmploymentRemoveButton(lastRow);
    if (!removeButton) return;
    simulateClick(removeButton), await (0, _delay.delay)(300);
    let updatedRows = getSectionRows("employment");
    if (updatedRows.length >= rows.length) return;
    rows = updatedRows
  }
  await addEmploymentSection(targetCount)
}
