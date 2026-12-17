import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { getWorkdayAgreementState } from "./agreements";
import { forgetCommittedWorkdayBooleanCheckbox, prepareWorkdayBooleanCheckbox, rememberCommittedWorkdayBooleanCheckbox } from "./boolean-checkbox";
import { prepareQuestionnaireCommit } from "./questionnaire-commit";
import { filterWorkdayReportingSnapshot } from "./reporting";
import { checkpoint } from "../../fill/methods/cancellation";
import { sendToBackground } from "../../platform/messaging";
import { triggerTabEvent } from "../../fill/crawler/utils";
import { fuzzyFindBest, findMatchOption } from "../../fill/crawler/utils/select";
import { isMatched } from "../../fill/methods/answer";
import { normalizeRadioCheckText, getRadioCheckText } from "../../fill/methods/checkbox-label";
import { fillInputTextField, triggerEvents } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { isSameSkill, pickSameSkillOption } from "../../fill/methods/same-skill";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { getEducationTraceRunIdFromRecords, EDUCATION_TRACE_KEY } from "../education-item-trace";
import { MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY, alignMyWorkdayEducationAnswerPairTrackingData } from "./snapshot-alignment";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getMyWorkdayStepState, MYWORKDAY_STEP_CHANGE_EVENT } from "../../core/pagenation";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe, getFirstOrderedNode } from "../../core/xpath";
import { useUrlStore } from "../../store/url";
import { delay } from "./delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { experienceSections, fiberBridge, checkboxControl, checkboxOptions, pageShell, placeholders, searchFields, searchDropdown, answerFormatting, listboxDropdown, pageText, submitTracking, fieldLabels } from "./rules-contract";
import { getWorkdayDatePartsForField, hasWorkdayDateRequiredError } from "./date-parts";
import { isWorkdayInputSelected, isWorkdaySelfIdentifyLabel, isWorkdaySelfIdentifyInputSelected, getRules, myExperienceEmploymentSectionXpath, educationGroupXpath, employmentGroupXpath, getFormSnapshot, getExpRules, isWorkdaySectionRequired } from "./rules";
import { boxText, fillChoicesNow, fillsWhen, holdDescriptions, isRoleDescriptionLabel } from "../../fill/methods/fill-when";
export { getWorkdayResumeUploadInput, hasWorkdayResumeUploadInput, uploadResume } from "./resume-upload";
import { WORKDAY_NAVIGATION_BUTTON_SELECTOR } from "../../constants/navigation";
import { LOWERCASE_ARIA_LABELLEDBY_XPATH, WORKDAY_TEXT_REQUEST_EVENT, WORKDAY_TEXT_RESPONSE_EVENT, WORKDAY_SELECT_REQUEST_EVENT, WORKDAY_SELECT_RESPONSE_EVENT, WORKDAY_DATE_REQUEST_EVENT, WORKDAY_DATE_RESPONSE_EVENT, WORKDAY_CHECKBOX_REQUEST_EVENT, WORKDAY_CHECKBOX_RESPONSE_EVENT, PROMPT_OPTION_CLICK_TARGET_CSS, OPERATIONS_ACTIVE_LISTBOX_CONTAINER_CSS, SEARCH_BOX_INPUT_CSS, ACTIVE_LIST_SEARCH_BOX_CSS, BOOLEAN_ANSWER_MAP, FORM_FIELD_SELECTOR, MAX_SKILL_COUNT, MAX_SKILL_REMOVAL_COUNT } from "../../constants/sites/myworkday";
function buildEducationSectionPredicateXp() {
  const labelledByLower = LOWERCASE_ARIA_LABELLEDBY_XPATH;
  const sectionPredicates = [...experienceSections.educationSectionAutomationIds().map(automationId => `@data-automation-id="${automationId}"`), ...experienceSections.educationSectionLabelledByKeywords().map(keyword => `(contains(${labelledByLower}, "${keyword}") and substring(${labelledByLower}, string-length(${labelledByLower}) - string-length("-section") + 1) = "-section")`), ...experienceSections.educationSectionLabelledByIds().map(labelledById => `${labelledByLower}="${labelledById}"`)];
  return sectionPredicates.join(" or ");
}
let isFiberScriptInjected = false;
async function ensureFiberScriptInjected() {
  if (isFiberScriptInjected) return true;
  try {
    await sendToBackground({
      name: "injectWorkdayFiber"
    });
    isFiberScriptInjected = true;
    return true;
  } catch (error) {
    console.warn("[WorkdayFiber] failed to inject main world script:", error);
    return false;
  }
}
async function setTextViaFiber(input, value) {
  const isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return false;
  const fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  input.setAttribute("data-ti-wd-fiber-id", fiberId);
  const selector = `[data-ti-wd-fiber-id="${fiberId}"]`;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(WORKDAY_TEXT_RESPONSE_EVENT, handleResponse);
      input.removeAttribute("data-ti-wd-fiber-id");
      resolve(false);
    }, fiberBridge.requestTimeoutMs());
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(WORKDAY_TEXT_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        input.removeAttribute("data-ti-wd-fiber-id");
        resolve(!!detail.success);
      }
    }
    document.addEventListener(WORKDAY_TEXT_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(WORKDAY_TEXT_REQUEST_EVENT, {
      detail: {
        selector,
        value,
        requestId
      }
    }));
  });
}
async function selectViaFiber(element, candidates) {
  const isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return false;
  const fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  element.setAttribute("data-ti-wd-fiber-id", fiberId);
  const selector = `[data-ti-wd-fiber-id="${fiberId}"]`;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(WORKDAY_SELECT_RESPONSE_EVENT, handleResponse);
      element.removeAttribute("data-ti-wd-fiber-id");
      resolve(false);
    }, fiberBridge.requestTimeoutMs());
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(WORKDAY_SELECT_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        element.removeAttribute("data-ti-wd-fiber-id");
        resolve(!!detail.success);
      }
    }
    document.addEventListener(WORKDAY_SELECT_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(WORKDAY_SELECT_REQUEST_EVENT, {
      detail: {
        selector,
        candidates,
        requestId
      }
    }));
  });
}
async function setDateViaFiber(dateInput, month, day, year) {
  const isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return {
    success: false,
    error: "main world injection failed"
  };
  const fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  dateInput.setAttribute("data-ti-wd-fiber-id", fiberId);
  const selector = `[data-ti-wd-fiber-id="${fiberId}"]`;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(WORKDAY_DATE_RESPONSE_EVENT, handleResponse);
      dateInput.removeAttribute("data-ti-wd-fiber-id");
      resolve({
        success: false,
        error: "date fiber request timeout"
      });
    }, fiberBridge.requestTimeoutMs());
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(WORKDAY_DATE_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        dateInput.removeAttribute("data-ti-wd-fiber-id");
        resolve({
          success: !!detail.success,
          inputHandled: !!detail.inputHandled,
          parentCommitHandled: !!detail.parentCommitHandled,
          contextCommitHandled: !!detail.contextCommitHandled,
          dateFieldMetadataId: typeof detail.dateFieldMetadataId === "string" ? detail.dateFieldMetadataId : undefined,
          error: typeof detail.error === "string" ? detail.error : undefined
        });
      }
    }
    document.addEventListener(WORKDAY_DATE_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(WORKDAY_DATE_REQUEST_EVENT, {
      detail: {
        selector,
        month,
        day,
        year,
        requestId
      }
    }));
  });
}
async function setCheckboxViaFiber(checkbox, checked = true) {
  const isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return false;
  const fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  checkbox.setAttribute("data-ti-wd-fiber-id", fiberId);
  const selector = `[data-ti-wd-fiber-id="${fiberId}"]`;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(WORKDAY_CHECKBOX_RESPONSE_EVENT, handleResponse);
      checkbox.removeAttribute("data-ti-wd-fiber-id");
      resolve(false);
    }, fiberBridge.requestTimeoutMs());
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(WORKDAY_CHECKBOX_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        checkbox.removeAttribute("data-ti-wd-fiber-id");
        resolve(!!detail.success);
      }
    }
    document.addEventListener(WORKDAY_CHECKBOX_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(WORKDAY_CHECKBOX_REQUEST_EVENT, {
      detail: {
        selector,
        checked,
        requestId
      }
    }));
  });
}
function isEditableInput(input) {
  return !!input && input.isConnected !== false && !input.disabled && !input.readOnly && !input.matches?.(":disabled");
}
function createInputResolver(input) {
  const ownerDoc = input.ownerDocument ?? document;
  const panel = input.closest?.('[aria-labelledby$="-panel"]');
  const panelLabelledBy = panel?.getAttribute("aria-labelledby");
  const formField = input.closest?.('[data-automation-id^="formField-"]');
  const formFieldAutomationId = formField?.getAttribute("data-automation-id");
  const inputId = input.id;
  const inputTagName = input.tagName;
  const inputType = input.getAttribute?.("type");
  const escapeAttrValue = rawValue => rawValue.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const matchesInputShape = candidate => candidate.tagName === inputTagName && candidate.getAttribute("type") === inputType;
  return () => {
    let candidates;
    if (input.isConnected !== false) return input;
    if (panelLabelledBy) {
      if (!formFieldAutomationId) return null;
      const panels = ownerDoc.querySelectorAll(`[aria-labelledby="${escapeAttrValue(panelLabelledBy)}"]`);
      if (panels.length !== 1) return null;
      const formFields = panels[0].querySelectorAll(`[data-automation-id="${escapeAttrValue(formFieldAutomationId)}"]`);
      if (formFields.length !== 1) return null;
      candidates = Array.from(formFields[0].querySelectorAll("input, textarea"));
    } else {
      if (!inputId) return null;
      candidates = Array.from(ownerDoc.querySelectorAll(`[id="${escapeAttrValue(inputId)}"]`));
    }
    const matchingCandidates = candidates.filter(matchesInputShape);
    return matchingCandidates.length === 1 ? matchingCandidates[0] : null;
  };
}
export async function fillMyWorkdayTextField(input, value) {
  const isInputEditable = () => isEditableInput(input);
  if (!isInputEditable() || value == null) return false;
  const text = String(value);
  const resolveInput = createInputResolver(input);
  const isValueCommitted = () => {
    const currentInput = resolveInput();
    return isEditableInput(currentInput) && currentInput.value === text && currentInput.getAttribute?.("aria-invalid") !== "true" && (typeof currentInput.checkValidity !== "function" || currentInput.checkValidity());
  };
  return (await setTextViaFiber(input, text)) ? (await delay(100), isValueCommitted()) : !!isInputEditable() && (await fillInputTextField(input, text), await delay(100), isValueCommitted());
}
function isCheckboxSelected(checkbox) {
  return isWorkdayInputSelected(checkbox);
}
function findLabelForInput(input) {
  if (!input.id || typeof document === "undefined") return null;
  const escapedId = input.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    return document.querySelector(`label[for="${escapedId}"]`);
  } catch {
    return null;
  }
}
function getCheckboxClickTarget(checkbox) {
  const parent = checkbox.parentElement;
  const siblingTarget = parent?.nextElementSibling || parent?.previousElementSibling;
  const clickCandidates = [typeof checkbox.closest === "function" ? checkbox.closest("label") : null, findLabelForInput(checkbox), siblingTarget, parent];
  return clickCandidates.find(candidate => !!candidate && typeof candidate.click === "function") || checkbox;
}
async function waitForCheckboxState(checkbox, timeoutMs = 250, isInTargetState = isCheckboxSelected) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    if (isInTargetState(checkbox)) return true;
    await delay(checkboxControl.confirmPollIntervalMs());
  }
  return !!isInTargetState(checkbox);
}
async function waitForStableCheckboxState(checkbox, isInTargetState, stableMs = checkboxControl.stableMs(), timeoutMs = checkboxControl.stableTimeoutMs()) {
  const startTime = Date.now();
  let stableSince = null;
  while (Date.now() - startTime < timeoutMs) {
    if (isInTargetState(checkbox)) {
      stableSince ??= Date.now();
      if (Date.now() - stableSince >= stableMs) return true;
    } else stableSince = null;
    await delay(checkboxControl.stablePollIntervalMs());
  }
  return false;
}
function dispatchPointerOrMouseEvent(target, eventType) {
  const EventConstructor = eventType.startsWith("pointer") && typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
  target.dispatchEvent(new EventConstructor(eventType, {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function clickElement(element) {
  if (typeof element.click === "function") {
    element.click();
    return;
  }
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function simulateFullClick(element) {
  if (typeof element.dispatchEvent === "function") for (const eventType of ["pointerdown", "mousedown", "pointerup", "mouseup"]) dispatchPointerOrMouseEvent(element, eventType);
  if (typeof element.click === "function") {
    element.click();
    return;
  }
  dispatchPointerOrMouseEvent(element, "click");
}
export async function fillMyWorkdayCheckbox(checkbox, shouldClick = true, isSelected = isCheckboxSelected, targetChecked = true) {
  const isInTargetState = checkboxElement => isSelected(checkboxElement) === targetChecked;
  if (!checkbox || isInTargetState(checkbox)) return;
  const fiberHandled = await setCheckboxViaFiber(checkbox, targetChecked);
  if (!(fiberHandled && (await waitForCheckboxState(checkbox, checkboxControl.fiberConfirmWaitMs(), isInTargetState)))) {
    checkbox.focus();
    checkbox.dispatchEvent(new FocusEvent("focus", {
      bubbles: true,
      cancelable: false,
      view: window
    }));
    if (shouldClick) {
      const clickTarget = getCheckboxClickTarget(checkbox);
      if (clickTarget !== checkbox) simulateFullClick(clickTarget);else clickElement(checkbox);
      let isConfirmed = await waitForCheckboxState(checkbox, checkboxControl.clickConfirmWaitMs(), isInTargetState);
      if (!(isConfirmed || clickTarget === checkbox)) {
        clickElement(checkbox);
        isConfirmed = await waitForCheckboxState(checkbox, checkboxControl.clickConfirmWaitMs(), isInTargetState);
      }
      checkbox.dispatchEvent(new Event("input", {
        bubbles: true,
        cancelable: false
      }));
      checkbox.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
    } else checkbox.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
    checkbox.blur();
    checkbox.dispatchEvent(new FocusEvent("blur", {
      bubbles: true,
      cancelable: false,
      view: window
    }));
  }
}
function getCheckboxOptionText(field, checkbox, index) {
  return field.options?.[index]?.trim() || normalizeRadioCheckText(getRadioCheckText(checkbox));
}
function isCheckboxOptionMatch(optionText, answers, label) {
  const normalizedOption = normalizeRadioCheckText(optionText).replace(/\s+/g, " ");
  const normalizedAnswers = answers.map(rawAnswer => normalizeRadioCheckText(String(rawAnswer)).replace(/\s+/g, " ")).filter(Boolean);
  if (normalizedAnswers.some(answerText => isExactChoiceMatch(normalizedOption, answerText))) return true;
  const firstAnswer = normalizedAnswers[0] || "";
  const lowerLabel = label.toLowerCase();
  const affirmativeTexts = checkboxOptions.affirmativeOptionTexts();
  const haveReadKeywords = checkboxOptions.haveReadKeywords();
  const currentKeywords = checkboxOptions.currentKeywords();
  return firstAnswer === "true" && normalizedOption === affirmativeTexts.true || firstAnswer === "false" && normalizedOption === affirmativeTexts.false || haveReadKeywords.some(keyword => normalizedOption.includes(keyword)) && firstAnswer === "true" || isMatched(normalizedOption, label) && firstAnswer === "true" || firstAnswer === "true" && currentKeywords.some(keyword => normalizedOption.includes(keyword) || lowerLabel.includes(keyword)) || currentKeywords.some(keyword => lowerLabel.includes(keyword)) && firstAnswer === "true";
}
export async function fillMyWorkdayCheckBoxesField(field, answer) {
  checkpoint();
  forgetCommittedWorkdayBooleanCheckbox(field);
  const answers = Array.isArray(answer) ? answer : [answer];
  const agreementState = getWorkdayAgreementState(field);
  if (agreementState !== null) {
    const agreementAnswer = answers.length === 1 ? String(answers[0]).trim().toLowerCase() : "";
    if (agreementAnswer !== "true" && agreementAnswer !== "false") {
      console.info("[MyWorkday][autofill-debug] agreement:no-valid-answer", {
        selected: agreementState,
        required: !!field.required
      });
      return agreementState;
    }
    const targetSelected = agreementAnswer === "true";
    const agreementCheckbox = field.$checkboxs[0];
    console.info("[MyWorkday][autofill-debug] agreement:fill-start", {
      selected: agreementState,
      targetSelected,
      required: !!field.required
    });
    await fillMyWorkdayCheckbox(agreementCheckbox, true, isCheckboxSelected, targetSelected);
    const isSelected = isCheckboxSelected(agreementCheckbox);
    const matchesTarget = isSelected === targetSelected;
    const isComplete = matchesTarget && (!field.required || isSelected);
    console.info("[MyWorkday][autofill-debug] agreement:fill-result", {
      selected: isSelected,
      targetSelected,
      complete: isComplete,
      reason: matchesTarget ? isComplete ? "answer-matched" : "required-unchecked" : "state-not-committed"
    });
    return isComplete;
  }
  if (field.$checkboxs.length === 1 && field.$checkboxs[0].type === "checkbox" && !isWorkdaySelfIdentifyLabel(field.label) && !checkboxOptions.currentJobLabelPattern().test(field.label.trim())) {
    const normalizedAnswers = answers.map(rawAnswer => String(rawAnswer).trim().toLowerCase());
    if (normalizedAnswers.some(normalizedAnswer => BOOLEAN_ANSWER_MAP.has(normalizedAnswer))) {
      if (normalizedAnswers.length !== 1) return false;
      const targetChecked = BOOLEAN_ANSWER_MAP.get(normalizedAnswers[0]);
      const preparedCheckbox = prepareWorkdayBooleanCheckbox(field, targetChecked);
      if (!preparedCheckbox?.isCurrent()) return false;
      const booleanCheckbox = field.$checkboxs[0];
      await fillMyWorkdayCheckbox(booleanCheckbox, true, isCheckboxSelected, targetChecked);
      const isStable = await waitForStableCheckboxState(booleanCheckbox, preparedCheckbox.matchesTarget);
      checkpoint();
      return !!(isStable && preparedCheckbox.matchesTarget()) && (rememberCommittedWorkdayBooleanCheckbox(field, preparedCheckbox), true);
    }
  }
  if (field.$checkboxs.length === 1 && checkboxOptions.currentJobLabelPattern().test(field.label.trim()) && answers.length === 1 && String(answers[0]).trim().toLowerCase() === "false") {
    const currentJobCheckbox = field.$checkboxs[0];
    await fillMyWorkdayCheckbox(currentJobCheckbox, true, isCheckboxSelected, false);
    return !isCheckboxSelected(currentJobCheckbox);
  }
  const isSelfIdentify = isWorkdaySelfIdentifyLabel(field.label);
  const isOptionSelected = isSelfIdentify ? isWorkdaySelfIdentifyInputSelected : isCheckboxSelected;
  for (let i = 0; i < field.$checkboxs.length; i++) {
    const checkbox = field.$checkboxs[i];
    const optionText = getCheckboxOptionText(field, checkbox, i);
    if (optionText && isCheckboxOptionMatch(optionText, answers, field.label)) for (let attempt = 0; attempt < 2 && !isOptionSelected(checkbox) && (await fillMyWorkdayCheckbox(checkbox, true, isOptionSelected), !(!isSelfIdentify || (await waitForStableCheckboxState(checkbox, isOptionSelected)))); attempt++);
  }
  return answers.length > 0 && answers.every(expectedAnswer => field.$checkboxs.some((checkboxNode, index) => {
    const checkboxInput = checkboxNode;
    return checkboxInput.isConnected !== false && !checkboxInput.disabled && !checkboxInput.matches?.(":disabled") && isCheckboxOptionMatch(getCheckboxOptionText(field, checkboxInput, index), [expectedAnswer], field.label) && isOptionSelected(checkboxInput);
  }));
}
export async function fillCountry(countryName = "United States of America") {
  const countryButtonNode = getFirstOrderedNodeSafe(pageShell.countryButtonXp());
  if (!countryButtonNode) return false;
  const countryButton = countryButtonNode;
  return !!isListboxValueMatch(countryButton.textContent, countryName) || fillListboxButtonField(countryButton, [countryName]);
}
function isPlaceholderSelection(text) {
  const normalizedText = normalizeText(text);
  const compactText = toCompactKey(text);
  return !normalizedText || normalizedText === placeholders.selectOneText() || isRepetitionOf(compactText, placeholders.selectOneCompactKey());
}
function areCompactKeysEquivalent(actualKey, expectedKey) {
  return !!(actualKey === expectedKey || isRepetitionOf(actualKey, expectedKey)) || searchFields.countryAliasGroups().some(aliasGroup => aliasGroup.includes(actualKey) && aliasGroup.includes(expectedKey));
}
function isListboxValueMatch(currentText, expectedText) {
  if (isPlaceholderSelection(currentText)) return false;
  const currentKey = toCompactKey(currentText);
  const expectedKey = toCompactKey(expectedText);
  return !!currentKey && !!expectedKey && areCompactKeysEquivalent(currentKey, expectedKey);
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function toCompactKey(value) {
  return normalizeText(value).replace(/[^a-z0-9]/g, "");
}
function toSymbolCompactKey(value) {
  return normalizeText(value).replace(/[^a-z0-9+#.]/g, "");
}
function tokenizeText(value) {
  return normalizeText(value).split(/[^a-z0-9]+/).filter(Boolean);
}
function isRepetitionOf(text, unit) {
  return !!text && !!unit && !(text.length <= unit.length) && text.length % unit.length == 0 && text === unit.repeat(text.length / unit.length);
}
function isNoItemsOption(option) {
  const optionText = normalizeText(option?.textContent);
  return searchFields.noItemsOptionTexts().includes(optionText);
}
function isNoMatchesText(text) {
  return normalizeText(text) === searchFields.noMatchesTextLower();
}
function getOptionsSignature(options) {
  return options.map(option => normalizeText(option?.textContent)).filter(Boolean).join("|");
}
export function findBestWorkdaySearchOption(query, optionNodes, matchOptions: Record<string, any> = {}) {
  const strict = matchOptions.strict ?? true;
  const allowFuzzy = matchOptions.allowFuzzy ?? true;
  const allowExpandedMatch = matchOptions.allowExpandedMatch ?? true;
  const normalizedQuery = normalizeText(query);
  const queryKey = toCompactKey(query);
  const querySymbolKey = toSymbolCompactKey(query);
  const queryHasSymbols = querySymbolKey !== queryKey;
  const queryTokens = tokenizeText(query);
  const canExpandMatch = allowExpandedMatch && (!strict || queryTokens.length > 1 || queryKey.length <= 3);
  const candidates = optionNodes.filter(option => !isNoItemsOption(option));
  if (!queryKey || candidates.length === 0) return null;
  const exactMatch = candidates.find(option => {
    const optionText = option?.textContent;
    const normalizedOption = normalizeText(optionText);
    const optionKey = toCompactKey(optionText);
    const optionSymbolKey = toSymbolCompactKey(optionText);
    const optionHasSymbols = optionSymbolKey !== optionKey;
    const canCompareCompact = !queryHasSymbols && !optionHasSymbols;
    return normalizedOption === normalizedQuery || optionSymbolKey === querySymbolKey || isRepetitionOf(optionSymbolKey, querySymbolKey) || canCompareCompact && (optionKey === queryKey || isRepetitionOf(optionKey, queryKey));
  });
  if (exactMatch) return exactMatch;
  const tokenMatch = queryHasSymbols || !canExpandMatch ? null : candidates.find(option => tokenizeText(option?.textContent).includes(queryKey));
  if (tokenMatch) return tokenMatch;
  if (strict && !queryHasSymbols && queryKey.length <= 3 || strict && !canExpandMatch) return null;
  const searchKey = queryHasSymbols ? querySymbolKey : queryKey;
  const containsMatch = candidates.find(option => {
    const optionKey = queryHasSymbols ? toSymbolCompactKey(option?.textContent) : toCompactKey(option?.textContent);
    return optionKey.length > 0 && optionKey.includes(searchKey);
  });
  if (containsMatch) return containsMatch;
  if (allowFuzzy) {
    const fuzzyMatch = fuzzyFindBest(query, candidates, {
      threshold: strict ? 0.7 : 0.5,
      normalize: text => normalizeText(text)
    });
    if (fuzzyMatch) return fuzzyMatch;
  }
  return !strict && matchOptions.allowFirstCandidateFallback ? candidates[0] ?? null : null;
}
function getSearchFieldRoot(input) {
  return getFirstOrderedNodeSafe(searchDropdown.rootAncestorXp(), input) ?? input.parentElement?.parentElement ?? input;
}
function isMultiSelectRoot(root) {
  const automationId = root?.getAttribute?.("data-automation-id");
  return searchFields.multiSelectRootAutomationIds().includes(automationId ?? "");
}
export async function clearWorkdaySearchSelection(input) {
  if (!input) return false;
  const root = getSearchFieldRoot(input);
  const removeControls = Array.from(root.querySelectorAll(searchDropdown.selectedItemRemoveControlsCss())).filter(control => {
    const controlElement = control;
    return !controlElement.disabled;
  });
  for (const removeControl of removeControls) {
    removeControl.click?.();
    triggerEvents(removeControl, ["mousedown", "mouseup", "click"]);
    await delay(searchDropdown.removeClickDelayMs());
  }
  if (removeControls.length > 0) {
    const observeTarget = typeof Node !== "undefined" && root instanceof Node ? root : undefined;
    await waitForCondition(() => getSelectedItemTexts(root).length === 0, {
      timeout: searchDropdown.clearWaitTimeoutMs(),
      interval: searchDropdown.pollIntervalMs(),
      observeTarget
    });
  }
  input.value = "";
  triggerEvents(input, ["input", "change", "blur"]);
  input.blur?.();
  return removeControls.length > 0;
}
function isSkillsSearchField(input, root) {
  const inputIdKey = toCompactKey(input?.id);
  const inputNameKey = toCompactKey(input?.name);
  const rootAutomationKey = toCompactKey(root?.getAttribute?.("data-automation-id"));
  const rootText = normalizeText(root?.textContent);
  const skillsSection = root?.closest?.('[data-automation-id="skillsSection"], [data-automation-id="formField-skills"], [id*="Skills-section"]');
  return searchFields.skillsFieldKeyKeywords().some(keyword => inputIdKey.includes(keyword) || inputNameKey.includes(keyword) || rootAutomationKey.includes(keyword)) || searchFields.skillsFieldTextKeywords().some(keyword => rootText.includes(keyword)) || !!skillsSection;
}
function isFieldOfStudySearchField(input, root) {
  const inputIdKey = toCompactKey(input?.id);
  const inputNameKey = toCompactKey(input?.name);
  const rootAutomationKey = toCompactKey(root?.getAttribute?.("data-automation-id"));
  const rootText = normalizeText(root?.textContent);
  const fieldOfStudyFormField = input?.closest?.('[data-automation-id="formField-fieldOfStudy"]') || root?.closest?.('[data-automation-id="formField-fieldOfStudy"]');
  return searchFields.fieldOfStudyKeyKeywords().some(keyword => inputIdKey.includes(keyword) || inputNameKey.includes(keyword) || rootAutomationKey.includes(keyword)) || searchFields.fieldOfStudyTextKeywords().some(keyword => rootText.includes(keyword)) || !!fieldOfStudyFormField;
}
function isSchoolSearchField(input, root) {
  const inputIdKey = toCompactKey(input?.id);
  const inputNameKey = toCompactKey(input?.name);
  const rootAutomationKey = toCompactKey(root?.getAttribute?.("data-automation-id"));
  const rootText = normalizeText(root?.textContent);
  const schoolFormField = input?.closest?.('[data-automation-id="formField-school"]') || root?.closest?.('[data-automation-id="formField-school"]');
  return searchFields.schoolFieldKeyKeywords().some(keyword => inputIdKey.includes(keyword) || inputNameKey.includes(keyword) || rootAutomationKey.includes(keyword)) || searchFields.schoolFieldTextKeywords().some(keyword => rootText.includes(keyword)) || !!schoolFormField;
}
function getSelectedItemTexts(root) {
  return root ? getOrderedNodesSafe(searchDropdown.selectedItemsXp(), root).map(item => normalizeText(item?.textContent)).filter(Boolean) : [];
}
/**
 * TailorIT (2026-12-17, engine/README.md "Changes since v4.0"; the owner's Workday skills, "these are skills on my
 * resume, and skills filled on workday / Find the issue and fix it as well": "Docker (Software)" added after "Docker"
 * already showed): the name of each pill a skills box `root` shows, as removeWorkdaySkillsNotIn reads it
 * (workdayPillName: Workday's own label for the item), never the pill's whole text, which may hold words beside its
 * name that no one sees. Exported for its test (src/adapters/workday/engine-skills.browser.test.ts).
 */
export function getSelectedSkillNames(root) {
  return root ? getOrderedNodesSafe(searchDropdown.selectedItemsXp(), root).map(pill => normalizeText(workdayPillName(pill))).filter(Boolean) : [];
}
function isSourceSearchRule(rule) {
  return (rule.type === FIELD_TYPE.SEARCH || rule.type === FIELD_TYPE.MULTI_SELECT) && answerFormatting.sourceQuestionLabels().includes(rule.label);
}
export function getWorkdaySourceSearchProgressRoot(rule) {
  if (!isSourceSearchRule(rule) || !rule.$input) return;
  return rule.$label?.closest?.(FORM_FIELD_SELECTOR) ?? rule.$input.closest?.(FORM_FIELD_SELECTOR) ?? getSearchFieldRoot(rule.$input);
}
export function hasCommittedWorkdaySourceSearchValue(rule) {
  if (isSourceSearchRule(rule)) return getSelectedItemTexts(getWorkdaySourceSearchProgressRoot(rule) ?? null).length > 0;
}
function hasSelectedValue(root, value) {
  const valueKey = toCompactKey(value);
  return !!valueKey && getSelectedItemTexts(root).some(selectedText => {
    const selectedKey = toCompactKey(selectedText);
    return selectedKey === valueKey || isRepetitionOf(selectedKey, valueKey);
  });
}
// TailorIT (2026-12-16, engine/README.md "Changes since v4.0"): a pill is a skill when it is that skill
// (fill/methods/same-skill.ts isSameSkill: "Python (Suggested)" and "Python (Programming Language)" are Python), never one
// that only contains it.
function includesSkillValue(selectedValues, value) {
  return !!String(value ?? "").trim() && selectedValues.some(selectedValue => isSameSkill(selectedValue, value));
}
export function getWorkdaySkillsFillSummary(requestedSkills, selectedSkills, matchedOptions = []) {
  const normalizedRequested = (requestedSkills ?? []).map(skill => String(skill ?? "").trim()).filter(Boolean);
  const normalizedSelected = (selectedSkills ?? []).map(skill => String(skill ?? "").trim()).filter(Boolean);
  const missingSkills = normalizedRequested.filter(requestedSkill => !includesSkillValue(normalizedSelected, requestedSkill) && !matchedOptions.some(({
    requestedValue,
    optionText
  }) => toSymbolCompactKey(requestedValue) === toSymbolCompactKey(requestedSkill) && includesSkillValue(normalizedSelected, optionText)));
  return {
    requestedCount: normalizedRequested.length,
    selectedCount: normalizedSelected.length,
    missingSkills
  };
}
function hasOtherSelectedValue(root, value) {
  const valueKey = toCompactKey(value);
  return !!valueKey && getSelectedItemTexts(root).some(selectedText => {
    const selectedKey = toCompactKey(selectedText);
    return !!selectedKey && selectedKey !== valueKey && !isRepetitionOf(selectedKey, valueKey);
  });
}
const activeInputOwners = new WeakMap();
function hasNoMatchesResult(options = [], container = null) {
  if (options.some(option => isNoMatchesText(option?.textContent))) return true;
  const noMatchesNodes = container ? getOrderedNodesSafe(searchFields.noMatchesNodeXp(searchFields.noMatchesText()), container) : getOrderedNodesSafe(searchFields.activeListNoMatchesNodeXp(searchFields.noMatchesText()));
  return noMatchesNodes.some(node => {
    const title = typeof node.getAttribute === "function" ? node.getAttribute("title") : "";
    return isNoMatchesText(title) || isNoMatchesText(node.textContent);
  });
}
function toDebugSnippet(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
}
function describeSearchField(input, root) {
  return {
    inputId: input.id || undefined,
    inputName: input.name || undefined,
    inputAutomationId: input.getAttribute?.("data-automation-id") || undefined,
    rootAutomationId: root?.getAttribute?.("data-automation-id") || undefined
  };
}
function logSearchDebug(stage, details = {}) {
  console.info(`[MyWorkday][autofill-debug] search:${stage} ${JSON.stringify(details)}`);
}
function isSearchBoxInput(element) {
  return !!element && typeof element.matches === "function" && element.matches(SEARCH_BOX_INPUT_CSS);
}
function isFocusedOrRendered(input) {
  return document.activeElement === input || input.offsetParent !== undefined && input.offsetParent !== null || typeof input.getClientRects === "function" && input.getClientRects().length > 0;
}
function getVisibleActiveListSearchInputs() {
  return typeof document === "undefined" || typeof document.querySelectorAll !== "function" ? [] : Array.from(document.querySelectorAll(ACTIVE_LIST_SEARCH_BOX_CSS)).filter(isFocusedOrRendered);
}
function isElementRendered(element) {
  return element.offsetParent !== undefined && element.offsetParent !== null || typeof element.getClientRects === "function" && element.getClientRects().length > 0;
}
function collectExistingSearchInputs() {
  const existingInputs = new Set(getVisibleActiveListSearchInputs());
  if (typeof document !== "undefined" && isSearchBoxInput(document.activeElement)) existingInputs.add(document.activeElement);
  return existingInputs;
}
function findActiveListContainer(input, activeInput, existingInputs) {
  const getListContainer = element => element && typeof element.closest === "function" ? element.closest(searchDropdown.activeListContainerCss()) : null;
  const isUsableInput = candidateInput => !existingInputs.has(candidateInput) || activeInputOwners.get(candidateInput) === input;
  if (isUsableInput(activeInput)) {
    const activeContainer = getListContainer(activeInput);
    if (activeContainer && isElementRendered(activeContainer)) return activeContainer;
  }
  const fallbackInput = findActiveSearchInput(input, existingInputs, false);
  if (!fallbackInput || !isUsableInput(fallbackInput)) return null;
  const fallbackContainer = getListContainer(fallbackInput);
  return fallbackContainer && isElementRendered(fallbackContainer) ? fallbackContainer : null;
}
function findActiveSearchInput(input, existingInputs = new Set(), allowRootFallback = true) {
  const root = getSearchFieldRoot(input);
  const belongsToInput = candidate => {
    if (candidate === input || activeInputOwners.get(candidate) === input || typeof root.contains === "function" && root.contains(candidate)) return true;
    const inputIdKey = toCompactKey(input?.id);
    const candidateIdKey = toCompactKey(candidate?.id);
    if (inputIdKey && candidateIdKey && inputIdKey === candidateIdKey) return true;
    const inputNameKey = toCompactKey(input?.name);
    const candidateNameKey = toCompactKey(candidate?.name);
    return !!inputNameKey && !!candidateNameKey && inputNameKey === candidateNameKey;
  };
  const isCandidateInput = candidate => belongsToInput(candidate) || !existingInputs.has(candidate);
  if (typeof document !== "undefined" && isSearchBoxInput(document.activeElement) && isCandidateInput(document.activeElement) && (belongsToInput(document.activeElement) || existingInputs.size === 0)) return document.activeElement;
  const visibleInputs = getVisibleActiveListSearchInputs();
  const ownedInput = visibleInputs.find(belongsToInput);
  if (ownedInput) return ownedInput;
  const candidateInput = visibleInputs.find(isCandidateInput);
  return candidateInput || (allowRootFallback ? root.querySelector(SEARCH_BOX_INPUT_CSS) ?? input : null);
}
function openSearchPrompt(input) {
  const root = getSearchFieldRoot(input);
  const promptButton = root.querySelector(searchDropdown.promptButtonCss());
  if (promptButton) triggerEvents(promptButton, ["mousedown", "mouseup", "click"]);else triggerEvents(root, ["mousedown", "mouseup", "click"]);
}
function typeSearchText(input, text) {
  triggerEvents(input, ["focus"]);
  input.focus?.();
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, text);else input.value = text;
  triggerEvents(input, ["input", "change"]);
  const lastChar = text.slice(-1);
  for (const eventType of ["keydown", "keyup"]) input.dispatchEvent(new KeyboardEvent(eventType, {
    bubbles: true,
    cancelable: true,
    key: lastChar,
    code: lastChar ? `Key${lastChar.toUpperCase()}` : "",
    keyCode: lastChar ? lastChar.toUpperCase().charCodeAt(0) : 0
  }));
}
function pressEnter(element) {
  for (const eventType of ["keydown", "keypress", "keyup"]) element.dispatchEvent(new KeyboardEvent(eventType, {
    bubbles: true,
    cancelable: true,
    key: "Enter",
    code: "Enter",
    keyCode: 13
  }));
}
function isActiveListOpen() {
  return typeof document !== "undefined" && typeof document.querySelectorAll === "function" && document.querySelectorAll(searchDropdown.activeListContainerCss()).length > 0;
}
function clickPageOutsideDropdown() {
  if (typeof document === "undefined" || typeof document.elementFromPoint !== "function") return false;
  const listContainer = typeof document.querySelector === "function" ? document.querySelector(searchDropdown.activeListContainerCss()) : null;
  const containerRect = typeof listContainer?.getBoundingClientRect === "function" ? listContainer.getBoundingClientRect() : null;
  const viewportWidth = typeof window !== "undefined" && window.innerWidth || 0;
  const viewportHeight = typeof window !== "undefined" && window.innerHeight || 0;
  const clickX = Math.max(16, Math.min(80, Math.max(16, viewportWidth - 16)));
  let clickY = 120;
  if (containerRect) {
    const aboveY = containerRect.top - 120;
    const belowY = containerRect.bottom + 24;
    if (aboveY >= 80) clickY = aboveY;else if (viewportHeight && belowY <= viewportHeight - 24) clickY = belowY;
  }
  if (viewportHeight) clickY = Math.max(24, Math.min(clickY, viewportHeight - 24));
  const clickTarget = (document.elementFromPoint(clickX, clickY) ?? getFirstOrderedNodeSafe(pageShell.mainContentXp()) ?? document.body ?? document.documentElement) as HTMLElement;
  if (!clickTarget) return false;
  for (const eventType of (clickTarget.focus?.(), ["pointerover", "mouseover", "pointermove", "mousemove", "pointerdown", "mousedown", "pointerup", "mouseup", "click"])) dispatchPointerLikeEvent(clickTarget, eventType, clickX, clickY);
  return true;
}
async function closeSearchDropdownWithEscape(input) {
  if (typeof KeyboardEvent !== "function") return;
  const activeInput = findActiveSearchInput(input) ?? input;
  for (const eventType of ["keydown", "keyup"]) activeInput.dispatchEvent(new KeyboardEvent(eventType, {
    bubbles: true,
    cancelable: true,
    key: "Escape",
    code: "Escape",
    keyCode: 27
  }));
  blurSearchInputs(input);
  await waitForCondition(() => !isActiveListOpen(), {
    timeout: searchDropdown.promptEscapeCloseTimeoutMs(),
    interval: searchDropdown.pollIntervalMs(),
    observeTarget: document.body
  });
}
function blurSearchInputs(input) {
  const activeInput = findActiveSearchInput(input, new Set(), false);
  const inputsToBlur = [activeInput, input].filter((candidate, index, candidates) => !!candidate && candidates.indexOf(candidate) === index);
  for (const element of inputsToBlur) {
    element.blur?.();
    element.dispatchEvent(createFocusEvent("blur"));
    element.dispatchEvent(createFocusEvent("focusout"));
  }
}
function submitSearchText(input) {
  pressEnter(input);
}
function dispatchPointerLikeEvent(target, eventType, clientX, clientY) {
  const isPointerEvent = eventType.startsWith("pointer");
  const isDownEvent = eventType.endsWith("down");
  const eventInit = {
    bubbles: true,
    cancelable: true,
    view: typeof window !== "undefined" ? window : null,
    clientX,
    clientY,
    screenX: clientX,
    screenY: clientY,
    button: 0,
    buttons: isDownEvent ? 1 : 0
  };
  if (isPointerEvent && typeof PointerEvent === "function") {
    target.dispatchEvent(new PointerEvent(eventType, {
      ...eventInit,
      pointerId: 1,
      pointerType: "mouse"
    }));
    return;
  }
  target.dispatchEvent(new MouseEvent(eventType, eventInit));
}
function describeElement(element) {
  return element ? {
    tagName: element.tagName || undefined,
    automationId: element.getAttribute?.("data-automation-id") || undefined,
    role: element.getAttribute?.("role") || undefined,
    ariaLabel: element.getAttribute?.("aria-label") || undefined,
    text: toDebugSnippet(element.textContent)
  } : null;
}
function getOptionClickTarget(option) {
  return (typeof option.querySelector === "function" ? option.querySelector(PROMPT_OPTION_CLICK_TARGET_CSS) : null) ?? option;
}
function describeOptionClick({
  optionItem,
  clickTarget,
  rawClickTarget = null,
  clickTargetInsideOption,
  usedOptionFallback,
  clientX,
  clientY
}: Record<string, any>) {
  return {
    option: describeElement(optionItem),
    clickTarget: describeElement(clickTarget),
    rawClickTarget: describeElement(rawClickTarget),
    clickTargetInsideOption,
    usedOptionFallback,
    ...(clientX !== undefined && clientY !== undefined ? {
      clientX: Math.round(clientX),
      clientY: Math.round(clientY)
    } : {})
  };
}
function clickOptionDirectly(option, clickTarget) {
  triggerEvents(clickTarget, ["focus", "mousedown", "mouseup", "click"]);
  clickTarget.click?.();
  return describeOptionClick({
    optionItem: option,
    clickTarget,
    clickTargetInsideOption: true,
    usedOptionFallback: clickTarget !== option
  });
}
function scrollListForMoreOptions(listContainer) {
  if (!listContainer || typeof listContainer.dispatchEvent !== "function") return false;
  const scrollTop = Number(listContainer.scrollTop) || 0;
  const clientHeight = Number(listContainer.clientHeight) || 0;
  const scrollHeight = Number(listContainer.scrollHeight) || 0;
  const scrollStep = Math.max(96, Math.floor(0.75 * clientHeight) || 160);
  const maxScrollTop = scrollHeight > clientHeight ? scrollHeight - clientHeight : scrollTop + scrollStep;
  const nextScrollTop = Math.min(scrollTop + scrollStep, maxScrollTop);
  return !(nextScrollTop <= scrollTop) && (listContainer.scrollTop = nextScrollTop, listContainer.dispatchEvent(createFocusEvent("scroll")), true);
}
function findVisibleActiveListContainer() {
  if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return null;
  const listContainers = Array.from(document.querySelectorAll(OPERATIONS_ACTIVE_LISTBOX_CONTAINER_CSS));
  return listContainers.find(isElementRendered) ?? null;
}
function clickSearchOption(option) {
  option.scrollIntoView?.({
    block: "center",
    inline: "nearest"
  });
  const fallbackTarget = getOptionClickTarget(option);
  if (typeof option.getBoundingClientRect !== "function" || typeof document === "undefined" || typeof document.elementFromPoint !== "function") return clickOptionDirectly(option, fallbackTarget);
  const optionRect = option.getBoundingClientRect();
  if (!optionRect.width || !optionRect.height) return clickOptionDirectly(option, fallbackTarget);
  const clickX = optionRect.left + Math.min(16, optionRect.width / 2);
  const clickY = optionRect.top + optionRect.height / 2;
  const hitElement = document.elementFromPoint(clickX, clickY);
  const isHitInsideOption = !hitElement || hitElement === option || !!option.contains?.(hitElement);
  const clickTarget = isHitInsideOption ? hitElement ?? option : fallbackTarget;
  for (const eventType of ["pointerover", "mouseover", "pointermove", "mousemove", "pointerdown", "mousedown", "pointerup", "mouseup", "click"]) dispatchPointerLikeEvent(clickTarget, eventType, clickX, clickY);
  option.click?.();
  return describeOptionClick({
    optionItem: option,
    clickTarget,
    rawClickTarget: hitElement,
    clickTargetInsideOption: isHitInsideOption,
    usedOptionFallback: !isHitInsideOption,
    clientX: clickX,
    clientY: clickY
  });
}
export async function fillSearchBoxInputField(input, values, isMulti = false, {
  continueAfterUncommittedOption = false
} = {}) {
  if (!input) {
    console.error("Input element not found");
    return [];
  }
  let targetOption = null;
  const getRoot = () => getSearchFieldRoot(input);
  const root = getRoot();
  const isSkillsField = isSkillsSearchField(input, root);
  const skillSelections = new Map();
  const toValueKey = isSkillsField ? toSymbolCompactKey : toCompactKey;
  // TailorIT (2026-12-17): a skill shows when a pill's name is that skill (getSelectedSkillNames).
  const isValueSelected = value => isSkillsField ? includesSkillValue(getSelectedSkillNames(getRoot()), skillSelections.get(toValueKey(value))?.optionText ?? value) : hasSelectedValue(getRoot(), value);
  const isSchoolField = isSchoolSearchField(input, root);
  const isFieldOfStudyField = isFieldOfStudySearchField(input, root);
  const isEducationField = isSchoolField || isFieldOfStudyField;
  const useStrictMatch = isSkillsField || isSchoolField;
  const shouldFillMultiple = isSkillsField && (isMulti || isMultiSelectRoot(root));
  const disallowFuzzy = isSkillsField || isEducationField;
  const canSkipNonMatchingOptions = !(isSkillsField || isEducationField);
  const canScrollVirtualizedList = isSkillsField || isEducationField;
  const shouldRetryOnMismatch = !shouldFillMultiple && (useStrictMatch || isFieldOfStudyField);
  const isSingleValue = !shouldFillMultiple;
  const canRetryCommit = shouldFillMultiple || isEducationField;
  const mismatchRetryCounts = new Map();
  const commitRetryCounts = new Map();
  let pendingCommitBaseline = null;
  const selectedItemsXpath = searchDropdown.selectedItemsXp();
  const pollIntervalMs = searchDropdown.pollIntervalMs();
  const commitWaitMs = searchDropdown.multiSelectCommitWaitMs();
  const commitRetryLimit = searchDropdown.multiSelectCommitRetryLimit();
  const activeListWaitRetry = searchDropdown.activeListWaitRetry();
  const getSelectedItems = () => getOrderedNodesSafe(selectedItemsXpath, getRoot());
  const waitForValueSelected = value => waitForCondition(() => isValueSelected(value), {
    timeout: commitWaitMs,
    interval: pollIntervalMs
  });
  const waitForSelectedCountAbove = (baselineCount, timeoutMs) => waitForCondition(() => getSelectedItems().length > baselineCount, {
    timeout: timeoutMs,
    interval: pollIntervalMs,
    observeTarget: getRoot() ?? undefined
  });
  const shouldRetryCommit = async value => {
    if (!canRetryCommit || isValueSelected(value)) return false;
    const valueKey = toValueKey(value);
    const retryCount = commitRetryCounts.get(valueKey) ?? 0;
    return !(retryCount >= commitRetryLimit) && (commitRetryCounts.set(valueKey, retryCount + 1), targetOption = null, true);
  };
  for (let valueIndex = 0; valueIndex < values.length; valueIndex += 1) {
    const value = values[valueIndex];
    const currentRoot = getRoot();
    const fieldInfo = describeSearchField(input, currentRoot);
    const valueText = toDebugSnippet(value);
    if (isSingleValue && pendingCommitBaseline !== null) {
      const committedLate = await waitForCondition(() => getSelectedItems().length > pendingCommitBaseline, {
        timeout: commitWaitMs,
        interval: pollIntervalMs,
        observeTarget: getRoot() ?? undefined
      });
      pendingCommitBaseline = null;
      if (committedLate) break;
    }
    if (isValueSelected(value)) {
      if (!shouldFillMultiple) break;
      continue;
    }
    if (!shouldFillMultiple && getSelectedItems().length > 0) {
      await clearWorkdaySearchSelection(input);
      targetOption = null;
      await delay(searchDropdown.settleDelayMs());
    }
    if ((targetOption || getSelectedItems().length > 0) && !shouldFillMultiple) break;
    await delay(searchDropdown.settleDelayMs());
    const existingInputs = collectExistingSearchInputs();
    openSearchPrompt(input);
    await delay(searchDropdown.promptOpenDelayMs());
    const activeInput = (await getTargetOrTimeout(() => findActiveSearchInput(input, existingInputs, false), () => false, existingInputs.size > 0 ? searchDropdown.activeInputWaitRetryStale() : searchDropdown.activeInputWaitRetry())) ?? findActiveSearchInput(input, existingInputs, true) ?? input;
    activeInputOwners.set(activeInput, input);
    const canFindContainer = typeof activeInput.closest === "function";
    const filledCountBefore = getSelectedItems().length;
    let listContainer = findActiveListContainer(input, activeInput, existingInputs) ?? (canFindContainer ? await getTargetOrTimeout(() => findActiveListContainer(input, activeInput, existingInputs), () => false, activeListWaitRetry) : null);
    const optionItemsXpath = searchDropdown.optionItemsXp();
    const activeListOptionItemsXpath = searchDropdown.activeListOptionItemsXp();
    const virtualScrollEveryNRetry = searchDropdown.virtualScrollEveryNRetry();
    const resubmitRetryInterval = searchDropdown.resubmitRetryInterval();
    const defaultOptionStableRetry = searchDropdown.defaultOptionStableRetry();
    const getOptions = () => (listContainer = listContainer ?? findActiveListContainer(input, activeInput, existingInputs)) ? getOrderedNodesSafe(optionItemsXpath, listContainer) : getOrderedNodesSafe(activeListOptionItemsXpath);
    const initialOptionSignature = getOptionsSignature(getOptions());
    const retryAfterMismatch = async () => {
      if (!shouldRetryOnMismatch || !hasOtherSelectedValue(getRoot(), value)) return false;
      const valueKey = toValueKey(value);
      const mismatchCount = mismatchRetryCounts.get(valueKey) ?? 0;
      return !(mismatchCount >= searchDropdown.mismatchRetryLimit()) && (mismatchRetryCounts.set(valueKey, mismatchCount + 1), await clearWorkdaySearchSelection(input), targetOption = null, valueIndex -= 1, true);
    };
    const startedAt = Date.now();
    typeSearchText(activeInput, value + "");
    submitSearchText(activeInput);
    listContainer = listContainer ?? (canFindContainer ? await getTargetOrTimeout(() => findActiveListContainer(input, activeInput, existingInputs), () => false, activeListWaitRetry) : null);
    if (await retryAfterMismatch()) continue;
    let noMatchRetryCount = 0;
    let retryCount = 0;
    let resubmitCount = 0;
    let scrollCount = 0;
    let lastOptionSignature = "";
    let stableCount = 0;
    let hasLoggedNoMatch = false;
    const noMatchStableRetry = isEducationField ? searchDropdown.educationNoMatchStableRetry() : isSkillsField ? searchDropdown.skillsOptionMaxRetry() + 1 : searchDropdown.defaultNoMatchStableRetry();
    const maxSearchOptionRetry = isSkillsField ? searchDropdown.skillsOptionMaxRetry() : searchDropdown.slowOptionMaxRetry();
    let selectedDuringSearch = false;
    // TailorIT (2026-12-16, engine/README.md "Changes since v4.0"; the owner: "you should use only skills in resume"): a
    // skill's result is the resume's skill itself (pickSameSkillOption), never one containing it ("SQL" is not
    // "Microsoft SQL Server") or near it.
    const findMatchingOption = (candidateOptions, matchOptions: Record<string, any> = {}) => isSkillsField ? pickSameSkillOption(value + "", candidateOptions.filter(option => !isNoItemsOption(option))) : findBestWorkdaySearchOption(value + "", candidateOptions, {
      strict: matchOptions.strict ?? useStrictMatch,
      allowFuzzy: !disallowFuzzy,
      allowFirstCandidateFallback: false,
      allowExpandedMatch: !isSchoolField
    });
    logSearchDebug("start", {
      field: fieldInfo,
      value: valueText,
      valueIndex,
      valuesCount: values.length,
      multi: isMulti,
      shouldFillMultiple,
      noMatchStableRetry,
      maxSearchOptionRetry
    });
    targetOption = await getTargetOrTimeout(() => {
      if (isValueSelected(value)) {
        selectedDuringSearch = true;
        logSearchDebug("selected-during-search", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount
        });
        return null;
      }
      if (isSingleValue && getSelectedItems().length > filledCountBefore) {
        selectedDuringSearch = true;
        logSearchDebug("committed-during-search", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          filledCountBeforeSelect: filledCountBefore,
          filledCountAfterSelect: getSelectedItems().length
        });
        return null;
      }
      const options = getOptions();
      const optionSignature = getOptionsSignature(options);
      const optionsAreStale = !!initialOptionSignature && optionSignature === initialOptionSignature;
      if (optionsAreStale) {
        const strictMatchedOption = findMatchingOption(options, {
          strict: true
        });
        if (strictMatchedOption) logSearchDebug("match", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          optionText: toDebugSnippet(strictMatchedOption.textContent),
          optionsAreStale: true,
          optionsCount: options.length
        });
        return strictMatchedOption;
      }
      const matchedOption = findMatchingOption(options);
      if (matchedOption) logSearchDebug("match", {
        field: fieldInfo,
        value: valueText,
        elapsedMs: Date.now() - startedAt,
        retryCount,
        resubmitCount,
        optionText: toDebugSnippet(matchedOption.textContent),
        optionsAreStale: false,
        optionsCount: options.length
      });
      return matchedOption;
    }, () => {
      if (isValueSelected(value)) {
        selectedDuringSearch = true;
        logSearchDebug("selected-during-search", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount
        });
        return true;
      }
      if (isSingleValue && getSelectedItems().length > filledCountBefore) {
        selectedDuringSearch = true;
        logSearchDebug("committed-during-search", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          filledCountBeforeSelect: filledCountBefore,
          filledCountAfterSelect: getSelectedItems().length
        });
        return true;
      }
      retryCount += 1;
      const options = getOptions();
      const optionSignature = getOptionsSignature(options);
      const optionsAreStale = !!initialOptionSignature && optionSignature === initialOptionSignature;
      const matchedOption = optionsAreStale ? findMatchingOption(options, {
        strict: true
      }) : findMatchingOption(options);
      if (matchedOption) {
        noMatchRetryCount = 0;
        lastOptionSignature = "";
        stableCount = 0;
        return false;
      }
      const hasNoMatches = hasNoMatchesResult(options, listContainer);
      const hasSearchableOptions = options.some(option => !isNoItemsOption(option));
      if (hasNoMatches) {
        if (!hasLoggedNoMatch) {
          hasLoggedNoMatch = true;
          logSearchDebug("no-match-observed", {
            field: fieldInfo,
            value: valueText,
            elapsedMs: Date.now() - startedAt,
            retryCount,
            resubmitCount,
            noMatchStableRetry,
            optionsCount: options.length,
            hasSearchableOptions
          });
        }
        lastOptionSignature = "";
        stableCount = 0;
        noMatchRetryCount += 1;
        const shouldSkipNoMatch = noMatchRetryCount >= noMatchStableRetry;
        if (shouldSkipNoMatch) logSearchDebug("no-match-skip", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          noMatchRetryCount,
          noMatchStableRetry,
          optionsCount: options.length,
          hasSearchableOptions
        });
        return shouldSkipNoMatch;
      }
      if (canScrollVirtualizedList && hasSearchableOptions && !hasNoMatches && retryCount % virtualScrollEveryNRetry == 0 && scrollListForMoreOptions(listContainer ?? findVisibleActiveListContainer())) {
        scrollCount += 1;
        logSearchDebug("virtualized-scroll", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          scrollCount,
          optionsCount: options.length,
          optionSignature: toDebugSnippet(optionSignature)
        });
        return false;
      }
      const canResubmit = shouldFillMultiple || isSkillsField || isEducationField;
      const shouldResubmit = canResubmit && options.length > 0 && retryCount % resubmitRetryInterval == 0 && (shouldFillMultiple || resubmitCount < 1);
      if (shouldResubmit) {
        const currentInput = findActiveSearchInput(input);
        typeSearchText(currentInput, value + "");
        submitSearchText(currentInput);
        resubmitCount += 1;
        logSearchDebug("resubmit", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          optionsCount: options.length,
          optionsAreStale
        });
      }
      if (canSkipNonMatchingOptions && hasSearchableOptions && !hasNoMatches && (resubmitCount > 0 || retryCount >= resubmitRetryInterval)) {
        if (optionSignature === lastOptionSignature) stableCount += 1;else {
          lastOptionSignature = optionSignature;
          stableCount = 1;
        }
        const shouldSkipNonMatching = stableCount >= defaultOptionStableRetry;
        if (shouldSkipNonMatching) logSearchDebug("non-matching-options-skip", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          stableCount,
          optionsCount: options.length,
          optionSignature: toDebugSnippet(optionSignature)
        });
        return shouldSkipNonMatching;
      }
      lastOptionSignature = "";
      stableCount = 0;
      noMatchRetryCount = 0;
      return false;
    }, maxSearchOptionRetry);
    if (!(await retryAfterMismatch())) {
      if (selectedDuringSearch) {
        logSearchDebug("end-selected-during-search", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount
        });
        if (!shouldFillMultiple) break;
        continue;
      }
      if (targetOption) {
        if (isSkillsField) skillSelections.set(toValueKey(value), {
          requestedValue: String(value),
          optionText: targetOption.textContent?.trim() ?? ""
        });
        const clickInfo = clickSearchOption(targetOption);
        let filledCountAfter = getSelectedItems().length;
        const didCommitAfterClick = await waitForSelectedCountAbove(filledCountBefore, searchDropdown.clickCommitWaitMs());
        if (didCommitAfterClick) filledCountAfter = getSelectedItems().length;
        if (!didCommitAfterClick) {
          pressEnter(activeInput);
          const didCommitAfterEnter = await waitForSelectedCountAbove(filledCountBefore, commitWaitMs);
          filledCountAfter = getSelectedItems().length;
          if (isSingleValue && !didCommitAfterEnter && filledCountAfter <= filledCountBefore) pendingCommitBaseline = filledCountBefore;
        }
        logSearchDebug("end-option-clicked", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount,
          resubmitCount,
          didCommitAfterClick,
          filledCountBeforeSelect: filledCountBefore,
          filledCountAfterSelect: filledCountAfter,
          click: clickInfo
        });
        triggerEvents(activeInput, ["keypress"]);
        if (filledCountAfter <= filledCountBefore && !(await waitForValueSelected(value)) && (await shouldRetryCommit(value))) {
          valueIndex -= 1;
          continue;
        }
        if (!shouldFillMultiple) {
          if (continueAfterUncommittedOption && getSelectedItems().length <= filledCountBefore) {
            targetOption = null;
            continue;
          }
          break;
        }
        await delay(searchDropdown.multiNextValueDelayMs());
        triggerEvents(activeInput, ["keypress"]);
      } else logSearchDebug("end-no-option", {
        field: fieldInfo,
        value: valueText,
        elapsedMs: Date.now() - startedAt,
        retryCount,
        resubmitCount,
        noMatchRetryCount,
        maxSearchOptionRetry
      });
    }
  }
  triggerTabEvent(input);
  await delay(searchDropdown.closeAfterTabDelayMs());
  await closeSearchDropdownWithEscape(input);
  blurByClickingMainContent({
    allowPageClickFallback: isActiveListOpen()
  });
  await waitForCondition(() => !isActiveListOpen(), {
    timeout: searchDropdown.promptCloseTimeoutMs(),
    interval: searchDropdown.pollIntervalMs(),
    observeTarget: document.body
  });
  blurSearchInputs(input);
  return [...skillSelections.values()];
}
export async function fillMyWorkdaySearchRule(rule, values) {
  await fillSearchBoxInputField(rule.$input, values, false, {
    continueAfterUncommittedOption: isSourceSearchRule(rule)
  });
  return hasCommittedWorkdaySourceSearchValue(rule);
}
function blurByClickingMainContent({
  allowPageClickFallback = false
} = {}) {
  const mainContent = getFirstOrderedNodeSafe(pageShell.mainContentXp()) as HTMLElement;
  if (allowPageClickFallback) clickPageOutsideDropdown();
  if (mainContent) {
    mainContent.focus?.();
    if (allowPageClickFallback) mainContent.click?.();
    const clickRepeat = pageShell.containerBlurClickRepeat();
    for (let i = 0; i < clickRepeat; i++) {
      triggerEvents(mainContent, ["click"]);
      triggerEvents(mainContent, ["mousedown"]);
      triggerEvents(mainContent, ["mouseup"]);
    }
  }
}
export async function fillListboxButtonField(button, values) {
  const initialText = getButtonText(button);
  const fiberSelected = await selectViaFiber(button, values);
  if (fiberSelected && (await isListboxValueStablyCommitted(button, values, initialText))) return true;
  const controlsId = button.getAttribute("aria-controls");
  const optionsXpath = controlsId ? listboxDropdown.optionsByIdXp(controlsId) : listboxDropdown.optionsXp();
  const pollIntervalMs = listboxDropdown.waitPollIntervalMs();
  const optionWaitMs = listboxDropdown.optionWaitMs();
  const commitWaitMs = listboxDropdown.commitWaitMs();
  const attemptLimit = listboxDropdown.domAttemptLimit();
  let matchedOption = null;
  for (let attempt = 0; attempt < attemptLimit; attempt += 1) {
    if (getOrderedNodesSafe(optionsXpath).length === 0) dispatchClick(button);
    await waitForCondition(() => getOrderedNodesSafe(optionsXpath).length > 0, {
      timeout: optionWaitMs,
      interval: pollIntervalMs,
      observeTarget: document.body
    });
    const options = getOrderedNodesSafe(optionsXpath);
    for (const value of values) if (matchedOption = findMatchOption(options, value)) break;
    if (!matchedOption) break;
    const option = matchedOption;
    triggerEvents(option, ["mousedown", "mouseup", "click"]);
    await waitForCondition(() => isListboxValueCommitted(button, values, initialText, option), {
      timeout: commitWaitMs,
      interval: pollIntervalMs,
      observeTarget: button
    });
    if ((await isListboxValueStablyCommitted(button, values, initialText, option)) || (option.click?.(), await waitForCondition(() => isListboxValueCommitted(button, values, initialText, option), {
      timeout: commitWaitMs,
      interval: pollIntervalMs,
      observeTarget: button
    }), await isListboxValueStablyCommitted(button, values, initialText, option))) return true;
  }
  if (button.attributes.getNamedItem("aria-expanded")?.value === "true") {
    dispatchClick(button);
    await waitForCondition(() => getOrderedNodesSafe(optionsXpath).length === 0, {
      timeout: optionWaitMs,
      interval: pollIntervalMs,
      observeTarget: document.body
    });
  }
  return !!(matchedOption && (await isListboxValueStablyCommitted(button, values, initialText, matchedOption)));
}
function isElementAttached(element) {
  return !!element && element.isConnected !== false && (typeof document.contains !== "function" || document.contains(element) || element.isConnected !== false);
}
function normalizeRuleLabel(label) {
  return (label || "").replace("*", "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findMatchingRule(rule, rules) {
  const normalizedLabel = normalizeRuleLabel(rule.label);
  return rules.find(candidate => candidate.type === rule.type && normalizeRuleLabel(candidate.label) === normalizedLabel);
}
export async function fillMyWorkdayListboxRule(rule, values, loadRules = getRules) {
  const filled = !!isElementAttached(rule.$input) && (await fillListboxButtonField(rule.$input, values));
  if (filled) return true;
  const refreshedRule = findMatchingRule(rule, await loadRules());
  return !!refreshedRule && refreshedRule.$input !== rule.$input && (Object.assign(rule, refreshedRule), await fillListboxButtonField(rule.$input, values));
}
export function prepareMyWorkdayQuestionnaireListboxRule(rule, values) {
  return prepareQuestionnaireCommit(rule, values, selectViaFiber);
}
function dispatchClick(element) {
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function normalizeListboxText(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function getButtonText(button) {
  return normalizeListboxText(button.textContent || "");
}
function isPlaceholderText(text) {
  return !text || text === placeholders.selectOneText();
}
function isListboxValueCommitted(button, values, initialText, option) {
  if (button.isConnected === false && typeof document.contains === "function" && !document.contains(button)) return false;
  const currentText = getButtonText(button);
  if (isPlaceholderText(currentText)) return false;
  const expectedTexts = [...values.map(value => normalizeListboxText(value)), normalizeListboxText(option?.textContent || "")].filter(Boolean);
  return !!expectedTexts.some(expectedText => currentText === expectedText || currentText.includes(expectedText) || expectedText.includes(currentText)) || !!option && currentText !== initialText;
}
async function isListboxValueStablyCommitted(button, values, initialText, option?) {
  return !!isListboxValueCommitted(button, values, initialText, option) && (await delay(listboxDropdown.stableCommitWaitMs()), isListboxValueCommitted(button, values, initialText, option));
}
/** A Workday skill pill's name: its prompt option's label, else its text. */
function workdayPillName(pill) {
  const option = pill?.querySelector?.('[data-automation-id="promptOption"]');
  return option?.getAttribute?.("data-automation-label") || option?.textContent || pill?.textContent || "";
}
/**
 * TailorIT (2026-12-16, engine/README.md "Changes since v4.0"; the owner: "Currently there is some skills that is not
 * mentioned on skills on my resume on workday", "you should use only skills in resume"): removes every pill of the
 * skills box `searchInput` searches that is none of `keep` (isSameSkill), one at a time, reading the pills again after
 * each, as Workday draws its list again on a removal (the reference clicked the delete marks it had read once, and those
 * of a list drawn again were no longer the page's, so Workday's own suggestions stayed); it stops when none is left, at
 * one that does not go, or after MAX_SKILL_REMOVAL_COUNT. How many it removed. Exported for its test
 * (src/adapters/workday/engine-skills.browser.test.ts).
 * 2026-12-17 (the owner's Workday skills: "Docker" and "Docker (Software)", "Terraform" and "Terraform (Software)" both
 * shown): a pill that is only skills of `keep` a pill before it is already (isSameSkill) is removed too, so each skill
 * shows once, the first pill showing it kept.
 */
export async function removeWorkdaySkillsNotIn(searchInput, keep) {
  const stray = () => {
    const shown = new Set();
    return getOrderedNodesSafe(searchDropdown.selectedItemsXp(), getSearchFieldRoot(searchInput)).filter(pill => {
      const skills = keep.filter(skill => isSameSkill(workdayPillName(pill), skill)).map(skill => toSymbolCompactKey(skill));
      const again = skills.every(skill => shown.has(skill));
      skills.forEach(skill => shown.add(skill));
      return again;
    });
  };
  let removed = 0;
  for (let left = stray(); left.length > 0 && removed < MAX_SKILL_REMOVAL_COUNT; left = stray()) {
    const control = left[0].querySelector('[data-automation-id="DELETE_charm"]') ?? left[0].querySelector(searchDropdown.selectedItemRemoveControlsCss());
    if (!control) break;
    triggerEvents(control, ["mousedown", "mouseup", "click"]);
    const gone = await waitForCondition(() => stray().length < left.length, {
      timeout: searchDropdown.clearWaitTimeoutMs(),
      interval: searchDropdown.pollIntervalMs(),
      observeTarget: getSearchFieldRoot(searchInput) ?? undefined
    });
    if (!gone) break;
    removed += 1;
    await delay(searchDropdown.removeClickDelayMs());
  }
  return removed;
}
/**
 * TailorIT (2026-12-16, docs/SPEC-AMENDMENTS.md §64; fill-when.ts): whether the skills box takes skills now, under the
 * person's Advanced settings: by whether it shows a chosen skill already (a pill: getSelectedItemTexts) and whether its
 * form field is required (isWorkdaySectionRequired). No box: none taken.
 */
export function workdaySkillsWritable(): boolean {
  const when = fillChoicesNow().skills;
  if (when === "always") return true;
  const searchInput = getFirstOrderedNode('//*[@data-automation-id="skillsSection" or @data-automation-id="formField-skills" or contains(@id, "skills")]//input[@placeholder="Search"]') as HTMLInputElement | null;
  if (!searchInput) return false;
  const holds = getSelectedItemTexts(getSearchFieldRoot(searchInput)).length > 0;
  const section = searchInput.closest('[data-automation-id^="formField-"]');
  return fillsWhen(when, holds, section !== null && isWorkdaySectionRequired(section));
}

/** TailorIT (2026-12-16, §64): each job row's title, company and description as the page shows them, read before
 *  preclickAddButtons deletes the rows to add them again (fill-when.ts holdDescriptions), so a description the person
 *  or Workday's résumé parse wrote is kept under "if empty", "if empty and only required" and "leave". Nothing is read
 *  under "always" (the rows' descriptions are the resume's again, as before). */
async function holdEmploymentDescriptions() {
  if (fillChoicesNow().descriptions === "always") {
    holdDescriptions([]);
    return;
  }
  const rows = [];
  for (const rule of await getExpRules()) {
    const children = Array.isArray(rule?.children) ? rule.children : [];
    const read = test => boxText(children.find(child => test(String(child?.label ?? "").trim()))?.$input);
    rows.push({
      title: read(label => /^(?:job\s+)?title$/i.test(label)),
      company: read(label => /^company(?:\s+name)?$/i.test(label)),
      description: read(isRoleDescriptionLabel)
    });
  }
  holdDescriptions(rows);
}
export async function fillSkills(skills) {
  const skillsToFill = (skills ?? []).slice(0, MAX_SKILL_COUNT);
  if (skillsToFill.length === 0) return false;
  await delay(150);
  blurByClickingMainContent();
  const searchInput = getFirstOrderedNode('//*[@data-automation-id="skillsSection" or @data-automation-id="formField-skills" or contains(@id, "skills")]//input[@placeholder="Search"]');
  if (!searchInput) return false;
  // TailorIT (2026-12-16): the box ends with the resume's skills alone. A pill that is one of them is kept (none is
  // removed to be added again); any other is removed before the search (removeWorkdaySkillsNotIn) and again after it,
  // for a suggestion Workday drew late or a result its search committed by itself.
  const resumeSkills = (skills ?? []).map(skill => String(skill ?? "").trim()).filter(Boolean);
  await removeWorkdaySkillsNotIn(searchInput, resumeSkills);
  const skillSelections = await fillSearchBoxInputField(searchInput, skillsToFill, true);
  await delay(100);
  blurByClickingMainContent();
  await removeWorkdaySkillsNotIn(searchInput, [...resumeSkills, ...skillSelections.map(selection => selection.optionText)]);
  const summary = getWorkdaySkillsFillSummary(skillsToFill, getSelectedSkillNames(getSearchFieldRoot(searchInput)), skillSelections);
  console.info(`[MyWorkday][autofill-debug] skills:summary ${JSON.stringify(summary)}`);
  return summary.missingSkills.length === 0;
}
export async function preclickAddButtons() {
  const myExperiencePage = getFirstOrderedNodeSafe('//div[@data-automation-id="applyFlowMyExpPage"]');
  if (myExperiencePage) {
    await holdEmploymentDescriptions(); // TailorIT (2026-12-16, §64)
    await deleteEmploymentEntries();
    if (countEmploymentGroups() === 0) {
      await addEmploymentEntry();
      await waitForCondition(isLoadingCleared, {
        timeout: 1000,
        observeTarget: document.body
      });
    }
    await deleteEducationEntries();
    if (countEducationGroups() === 0) {
      await addEducationEntry();
      await waitForCondition(isLoadingCleared, {
        timeout: 1000,
        observeTarget: document.body
      });
    }
  }
}
function buildLabelledByCondition(labelledByIds) {
  return labelledByIds.map(labelledById => `@aria-labelledby="${labelledById}"`).join(" or ");
}
function getEmploymentSectionXpath(labelledByIds) {
  return experienceSections.employmentSectionXp(myExperienceEmploymentSectionXpath(), buildLabelledByCondition(labelledByIds));
}
function getEducationSectionXpath() {
  return experienceSections.groupAnyXp(buildEducationSectionPredicateXp());
}
async function deleteEmploymentEntries() {
  const deleteButtons = getOrderedNodesSafe('.//button[text()="Delete"]', getFirstOrderedNodeSafe(getEmploymentSectionXpath(experienceSections.employmentSectionDeleteLabelledByIds())));
  if (deleteButtons.length > 0) for (const deleteButton of deleteButtons) {
    deleteButton.click();
    await delay(300);
  }
}
async function deleteEducationEntries() {
  const deleteButtons = getOrderedNodesSafe('.//button[text()="Delete"]', getFirstOrderedNodeSafe(getEducationSectionXpath()));
  if (deleteButtons.length > 0) for (const deleteButton of deleteButtons) {
    deleteButton.click();
    await delay(300);
  }
}
async function addEmploymentEntry() {
  const countBefore = countEmploymentGroups();
  const addButton = getFirstOrderedNodeSafe(`.//button[
      @data-automation-id="add-button"
      or @data-automation-id="Add"
      or @data-automation-id="Add Another"
      or @aria-label="Add Another Work Experience" or @aria-label="Add Work Experience"
      or text()="Add Another"
      or text()="Add"
    ]`, getFirstOrderedNodeSafe(getEmploymentSectionXpath(experienceSections.employmentSectionAddLabelledByIds()))) as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await waitForCondition(() => countEmploymentGroups() > countBefore && isLoadingCleared(), {
      timeout: 1500,
      interval: pageShell.sectionAddWaitPollIntervalMs(),
      observeTarget: document.body
    });
  }
}
async function addEducationEntry() {
  const countBefore = countEducationGroups();
  const addButton = getFirstOrderedNodeSafe(experienceSections.educationAddButtonXp(buildEducationSectionPredicateXp()), getFirstOrderedNodeSafe(getEducationSectionXpath())) as HTMLButtonElement;
  if (addButton) {
    addButton.click();
    await waitForCondition(() => countEducationGroups() > countBefore && isLoadingCleared(), {
      timeout: 1500,
      interval: pageShell.sectionAddWaitPollIntervalMs(),
      observeTarget: document.body
    });
  }
}
function countEducationGroups() {
  return getOrderedNodesSafe(experienceSections.groupAnyXp(educationGroupXpath())).length;
}
function countEmploymentGroups() {
  return getOrderedNodesSafe(experienceSections.groupAnyXp(employmentGroupXpath())).length;
}
export async function expandForm(profile) {
  await ensureEducationEntries(profile.education.length);
  await ensureEmploymentEntries(profile.workExperience.length);
}
async function ensureEducationEntries(targetCount) {
  for (let count = countEducationGroups(); count < targetCount; count += 1) {
    await addEducationEntry();
    const newCount = countEducationGroups();
    if (newCount <= count) break;
    count = newCount - 1;
  }
}
async function ensureEmploymentEntries(targetCount) {
  for (let count = countEmploymentGroups(); count < targetCount; count += 1) {
    await addEmploymentEntry();
    const newCount = countEmploymentGroups();
    if (newCount <= count) break;
    count = newCount - 1;
  }
}
export async function blurPage() {
  blurByClickingMainContent();
  clickSelectedListboxOptions();
  closeOpenListboxes();
}
function clickSelectedListboxOptions() {
  const selectedOptions = getOrderedNodesSafe(listboxDropdown.selectedOptionXp());
  for (const option of selectedOptions) option.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function closeOpenListboxes() {
  const openListboxes = getOrderedNodesSafe(listboxDropdown.openNoSelectionXp());
  for (const listbox of openListboxes) {
    const listboxId = listbox.getAttribute("id");
    const listboxButton = getFirstOrderedNodeSafe(listboxDropdown.buttonByControlsXp(listboxId ?? "")) as HTMLButtonElement;
    if (listboxButton) listboxButton.click();
  }
}
export async function fillMyWorkdayDateField(dateField, value) {
  const dateParts = getWorkdayDatePartsForField(dateField, value);
  if (!dateParts.year) return false;
  console.info("[MyWorkday][autofill-debug] date-fill:start", {
    value,
    dateParts,
    target: describeDateField(dateField)
  });
  const fiberResult = await setDateViaFiber(dateField, dateParts.month, dateParts.day, dateParts.year);
  console.info("[MyWorkday][autofill-debug] date-fill:fiber-result", {
    value,
    dateParts,
    fiberResult,
    target: describeDateField(dateField)
  });
  if (fiberResult.success) {
    await fillDateSectionInputs(dateField, dateParts);
    const postCommitFiberResult = await setDateViaFiber(dateField, dateParts.month, dateParts.day, dateParts.year);
    console.info("[MyWorkday][autofill-debug] date-fill:post-commit-sync", {
      value,
      dateParts,
      fiberResult: postCommitFiberResult,
      target: describeDateField(dateField)
    });
    await delay(350);
    const hasRequiredError = hasWorkdayDateRequiredError(dateField);
    console.info("[MyWorkday][autofill-debug] date-fill:committed", {
      value,
      dateParts,
      hasRequiredError,
      target: describeDateField(dateField)
    });
    return !hasRequiredError || (console.warn("[MyWorkday][autofill-debug] date-fill:required-error", {
      value,
      dateParts,
      fiberResult,
      postCommitFiberResult,
      target: describeDateField(dateField)
    }), false);
  }
  const monthInput = dateField.querySelector('[data-automation-id="dateSectionMonth-input"]');
  const yearInput = dateField.querySelector('[data-automation-id="dateSectionYear-input"]');
  const dayInput = dateField.querySelector('[data-automation-id="dateSectionDay-input"]');
  if (dayInput) await setDateInputValue(dayInput, dateParts.day || "01");
  if (monthInput) await setDateInputValue(monthInput, dateParts.month ?? "");
  if (yearInput) await setDateInputValue(yearInput, dateParts.year);
  await blurDateInputs(dateField);
  console.info("[MyWorkday][autofill-debug] date-fill:fallback", {
    value,
    dateParts,
    target: describeDateField(dateField)
  });
  return false;
}
function describeDateField(dateField) {
  const monthInput = dateField.querySelector('[data-automation-id="dateSectionMonth-input"]');
  const dayInput = dateField.querySelector('[data-automation-id="dateSectionDay-input"]');
  const yearInput = dateField.querySelector('[data-automation-id="dateSectionYear-input"]');
  return {
    automationId: dateField.getAttribute("data-automation-id"),
    text: dateField.textContent?.replace(/\s+/g, " ").trim().slice(0, 240),
    month: monthInput?.value ?? null,
    day: dayInput?.value ?? null,
    year: yearInput?.value ?? null,
    hasRequiredError: pageText.dateRequiredErrorPattern().test(dateField.textContent || "")
  };
}
async function fillDateSectionInputs(dateField, dateParts) {
  const monthInput = dateField.querySelector('[data-automation-id="dateSectionMonth-input"]');
  const dayInput = dateField.querySelector('[data-automation-id="dateSectionDay-input"]');
  const yearInput = dateField.querySelector('[data-automation-id="dateSectionYear-input"]');
  if (monthInput && dateParts.month !== undefined) await setDateInputValue(monthInput, dateParts.month);
  if (dayInput && dateParts.day) await setDateInputValue(dayInput, dateParts.day);
  if (yearInput) await setDateInputValue(yearInput, dateParts.year);
  await blurDateInputs(dateField);
}
async function blurDateInputs(dateField) {
  const dateInputs = Array.from(dateField.querySelectorAll('[data-automation-id="dateSectionMonth-input"], [data-automation-id="dateSectionDay-input"], [data-automation-id="dateSectionYear-input"]'));
  for (const dateInput of dateInputs) dateInput.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    cancelable: false,
    relatedTarget: null,
    view: window
  }));
  dateField.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true,
    cancelable: false,
    relatedTarget: null,
    view: window
  }));
  dateField.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(50);
}
async function setDateInputValue(input, value) {
  input.focus();
  await delay(20);
  input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function isContainerLoadingCleared(containerXpath) {
  const container = getFirstOrderedNodeSafe(containerXpath) as HTMLElement;
  if (!container) return false;
  const descendants = container.querySelectorAll("*");
  const loadingPattern = pageText.loadingTextPattern();
  for (const descendant of descendants) {
    const text = descendant.textContent?.trim();
    if (text && loadingPattern.test(text)) return false;
  }
  return true;
}
export function isLoadingCleared() {
  return isContainerLoadingCleared('//div[@data-automation-id="applyFlowMyExpPage"]');
}
function getActiveStepTitle() {
  return document.querySelector(pageShell.activeStepTitleCss())?.textContent?.trim() || "";
}
export function isMyWorkdayFormReadyForAutofill() {
  const hasFormFields = document.querySelectorAll('div[data-automation-id^="formField-"]').length > 0;
  const hasMyExperiencePage = !!document.querySelector('[data-automation-id="applyFlowMyExpPage"]');
  return (!!hasFormFields || !!hasMyExperiencePage) && (!pageText.selfIdentifyStepTitlePattern().test(getActiveStepTitle()) || !!document.querySelector('[data-automation-id="formField-disabilityStatus"] input[type="checkbox"], [data-automation-id="formField-disabilityStatus"] input[type="radio"]'));
}
export async function waitPageClean() {
  const applyFlowPageXpath = pageShell.applyFlowPageXp();
  await waitForCondition(() => isContainerLoadingCleared(applyFlowPageXpath), {
    timeout: pageShell.loadingClearTimeoutMs(),
    interval: pageShell.loadingClearIntervalMs(),
    observeTarget: document.body
  });
  await waitForCondition(() => isMyWorkdayFormReadyForAutofill(), {
    timeout: pageShell.formReadyTimeoutMs(),
    interval: pageShell.formReadyIntervalMs(),
    observeTarget: document.body
  });
  let lastFieldCount = -1;
  const maxRounds = pageShell.fieldCountStableMaxRounds();
  const intervalMs = pageShell.fieldCountStableIntervalMs();
  for (let round = 0; round < maxRounds; round++) {
    const formFields = document.querySelectorAll('[data-automation-id^="formField-"]');
    const fieldCount = formFields.length;
    if (fieldCount > 0 && fieldCount === lastFieldCount) break;
    lastFieldCount = fieldCount;
    await delay(intervalMs);
  }
}
let activeSubmitTracking = null;
let isStepChangeListenerBound = false;
let stepChangeListenerWindow = null;
let pendingStepAdvance = null;
function cloneSnapshot(value) {
  if (value == null || typeof value !== "object") return value;
  if (typeof structuredClone === "function") try {
    return structuredClone(value);
  } catch {}
  return JSON.parse(JSON.stringify(value));
}
function buildBaselineSnapshot(payload) {
  const snapshot = cloneSnapshot(payload.submitSnapshot || {});
  const additionalSubmitData = payload.additionalSubmitData || {};
  if (additionalSubmitData.education !== undefined) snapshot.education = cloneSnapshot(additionalSubmitData.education);
  if (additionalSubmitData.employment !== undefined) snapshot.employment = cloneSnapshot(additionalSubmitData.employment);
  return snapshot;
}
function updateBaselineFromPayload(baseline, payload) {
  if (baseline) {
    baseline.snapshot = buildBaselineSnapshot(payload);
    baseline.educationTraceRunId = getEducationTraceRunIdFromRecords(payload.additionalSubmitData?.education) ?? baseline.educationTraceRunId;
  }
}
function captureStepContext() {
  return {
    step: getMyWorkdayStepState()
  };
}
function normalizeStepTitle(title) {
  return (title || "").trim().replace(/\s+/g, " ").toLowerCase();
}
function isSameStep(stepA, stepB) {
  return !!stepA && !!stepB && stepA.index === stepB.index && stepA.total === stepB.total && normalizeStepTitle(stepA.title) === normalizeStepTitle(stepB.title);
}
function hasStepAdvanced(bindStep, currentStep) {
  return !!bindStep && !!currentStep && currentStep.index > bindStep.index;
}
function isEmptyObject(record) {
  return Object.keys(record).length === 0;
}
function hasMeaningfulValue(value) {
  if (Array.isArray(value)) return value.some(hasMeaningfulValue);
  if (value && typeof value === "object") return Object.entries(value).some(([key, nestedValue]) => key !== MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY && key !== EDUCATION_TRACE_KEY && hasMeaningfulValue(nestedValue));
  if (value == null) return false;
  const normalizedValue = String(value).trim().toLowerCase();
  return !placeholders.emptySnapshotValues().includes(normalizedValue);
}
function hasNoMeaningfulValues(record) {
  return !Object.values(record).some(hasMeaningfulValue);
}
function getAnswerPairSkipReason({
  autofillSnapshot,
  additionalSubmitData,
  bindContext,
  submitContext,
  submitSnapshot
}) {
  if (isEmptyObject(submitSnapshot) && hasNoMeaningfulValues(additionalSubmitData ?? {})) return "empty_submit_snapshot";
  const hasBindStep = !!bindContext?.step;
  const hasSubmitStep = !!submitContext.step;
  const isSameStepContext = !!hasBindStep && !!hasSubmitStep && isSameStep(bindContext?.step, submitContext.step);
  if (hasBindStep && hasSubmitStep && !isSameStepContext) return "workday_step_changed";
  const commonKeyCount = Object.keys(autofillSnapshot).filter(key => Object.prototype.hasOwnProperty.call(submitSnapshot, key)).length;
  return isSameStepContext || commonKeyCount !== 0 ? null : "no_common_submit_keys";
}
function buildExtraDataWithStepContext({
  bindContext,
  extraData,
  submitContext
}) {
  return bindContext ? {
    ...extraData,
    pageContext: {
      ...(extraData.pageContext ?? {}),
      myworkday: {
        bindStep: bindContext.step,
        submitStep: submitContext.step,
        stale: false
      }
    }
  } : extraData;
}
export function unbindMyWorkdaySubmitTracking(tracking = null) {
  if (tracking) {
    tracking.button.removeEventListener("click", tracking.handler, true);
    tracking.button.removeEventListener("click", tracking.handler);
    if (activeSubmitTracking === tracking) activeSubmitTracking = null;
  }
  return null;
}
export function clearActiveMyWorkdaySubmitTracking() {
  activeSubmitTracking = unbindMyWorkdaySubmitTracking(activeSubmitTracking);
  return null;
}
function ensureStepChangeListener() {
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") if (!(isStepChangeListenerBound && stepChangeListenerWindow === window)) {
    window.addEventListener(MYWORKDAY_STEP_CHANGE_EVENT, clearActiveMyWorkdaySubmitTracking);
    isStepChangeListenerBound = true;
    stepChangeListenerWindow = window;
  }
}
function isPhoneKey(key) {
  const lowerKey = key.toLowerCase();
  return submitTracking.phoneKeyKeywords().some(keyword => lowerKey.includes(keyword)) || submitTracking.phoneKeyPatterns().some(pattern => pattern.test(lowerKey));
}
function isPhoneCountryCodeKey(key) {
  const normalizedKey = key.toLowerCase().replace(/\*/g, "").replace(/[:\uff1a]\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
  const
  // \uff1a = full-width :
  compactKey = normalizedKey.replace(/\s+/g, "");
  return submitTracking.phoneCountryCodeKeys().includes(compactKey);
}
function isSkillsKey(key) {
  const normalizedKey = key.toLowerCase().replace(/\*/g, "").replace(/[:\uff1a]\s*$/, "").replace(/\s+/g, " ").trim(); // \uff1a = full-width :
  return fieldLabels.skillsFieldLabels().includes(normalizedKey);
}
function sortStringValues(values) {
  return values.every(item => typeof item === "string") ? [...values].sort((left, right) => {
    const leftKey = left.trim().toLowerCase();
    const rightKey = right.trim().toLowerCase();
    const comparison = leftKey.localeCompare(rightKey);
    return comparison || left.localeCompare(right);
  }) : values;
}
function normalizePhoneDigits(value) {
  const digits = value.replace(/\D/g, "");
  return digits || value;
}
function normalizeCountryCode(value) {
  const codeMatch = value.match(/\+(\d{1,4})\b/);
  if (codeMatch?.[1]) return `+${codeMatch[1]}`;
  const digits = value.replace(/\D/g, "");
  return digits && digits.length <= 4 ? `+${digits}` : value;
}
function looksLikeFormattedPhone(value) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return false;
  const withoutExtension = trimmed.replace(/\s*(?:ext\.?|x)\s*\d+\s*$/i, "");
  return !/[^0-9\s()+.-]/.test(withoutExtension) && /[().-]/.test(withoutExtension);
}
function normalizeSnapshotValue(value, key = "") {
  if (Array.isArray(value)) {
    const normalizedItems = value.map(item => normalizeSnapshotValue(item, key));
    return isSkillsKey(key) ? sortStringValues(normalizedItems) : normalizedItems;
  }
  return value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([entryKey, entryValue]) => [entryKey, normalizeSnapshotValue(entryValue, entryKey)])) : typeof value === "string" && isPhoneCountryCodeKey(key) ? normalizeCountryCode(value) : typeof value === "string" && (isPhoneKey(key) || looksLikeFormattedPhone(value)) ? normalizePhoneDigits(value) : value;
}
function isSelfIdentifyKey(key) {
  return isWorkdaySelfIdentifyLabel(key);
}
function isEmptyArrayValue(value) {
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed === "[]") return true;
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) && parsed.length === 0;
  } catch {
    return false;
  }
}
function alignSelfIdentifyValues(autofillFields, submitFields) {
  const emptySelfIdentifyEntry = Object.entries(submitFields).find(([key, value]) => isSelfIdentifyKey(key) && isEmptyArrayValue(value));
  if (!emptySelfIdentifyEntry) return autofillFields;
  let alignedFields = autofillFields;
  const emptyValue = emptySelfIdentifyEntry[1];
  for (const key of Object.keys(autofillFields)) if (isSelfIdentifyKey(key)) {
    if (alignedFields === autofillFields) alignedFields = {
      ...autofillFields
    };
    alignedFields[key] = emptyValue;
  }
  return alignedFields;
}
function createFocusEvent(eventType) {
  const eventInit = {
    bubbles: true,
    cancelable: false,
    ...(typeof window !== "undefined" ? {
      view: window
    } : {})
  };
  return typeof FocusEvent === "function" && ["focus", "focusin", "blur", "focusout"].includes(eventType) ? new FocusEvent(eventType, eventInit) : new Event(eventType, eventInit);
}
function shouldCommitInput(input) {
  if (input.disabled) return false;
  if (input.tagName?.toUpperCase() === "INPUT") {
    const inputType = (input.getAttribute("type") || input.type || "").toLowerCase();
    if (["hidden", "checkbox", "radio", "file", "button", "submit", "reset"].includes(inputType)) return false;
  }
  const isRendered = typeof input.getClientRects !== "function" || input.getClientRects().length > 0;
  if (!isRendered) return false;
  const hasValue = String(input.value ?? "").trim().length > 0;
  const isInvalid = input.getAttribute("aria-invalid") === "true";
  return hasValue || isInvalid;
}
export function commitVisibleWorkdayInputsBeforeSubmit(root = document) {
  const inputs = Array.from(root.querySelectorAll(submitTracking.commitInputCss()));
  let committedCount = 0;
  for (const input of inputs) if (shouldCommitInput(input)) {
    input.focus?.();
    input.dispatchEvent(createFocusEvent("focus"));
    input.dispatchEvent(createFocusEvent("focusin"));
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.blur?.();
    input.dispatchEvent(createFocusEvent("blur"));
    input.dispatchEvent(createFocusEvent("focusout"));
    committedCount++;
  }
  return committedCount;
}
function getButtonLabel(button) {
  return (button.textContent || button.innerText || button.getAttribute?.("aria-label") || button.getAttribute?.("title") || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isSubmitButton(button) {
  const label = getButtonLabel(button);
  return submitTracking.submitButtonTextKeywords().some(keyword => label.includes(keyword));
}
function getStepStateFromEvent(event) {
  const state = event?.detail?.state;
  return state && typeof state.index === "number" && typeof state.total === "number" && typeof state.title === "string" ? state : getMyWorkdayStepState();
}
function cancelPendingStepAdvance() {
  pendingStepAdvance?.cleanup();
  pendingStepAdvance = null;
}
function sendAnswerPair(payload, baseline?) {
  sendAutofillAnswerPairEvent(payload);
  updateBaselineFromPayload(baseline, payload);
}
function sendAnswerPairAfterStepAdvance({
  baseline,
  bindContext,
  payload
}) {
  let timeoutId;
  if (!bindContext.step || typeof window === "undefined" || typeof window.addEventListener !== "function") return;
  cancelPendingStepAdvance();
  const cleanup = () => {
    window.removeEventListener?.(MYWORKDAY_STEP_CHANGE_EVENT, handleStepChange);
    if (timeoutId) clearTimeout(timeoutId);
    if (pendingStepAdvance?.cleanup === cleanup) pendingStepAdvance = null;
  };
  const handleStepChange = event => {
    const stepState = getStepStateFromEvent(event);
    if (hasStepAdvanced(bindContext.step, stepState)) {
      cleanup();
      sendAnswerPair(payload, baseline);
    }
  };
  window.addEventListener(MYWORKDAY_STEP_CHANGE_EVENT, handleStepChange);
  if (typeof window.setTimeout === "function") timeoutId = window.setTimeout(() => {
    cleanup();
    console.warn("[MyWorkday] skip autofill_answer_pair:", {
      reason: "workday_step_not_advanced",
      bindStep: bindContext.step,
      submitStep: getMyWorkdayStepState()
    });
  }, submitTracking.forwardStepWaitTimeoutMs());
  pendingStepAdvance = {
    cleanup
  };
}
function buildAnswerPairPayload(autofillSnapshot, extraData = {}, bindContext, fallbackTraceRunId?) {
  if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") commitVisibleWorkdayInputsBeforeSubmit();
  const normalizedAutofill = normalizeSnapshotValue(autofillSnapshot);
  const educationTraceRunId = getEducationTraceRunIdFromRecords(normalizedAutofill.education) ?? fallbackTraceRunId;
  const normalizedSubmit = normalizeSnapshotValue(getFormSnapshot({
    includeEducationSnapshotIndex: true,
    includeEducationTrace: true,
    educationTraceRunId: educationTraceRunId ?? undefined
  }));
  const {
    education: submitEducation,
    employment: submitEmployment,
    ...submitFields
  } = normalizedSubmit;
  const {
    education: autofillEducation,
    employment: autofillEmployment,
    ...autofillFields
  } = normalizedAutofill;
  const alignedAutofillFields = alignSelfIdentifyValues(autofillFields, submitFields);
  const submitContext = bindContext ? captureStepContext() : {
    step: null
  };
  const skipReason = bindContext ? getAnswerPairSkipReason({
    autofillSnapshot: alignedAutofillFields,
    additionalSubmitData: {
      education: submitEducation,
      employment: submitEmployment
    },
    bindContext,
    submitContext,
    submitSnapshot: submitFields
  }) : null;
  return skipReason ? (console.warn("[MyWorkday] skip autofill_answer_pair:", {
    reason: skipReason,
    bindStep: bindContext?.step,
    submitStep: submitContext.step,
    autofillKeys: Object.keys(alignedAutofillFields),
    submitKeys: Object.keys(submitFields)
  }), null) : alignMyWorkdayEducationAnswerPairTrackingData({
    ...(bindContext?.fields ? {
      fields: bindContext.fields
    } : {}),
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot: filterWorkdayReportingSnapshot(alignedAutofillFields),
    submitSnapshot: filterWorkdayReportingSnapshot(submitFields),
    additionalAutofillData: {
      education: autofillEducation,
      employment: autofillEmployment
    },
    additionalSubmitData: {
      education: submitEducation,
      employment: submitEmployment
    },
    extraData: buildExtraDataWithStepContext({
      bindContext,
      extraData,
      submitContext
    }),
    source: "myworkday"
  });
}
export function submitHandler(autofillSnapshot, extraData = {}, bindContext) {
  const payload = buildAnswerPairPayload(autofillSnapshot, extraData, bindContext);
  if (payload) sendAnswerPair(payload);
}
function createSubmitClickHandler({
  baseline,
  bindContext,
  button,
  extraData
}) {
  return () => {
    const payload = buildAnswerPairPayload(baseline.snapshot, extraData, bindContext, baseline.educationTraceRunId);
    if (payload) {
      if (isSubmitButton(button)) {
        cancelPendingStepAdvance();
        sendAnswerPair(payload, baseline);
        return;
      }
      sendAnswerPairAfterStepAdvance({
        baseline,
        bindContext,
        payload
      });
    }
  };
}
export function bindMyWorkdaySubmitTracking(autofillSnapshot, previousTracking = null, extraData = {}, educationTraceRunId, rules) {
  ensureStepChangeListener();
  unbindMyWorkdaySubmitTracking(previousTracking);
  if (activeSubmitTracking && activeSubmitTracking !== previousTracking) unbindMyWorkdaySubmitTracking(activeSubmitTracking);
  const nextButton = document.querySelector(WORKDAY_NAVIGATION_BUTTON_SELECTOR);
  if (!nextButton) return null;
  const bindContext: Record<string, any> = captureStepContext();
  if (rules) bindContext.fields = snapshotAutofillReportingFields(rules);
  const baseline = {
    snapshot: cloneSnapshot(autofillSnapshot),
    educationTraceRunId: getEducationTraceRunIdFromRecords(autofillSnapshot?.education) ?? educationTraceRunId ?? null
  };
  const handleClick = createSubmitClickHandler({
    baseline,
    bindContext,
    button: nextButton,
    extraData
  });
  nextButton.addEventListener("click", handleClick, true);
  return activeSubmitTracking = {
    button: nextButton,
    handler: handleClick,
    context: bindContext
  };
}
