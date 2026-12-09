import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { createSectionResultReporter, findValueInRecord, getEducationOperations, getEmploymentOperations, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { getNormalSectionInfo, addEduExp, collectDatasetRowInfo, getRule } from "./rule";
import { normalizeAvatureDateFillValue } from "./date";
import { isAvatureDefaultTermsConsentRule } from "./answer";
import { getAvatureDatasetEntries, getAvatureDatasetAddScope, trimAvatureDatasetEntries } from "./dataset-entries";
import { STATE_FIELD_LABELS, STATE_PLACEHOLDER_OPTION_TEXTS, FILL_OTHER_EMPLOYER_INPUT_TIMEOUT, FILL_END_DATE_IF_NEEDED_TIMEOUT } from "../../constants/sites/avature";
import { TIMEOUT } from "../../constants/sites/shared";
function normalizeLabel(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").replace(/\*/g, "").toLowerCase();
}
function isStateSelectRule(rule) {
  return rule.type === FIELD_TYPE.SELECT && STATE_FIELD_LABELS.has(normalizeLabel(rule.label));
}
function isSelectElement(node) {
  return !!node && typeof node === "object" && String(node.tagName ?? "").toLowerCase() === "select";
}
function hasSelectableStateOption(select) {
  return !select.disabled && Array.from(select.options || []).some(option => {
    const optionValue = String(option.value ?? "").trim();
    const optionText = normalizeLabel(option.text || option.textContent || "");
    return !option.disabled && !!optionValue && !STATE_PLACEHOLDER_OPTION_TEXTS.has(optionText);
  });
}
function isFreshNotRequiredStateSelect(select, previousOptionNodes) {
  const optionList = Array.from(select.options || []);
  if (!select.disabled || optionList.length !== 1) return false;
  const [onlyOption] = optionList;
  return !previousOptionNodes.includes(onlyOption) && String(onlyOption.value ?? "").trim() === "" && normalizeLabel(onlyOption.text || onlyOption.textContent || "") === "not required";
}
function isNotRequiredStateSelect(select) {
  const optionList = Array.from(select.options || []);
  if (!select.disabled || optionList.length !== 1) return false;
  const [onlyOption] = optionList;
  return String(onlyOption.value ?? "").trim() === "" && normalizeLabel(onlyOption.text || onlyOption.textContent || "") === "not required";
}
function getStateSelects() {
  return typeof document === "undefined" || typeof document.querySelectorAll !== "function" ? [] : Array.from(document.querySelectorAll("select")).filter(select => {
    const fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, .fieldSpec, fieldset");
    const labelText = fieldContainer && getNormalSectionInfo(fieldContainer)?.labelText || "";
    return STATE_FIELD_LABELS.has(normalizeLabel(labelText));
  });
}
export function hasAvatureStateField() {
  return getStateSelects().length > 0;
}
function getOptionsSignature(select) {
  return Array.from(select.options || []).map(option => normalizeLabel(option.text || option.textContent || "")).join("|");
}
export async function waitForAvatureStateOptions(rules, waitOptions: Record<string, any> = {}) {
  const stateRules = rules.filter(isStateSelectRule);
  const initialSelects = stateRules.map(stateRule => stateRule.$input).filter(isSelectElement);
  const initialSnapshots = new Map(initialSelects.map(initialSelect => {
    const matchingRule = stateRules.find(candidateRule => candidateRule.$input === initialSelect);
    return [initialSelect, {
      disabled: initialSelect.disabled,
      optionNodes: Array.from(initialSelect.options || []),
      ruleSignature: (matchingRule?.options || []).map(ruleOption => normalizeLabel(String(ruleOption ?? ""))).join("|")
    }];
  }));
  const getCurrentStateSelects = waitOptions.getStateSelects ?? getStateSelects;
  const notRequiredOptionsBySelect = new Map();
  const observeTarget = initialSelects[0]?.parentElement || initialSelects[0] || (typeof document !== "undefined" ? document.body : undefined);
  try {
    return await waitForCondition(() => {
      const currentStateSelects = getCurrentStateSelects();
      const selectsToCheck = Array.from(new Set([...initialSelects.filter(connectedSelect => connectedSelect.isConnected !== false), ...currentStateSelects])).filter(isSelectElement);
      return selectsToCheck.length !== 0 && selectsToCheck.every(stateSelect => {
        const snapshot: any = initialSnapshots.get(stateSelect);
        if (!snapshot) {
          if (hasSelectableStateOption(stateSelect)) return true;
          if (!isNotRequiredStateSelect(stateSelect)) return false;
          const seenOptionNodes = notRequiredOptionsBySelect.get(stateSelect);
          return seenOptionNodes ? isFreshNotRequiredStateSelect(stateSelect, seenOptionNodes) : (notRequiredOptionsBySelect.set(stateSelect, Array.from(stateSelect.options || [])), false);
        }
        const currentOptionNodes = Array.from(stateSelect.options || []);
        const hasOptionNodesChanged = currentOptionNodes.length !== snapshot.optionNodes.length || currentOptionNodes.some((optionNode, index) => optionNode !== snapshot.optionNodes[index]);
        const hasSignatureChanged = getOptionsSignature(stateSelect) !== snapshot.ruleSignature;
        const hasChanged = hasOptionNodesChanged || hasSignatureChanged || stateSelect.disabled !== snapshot.disabled;
        return hasChanged && (hasSelectableStateOption(stateSelect) || isFreshNotRequiredStateSelect(stateSelect, snapshot.optionNodes));
      });
    }, {
      timeout: waitOptions.timeout ?? 2000,
      interval: waitOptions.interval ?? 50,
      ...(observeTarget ? {
        observeTarget
      } : {})
    });
  } catch (error) {
    console.warn("[Avature] failed while waiting for State options:", error);
    return false;
  }
}
function normalizeChoiceText(value) {
  return String(value ?? "").trim().replace(/[\u2019\u2018]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").toLowerCase();
}
function findExistingOption(select, value, matchOptions: Record<string, any> = {}) {
  const optionList = Array.from(select.options);
  const trimmedValue = value.trim();
  const normalizedValue = normalizeChoiceText(trimmedValue);
  let matchedOption = optionList.find(exactOption => {
    const optionText = exactOption.text.trim();
    const optionValue = exactOption.value.trim();
    return optionText === trimmedValue || optionValue === trimmedValue;
  }) ?? null;
  if (!matchedOption) matchedOption = optionList.find(normalizedOption => {
    const normalizedText = normalizeChoiceText(normalizedOption.text);
    const normalizedOptionValue = normalizeChoiceText(normalizedOption.value);
    return normalizedText === normalizedValue || normalizedOptionValue === normalizedValue;
  }) ?? null;
  if (!(matchedOption || matchOptions.allowContains === false)) matchedOption = optionList.find(choiceOption => {
    const choiceText = normalizeChoiceText(choiceOption.text);
    const choiceValue = normalizeChoiceText(choiceOption.value);
    return (!!choiceText || !!choiceValue) && (isExactChoiceMatch(choiceText, normalizedValue) || !!choiceText && isExactChoiceMatch(normalizedValue, choiceText) || isExactChoiceMatch(choiceValue, normalizedValue) || !!choiceValue && isExactChoiceMatch(normalizedValue, choiceValue));
  }) ?? null;
  return matchedOption;
}
function updateSelect2Display(select, displayText) {
  if (typeof document === "undefined") return;
  const selectId = select.id || select.name;
  if (!selectId) return;
  const fieldContainer = select.closest(".fieldSpec, .datasetField__row, fieldset");
  const renderedSelection = fieldContainer?.querySelector(".select2-selection__rendered") || (Array.from(document.querySelectorAll(".select2-selection__rendered")).find(renderedNode => renderedNode.id === `select2-${selectId}-container`) ?? null);
  if (renderedSelection) {
    renderedSelection.textContent = displayText;
    renderedSelection.setAttribute("title", displayText);
  }
  const labelValueElement = document.getElementById(`${selectId}-labelValue`);
  if (labelValueElement) labelValueElement.textContent = displayText;
}
export function syncSelectElementToExistingOption(select, value, syncOptions: Record<string, any> = {}) {
  const isSelectEnabled = () => select.isConnected && !select.disabled && !select.matches(":disabled");
  if (!isSelectEnabled()) return false;
  const matchedOption = findExistingOption(select, value, {
    allowContains: syncOptions.allowContains
  });
  if (!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled")) return false;
  const isCommitted = () => isSelectEnabled() && matchedOption.selected && select.value === matchedOption.value && select.checkValidity();
  const optionList = Array.from(select.options);
  optionList.forEach(option => {
    option.selected = option === matchedOption;
  });
  select.value = matchedOption.value;
  select.selectedIndex = optionList.indexOf(matchedOption);
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  if (syncOptions.updateSelect2Display) updateSelect2Display(select, matchedOption.text.trim());
  const ownerWindow = select.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : undefined);
  if (!ownerWindow) return isCommitted();
  const jQuery = ownerWindow.jQuery || ownerWindow.$;
  if (typeof jQuery === "function") try {
    jQuery(select).trigger("change");
  } catch {}
  return isCommitted();
}
function isUnselectableSelect2Result(resultOption) {
  const resultText = resultOption.textContent?.trim().toLowerCase() || "";
  return resultOption.classList.contains("select2-results__option--disabled") || resultOption.getAttribute("aria-disabled") === "true" || !resultText || resultText.includes("no results") || resultText.includes("searching") || resultText.includes("loading");
}
function isLoadingSelect2Result(resultOption) {
  const resultText = resultOption.textContent?.trim().toLowerCase() || "";
  return resultOption.classList.contains("loading-results") || resultText.includes("searching") || resultText.includes("loading");
}
function collectControlledIds(ids, element) {
  if (element) for (const attributeName of ["aria-controls", "aria-owns"]) {
    const attributeValue = element.getAttribute(attributeName) || "";
    attributeValue.split(/\s+/).map(rawId => rawId.trim()).filter(Boolean).forEach(controlledId => {
      if (!ids.includes(controlledId)) ids.push(controlledId);
    });
  }
}
function isSelect2ResultsList(element) {
  return !!element && (element.classList?.contains("select2-results__options") || element.getAttribute("role") === "listbox");
}
function resolveSelect2ResultsList(element) {
  return element ? isSelect2ResultsList(element) ? element : element.querySelector(".select2-results__options") : null;
}
function findSelect2ResultsList(select, selection, searchInput) {
  const resultsIds = [];
  collectControlledIds(resultsIds, searchInput);
  collectControlledIds(resultsIds, selection);
  const selectId = select.id || select.name;
  for (const resultsId of (selectId && resultsIds.push(`select2-${selectId}-results`), resultsIds)) {
    const resultsList = resolveSelect2ResultsList(document.getElementById(resultsId));
    if (resultsList) return resultsList;
  }
  for (const selector of [".select2-dropdown .select2-results__options", '.select2-results__options[aria-expanded="true"]', '.select2-results__options[aria-hidden="false"]', ".select2-container--open .select2-results__options"]) {
    const fallbackList = document.querySelector(selector);
    if (fallbackList) return fallbackList;
  }
  return null;
}
function findSelect2SearchInput(select, select2Container) {
  const selectId = select.id || select.name;
  if (selectId) {
    const searchField = document.getElementById(`${selectId}-search__field`);
    if (searchField) return searchField;
  }
  return select2Container.querySelector(".select2-search__field") || document.querySelector(".select2-container--open .select2-search__field") || document.querySelector(".select2-dropdown .select2-search__field");
}
export function getAvatureSelect2ResultMatchScore(optionText, targetValue) {
  return isExactChoiceMatch(optionText, targetValue) ? 100 : 0;
}
function findBestSelect2Result(resultOptions, targetValue) {
  let bestMatch = null;
  for (const resultOption of resultOptions) {
    if (isUnselectableSelect2Result(resultOption)) continue;
    const score = getAvatureSelect2ResultMatchScore(resultOption.textContent?.trim() || "", targetValue);
    if (!(score <= 0 || bestMatch && !(score > bestMatch.score))) bestMatch = {
      option: resultOption,
      score
    };
  }
  return bestMatch?.option ?? null;
}
function findSelect2ResultByText(resultOptions, text) {
  const normalizedText = normalizeChoiceText(text);
  return normalizedText ? resultOptions.find(resultOption => !isUnselectableSelect2Result(resultOption) && normalizeChoiceText(resultOption.textContent?.trim() || "") === normalizedText) ?? null : null;
}
function isEmployerLabel(label) {
  const normalizedLabel = normalizeLabel(label).trim();
  return normalizedLabel === "employer" || normalizedLabel === "company" || normalizedLabel === "company name" || normalizedLabel.includes("employer");
}
function findDatasetEntryRow(element) {
  let ancestor = element?.parentElement ?? null;
  while (ancestor) {
    const ancestorId = ancestor.id || "";
    const ancestorClassName = String(ancestor.className || "");
    if (ancestorId.includes("multipleDatasetEntry_") || ancestorClassName.split(/\s+/).includes("datasetField__row")) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function getDatasetFieldLabelText(fieldContainer) {
  const labelElement = fieldContainer.querySelector("label, legend, .datasetlabelText, .labelText");
  return normalizeLabel(labelElement?.textContent || "").trim();
}
function getTextInput(fieldContainer) {
  return fieldContainer.querySelector('input:not([type="hidden"]), textarea');
}
function findOtherEmployerInput(select) {
  const entryRow = findDatasetEntryRow(select);
  if (!entryRow) return null;
  const fieldContainers = Array.from(entryRow.querySelectorAll(".datasetFieldContainer, .datasetfieldSpec, .fieldSpec"));
  const currentContainer = select.closest(".datasetFieldContainer, .datasetfieldSpec, .fieldSpec");
  const currentIndex = currentContainer ? fieldContainers.indexOf(currentContainer) : -1;
  const followingContainers = currentIndex >= 0 ? fieldContainers.slice(currentIndex + 1) : fieldContainers;
  for (const fieldContainer of followingContainers) {
    const labelText = getDatasetFieldLabelText(fieldContainer);
    if (labelText !== "other" && !labelText.includes("other employer")) continue;
    const textInput = getTextInput(fieldContainer);
    if (textInput) return textInput;
  }
  return null;
}
async function fillOtherEmployerInput(select, employerName) {
  const startTime = Date.now();
  while (Date.now() - startTime < FILL_OTHER_EMPLOYER_INPUT_TIMEOUT) {
    const otherInput = findOtherEmployerInput(select);
    if (otherInput) {
      await fillInputTextField(otherInput, employerName);
      return true;
    }
    await delay(50);
  }
  return false;
}
async function clickSelect2Result(resultOption) {
  resultOption.scrollIntoView({
    block: "nearest",
    behavior: "smooth"
  });
  await delay(100);
  resultOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  resultOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  resultOption.click();
  await delay(200);
}
async function searchAndSelectExactResult(select, selection, searchInput, searchText, timeout) {
  searchInput.focus();
  await delay(100);
  searchInput.value = searchText;
  searchInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  searchInput.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    key: searchText.slice(-1) || "Enter"
  }));
  const startTime = Date.now();
  let settledPollCount = 0;
  while (Date.now() - startTime < timeout) {
    const resultsList = findSelect2ResultsList(select, selection, searchInput);
    const resultOptions = resultsList ? Array.from(resultsList.querySelectorAll(".select2-results__option")) : [];
    const exactOption = findSelect2ResultByText(resultOptions, searchText);
    if (exactOption) {
      await clickSelect2Result(exactOption);
      return true;
    }
    const isLoading = resultOptions.some(isLoadingSelect2Result);
    const hasSettledResults = resultOptions.length > 0 && !isLoading;
    if (hasSettledResults) {
      if ((settledPollCount += 1) >= 4) break;
    } else settledPollCount = 0;
    await delay(100);
  }
  return false;
}
function getFieldSpecLabel(fieldSpec) {
  return fieldSpec.querySelector("label");
}
function getFieldSpecLabelText(fieldSpec) {
  return normalizeLabel(getFieldSpecLabel(fieldSpec)?.textContent || "");
}
function isCoverLetterFileField(fieldSpec) {
  const labelText = getFieldSpecLabelText(fieldSpec);
  const className = fieldSpec.className || "";
  return labelText.includes("cover letter") && !labelText.includes("resume") && /\bFile(Schema)?Field\b/.test(className);
}
function isResumeFileField(fieldSpec) {
  const labelText = getFieldSpecLabelText(fieldSpec);
  const className = fieldSpec.className || "";
  const fileInput = fieldSpec.querySelector('input[type="file"]');
  const inputId = fileInput?.id || "";
  const inputName = fileInput?.name || "";
  return fieldSpec.id === "methodButton--fileFieldSpec" || inputId === "resumeFile" || inputName === "resumeFile" || (labelText.includes("resume") || labelText.includes("cv")) && !labelText.includes("cover letter") && /\bFile(Schema)?Field\b/.test(className);
}
function findUploadDom(isTargetField) {
  const fieldSpecs = Array.from(document.querySelectorAll(".fieldSpec"));
  for (const fieldSpec of fieldSpecs) {
    if (!isTargetField(fieldSpec)) continue;
    const fileInput = fieldSpec.querySelector('input[type="file"]');
    if (fileInput) return {
      container: fieldSpec,
      label: getFieldSpecLabel(fieldSpec),
      input: fileInput,
      uploadedValue: fieldSpec.querySelector("span.screenReaderVisibility, .screenReaderVisibility")
    };
  }
  return {
    container: null,
    label: null,
    input: null,
    uploadedValue: null
  };
}
export function getAvatureCoverLetterUploadDom() {
  return findUploadDom(isCoverLetterFileField);
}
export function getAvatureResumeUploadDom() {
  return findUploadDom(isResumeFileField);
}
export function hasAvatureCoverLetterSlot() {
  const {
    container,
    input
  } = getAvatureCoverLetterUploadDom();
  return !!container && !!input;
}
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function toEditorHtml(value) {
  const text = String(value ?? "").trim();
  return text ? /<\/?[a-z][\s\S]*>/i.test(text) ? text : `<p>${escapeHtml(text).replace(/\n/g, "<br />")}</p>` : "";
}
async function fillTinymceEditor(textarea, value) {
  const editorId = textarea.id;
  if (!editorId) return false;
  const html = toEditorHtml(value);
  if (!html) return false;
  const win = window;
  if (win?.tinymce?.get) {
    const editorStartTime = Date.now();
    let editor = null;
    while (Date.now() - editorStartTime < 2500 && !editor) if (!(editor = win.tinymce.get(editorId))) await delay(100);
    if (editor) {
      textarea.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      await delay(100);
      editor.focus?.();
      editor.setContent(html);
      editor.save?.();
      editor.fire?.("input");
      editor.fire?.("change");
      textarea.dispatchEvent(new Event("input", {
        bubbles: true,
        cancelable: true
      }));
      textarea.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: true
      }));
      return true;
    }
  }
  const iframeId = `${editorId}_ifr`;
  const iframeStartTime = Date.now();
  let iframe = null;
  while (Date.now() - iframeStartTime < 2500 && !iframe) if (!(iframe = document.getElementById(iframeId))) await delay(100);
  const iframeDocument = iframe?.contentDocument;
  const iframeBody = iframeDocument?.body;
  return !!iframeBody && (textarea.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), iframeBody.innerHTML = html, iframeBody.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), iframeBody.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), textarea.value = value, textarea.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), textarea.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), true);
}
function isEditableInput(input) {
  return input.isConnected && !input.matches(":disabled") && !input.readOnly && !input.closest('[aria-disabled="true"], [aria-readonly="true"]');
}
function isInputFilledWith(input, expectedValue) {
  return isEditableInput(input) && input.value === expectedValue && input.checkValidity() && input.getAttribute("aria-invalid") !== "true";
}
export async function fillInputTextField(input, value) {
  if (!input || !value || value.trim() === "" || !isEditableInput(input)) return false;
  const validationClone = input.cloneNode(false);
  validationClone.value = value;
  if (validationClone.value !== value || !validationClone.checkValidity() || validationClone.maxLength >= 0 && value.length > validationClone.maxLength || (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), input.focus(), !isEditableInput(input))) return false;
  if (input instanceof HTMLTextAreaElement) {
    const isEditorFilled = await fillTinymceEditor(input, value);
    if (isEditorFilled) {
      await delay(100);
      return isInputFilledWith(input, value);
    }
  }
  await fillDefaultInputField(input, value);
  await delay(100);
  return isInputFilledWith(input, value);
}
function isCountryOrStateLabel(label) {
  const normalizedLabel = normalizeLabel(label);
  return !(normalizedLabel.includes("code") || normalizedLabel.includes("phone") || normalizedLabel.includes("dial")) && (normalizedLabel.includes("country") || normalizedLabel.includes("state"));
}
export async function fillSelectField(rule, answers) {
  if (!answers || answers.length === 0) return;
  const answer = answers[0];
  if (String(answer ?? "").trim() === "") return;
  const label = rule.label;
  const select = rule.$input;
  if (!select) return;
  const isCountrySelect = select.classList?.contains("countryFieldSelect") ?? false;
  if (!isCountrySelect && isCountryOrStateLabel(label)) {
    const hasExistingSelection = !!select && select.value !== "" && select.selectedIndex > 0;
    if (hasExistingSelection) return;
  }
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  if (isSelect2Select(select)) return fillSelect2Field(rule, String(answer));
  const isSynced = syncSelectElementToExistingOption(select, answer, {
    allowContains: !isCountrySelect
  });
  if (!isSynced) return false;
  const selectedOption = Array.from(select.options).find(option => option.selected);
  await delay(100);
  return !!selectedOption && select.isConnected && !select.disabled && !select.matches(":disabled") && !selectedOption.disabled && !selectedOption.parentElement?.matches("optgroup:disabled") && selectedOption.selected && select.value === selectedOption.value && select.checkValidity();
}
function normalizeMultiSelectValues(values) {
  const valueList = Array.isArray(values) ? values : [values];
  const seenValues = new Set();
  const uniqueValues = [];
  for (const rawValue of valueList) {
    const trimmedValue = String(rawValue ?? "").trim();
    if (!trimmedValue) continue;
    const normalizedValue = normalizeChoiceText(trimmedValue);
    if (!seenValues.has(normalizedValue)) {
      seenValues.add(normalizedValue);
      uniqueValues.push(trimmedValue);
    }
  }
  return uniqueValues.slice(0, 3);
}
function isMultiSelectCommitted(select, expectedValues) {
  if (select.isConnected === false || select.disabled || select.matches?.(":disabled") || typeof select.checkValidity === "function" && !select.checkValidity()) return false;
  const selectedOptions = Array.from(select.options).filter(option => option.selected);
  return expectedValues.every(expectedValue => selectedOptions.some(selectedOption => normalizeChoiceText(selectedOption.text || "") === normalizeChoiceText(expectedValue) || normalizeChoiceText(selectedOption.value || "") === normalizeChoiceText(expectedValue))) && selectedOptions.every(chosenOption => !chosenOption.disabled && !(chosenOption.parentElement?.tagName === "OPTGROUP" && chosenOption.parentElement.disabled) && expectedValues.some(allowedValue => normalizeChoiceText(chosenOption.text || "") === normalizeChoiceText(allowedValue) || normalizeChoiceText(chosenOption.value || "") === normalizeChoiceText(allowedValue)));
}
function syncMultiSelectOptions(select, values) {
  if (select.isConnected === false || select.disabled || select.matches?.(":disabled")) return false;
  const optionList = Array.from(select.options);
  const enabledOptions = optionList.filter(option => !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled));
  const matchedOptions = values.map(value => findExactChoice(enabledOptions, value, textOption => textOption.text, valueOption => valueOption.value));
  if (matchedOptions.some(matchedOption => !matchedOption)) return false;
  const matchedOptionSet = new Set(matchedOptions);
  for (const selectOption of optionList) selectOption.selected = matchedOptionSet.has(selectOption);
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  const ownerWindow = select.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : undefined);
  const jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if (typeof jQuery === "function") try {
    jQuery(select).trigger("change");
  } catch {}
  return isMultiSelectCommitted(select, values);
}
export async function fillMultiSelectField(rule, answers) {
  const values = normalizeMultiSelectValues(answers);
  if (values.length === 0) return;
  const select = rule.$input;
  if (!select) return false;
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  if (!isSelect2Select(select)) return !!syncMultiSelectOptions(select, values) && (await delay(100), isMultiSelectCommitted(select, values));
  for (const value of values) {
    const isFilled = await fillSelect2Field(rule, value, {
      skipExistingOptionSync: true
    });
    if (isFilled !== true) return false;
  }
  return true;
}
function isSelect2Select(select) {
  if (select.classList?.contains("select2-hidden-accessible") || select.hasAttribute?.("data-select2-id")) return true;
  const fieldContainer = select.closest?.(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, fieldset") ?? null;
  if (fieldContainer?.querySelector(".select2-container")) return true;
  const selectId = select.id || select.name;
  return !!selectId && !!document.body.querySelector(`.select2-selection.select2Container${CSS.escape(selectId)}`);
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !answers?.length) return false;
  const getCheckboxLabelText = checkbox => {
    const wrappingLabel = checkbox.closest("label");
    if (wrappingLabel) {
      const labelClone = wrappingLabel.cloneNode(true);
      labelClone.querySelector('input[type="checkbox"]')?.remove();
      return labelClone.textContent?.trim() || "";
    }
    const nextSibling = checkbox.nextElementSibling;
    return nextSibling?.tagName === "SPAN" && nextSibling.textContent?.trim() || "";
  };
  const targetCheckboxes = answers.map(answer => isAvatureDefaultTermsConsentRule(rule) && answer === rule.label ? checkboxes[0] : findExactChoice(checkboxes, answer, getCheckboxLabelText));
  if (targetCheckboxes.some(targetCheckbox => !targetCheckbox)) return false;
  const targetCheckboxSet = new Set(targetCheckboxes);
  const isCheckboxEnabled = enabledCandidate => enabledCandidate.isConnected && !enabledCandidate.disabled && !enabledCandidate.matches(":disabled");
  if (checkboxes.some(blockedCandidate => !blockedCandidate.isConnected || (targetCheckboxSet.has(blockedCandidate) || blockedCandidate.checked !== targetCheckboxSet.has(blockedCandidate)) && !isCheckboxEnabled(blockedCandidate))) return false;
  for (const currentCheckbox of (checkboxes[0].scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), checkboxes)) {
    if (!currentCheckbox.isConnected || (targetCheckboxSet.has(currentCheckbox) || currentCheckbox.checked !== targetCheckboxSet.has(currentCheckbox)) && !isCheckboxEnabled(currentCheckbox)) return false;
    if (currentCheckbox.checked !== targetCheckboxSet.has(currentCheckbox)) currentCheckbox.click();
  }
  await delay(100);
  return checkboxes.every(verifiedCheckbox => verifiedCheckbox.isConnected && verifiedCheckbox.checked === targetCheckboxSet.has(verifiedCheckbox) && (!targetCheckboxSet.has(verifiedCheckbox) || isCheckboxEnabled(verifiedCheckbox)));
}
export async function fillRadioGroupField(rule, answers) {
  const answer = answers?.[0];
  if (!answer) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent) return false;
  radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchedRadios = [];
  for (const radio of radios) {
    if (!radio.isConnected || radio.matches(":disabled")) continue;
    let optionName = "";
    if (radio.getAttribute("data-option-name")) optionName = radio.getAttribute("data-option-name")?.trim() || "";else if (radio.id) {
      const labelForRadio = radioParent.querySelector(`label[for="${CSS.escape(radio.id)}"]`);
      if (labelForRadio) optionName = labelForRadio.textContent?.trim() || "";
    }
    if (!optionName) {
      const siblingLabel = radio.parentElement?.querySelector("label");
      if (siblingLabel) optionName = siblingLabel.textContent?.trim() || "";
    }
    if (optionName.toLowerCase().trim() === answer.toLowerCase().trim()) matchedRadios.push(radio);
  }
  if (matchedRadios.length !== 1) return false;
  const targetRadio = matchedRadios[0];
  let targetLabel = null;
  if (targetRadio.id) targetLabel = radioParent.querySelector(`label[for="${CSS.escape(targetRadio.id)}"]`);
  if (!targetLabel) targetLabel = targetRadio.parentElement?.querySelector("label") || null;
  if (!targetRadio.checked) {
    targetRadio.checked = true;
    targetRadio.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new Event("click", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    if (targetLabel) targetLabel.click();
  }
  await delay(100);
  return targetRadio.isConnected && !targetRadio.matches(":disabled") && targetRadio.checked && targetRadio.validity?.valid !== false;
}
export async function fillDateField(input, value) {
  if (!input || typeof value !== "string" || value.trim() === "") return false;
  const isInputEditable = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!isInputEditable()) return false;
  const normalizedValue = normalizeAvatureDateFillValue(input, value.trim());
  return !!normalizedValue && (value = normalizedValue, input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), input.value = value, input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), await delay(100), isInputEditable() && input.value === normalizedValue && input.validity?.valid !== false);
}
function createRecordResultTracker(sectionReporter, recordIndex, sectionRules, record) {
  let latestSectionResult;
  const recordCallbacks = sectionReporter.forRecord(recordIndex, sectionRules);
  return {
    callbacks: {
      onSectionResultChanged(sectionResult) {
        latestSectionResult = sectionResult;
        recordCallbacks.onSectionResultChanged?.(sectionResult);
      }
    },
    refreshEndDate(endDateResult) {
      const firstRow = latestSectionResult?.rows[0];
      if (!endDateResult || !latestSectionResult || !firstRow) return;
      const endDateField = firstRow.fields.find(field => ["end", "end date"].includes(normalizeLabel(field.label)));
      const endDateLabel = endDateField?.label ?? "End Date";
      const sectionRule = sectionRules[0];
      const endDateRule = sectionRule.children.find(childRule => ["end", "end date"].includes(normalizeLabel(childRule.label)));
      if (endDateRule) endDateRule.$input = endDateResult.input;else sectionRule.children.push({
        type: FIELD_TYPE.DATE,
        label: endDateLabel,
        $input: endDateResult.input,
        required: false
      });
      sectionReporter.forRecord(recordIndex, sectionRules);
      const resultReporter = createSectionResultReporter(latestSectionResult.type, recordCallbacks);
      resultReporter.setLabel(latestSectionResult.label);
      const row = resultReporter.ensureRow(0, record);
      for (const rowField of firstRow.fields) resultReporter.updateField(row, rowField.label, rowField.value, rowField.status);
      resultReporter.updateField(row, endDateLabel, endDateResult.value, endDateField?.status === "skipped" ? "skipped" : endDateResult.filled ? "filled" : "missed");
      resultReporter.emit();
    }
  };
}
export async function fillEducationFields(rules, educations, operationConfig, taskQueue, updateFilledProgress, resolveEducationField, updateSectionResult) {
  const sectionReporter = createSequentialSectionResultReporter("education", {
    updateSectionResult
  }, "Education");
  function findEducationRule(ruleList) {
    return ruleList.find(rule => rule.type === FIELD_TYPE.EDUCATION) ?? null;
  }
  function getEducationWrapper(sectionRule) {
    const children = sectionRule.children || [];
    const anchorElement = children[0]?.$input || children[0]?.$label || sectionRule?.$label;
    const datasetRow = anchorElement?.closest("fieldset.datasetField__row");
    return anchorElement?.closest(".multipleDatasetWrapper") || anchorElement?.closest(".multipleDataset") || datasetRow?.parentElement || datasetRow || getFirstOrderedNodeSafe('.//div[contains(@class, "multipleDatasetWrapper")]', document.body);
  }
  const entryXPath = './/div[contains(@id, "multipleDatasetEntry_") and not(contains(@id, "_sample")) and not(contains(@class, "TableSampleRow"))] | .//fieldset[contains(@class, "datasetField__row") and not(contains(@class, "datasetField__row--sample"))]';
  async function ensureEducationEntry(wrapper, entryIndex) {
    let entryNodes = getOrderedNodesSafe(entryXPath, wrapper);
    return entryIndex < entryNodes.length ? entryNodes[entryIndex] : (await addEduExp(wrapper), await delay(300), (entryNodes = getOrderedNodesSafe(entryXPath, wrapper))[entryIndex] ?? null);
  }
  function dedupeChildRules(children) {
    const seenKeys = new Set();
    const uniqueChildren = [];
    for (const child of children) {
      const normalizedLabel = normalizeLabel(child.label || "");
      if (!normalizedLabel) {
        uniqueChildren.push(child);
        continue;
      }
      const dedupeKey = `${child.type}:${normalizedLabel}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        uniqueChildren.push(child);
      }
    }
    return uniqueChildren;
  }
  function wrapSelectHandlers(handlers, recordIndex, resolveField) {
    const lastFilledValueByInput = new WeakMap();
    const getRecordValue = (valueRule, valueRecord) => findValueInRecord(valueRule.label, valueRecord);
    const fillSelectLikeField = async (fieldRule, fieldRecord, fieldType) => {
      let rawValue;
      const resolveResult = await resolveField?.(fieldRule, fieldRecord, recordIndex);
      if (resolveResult === "handled") return true;
      try {
        rawValue = getRecordValue(fieldRule, fieldRecord);
      } catch {
        return;
      }
      const answerText = Array.isArray(rawValue) ? rawValue[0] : String(rawValue);
      if (!answerText) return;
      const input = fieldRule.$input;
      input?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      await delay(200);
      if (input && lastFilledValueByInput.get(input) === answerText) return;
      if (input) lastFilledValueByInput.set(input, answerText);
      if (input instanceof HTMLSelectElement && isSelect2Select(input)) return fillSelect2Field(fieldRule, answerText);
      const handler = handlers[fieldType];
      if (handler) return handler(fieldRule, fieldRecord);
      if (fieldType === FIELD_TYPE.LISTBOX && handlers[FIELD_TYPE.SELECT]) {
        const listboxAsSelectRule = fieldRule;
        return handlers[FIELD_TYPE.SELECT]?.(listboxAsSelectRule, fieldRecord);
      }
    };
    const fillMultiSelectLikeField = async (multiRule, multiRecord) => {
      const multiResolveResult = await resolveField?.(multiRule, multiRecord, recordIndex);
      return multiResolveResult === "handled" || handlers[FIELD_TYPE.MULTI_SELECT]?.(multiRule, multiRecord);
    };
    return {
      ...handlers,
      [FIELD_TYPE.SELECT]: (selectRule, selectRecord) => fillSelectLikeField(selectRule, selectRecord, FIELD_TYPE.SELECT),
      [FIELD_TYPE.LISTBOX]: (listboxRule, listboxRecord) => fillSelectLikeField(listboxRule, listboxRecord, FIELD_TYPE.LISTBOX),
      [FIELD_TYPE.MULTI_SELECT]: (multiSelectRule, multiSelectRecord) => fillMultiSelectLikeField(multiSelectRule, multiSelectRecord)
    };
  }
  async function fillEducationEntry(entry, children, education, index, handlers, queue, resolveField) {
    const sectionRules = [{
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children
    }];
    const resultTracker = createRecordResultTracker(sectionReporter, index, sectionRules, education);
    const operations = getEducationOperations(sectionRules, [education], wrapSelectHandlers(handlers, index, resolveField), undefined, resultTracker.callbacks);
    operations.forEach(operation => queue.add(operation));
    await queue.run();
    await delay(300);
    const endDateResult = await fillEndDateIfNeeded(entry, education);
    resultTracker.refreshEndDate(endDateResult);
    await delay(300);
  }
  const educationRule = findEducationRule(rules);
  if (!educationRule) {
    console.warn("No education rule found");
    return false;
  }
  const datasetWrapper = getEducationWrapper(educationRule);
  if (!datasetWrapper) {
    console.warn("No multipleDatasetWrapper found for education");
    return false;
  }
  let hasFilledAny = false;
  for (let i = 0; i < educations.length; i++) {
    const entryElement = await ensureEducationEntry(datasetWrapper, i);
    if (!entryElement) continue;
    const childRules = dedupeChildRules(buildChildrenByLabel(entryElement, educationRule.children || []));
    if (childRules.length !== 0) {
      await fillEducationEntry(entryElement, childRules, educations[i], i, operationConfig, taskQueue, resolveEducationField);
      hasFilledAny = true;
    }
  }
  if (hasFilledAny) updateFilledProgress("Education");
  return hasFilledAny;
}
export async function fillEmploymentFields(rules, employments, operationConfig, taskQueue, updateFilledProgress, updateSectionResult) {
  if (!Array.isArray(employments) || employments.length === 0) return false;
  const sectionReporter = createSequentialSectionResultReporter("employment", {
    updateSectionResult
  }, "Employment");
  function findEmploymentRule(ruleList) {
    return ruleList.find(rule => rule.type === FIELD_TYPE.EMPLOYMENT) ?? null;
  }
  function getEmploymentWrapper(sectionRule) {
    const children = sectionRule.children || [];
    const anchorElement = children[0]?.$input || children[0]?.$label || sectionRule?.$label;
    const datasetRow = anchorElement?.closest("fieldset.datasetField__row");
    return anchorElement?.closest(".datasetcontent, .multipleDatasetWrapper, .multipleDataset, .MultipleDatasetEntryFormField") || datasetRow?.parentElement || datasetRow;
  }
  async function ensureEmploymentEntry(wrapper, entryIndex) {
    let entryNodes = getAvatureDatasetEntries(wrapper);
    if (entryIndex < entryNodes.length) return entryNodes[entryIndex];
    const addScope = getAvatureDatasetAddScope(wrapper);
    return addScope ? (await addEduExp(addScope), await delay(500), (entryNodes = getAvatureDatasetEntries(wrapper))[entryIndex] ?? null) : null;
  }
  function dedupeChildRules(children) {
    const seenKeys = new Set();
    const uniqueChildren = [];
    for (const child of children) {
      const normalizedLabel = normalizeLabel(child.label || "");
      if (!normalizedLabel) {
        uniqueChildren.push(child);
        continue;
      }
      const dedupeKey = `${child.type}:${normalizedLabel}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        uniqueChildren.push(child);
      }
    }
    return uniqueChildren;
  }
  function wrapSelectHandlers(handlers) {
    const lastFilledValueByInput = new WeakMap();
    const getRecordValue = (valueRule, valueRecord) => findValueInRecord(valueRule.label, valueRecord);
    const fillSelectLikeField = async (fieldRule, fieldRecord, fieldType) => {
      let rawValue;
      try {
        rawValue = getRecordValue(fieldRule, fieldRecord);
      } catch {
        return;
      }
      const answerText = Array.isArray(rawValue) ? rawValue[0] : String(rawValue);
      if (!answerText) return;
      const input = fieldRule.$input;
      input?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      await delay(200);
      if (input && lastFilledValueByInput.get(input) === answerText) return;
      if (input) lastFilledValueByInput.set(input, answerText);
      if (input instanceof HTMLSelectElement && isSelect2Select(input)) return fillSelect2Field(fieldRule, answerText);
      const handler = handlers[fieldType];
      if (handler) return handler(fieldRule, fieldRecord);
      if (fieldType === FIELD_TYPE.LISTBOX && handlers[FIELD_TYPE.SELECT]) {
        const listboxAsSelectRule = fieldRule;
        return handlers[FIELD_TYPE.SELECT]?.(listboxAsSelectRule, fieldRecord);
      }
    };
    return {
      ...handlers,
      [FIELD_TYPE.SELECT]: (selectRule, selectRecord) => fillSelectLikeField(selectRule, selectRecord, FIELD_TYPE.SELECT),
      [FIELD_TYPE.LISTBOX]: (listboxRule, listboxRecord) => fillSelectLikeField(listboxRule, listboxRecord, FIELD_TYPE.LISTBOX)
    };
  }
  async function fillEmploymentEntry(entry, children, employment, index, handlers, queue) {
    const sectionRules = [{
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: true,
      children
    }];
    const resultTracker = createRecordResultTracker(sectionReporter, index, sectionRules, employment);
    const operations = getEmploymentOperations(sectionRules, [employment], wrapSelectHandlers(handlers), undefined, resultTracker.callbacks);
    operations.forEach(operation => queue.add(operation));
    await queue.run();
    await delay(300);
    const endDateResult = await fillEndDateIfNeeded(entry, employment);
    resultTracker.refreshEndDate(endDateResult);
    await delay(300);
  }
  const employmentRule = findEmploymentRule(rules);
  if (!employmentRule) {
    console.warn("No education rule found");
    return false;
  }
  const hasAnswerValue = value => typeof value === "string" ? value.trim().length > 0 : typeof value === "number" ? Number.isFinite(value) : Array.isArray(value) && value.some(item => typeof item === "string" ? item.trim().length > 0 : typeof item === "number" && Number.isFinite(item));
  if (!employments.every(employmentRecord => employmentRecord && typeof employmentRecord === "object" && !Array.isArray(employmentRecord) && (employmentRule.children || []).some(childRule => {
    try {
      return hasAnswerValue(findValueInRecord(childRule.label, employmentRecord));
    } catch {
      return false;
    }
  }))) return false;
  const datasetWrapper = getEmploymentWrapper(employmentRule);
  if (!datasetWrapper) {
    console.warn("No multipleDatasetWrapper found for employment");
    return false;
  }
  if (!(await trimAvatureDatasetEntries(datasetWrapper, employments.length))) {
    console.warn("[Avature][Employment] native row removal did not reconcile the dataset");
    return false;
  }
  let hasFilledAny = false;
  for (let i = 0; i < employments.length; i++) {
    const entryElement = await ensureEmploymentEntry(datasetWrapper, i);
    if (!entryElement) continue;
    const childRules = dedupeChildRules(buildChildrenByLabel(entryElement, employmentRule.children || []));
    if (childRules.length !== 0) {
      await fillEmploymentEntry(entryElement, childRules, employments[i], i, operationConfig, taskQueue);
      hasFilledAny = true;
    }
  }
  if (hasFilledAny) updateFilledProgress("Employment");
  return hasFilledAny;
}
function shouldAcceptAgreement(rule, record) {
  if (!rule || !record) return false;
  try {
    const rawValue = findValueInRecord(rule.label, record);
    const valueList = Array.isArray(rawValue) ? rawValue : [rawValue];
    return valueList.some(item => isAffirmativeValue(item, rule.label));
  } catch {
    return false;
  }
}
function isAffirmativeValue(value, label) {
  if (value === true) return true;
  if (value === false) return false;
  const normalizedValue = normalizeLabel(String(value ?? ""));
  return !!normalizedValue && (["true", "yes", "y", "1"].includes(normalizedValue) || normalizedValue === normalizeLabel(label));
}
function findCheckboxRule(checkbox, rules) {
  return rules.find(rule => {
    const checkboxes = rule.$checkboxs || [];
    return rule.type === FIELD_TYPE.CHECKBOX && (rule.$input === checkbox || checkboxes.includes(checkbox));
  });
}
export async function fillAgreementField(rules = [], record = {}) {
  const agreementCheckboxes = getOrderedNodesSafe('.//div[contains(@class, "AcceptCheckboxFieldContainer")]//input[@type="checkbox"]', document.body);
  for (const checkbox of agreementCheckboxes) if (checkbox && checkbox.type === "checkbox") {
    const checkboxRule = findCheckboxRule(checkbox, rules);
    if (!shouldAcceptAgreement(checkboxRule, record)) continue;
    if (checkboxRule && isAvatureDefaultTermsConsentRule(checkboxRule)) {
      await fillCheckboxField(checkboxRule, [checkboxRule.label]);
      continue;
    }
    checkbox.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    await delay(100);
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
  }
}
export function buildChildrenByLabel(row, children) {
  const rowInfos = collectDatasetRowInfo(row);
  const rowInfoByLabel = new Map(rowInfos.map(info => [normalizeLabel(info.labelText), info]));
  const childRules = [];
  for (const child of children) {
    const normalizedLabel = normalizeLabel(child.label || "");
    if (!normalizedLabel) continue;
    const rowInfo = rowInfoByLabel.get(normalizedLabel);
    if (!rowInfo) continue;
    const rule = getRule(rowInfo.row, rowInfo.labelElement, child.label, rowInfo.required);
    if (rule) childRules.push(rule);
  }
  return childRules;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileMethodButton = document.querySelector("#methodButton--file");
  const fileFieldSet = document.querySelector<HTMLElement>("#methodButton--fileFieldSetContainer");
  if (fileMethodButton && (!fileFieldSet || fileFieldSet.style.display === "none")) {
    console.info("[Avature][ResumeUpload] activate-method", {
      selector: "#methodButton--file",
      fieldset: fileFieldSet?.id || null
    });
    if (fileFieldSet) fileFieldSet.style.display = "block";
    await delay(100);
    await delay(200);
  } else {
    const resumeFileField = getFirstOrderedNodeSafe('.//div[@id="resumeFileField"]', document.body) as HTMLElement;
    if (resumeFileField) {
      resumeFileField.style.display = "block";
      await delay(100);
      await delay(200);
    }
  }
  const resumeUploadDom = getAvatureResumeUploadDom();
  const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  const fileInput = (resumeUploadDom.input || (fileInputs.length === 1 ? fileInputs[0] : null)) as HTMLInputElement;
  if (!fileInput) {
    console.warn("[Avature][ResumeUpload] input-not-found", {
      fileInputCount: fileInputs.length
    });
    return false;
  }
  {
    console.info("[Avature][ResumeUpload] input-selected", {
      id: fileInput.id || null,
      name: fileInput.name || null,
      source: resumeUploadDom.input ? "resume-field" : "single-file-fallback"
    });
    await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
    await waitForCondition(() => !!findResumeUploadButton(), {
      timeout: 3000,
      observeTarget: document.body
    });
    const uploadButton = findResumeUploadButton() as HTMLButtonElement;
    if (uploadButton) {
      uploadButton.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      await delay(100);
      uploadButton.click();
      await delay(200);
    }
    return !!fileInput.files?.length;
  }
}
function findResumeUploadButton() {
  return getFirstOrderedNodeSafe('.//button[@id="uploadFileResume" and not(@disabled)] | .//div[@id="uploadFileResumeContainer"]//button[contains(@class, "button--primary") and not(@disabled)]', document.body);
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const {
    container,
    input
  } = getAvatureCoverLetterUploadDom();
  if (!container || !input) return false;
  await uploadFiles(input, await fetchCoverLetterPdfAsBlob(coverLetterInfo), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter");
  const isUploaded = await waitForCondition(() => {
    const uploadedValue = getAvatureCoverLetterUploadDom().uploadedValue;
    const uploadedText = uploadedValue?.textContent?.trim() || "";
    return !!uploadedText;
  }, {
    timeout: 5000,
    interval: 100,
    observeTarget: container
  });
  return isUploaded;
}
export async function fillSelect2Field(rule, value, fillOptions: Record<string, any> = {}) {
  if (!value || value.trim() === "") return false;
  const searchText = value;
  const select = rule.$input;
  if (!select || select.isConnected === false || select.disabled || select.matches?.(":disabled")) return false;
  const selectId = select.id || select.name;
  if (!selectId) return false;
  if (!fillOptions.skipExistingOptionSync) {
    const isSynced = syncSelectElementToExistingOption(select, value, {
      allowContains: false,
      updateSelect2Display: true
    });
    if (isSynced) {
      await delay(100);
      return true;
    }
  }
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(200);
  let select2Container = null;
  const selectionByClass = getFirstOrderedNodeSafe(`.//span[contains(@class, "select2-selection") and contains(@class, "select2Container${selectId}")]`, document.body) as HTMLElement;
  if (selectionByClass) select2Container = selectionByClass.closest(".select2-container");
  if (!select2Container) {
    const fieldContainer = select.closest(".fieldSpecContainer, .datasetFieldContainer, .datasetfieldSpec, fieldset");
    if (fieldContainer) select2Container = getFirstOrderedNodeSafe('.//span[contains(@class, "select2-container")]', fieldContainer);
  }
  if (!select2Container) return false;
  const selection = select2Container.querySelector(".select2-selection");
  if (!selection) return false;
  selection.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  selection.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  selection.click();
  await delay(300);
  const openStartTime = Date.now();
  let searchInput = null;
  while (Date.now() - openStartTime < TIMEOUT && !(searchInput = findSelect2SearchInput(select, select2Container))) await delay(50);
  if (!searchInput) return false;
  searchInput.focus();
  await delay(100);
  searchInput.value = searchText;
  searchInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  searchInput.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  await delay(500);
  const searchStartTime = Date.now();
  let matchedOption = null;
  let resultsList = null;
  let latestResultOptions = [];
  while (Date.now() - searchStartTime < TIMEOUT) {
    resultsList = findSelect2ResultsList(select, selection, searchInput);
    const resultOptions = resultsList ? Array.from(resultsList.querySelectorAll(".select2-results__option")) : [];
    latestResultOptions = resultOptions;
    const bestOption = findBestSelect2Result(resultOptions, searchText);
    if (bestOption) {
      matchedOption = bestOption;
      break;
    }
    if ((matchedOption = resultsList?.querySelector(".select2-results__option--highlighted") || document.querySelector(".select2-container--open .select2-results__option--highlighted")) && !isUnselectableSelect2Result(matchedOption) && getAvatureSelect2ResultMatchScore(matchedOption.textContent?.trim() || "", searchText) > 0 || resultOptions.length > 0 && !resultOptions.some(isLoadingSelect2Result) && Date.now() - searchStartTime >= 250) break;
    await delay(50);
  }
  if (!matchedOption || isUnselectableSelect2Result(matchedOption) || getAvatureSelect2ResultMatchScore(matchedOption.textContent?.trim() || "", searchText) <= 0) {
    const otherOption = findSelect2ResultByText(latestResultOptions, "Other");
    if (otherOption && isEmployerLabel(rule.label)) {
      await clickSelect2Result(otherOption);
      return fillOtherEmployerInput(select, searchText);
    }
    if (isEmployerLabel(rule.label)) {
      const isOtherSelected = await searchAndSelectExactResult(select, selection, searchInput, "Other", TIMEOUT);
      if (isOtherSelected) return fillOtherEmployerInput(select, searchText);
    }
    const escapeEvent = new KeyboardEvent("keydown", {
      bubbles: true
    });
    Object.defineProperty(escapeEvent, "key", {
      value: "Escape"
    });
    searchInput.dispatchEvent(escapeEvent);
    return false;
  }
  await clickSelect2Result(matchedOption);
  await delay(100);
  const selectedText = getSelect2ResultText(matchedOption);
  const committedOptions = Array.from(select.selectedOptions).filter(selectedOption => normalizeChoiceText(selectedOption.text) === normalizeChoiceText(selectedText));
  return select.isConnected && !select.disabled && !select.matches(":disabled") && select.checkValidity() && select.getAttribute("aria-invalid") !== "true" && committedOptions.length === 1 && !committedOptions[0].disabled && !committedOptions[0].closest("optgroup[disabled]");
}
function getSelectedOptionText(select) {
  const optionList = Array.from(select.options || []);
  const selectedOption = optionList.find(option => option.selected) || optionList[select.selectedIndex] || optionList.find(valueOption => valueOption.value === select.value);
  if (selectedOption) return String(selectedOption.textContent ?? selectedOption.text ?? "").trim();
  const renderedSelection = findSelect2Selection(select)?.querySelector(".select2-selection__rendered");
  return cleanSelectionText(renderedSelection?.textContent?.trim() || "");
}
function matchesAnyCandidate(text, candidates) {
  const normalizedText = normalizeChoiceText(text);
  return !!normalizedText && candidates.some(candidate => normalizeChoiceText(candidate) === normalizedText);
}
function findUniqueCandidateResult(resultOptions, candidates) {
  const matchingOptions = resultOptions.filter(resultOption => !isUnselectableSelect2Result(resultOption) && matchesAnyCandidate(getSelect2ResultText(resultOption), candidates));
  return matchingOptions.length === 1 ? matchingOptions[0] : null;
}
function getResultsSignature(resultOptions) {
  return resultOptions.filter(resultOption => !isUnselectableSelect2Result(resultOption)).map(enabledOption => `${getSelect2ResultValue(enabledOption)}\u0000${getSelect2ResultText(enabledOption)}`).join("\x01");
}
async function restoreSelectedOption(select, originalText) {
  const isSynced = syncSelectElementToExistingOption(select, originalText, {
    allowContains: false,
    updateSelect2Display: true
  });
  return !!isSynced && getSelectedOptionText(select) === originalText;
}
export async function fillAvatureGeographicCountryField(select, country, countryAliases = [country]) {
  const countryName = String(country ?? "").trim();
  if (!select || !countryName) return false;
  const candidates = Array.from(new Set([countryName, ...countryAliases].map(alias => String(alias).trim()))).filter(Boolean);
  const originalSelection = getSelectedOptionText(select);
  let hasChangedSelection = false;
  const isSelect2 = isSelect2Select(select);
  console.info("[Avature][Country] prefill-start", {
    candidateCount: candidates.length,
    current: originalSelection,
    select2: isSelect2
  });
  if (matchesAnyCandidate(originalSelection, candidates)) {
    console.info("[Avature][Country] already-selected", {
      current: originalSelection
    });
    return true;
  }
  for (const candidate of candidates) {
    const isSynced = syncSelectElementToExistingOption(select, candidate, {
      allowContains: false,
      updateSelect2Display: true
    });
    if (isSynced && matchesAnyCandidate(getSelectedOptionText(select), candidates)) {
      console.info("[Avature][Country] native-committed", {
        selected: getSelectedOptionText(select)
      });
      return true;
    }
    if (isSynced) hasChangedSelection = true;
  }
  if (!isSelect2) {
    if (hasChangedSelection) await restoreSelectedOption(select, originalSelection);
    console.warn("[Avature][Country] native-exact-match-missing", {
      candidateCount: candidates.length,
      current: getSelectedOptionText(select),
      restored: hasChangedSelection
    });
    return false;
  }
  let searchInput = null;
  try {
    const select2Search = await openSelect2Search(select);
    if (!select2Search) return false;
    for (const searchCandidate of (searchInput = select2Search.searchInput, candidates)) {
      const initialSignature = getResultsSignature(getSelect2ResultOptions(select, select2Search.selection, searchInput));
      typeSelect2SearchText(searchInput, searchCandidate);
      const startTime = Date.now();
      let previousSignature = initialSignature;
      let stablePollCount = 0;
      while (Date.now() - startTime < 5000) {
        const resultOptions = getSelect2ResultOptions(select, select2Search.selection, searchInput);
        const isLoading = resultOptions.some(isLoadingSelect2Result);
        const currentSignature = getResultsSignature(resultOptions);
        if (currentSignature && currentSignature === previousSignature) stablePollCount += 1;else stablePollCount = 0;
        previousSignature = currentSignature;
        const matchedOption = findUniqueCandidateResult(resultOptions, candidates);
        const hasResultsChanged = currentSignature !== initialSignature;
        if (matchedOption && !isLoading && hasResultsChanged && stablePollCount >= 1 && (await clickSelect2Result(matchedOption), hasChangedSelection = true, matchesAnyCandidate(getSelectedOptionText(select), candidates))) {
          console.info("[Avature][Country] select2-committed", {
            selected: getSelectedOptionText(select)
          });
          return true;
        }
        if (currentSignature && !isLoading && hasResultsChanged && stablePollCount >= 2) break;
        await delay(100);
      }
    }
  } finally {
    closeAvatureSelect2Search(select, searchInput);
  }
  const isRestored = await restoreSelectedOption(select, originalSelection);
  if (!isRestored) console.warn("[Avature][Country] rollback-failed", {
    reason: "original-selection-not-restored"
  });
  console.warn("[Avature][Country] select2-exact-match-missing", {
    candidateCount: candidates.length,
    current: getSelectedOptionText(select),
    restored: isRestored
  });
  return false;
}
function findSelect2Selection(select) {
  const selectId = select.id || select.name;
  if (!selectId) return null;
  const fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, fieldset");
  const selection = Array.from(fieldContainer?.querySelectorAll(".select2-selection") || []).find(selectionNode => selectionNode.classList.contains(`select2Container${selectId}`));
  return selection || document.querySelector(`.select2-selection.select2Container${selectId}`) || null;
}
function findVisibleSelect2SearchInput(select) {
  const selectId = select.id || select.name;
  if (!selectId) return null;
  const resultsId = `select2-${selectId}-results`;
  return Array.from(document.querySelectorAll<HTMLElement>(".select2-search__field")).find(searchField => searchField.offsetParent !== null && (searchField.getAttribute("aria-controls") === resultsId || searchField.id === `${selectId}-search__field`)) || null;
}
function getSelect2ResultValue(resultOption) {
  const rawValue = resultOption.getAttribute("data-value") || resultOption.getAttribute("value") || resultOption.id || resultOption.getAttribute("data-select2-id") || "";
  const value = rawValue.match(/^li(.+)$/i)?.[1] || rawValue;
  return value.trim();
}
function getSelect2ResultText(resultOption) {
  return (resultOption.textContent || "").replace(/\s+/g, " ").trim();
}
function cleanSelectionText(text) {
  return text.replace(/\s*\u00d7\s*$/u, "").replace(/\s+/g, " ").trim();
}
function splitSelectionTexts(text) {
  return text.split("×").map(part => cleanSelectionText(part)).filter(Boolean);
}
function selectionTextMatches(displayText, expectedText, isMultiple) {
  return isMultiple ? splitSelectionTexts(displayText).includes(expectedText) : cleanSelectionText(displayText) === expectedText;
}
function getSelect2ResultOptions(select, selection, searchInput) {
  const resultsList = findSelect2ResultsList(select, selection, searchInput);
  return resultsList ? Array.from(resultsList.querySelectorAll(".select2-results__option")) : [];
}
function buildInstitutionCandidates(select, resultOptions) {
  const fieldKey = select.id || select.name || "field";
  const candidates = [];
  for (const [index, resultOption] of resultOptions.entries()) {
    if (isUnselectableSelect2Result(resultOption)) continue;
    const value = getSelect2ResultValue(resultOption);
    const text = getSelect2ResultText(resultOption);
    if (value && text) candidates.push({
      candidate_key: `avature-${fieldKey}-${index}`.slice(0, 128),
      value,
      text
    });
  }
  return candidates.slice(0, 25);
}
async function openSelect2Search(select) {
  const selection = findSelect2Selection(select);
  if (!selection) {
    console.warn("[Avature][Education] select2-open-failed", JSON.stringify({
      phase: "selection",
      selectId: select.id || ""
    }));
    return null;
  }
  const visibleSearchInput = findVisibleSelect2SearchInput(select);
  if (visibleSearchInput) return {
    selection,
    searchInput: visibleSearchInput
  };
  selection.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  selection.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  selection.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  selection.click();
  const select2Container = selection.closest(".select2-container");
  const findSearchInput = () => select2Container ? findSelect2SearchInput(select, select2Container) : null;
  const startTime = Date.now();
  while (Date.now() - startTime < 2500) {
    const searchInput = findSearchInput();
    if (searchInput) return {
      selection,
      searchInput
    };
    await delay(50);
  }
  const ownerWindow = select.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : undefined);
  const jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if (typeof jQuery === "function") try {
    jQuery(select).select2?.("open");
  } catch {}
  selection.focus();
  selection.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "ArrowDown",
    code: "ArrowDown"
  }));
  await delay(300);
  const searchInputAfterArrow = findSearchInput();
  if (searchInputAfterArrow) return {
    selection,
    searchInput: searchInputAfterArrow
  };
  selection.focus();
  selection.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Enter",
    code: "Enter"
  }));
  while (Date.now() - startTime < 5000) {
    const searchInputAfterEnter = findSearchInput();
    if (searchInputAfterEnter) return {
      selection,
      searchInput: searchInputAfterEnter
    };
    await delay(50);
  }
  console.warn("[Avature][Education] select2-open-failed", JSON.stringify({
    phase: "search-input",
    selectId: select.id || "",
    hasOpenContainer: !!document.querySelector(".select2-container--open"),
    visibleSearchInputCount: Array.from(document.querySelectorAll<HTMLElement>(".select2-search__field")).filter(searchField => searchField.offsetParent !== null).length,
    dropdownCount: document.querySelectorAll(".select2-dropdown").length
  }));
  return null;
}
export function closeAvatureSelect2Search(select, searchInput) {
  const ownerWindow = select.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : undefined);
  const jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if (typeof jQuery === "function") try {
    jQuery(select).select2?.("close");
  } catch {}
  const selection = findSelect2Selection(select);
  if (selection && document.querySelector(".select2-container--open")) {
    selection.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true
    }));
    selection.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true
    }));
    selection.click();
  }
  if (searchInput) {
    const escapeEvent = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
      code: "Escape"
    });
    for (const [property, keyCode] of [["which", 27], ["keyCode", 27]]) try {
      Object.defineProperty(escapeEvent, property, {
        value: keyCode
      });
    } catch {}
    searchInput.dispatchEvent(escapeEvent);
    searchInput.dispatchEvent(new Event("focusout", {
      bubbles: true
    }));
    searchInput.blur();
  }
}
function typeSelect2SearchText(searchInput, searchText) {
  searchInput.focus();
  searchInput.value = searchText;
  searchInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  searchInput.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    key: searchText.slice(-1) || "Enter"
  }));
}
export async function captureAvatureInstitutionCandidates(select, searchText, keepOpen = false) {
  if (!select || !searchText.trim()) return {
    status: "failed",
    candidates: []
  };
  let searchInput = null;
  try {
    const select2Search = await openSelect2Search(select);
    if (!select2Search) {
      console.warn("[Avature][Education] candidate-capture-failed", JSON.stringify({
        phase: "open",
        selectId: select.id || ""
      }));
      return {
        status: "failed",
        candidates: []
      };
    }
    searchInput = select2Search.searchInput;
    typeSelect2SearchText(searchInput, searchText);
    const startTime = Date.now();
    let previousSignature = "";
    let stablePollCount = 0;
    let candidates = [];
    while (Date.now() - startTime < 5000) {
      const resultOptions = getSelect2ResultOptions(select, select2Search.selection, searchInput);
      const isLoading = resultOptions.some(isLoadingSelect2Result);
      candidates = buildInstitutionCandidates(select, resultOptions);
      const signature = candidates.map(candidate => `${candidate.value}\u0000${candidate.text}`).join("\x01");
      if (isLoading || signature !== previousSignature) stablePollCount = 0;else stablePollCount += 1;
      previousSignature = signature;
      if (!isLoading && stablePollCount >= 2) break;
      await delay(100);
    }
    return {
      status: candidates.length > 0 ? "ready" : "no-results",
      candidates
    };
  } catch (error) {
    console.warn("[Avature][Education] candidate-capture-failed", JSON.stringify({
      phase: "capture",
      selectId: select.id || "",
      reason: error instanceof Error ? error.name : "unknown-error"
    }));
    return {
      status: "failed",
      candidates: []
    };
  } finally {
    if (!keepOpen) closeAvatureSelect2Search(select, searchInput);
  }
}
function findResultForCandidate(resultOptions, candidate) {
  return resultOptions.find(resultOption => !isUnselectableSelect2Result(resultOption) && getSelect2ResultText(resultOption) === candidate.text && getSelect2ResultValue(resultOption) === candidate.value) || null;
}
function isInstitutionCommitted(select, candidate) {
  const selectedOption = Array.from(select.selectedOptions || []).find(option => option.value === candidate.value && cleanSelectionText(option.text) === candidate.text);
  if (!selectedOption) return false;
  const fieldContainer = select.closest(".datasetfieldSpec, .datasetFieldContainer, .fieldSpecContainer, fieldset");
  const renderedSelection = fieldContainer?.querySelector(".select2-selection__rendered") || document.getElementById(`select2-${select.id}-container`);
  if (renderedSelection && !selectionTextMatches(renderedSelection.textContent || "", candidate.text, select.multiple === true)) return false;
  const labelValueElement = document.getElementById(`${select.id}-labelValue`);
  return !labelValueElement || selectionTextMatches(labelValueElement.textContent || "", candidate.text, select.multiple === true);
}
export async function fillResolvedAvatureInstitutionField(select, candidate, searchText) {
  if (!candidate.value.trim() || !candidate.text.trim()) return false;
  if (isInstitutionCommitted(select, candidate)) return true;
  let searchInput = null;
  try {
    const select2Search = await openSelect2Search(select);
    if (!select2Search) return false;
    searchInput = select2Search.searchInput;
    typeSelect2SearchText(searchInput, searchText?.trim() || candidate.text);
    const startTime = Date.now();
    while (Date.now() - startTime < 5000) {
      const matchedOption = findResultForCandidate(getSelect2ResultOptions(select, select2Search.selection, searchInput), candidate);
      if (matchedOption) {
        await clickSelect2Result(matchedOption);
        const commitStartTime = Date.now();
        while (Date.now() - commitStartTime < 2500) {
          if (isInstitutionCommitted(select, candidate)) return true;
          await delay(50);
        }
        break;
      }
      await delay(100);
    }
    return false;
  } catch (error) {
    console.warn("[Avature][Education] exact-commit-failed", {
      reason: error instanceof Error ? error.name : "unknown-error"
    });
    return false;
  } finally {
    closeAvatureSelect2Search(select, searchInput);
  }
}
export function clearAvatureInstitutionField(select) {
  for (const option of Array.from(select.options || [])) option.selected = false;
  select.selectedIndex = -1;
  select.value = "";
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  const ownerWindow = select.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : undefined);
  const jQuery = ownerWindow?.jQuery || ownerWindow?.$;
  if (typeof jQuery === "function") try {
    jQuery(select).trigger("change");
  } catch {}
}
export async function fillEndDateIfNeeded(entry, record) {
  let isCurrent;
  let endDateValue;
  const firstRecord = Array.isArray(record) ? record[0] : record;
  if (!firstRecord) return;
  if ("isCurrent" in firstRecord) isCurrent = firstRecord.isCurrent === true;
  if (isCurrent === true) {
    const currentCheckbox = getFirstOrderedNodeSafe('.//input[@type="checkbox" and (contains(normalize-space(.), "current") or contains(@id, "current") or contains(@name, "current") or parent::label[contains(normalize-space(.), "current")])]', entry) as HTMLInputElement;
    if (currentCheckbox && !currentCheckbox.checked) {
      currentCheckbox.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
      await delay(100);
      currentCheckbox.click();
      currentCheckbox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(300);
    }
    return;
  }
  try {
    const endDateAnswer = findValueInRecord("End Date", firstRecord);
    endDateValue = String(Array.isArray(endDateAnswer) ? endDateAnswer[0] : endDateAnswer);
  } catch {
    try {
      const endAnswer = findValueInRecord("End", firstRecord);
      endDateValue = String(Array.isArray(endAnswer) ? endAnswer[0] : endAnswer);
    } catch {
      endDateValue = undefined;
    }
  }
  if (!endDateValue || endDateValue.trim() === "") return;
  const startTime = Date.now();
  let endDateInput = null;
  const findEndDateInput = () => {
    const endLabel = getFirstOrderedNodeSafe('.//div[contains(@class,"datasetlabelText") and contains(normalize-space(.),"End")] | .//label[contains(normalize-space(.),"End")]', entry) as HTMLElement | HTMLLabelElement;
    const labelFor = endLabel?.getAttribute?.("for")?.trim?.();
    if (labelFor) {
      const labelledInput = document.getElementById(labelFor);
      if (labelledInput) return labelledInput;
    }
    const fieldContainer = endLabel?.closest(".datasetFieldContainer");
    if (fieldContainer) {
      const visibleInput = fieldContainer.querySelector('input[type="month"], input[type="text"]');
      if (visibleInput) return visibleInput;
      const hiddenInput = fieldContainer.querySelector('input[type="hidden"]');
      if (hiddenInput) return hiddenInput;
    }
    const startDateInput = getFirstOrderedNodeSafe('.//div[contains(@class,"datasetlabelText") and contains(normalize-space(.),"Start Date")]/following::input[1]', entry) as HTMLInputElement;
    if (startDateInput?.id) {
      const idMatch = startDateInput.id.match(/^(.+)-(\d+)-(\d+)$/);
      if (idMatch) {
        const endDateInputId = `${idMatch[1]}-${Number(idMatch[2]) + 1}-${idMatch[3]}`;
        const inputById = document.getElementById(endDateInputId);
        if (inputById) return inputById;
      }
    }
    return null;
  };
  while (Date.now() - startTime < FILL_END_DATE_IF_NEEDED_TIMEOUT && !endDateInput) {
    if (!(endDateInput = findEndDateInput())) {
      await delay(200);
      continue;
    }
    if (endDateInput.type === "hidden") {
      await delay(200);
      const refreshedInput = findEndDateInput();
      if (refreshedInput) endDateInput = refreshedInput;
    }
  }
  if (!endDateInput) return;
  const expectedValue = normalizeAvatureDateFillValue(endDateInput, endDateValue.trim());
  await fillDateField(endDateInput, endDateValue.trim());
  const isFilled = endDateInput.value.trim() === expectedValue;
  console.debug("[Avature][EndDate] post-fill readback", {
    inputType: endDateInput.type,
    matched: isFilled
  });
  return {
    input: endDateInput,
    value: endDateValue.trim(),
    filled: isFilled
  };
}
