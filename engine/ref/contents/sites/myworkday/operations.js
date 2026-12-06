var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getWorkdayResumeUploadInput",
    () => _resumeUpload.getWorkdayResumeUploadInput
  ),
  parcelHelpers.export(
    exports,
    "hasWorkdayResumeUploadInput",
    () => _resumeUpload.hasWorkdayResumeUploadInput
  ),
  parcelHelpers.export(exports, "uploadResume", () => _resumeUpload.uploadResume),
  parcelHelpers.export(exports, "fillMyWorkdayTextField", () => fillMyWorkdayTextField),
  parcelHelpers.export(exports, "fillMyWorkdayCheckbox", () => fillMyWorkdayCheckbox),
  parcelHelpers.export(
    exports,
    "fillMyWorkdayCheckBoxesField",
    () => fillMyWorkdayCheckBoxesField
  ),
  parcelHelpers.export(exports, "fillCountry", () => fillCountry),
  parcelHelpers.export(
    exports,
    "findBestWorkdaySearchOption",
    () => findBestWorkdaySearchOption
  ),
  parcelHelpers.export(
    exports,
    "clearWorkdaySearchSelection",
    () => clearWorkdaySearchSelection
  ),
  parcelHelpers.export(
    exports,
    "getWorkdaySourceSearchProgressRoot",
    () => getWorkdaySourceSearchProgressRoot
  ),
  parcelHelpers.export(
    exports,
    "hasCommittedWorkdaySourceSearchValue",
    () => hasCommittedWorkdaySourceSearchValue
  ),
  parcelHelpers.export(
    exports,
    "getWorkdaySkillsFillSummary",
    () => getWorkdaySkillsFillSummary
  ),
  parcelHelpers.export(exports, "fillSearchBoxInputField", () => fillSearchBoxInputField),
  parcelHelpers.export(exports, "fillMyWorkdaySearchRule", () => fillMyWorkdaySearchRule),
  parcelHelpers.export(exports, "fillListboxButtonField", () => fillListboxButtonField),
  parcelHelpers.export(exports, "fillMyWorkdayListboxRule", () => fillMyWorkdayListboxRule),
  parcelHelpers.export(
    exports,
    "prepareMyWorkdayQuestionnaireListboxRule",
    () => prepareMyWorkdayQuestionnaireListboxRule
  ),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills),
  parcelHelpers.export(exports, "preclickAddButtons", () => preclickAddButtons),
  parcelHelpers.export(exports, "expandForm", () => expandForm),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "fillMyWorkdayDateField", () => fillMyWorkdayDateField),
  parcelHelpers.export(exports, "isLoadingCleared", () => isLoadingCleared),
  parcelHelpers.export(
    exports,
    "isMyWorkdayFormReadyForAutofill",
    () => isMyWorkdayFormReadyForAutofill
  ),
  parcelHelpers.export(exports, "waitPageClean", () => waitPageClean),
  parcelHelpers.export(
    exports,
    "unbindMyWorkdaySubmitTracking",
    () => unbindMyWorkdaySubmitTracking
  ),
  parcelHelpers.export(
    exports,
    "clearActiveMyWorkdaySubmitTracking",
    () => clearActiveMyWorkdaySubmitTracking
  ),
  parcelHelpers.export(
    exports,
    "commitVisibleWorkdayInputsBeforeSubmit",
    () => commitVisibleWorkdayInputsBeforeSubmit
  ),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler),
  parcelHelpers.export(
    exports,
    "bindMyWorkdaySubmitTracking",
    () => bindMyWorkdaySubmitTracking
  );
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _agreements = require("./agreements"),
  _booleanCheckbox = require("./boolean-checkbox"),
  _questionnaireCommit = require("./questionnaire-commit"),
  _reporting = require("./reporting"),
  _cancellation = require("~contents/methods/cancellation"),
  _messaging = require("@plasmohq/messaging"),
  _utils = require("~contents/crawler/utils"),
  _select = require("~contents/crawler/utils/select"),
  _answer = require("~contents/methods/answer"),
  _checkboxLabel = require("~contents/methods/checkbox-label"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _educationItemTrace = require("~contents/sites/education-item-trace"),
  _snapshotAlignment = require("~contents/sites/myworkday/snapshot-alignment"),
  _enums = require("~core/enums"),
  _pagenation = require("~core/pagenation"),
  _xpath = require("~core/xpath"),
  _url = require("~store/url"),
  _delay = require("./delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rulesContract = require("./rules-contract"),
  _dateParts = require("./date-parts"),
  _rules = require("./rules"),
  _resumeUpload = require("./resume-upload");
let WORKDAY_TEXT_REQUEST_EVENT = "__ti_workday_text_request",
  WORKDAY_TEXT_RESPONSE_EVENT = "__ti_workday_text_response",
  WORKDAY_SELECT_REQUEST_EVENT = "__ti_workday_select_request",
  WORKDAY_SELECT_RESPONSE_EVENT = "__ti_workday_select_response",
  WORKDAY_DATE_REQUEST_EVENT = "__ti_workday_date_request",
  WORKDAY_DATE_RESPONSE_EVENT = "__ti_workday_date_response",
  WORKDAY_CHECKBOX_REQUEST_EVENT = "__ti_workday_checkbox_request",
  WORKDAY_CHECKBOX_RESPONSE_EVENT = "__ti_workday_checkbox_response",
  UPPERCASE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  LOWERCASE_ALPHABET = "abcdefghijklmnopqrstuvwxyz",
  PROMPT_OPTION_CLICK_TARGET_CSS = '[data-automation-id="promptLeafNode"], [data-automation-id="promptOption"], [data-automation-id="radioBtn"]',
  ACTIVE_LISTBOX_CONTAINER_CSS = '[data-automation-id="activeListContainer"][role="listbox"], [data-automation-id="activeListContainer"]',
  LOWERCASE_ARIA_LABELLEDBY_XP = `translate(@aria-labelledby, "${UPPERCASE_ALPHABET}", "${LOWERCASE_ALPHABET}")`;
function buildEducationSectionPredicateXp() {
  let labelledByLower = LOWERCASE_ARIA_LABELLEDBY_XP,
    sectionPredicates = [
      ...(0, _rulesContract.experienceSections).educationSectionAutomationIds()
        .map(automationId => `@data-automation-id="${automationId}"`),
      ...(0, _rulesContract.experienceSections).educationSectionLabelledByKeywords()
        .map(keyword => `(contains(${labelledByLower}, "${keyword}") and substring(${labelledByLower}, string-length(${labelledByLower}) - string-length("-section") + 1) = "-section")`),
      ...(0, _rulesContract.experienceSections).educationSectionLabelledByIds()
        .map(labelledById => `${labelledByLower}="${labelledById}"`)
    ];
  return sectionPredicates.join(" or ")
}
let isFiberScriptInjected = false;
async function ensureFiberScriptInjected() {
  if (isFiberScriptInjected) return true;
  try {
    return await (0, _messaging.sendToBackground)({ name: "injectWorkdayFiber" }),
      isFiberScriptInjected = true,
      true
  } catch (error) {
    return console.warn("[WorkdayFiber] failed to inject main world script:", error),
      false
  }
}
async function setTextViaFiber(input, value) {
  let isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return false;
  let fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  input.setAttribute("data-ti-wd-fiber-id", fiberId);
  let selector = `[data-ti-wd-fiber-id="${fiberId}"]`,
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(WORKDAY_TEXT_RESPONSE_EVENT, handleResponse),
          input.removeAttribute("data-ti-wd-fiber-id"),
          resolve(false)
      },
      (0, _rulesContract.fiberBridge).requestTimeoutMs()
    );
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(WORKDAY_TEXT_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          input.removeAttribute("data-ti-wd-fiber-id"),
          resolve(!!detail.success))
    }
    document.addEventListener(WORKDAY_TEXT_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(
        WORKDAY_TEXT_REQUEST_EVENT,
        { detail: { selector: selector, value: value, requestId: requestId } }
      ))
  })
}
async function selectViaFiber(element, candidates) {
  let isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return false;
  let fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  element.setAttribute("data-ti-wd-fiber-id", fiberId);
  let selector = `[data-ti-wd-fiber-id="${fiberId}"]`,
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(WORKDAY_SELECT_RESPONSE_EVENT, handleResponse),
          element.removeAttribute("data-ti-wd-fiber-id"),
          resolve(false)
      },
      (0, _rulesContract.fiberBridge).requestTimeoutMs()
    );
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(WORKDAY_SELECT_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          element.removeAttribute("data-ti-wd-fiber-id"),
          resolve(!!detail.success))
    }
    document.addEventListener(WORKDAY_SELECT_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(
        WORKDAY_SELECT_REQUEST_EVENT,
        { detail: { selector: selector, candidates: candidates, requestId: requestId } }
      ))
  })
}
async function setDateViaFiber(dateInput, month, day, year) {
  let isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return { success: false, error: "main world injection failed" };
  let fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  dateInput.setAttribute("data-ti-wd-fiber-id", fiberId);
  let selector = `[data-ti-wd-fiber-id="${fiberId}"]`,
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(WORKDAY_DATE_RESPONSE_EVENT, handleResponse),
          dateInput.removeAttribute("data-ti-wd-fiber-id"),
          resolve({ success: false, error: "date fiber request timeout" })
      },
      (0, _rulesContract.fiberBridge).requestTimeoutMs()
    );
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(WORKDAY_DATE_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          dateInput.removeAttribute("data-ti-wd-fiber-id"),
          resolve({
            success: !!detail.success,
            inputHandled: !!detail.inputHandled,
            parentCommitHandled: !!detail.parentCommitHandled,
            contextCommitHandled: !!detail.contextCommitHandled,
            dateFieldMetadataId: "string" == typeof detail.dateFieldMetadataId ? detail.dateFieldMetadataId : undefined,
            error: "string" == typeof detail.error ? detail.error : undefined
          }))
    }
    document.addEventListener(WORKDAY_DATE_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(WORKDAY_DATE_REQUEST_EVENT, {
        detail: { selector: selector, month: month, day: day, year: year, requestId: requestId }
      }))
  })
}
async function setCheckboxViaFiber(checkbox, checked = true) {
  let isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return false;
  let fiberId = `__ti_wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  checkbox.setAttribute("data-ti-wd-fiber-id", fiberId);
  let selector = `[data-ti-wd-fiber-id="${fiberId}"]`,
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(WORKDAY_CHECKBOX_RESPONSE_EVENT, handleResponse),
          checkbox.removeAttribute("data-ti-wd-fiber-id"),
          resolve(false)
      },
      (0, _rulesContract.fiberBridge).requestTimeoutMs()
    );
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(WORKDAY_CHECKBOX_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          checkbox.removeAttribute("data-ti-wd-fiber-id"),
          resolve(!!detail.success))
    }
    document.addEventListener(WORKDAY_CHECKBOX_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(
        WORKDAY_CHECKBOX_REQUEST_EVENT,
        { detail: { selector: selector, checked: checked, requestId: requestId } }
      ))
  })
}
function isEditableInput(input) {
  return !!input && false !== input.isConnected && !input.disabled && !input.readOnly && !input.matches?.(":disabled")
}
function createInputResolver(input) {
  let ownerDoc = input.ownerDocument ?? document,
    panel = input.closest?.('[aria-labelledby$="-panel"]'),
    panelLabelledBy = panel?.getAttribute("aria-labelledby"),
    formField = input.closest?.('[data-automation-id^="formField-"]'),
    formFieldAutomationId = formField?.getAttribute("data-automation-id"),
    inputId = input.id,
    inputTagName = input.tagName,
    inputType = input.getAttribute?.("type"),
    escapeAttrValue = rawValue => rawValue.replace(/\\/g, "\\\\").replace(/"/g, '\\"'),
    matchesInputShape = candidate => candidate.tagName === inputTagName && candidate.getAttribute("type") === inputType;
  return () => {
    let candidates;
    if (false !== input.isConnected) return input;
    if (panelLabelledBy) {
      if (!formFieldAutomationId) return null;
      let panels = ownerDoc.querySelectorAll(`[aria-labelledby="${escapeAttrValue(panelLabelledBy)}"]`);
      if (1 !== panels.length) return null;
      let formFields = panels[0].querySelectorAll(`[data-automation-id="${escapeAttrValue(formFieldAutomationId)}"]`);
      if (1 !== formFields.length) return null;
      candidates = Array.from(formFields[0].querySelectorAll("input, textarea"))
    } else {
      if (!inputId) return null;
      candidates = Array.from(ownerDoc.querySelectorAll(`[id="${escapeAttrValue(inputId)}"]`))
    }
    let matchingCandidates = candidates.filter(matchesInputShape);
    return 1 === matchingCandidates.length ? matchingCandidates[0] : null
  }
}
async function fillMyWorkdayTextField(input, value) {
  let isInputEditable = () => isEditableInput(input);
  if (!isInputEditable() || null == value) return false;
  let text = String(value),
    resolveInput = createInputResolver(input),
    isValueCommitted = () => {
      let currentInput = resolveInput();
      return isEditableInput(currentInput)
        && currentInput.value === text
        && currentInput.getAttribute?.("aria-invalid") !== "true"
        && ("function" != typeof currentInput.checkValidity || currentInput.checkValidity())
    };
  return await setTextViaFiber(input, text)
    ? (await (0, _delay.delay)(100), isValueCommitted())
    : !!isInputEditable()
      && (await (0, _dom.fillInputTextField)(input, text),
        await (0, _delay.delay)(100),
        isValueCommitted())
}
function isCheckboxSelected(checkbox) {
  return (0, _rules.isWorkdayInputSelected)(checkbox)
}
function findLabelForInput(input) {
  if (!input.id || "undefined" == typeof document) return null;
  let escapedId = input.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    return document.querySelector(`label[for="${escapedId}"]`)
  } catch {
    return null
  }
}
function getCheckboxClickTarget(checkbox) {
  let parent = checkbox.parentElement,
    siblingTarget = parent?.nextElementSibling || parent?.previousElementSibling,
    clickCandidates = [
      "function" == typeof checkbox.closest ? checkbox.closest("label") : null,
      findLabelForInput(checkbox),
      siblingTarget,
      parent
    ];
  return clickCandidates.find(candidate => !!candidate && "function" == typeof candidate.click) || checkbox
}
async function waitForCheckboxState(checkbox, timeoutMs = 250, isInTargetState = isCheckboxSelected) {
  let startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    if (isInTargetState(checkbox)) return true;
    await (0, _delay.delay)((0, _rulesContract.checkboxControl).confirmPollIntervalMs())
  }
  return !!isInTargetState(checkbox)
}
async function waitForStableCheckboxState(checkbox, isInTargetState, stableMs = (0, _rulesContract.checkboxControl).stableMs(), timeoutMs = (0, _rulesContract.checkboxControl).stableTimeoutMs()) {
  let startTime = Date.now(), stableSince = null;
  for (; Date.now() - startTime < timeoutMs;) {
    if (isInTargetState(checkbox)) {
      if (stableSince ??= Date.now(), Date.now() - stableSince >= stableMs) return true
    } else stableSince = null;
    await (0, _delay.delay)((0, _rulesContract.checkboxControl).stablePollIntervalMs())
  }
  return false
}
function dispatchPointerOrMouseEvent(target, eventType) {
  let EventConstructor = eventType.startsWith("pointer") && "function" == typeof PointerEvent ? PointerEvent : MouseEvent;
  target.dispatchEvent(new EventConstructor(eventType, { bubbles: true, cancelable: true, view: window }))
}
function clickElement(element) {
  if ("function" == typeof element.click) {
    element.click();
    return
  }
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
}
function simulateFullClick(element) {
  if ("function" == typeof element.dispatchEvent)
    for (let eventType of ["pointerdown", "mousedown", "pointerup", "mouseup"])
      dispatchPointerOrMouseEvent(element, eventType);
  if ("function" == typeof element.click) {
    element.click();
    return
  }
  dispatchPointerOrMouseEvent(element, "click")
}
async function fillMyWorkdayCheckbox(checkbox, shouldClick = true, isSelected = isCheckboxSelected, targetChecked = true) {
  let isInTargetState = checkboxElement => isSelected(checkboxElement) === targetChecked;
  if (!checkbox || isInTargetState(checkbox)) return;
  let fiberHandled = await setCheckboxViaFiber(checkbox, targetChecked);
  if (!(fiberHandled
    && await waitForCheckboxState(
      checkbox,
      (0, _rulesContract.checkboxControl).fiberConfirmWaitMs(),
      isInTargetState
    ))) {
    if (checkbox.focus(),
      checkbox.dispatchEvent(new FocusEvent("focus", { bubbles: true, cancelable: false, view: window })),
      shouldClick) {
      let clickTarget = getCheckboxClickTarget(checkbox);
      clickTarget !== checkbox ? simulateFullClick(clickTarget) : clickElement(checkbox);
      let isConfirmed = await waitForCheckboxState(
        checkbox,
        (0, _rulesContract.checkboxControl).clickConfirmWaitMs(),
        isInTargetState
      );
      isConfirmed
        || clickTarget === checkbox
        || (clickElement(checkbox),
          isConfirmed = await waitForCheckboxState(
            checkbox,
            (0, _rulesContract.checkboxControl).clickConfirmWaitMs(),
            isInTargetState
          )),
        checkbox.dispatchEvent(new Event("input", { bubbles: true, cancelable: false })),
        checkbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }))
    } else checkbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
    checkbox.blur(),
      checkbox.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: false, view: window }))
  }
}
function getCheckboxOptionText(field, checkbox, index) {
  return field.options?.[index]?.trim()
    || (0, _checkboxLabel.normalizeRadioCheckText)((0, _checkboxLabel.getRadioCheckText)(checkbox))
}
function isCheckboxOptionMatch(optionText, answers, label) {
  let normalizedOption = (0, _checkboxLabel.normalizeRadioCheckText)(optionText).replace(/\s+/g, " "),
    normalizedAnswers = answers.map(rawAnswer => (0, _checkboxLabel.normalizeRadioCheckText)(String(rawAnswer)).replace(/\s+/g, " "))
      .filter(Boolean);
  if (normalizedAnswers.some(answerText => (0, _choiceMatch.isExactChoiceMatch)(normalizedOption, answerText))) return true;
  let firstAnswer = normalizedAnswers[0] || "",
    lowerLabel = label.toLowerCase(),
    affirmativeTexts = (0, _rulesContract.checkboxOptions).affirmativeOptionTexts(),
    haveReadKeywords = (0, _rulesContract.checkboxOptions).haveReadKeywords(),
    currentKeywords = (0, _rulesContract.checkboxOptions).currentKeywords();
  return "true" === firstAnswer && normalizedOption === affirmativeTexts.true
    || "false" === firstAnswer && normalizedOption === affirmativeTexts.false
    || haveReadKeywords.some(keyword => normalizedOption.includes(keyword)) && "true" === firstAnswer
    || (0, _answer.isMatched)(normalizedOption, label) && "true" === firstAnswer
    || "true" === firstAnswer
      && currentKeywords.some(keyword => normalizedOption.includes(keyword) || lowerLabel.includes(keyword))
    || currentKeywords.some(keyword => lowerLabel.includes(keyword)) && "true" === firstAnswer
}
async function fillMyWorkdayCheckBoxesField(field, answer) {
  (0, _cancellation.checkpoint)(),
    (0, _booleanCheckbox.forgetCommittedWorkdayBooleanCheckbox)(field);
  let answers = Array.isArray(answer) ? answer : [answer],
    agreementState = (0, _agreements.getWorkdayAgreementState)(field);
  if (null !== agreementState) {
    let agreementAnswer = 1 === answers.length ? String(answers[0]).trim().toLowerCase() : "";
    if ("true" !== agreementAnswer && "false" !== agreementAnswer)
      return console.info(
        "[MyWorkday][autofill-debug] agreement:no-valid-answer",
        { selected: agreementState, required: !!field.required }
      ),
        agreementState;
    let targetSelected = "true" === agreementAnswer,
      agreementCheckbox = field.$checkboxs[0];
    console.info("[MyWorkday][autofill-debug] agreement:fill-start", {
      selected: agreementState,
      targetSelected: targetSelected,
      required: !!field.required
    }),
      await fillMyWorkdayCheckbox(agreementCheckbox, true, isCheckboxSelected, targetSelected);
    let isSelected = isCheckboxSelected(agreementCheckbox),
      matchesTarget = isSelected === targetSelected,
      isComplete = matchesTarget && (!field.required || isSelected);
    return console.info("[MyWorkday][autofill-debug] agreement:fill-result", {
      selected: isSelected,
      targetSelected: targetSelected,
      complete: isComplete,
      reason: matchesTarget ? isComplete ? "answer-matched" : "required-unchecked" : "state-not-committed"
    }),
      isComplete
  }
  if (1 === field.$checkboxs.length
    && "checkbox" === field.$checkboxs[0].type
    && !(0, _rules.isWorkdaySelfIdentifyLabel)(field.label)
    && !(0, _rulesContract.checkboxOptions).currentJobLabelPattern().test(field.label.trim())) {
    let normalizedAnswers = answers.map(rawAnswer => String(rawAnswer).trim().toLowerCase()),
      booleanAnswerMap = new Map([["true", true], ["yes", true], ["1", true], ["false", false], ["no", false], ["0", false]]);
    if (normalizedAnswers.some(normalizedAnswer => booleanAnswerMap.has(normalizedAnswer))) {
      if (1 !== normalizedAnswers.length) return false;
      let targetChecked = booleanAnswerMap.get(normalizedAnswers[0]),
        preparedCheckbox = (0, _booleanCheckbox.prepareWorkdayBooleanCheckbox)(field, targetChecked);
      if (!preparedCheckbox?.isCurrent()) return false;
      let booleanCheckbox = field.$checkboxs[0];
      await fillMyWorkdayCheckbox(booleanCheckbox, true, isCheckboxSelected, targetChecked);
      let isStable = await waitForStableCheckboxState(booleanCheckbox, preparedCheckbox.matchesTarget);
      return (0, _cancellation.checkpoint)(),
        !!(isStable && preparedCheckbox.matchesTarget())
          && ((0, _booleanCheckbox.rememberCommittedWorkdayBooleanCheckbox)(field, preparedCheckbox),
            true)
    }
  }
  if (1 === field.$checkboxs.length
    && (0, _rulesContract.checkboxOptions).currentJobLabelPattern().test(field.label.trim())
    && 1 === answers.length
    && "false" === String(answers[0]).trim().toLowerCase()) {
    let currentJobCheckbox = field.$checkboxs[0];
    return await fillMyWorkdayCheckbox(currentJobCheckbox, true, isCheckboxSelected, false),
      !isCheckboxSelected(currentJobCheckbox)
  }
  let isSelfIdentify = (0, _rules.isWorkdaySelfIdentifyLabel)(field.label),
    isOptionSelected = isSelfIdentify ? _rules.isWorkdaySelfIdentifyInputSelected : isCheckboxSelected;
  for (let i = 0; i < field.$checkboxs.length; i++) {
    let checkbox = field.$checkboxs[i],
      optionText = getCheckboxOptionText(field, checkbox, i);
    if (optionText && isCheckboxOptionMatch(optionText, answers, field.label))
      for (let attempt = 0; attempt < 2
        && !isOptionSelected(checkbox)
        && (await fillMyWorkdayCheckbox(checkbox, true, isOptionSelected),
          !(!isSelfIdentify || await waitForStableCheckboxState(checkbox, isOptionSelected))); attempt++)
        ;
  }
  return answers.length > 0
    && answers.every(expectedAnswer => field.$checkboxs.some((checkboxNode, index) => {
      let checkboxInput = checkboxNode;
      return false !== checkboxInput.isConnected
        && !checkboxInput.disabled
        && !checkboxInput.matches?.(":disabled")
        && isCheckboxOptionMatch(
          getCheckboxOptionText(field, checkboxInput, index),
          [expectedAnswer],
          field.label
        )
        && isOptionSelected(checkboxInput)
    }))
}
async function fillCountry(countryName = "United States of America") {
  let countryButtonNode = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.pageShell).countryButtonXp());
  if (!countryButtonNode) return false;
  let countryButton = countryButtonNode;
  return !!isListboxValueMatch(countryButton.textContent, countryName)
    || fillListboxButtonField(countryButton, [countryName])
}
function isPlaceholderSelection(text) {
  let normalizedText = normalizeText(text),
    compactText = toCompactKey(text);
  return !normalizedText
    || normalizedText === (0, _rulesContract.placeholders).selectOneText()
    || isRepetitionOf(compactText, (0, _rulesContract.placeholders).selectOneCompactKey())
}
function areCompactKeysEquivalent(actualKey, expectedKey) {
  return !!(actualKey === expectedKey || isRepetitionOf(actualKey, expectedKey))
    || (0, _rulesContract.searchFields).countryAliasGroups()
      .some(aliasGroup => aliasGroup.includes(actualKey) && aliasGroup.includes(expectedKey))
}
function isListboxValueMatch(currentText, expectedText) {
  if (isPlaceholderSelection(currentText)) return false;
  let currentKey = toCompactKey(currentText),
    expectedKey = toCompactKey(expectedText);
  return !!currentKey && !!expectedKey && areCompactKeysEquivalent(currentKey, expectedKey)
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function toCompactKey(value) {
  return normalizeText(value).replace(/[^a-z0-9]/g, "")
}
function toSymbolCompactKey(value) {
  return normalizeText(value).replace(/[^a-z0-9+#.]/g, "")
}
function tokenizeText(value) {
  return normalizeText(value).split(/[^a-z0-9]+/).filter(Boolean)
}
function isRepetitionOf(text, unit) {
  return !!text
    && !!unit
    && !(text.length <= unit.length)
    && text.length % unit.length == 0
    && text === unit.repeat(text.length / unit.length)
}
function isNoItemsOption(option) {
  let optionText = normalizeText(option?.textContent);
  return (0, _rulesContract.searchFields).noItemsOptionTexts().includes(optionText)
}
function isNoMatchesText(text) {
  return normalizeText(text) === (0, _rulesContract.searchFields).noMatchesTextLower()
}
function getOptionsSignature(options) {
  return options.map(option => normalizeText(option?.textContent)).filter(Boolean).join("|")
}
function findBestWorkdaySearchOption(query, optionNodes, matchOptions = {}) {
  let strict = matchOptions.strict ?? true,
    allowFuzzy = matchOptions.allowFuzzy ?? true,
    allowExpandedMatch = matchOptions.allowExpandedMatch ?? true,
    normalizedQuery = normalizeText(query),
    queryKey = toCompactKey(query),
    querySymbolKey = toSymbolCompactKey(query),
    queryHasSymbols = querySymbolKey !== queryKey,
    queryTokens = tokenizeText(query),
    canExpandMatch = allowExpandedMatch && (!strict || queryTokens.length > 1 || queryKey.length <= 3),
    candidates = optionNodes.filter(option => !isNoItemsOption(option));
  if (!queryKey || 0 === candidates.length) return null;
  let exactMatch = candidates.find(option => {
    let optionText = option?.textContent,
      normalizedOption = normalizeText(optionText),
      optionKey = toCompactKey(optionText),
      optionSymbolKey = toSymbolCompactKey(optionText),
      optionHasSymbols = optionSymbolKey !== optionKey,
      canCompareCompact = !queryHasSymbols && !optionHasSymbols;
    return normalizedOption === normalizedQuery
      || optionSymbolKey === querySymbolKey
      || isRepetitionOf(optionSymbolKey, querySymbolKey)
      || canCompareCompact && (optionKey === queryKey || isRepetitionOf(optionKey, queryKey))
  });
  if (exactMatch) return exactMatch;
  let tokenMatch = queryHasSymbols || !canExpandMatch
    ? null
    : candidates.find(option => tokenizeText(option?.textContent).includes(queryKey));
  if (tokenMatch) return tokenMatch;
  if (strict && !queryHasSymbols && queryKey.length <= 3 || strict && !canExpandMatch) return null;
  let searchKey = queryHasSymbols ? querySymbolKey : queryKey,
    containsMatch = candidates.find(option => {
      let optionKey = queryHasSymbols ? toSymbolCompactKey(option?.textContent) : toCompactKey(option?.textContent);
      return optionKey.length > 0 && optionKey.includes(searchKey)
    });
  if (containsMatch) return containsMatch;
  if (allowFuzzy) {
    let fuzzyMatch = (0, _select.fuzzyFindBest)(
      query,
      candidates,
      { threshold: strict ? .7 : .5, normalize: text => normalizeText(text) }
    );
    if (fuzzyMatch) return fuzzyMatch
  }
  return !strict && matchOptions.allowFirstCandidateFallback ? candidates[0] ?? null : null
}
function getSearchFieldRoot(input) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.searchDropdown).rootAncestorXp(),
      input
    )
    ?? input.parentElement?.parentElement
    ?? input
}
function isMultiSelectRoot(root) {
  let automationId = root?.getAttribute?.("data-automation-id");
  return (0, _rulesContract.searchFields).multiSelectRootAutomationIds().includes(automationId ?? "")
}
async function clearWorkdaySearchSelection(input) {
  if (!input) return false;
  let root = getSearchFieldRoot(input),
    removeControls = Array.from(root.querySelectorAll((0, _rulesContract.searchDropdown).selectedItemRemoveControlsCss()))
      .filter(control => {
        let controlElement = control;
        return !controlElement.disabled
      });
  for (let removeControl of removeControls)
    removeControl.click?.(),
      (0, _dom.triggerEvents)(removeControl, ["mousedown", "mouseup", "click"]),
      await (0, _delay.delay)((0, _rulesContract.searchDropdown).removeClickDelayMs());
  if (removeControls.length > 0) {
    let observeTarget = "undefined" != typeof Node && root instanceof Node ? root : undefined;
    await (0, _observer.waitForCondition)(() => 0 === getSelectedItemTexts(root).length, {
      timeout: (0, _rulesContract.searchDropdown).clearWaitTimeoutMs(),
      interval: (0, _rulesContract.searchDropdown).pollIntervalMs(),
      observeTarget: observeTarget
    })
  }
  return input.value = "",
    (0, _dom.triggerEvents)(input, ["input", "change", "blur"]),
    input.blur?.(),
    removeControls.length > 0
}
function isSkillsSearchField(input, root) {
  let inputIdKey = toCompactKey(input?.id),
    inputNameKey = toCompactKey(input?.name),
    rootAutomationKey = toCompactKey(root?.getAttribute?.("data-automation-id")),
    rootText = normalizeText(root?.textContent),
    skillsSection = root?.closest?.('[data-automation-id="skillsSection"], [data-automation-id="formField-skills"], [id*="Skills-section"]');
  return (0, _rulesContract.searchFields).skillsFieldKeyKeywords()
      .some(keyword => inputIdKey.includes(keyword) || inputNameKey.includes(keyword) || rootAutomationKey.includes(keyword))
    || (0, _rulesContract.searchFields).skillsFieldTextKeywords().some(keyword => rootText.includes(keyword))
    || !!skillsSection
}
function isFieldOfStudySearchField(input, root) {
  let inputIdKey = toCompactKey(input?.id),
    inputNameKey = toCompactKey(input?.name),
    rootAutomationKey = toCompactKey(root?.getAttribute?.("data-automation-id")),
    rootText = normalizeText(root?.textContent),
    fieldOfStudyFormField = input?.closest?.('[data-automation-id="formField-fieldOfStudy"]')
      || root?.closest?.('[data-automation-id="formField-fieldOfStudy"]');
  return (0, _rulesContract.searchFields).fieldOfStudyKeyKeywords()
      .some(keyword => inputIdKey.includes(keyword) || inputNameKey.includes(keyword) || rootAutomationKey.includes(keyword))
    || (0, _rulesContract.searchFields).fieldOfStudyTextKeywords().some(keyword => rootText.includes(keyword))
    || !!fieldOfStudyFormField
}
function isSchoolSearchField(input, root) {
  let inputIdKey = toCompactKey(input?.id),
    inputNameKey = toCompactKey(input?.name),
    rootAutomationKey = toCompactKey(root?.getAttribute?.("data-automation-id")),
    rootText = normalizeText(root?.textContent),
    schoolFormField = input?.closest?.('[data-automation-id="formField-school"]')
      || root?.closest?.('[data-automation-id="formField-school"]');
  return (0, _rulesContract.searchFields).schoolFieldKeyKeywords()
      .some(keyword => inputIdKey.includes(keyword) || inputNameKey.includes(keyword) || rootAutomationKey.includes(keyword))
    || (0, _rulesContract.searchFields).schoolFieldTextKeywords().some(keyword => rootText.includes(keyword))
    || !!schoolFormField
}
function getSelectedItemTexts(root) {
  return root
    ? (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.searchDropdown).selectedItemsXp(), root)
      .map(item => normalizeText(item?.textContent))
      .filter(Boolean)
    : []
}
function isSourceSearchRule(rule) {
  return (rule.type === _enums.FIELD_TYPE.SEARCH || rule.type === _enums.FIELD_TYPE.MULTI_SELECT)
    && (0, _rulesContract.answerFormatting).sourceQuestionLabels().includes(rule.label)
}
function getWorkdaySourceSearchProgressRoot(rule) {
  if (!isSourceSearchRule(rule) || !rule.$input) return;
  let formFieldSelector = '[data-automation-id^="formField-"]';
  return rule.$label?.closest?.(formFieldSelector)
    ?? rule.$input.closest?.(formFieldSelector)
    ?? getSearchFieldRoot(rule.$input)
}
function hasCommittedWorkdaySourceSearchValue(rule) {
  if (isSourceSearchRule(rule)) return getSelectedItemTexts(getWorkdaySourceSearchProgressRoot(rule) ?? null).length > 0
}
function hasSelectedValue(root, value) {
  let valueKey = toCompactKey(value);
  return !!valueKey
    && getSelectedItemTexts(root)
      .some(selectedText => {
        let selectedKey = toCompactKey(selectedText);
        return selectedKey === valueKey || isRepetitionOf(selectedKey, valueKey)
      })
}
function includesSkillValue(selectedValues, value) {
  let valueKey = toSymbolCompactKey(value);
  return !!valueKey
    && selectedValues.some(selectedValue => {
      let selectedKey = toSymbolCompactKey(selectedValue);
      return selectedKey === valueKey || isRepetitionOf(selectedKey, valueKey)
    })
}
function getWorkdaySkillsFillSummary(requestedSkills, selectedSkills, matchedOptions = []) {
  let normalizedRequested = (requestedSkills ?? []).map(skill => String(skill ?? "").trim()).filter(Boolean),
    normalizedSelected = (selectedSkills ?? []).map(skill => String(skill ?? "").trim()).filter(Boolean),
    missingSkills = normalizedRequested.filter(requestedSkill => !includesSkillValue(normalizedSelected, requestedSkill)
      && !matchedOptions.some(({ requestedValue: requestedValue, optionText: optionText }) => toSymbolCompactKey(requestedValue) === toSymbolCompactKey(requestedSkill)
        && includesSkillValue(normalizedSelected, optionText)));
  return {
    requestedCount: normalizedRequested.length,
    selectedCount: normalizedSelected.length,
    missingSkills: missingSkills
  }
}
function hasOtherSelectedValue(root, value) {
  let valueKey = toCompactKey(value);
  return !!valueKey
    && getSelectedItemTexts(root)
      .some(selectedText => {
        let selectedKey = toCompactKey(selectedText);
        return !!selectedKey && selectedKey !== valueKey && !isRepetitionOf(selectedKey, valueKey)
      })
}
let SEARCH_BOX_INPUT_CSS = 'input[data-automation-id="searchBox"], input[placeholder="Search"]',
  ACTIVE_LIST_SEARCH_BOX_CSS = '[data-automation-id="activeListContainer"] input[data-automation-id="searchBox"], [data-automation-id="activeListContainer"] input[placeholder="Search"]',
  activeInputOwners = new WeakMap;
function hasNoMatchesResult(options = [], container = null) {
  if (options.some(option => isNoMatchesText(option?.textContent))) return true;
  let noMatchesNodes = container
    ? (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.searchFields).noMatchesNodeXp((0, _rulesContract.searchFields).noMatchesText()),
      container
    )
    : (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.searchFields).activeListNoMatchesNodeXp((0, _rulesContract.searchFields).noMatchesText()));
  return noMatchesNodes.some(node => {
    let title = "function" == typeof node.getAttribute ? node.getAttribute("title") : "";
    return isNoMatchesText(title) || isNoMatchesText(node.textContent)
  })
}
function toDebugSnippet(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 80)
}
function describeSearchField(input, root) {
  return {
    inputId: input.id || undefined,
    inputName: input.name || undefined,
    inputAutomationId: input.getAttribute?.("data-automation-id") || undefined,
    rootAutomationId: root?.getAttribute?.("data-automation-id") || undefined
  }
}
function logSearchDebug(stage, details = {}) {
  console.info(`[MyWorkday][autofill-debug] search:${stage} ${JSON.stringify(details)}`)
}
function isSearchBoxInput(element) {
  return !!element && "function" == typeof element.matches && element.matches(SEARCH_BOX_INPUT_CSS)
}
function isFocusedOrRendered(input) {
  return document.activeElement === input
    || undefined !== input.offsetParent && null !== input.offsetParent
    || "function" == typeof input.getClientRects && input.getClientRects().length > 0
}
function getVisibleActiveListSearchInputs() {
  return "undefined" == typeof document || "function" != typeof document.querySelectorAll
    ? []
    : Array.from(document.querySelectorAll(ACTIVE_LIST_SEARCH_BOX_CSS)).filter(isFocusedOrRendered)
}
function isElementRendered(element) {
  return undefined !== element.offsetParent && null !== element.offsetParent
    || "function" == typeof element.getClientRects && element.getClientRects().length > 0
}
function collectExistingSearchInputs() {
  let existingInputs = new Set(getVisibleActiveListSearchInputs());
  return "undefined" != typeof document
    && isSearchBoxInput(document.activeElement)
    && existingInputs.add(document.activeElement),
    existingInputs
}
function findActiveListContainer(input, activeInput, existingInputs) {
  let getListContainer = element => element && "function" == typeof element.closest
      ? element.closest((0, _rulesContract.searchDropdown).activeListContainerCss())
      : null,
    isUsableInput = candidateInput => !existingInputs.has(candidateInput) || activeInputOwners.get(candidateInput) === input;
  if (isUsableInput(activeInput)) {
    let activeContainer = getListContainer(activeInput);
    if (activeContainer && isElementRendered(activeContainer)) return activeContainer
  }
  let fallbackInput = findActiveSearchInput(input, existingInputs, false);
  if (!fallbackInput || !isUsableInput(fallbackInput)) return null;
  let fallbackContainer = getListContainer(fallbackInput);
  return fallbackContainer && isElementRendered(fallbackContainer) ? fallbackContainer : null
}
function findActiveSearchInput(input, existingInputs = new Set, allowRootFallback = true) {
  let root = getSearchFieldRoot(input),
    belongsToInput = candidate => {
      if (candidate === input
        || activeInputOwners.get(candidate) === input
        || "function" == typeof root.contains && root.contains(candidate)) return true;
      let inputIdKey = toCompactKey(input?.id),
        candidateIdKey = toCompactKey(candidate?.id);
      if (inputIdKey && candidateIdKey && inputIdKey === candidateIdKey) return true;
      let inputNameKey = toCompactKey(input?.name),
        candidateNameKey = toCompactKey(candidate?.name);
      return !!inputNameKey && !!candidateNameKey && inputNameKey === candidateNameKey
    },
    isCandidateInput = candidate => belongsToInput(candidate) || !existingInputs.has(candidate);
  if ("undefined" != typeof document
    && isSearchBoxInput(document.activeElement)
    && isCandidateInput(document.activeElement)
    && (belongsToInput(document.activeElement) || 0 === existingInputs.size))
    return document.activeElement;
  let visibleInputs = getVisibleActiveListSearchInputs(),
    ownedInput = visibleInputs.find(belongsToInput);
  if (ownedInput) return ownedInput;
  let candidateInput = visibleInputs.find(isCandidateInput);
  return candidateInput || (allowRootFallback ? root.querySelector(SEARCH_BOX_INPUT_CSS) ?? input : null)
}
function openSearchPrompt(input) {
  let root = getSearchFieldRoot(input),
    promptButton = root.querySelector((0, _rulesContract.searchDropdown).promptButtonCss());
  promptButton
    ? (0, _dom.triggerEvents)(promptButton, ["mousedown", "mouseup", "click"])
    : (0, _dom.triggerEvents)(root, ["mousedown", "mouseup", "click"])
}
function typeSearchText(input, text) {
  (0, _dom.triggerEvents)(input, ["focus"]), input.focus?.();
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, text) : input.value = text,
    (0, _dom.triggerEvents)(input, ["input", "change"]);
  let lastChar = text.slice(-1);
  for (let eventType of ["keydown", "keyup"])
    input.dispatchEvent(new KeyboardEvent(eventType, {
      bubbles: true,
      cancelable: true,
      key: lastChar,
      code: lastChar ? `Key${lastChar.toUpperCase()}` : "",
      keyCode: lastChar ? lastChar.toUpperCase().charCodeAt(0) : 0
    }))
}
function pressEnter(element) {
  for (let eventType of ["keydown", "keypress", "keyup"])
    element.dispatchEvent(new KeyboardEvent(
      eventType,
      { bubbles: true, cancelable: true, key: "Enter", code: "Enter", keyCode: 13 }
    ))
}
function isActiveListOpen() {
  return "undefined" != typeof document
    && "function" == typeof document.querySelectorAll
    && document.querySelectorAll((0, _rulesContract.searchDropdown).activeListContainerCss()).length > 0
}
function clickPageOutsideDropdown() {
  if ("undefined" == typeof document || "function" != typeof document.elementFromPoint) return false;
  let listContainer = "function" == typeof document.querySelector
      ? document.querySelector((0, _rulesContract.searchDropdown).activeListContainerCss())
      : null,
    containerRect = "function" == typeof listContainer?.getBoundingClientRect ? listContainer.getBoundingClientRect() : null,
    viewportWidth = "undefined" != typeof window && window.innerWidth || 0,
    viewportHeight = "undefined" != typeof window && window.innerHeight || 0,
    clickX = Math.max(16, Math.min(80, Math.max(16, viewportWidth - 16))),
    clickY = 120;
  if (containerRect) {
    let aboveY = containerRect.top - 120,
      belowY = containerRect.bottom + 24;
    aboveY >= 80 ? clickY = aboveY : viewportHeight && belowY <= viewportHeight - 24 && (clickY = belowY)
  }
  viewportHeight && (clickY = Math.max(24, Math.min(clickY, viewportHeight - 24)));
  let clickTarget = document.elementFromPoint(clickX, clickY)
    ?? (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.pageShell).mainContentXp())
    ?? document.body
    ?? document.documentElement;
  if (!clickTarget) return false;
  for (let eventType of (clickTarget.focus?.(),
    [
      "pointerover", "mouseover", "pointermove", "mousemove", "pointerdown", "mousedown", "pointerup",
      "mouseup", "click"
    ]))
    dispatchPointerLikeEvent(clickTarget, eventType, clickX, clickY);
  return true
}
async function closeSearchDropdownWithEscape(input) {
  if ("function" != typeof KeyboardEvent) return;
  let activeInput = findActiveSearchInput(input) ?? input;
  for (let eventType of ["keydown", "keyup"])
    activeInput.dispatchEvent(new KeyboardEvent(
      eventType,
      { bubbles: true, cancelable: true, key: "Escape", code: "Escape", keyCode: 27 }
    ));
  blurSearchInputs(input),
    await (0, _observer.waitForCondition)(() => !isActiveListOpen(), {
      timeout: (0, _rulesContract.searchDropdown).promptEscapeCloseTimeoutMs(),
      interval: (0, _rulesContract.searchDropdown).pollIntervalMs(),
      observeTarget: document.body
    })
}
function blurSearchInputs(input) {
  let activeInput = findActiveSearchInput(input, new Set, false),
    inputsToBlur = [activeInput, input].filter((candidate, index, candidates) => !!candidate && candidates.indexOf(candidate) === index);
  for (let element of inputsToBlur)
    element.blur?.(),
      element.dispatchEvent(createFocusEvent("blur")),
      element.dispatchEvent(createFocusEvent("focusout"))
}
function submitSearchText(input) {
  pressEnter(input)
}
function dispatchPointerLikeEvent(target, eventType, clientX, clientY) {
  let isPointerEvent = eventType.startsWith("pointer"),
    isDownEvent = eventType.endsWith("down"),
    eventInit = {
      bubbles: true,
      cancelable: true,
      view: "undefined" != typeof window ? window : null,
      clientX: clientX,
      clientY: clientY,
      screenX: clientX,
      screenY: clientY,
      button: 0,
      buttons: isDownEvent ? 1 : 0
    };
  if (isPointerEvent && "function" == typeof PointerEvent) {
    target.dispatchEvent(new PointerEvent(eventType, { ...eventInit, pointerId: 1, pointerType: "mouse" }));
    return
  }
  target.dispatchEvent(new MouseEvent(eventType, eventInit))
}
function describeElement(element) {
  return element
    ? {
      tagName: element.tagName || undefined,
      automationId: element.getAttribute?.("data-automation-id") || undefined,
      role: element.getAttribute?.("role") || undefined,
      ariaLabel: element.getAttribute?.("aria-label") || undefined,
      text: toDebugSnippet(element.textContent)
    }
    : null
}
function getOptionClickTarget(option) {
  return ("function" == typeof option.querySelector ? option.querySelector(PROMPT_OPTION_CLICK_TARGET_CSS) : null) ?? option
}
function describeOptionClick({
  optionItem: optionItem,
  clickTarget: clickTarget,
  rawClickTarget: rawClickTarget = null,
  clickTargetInsideOption: clickTargetInsideOption,
  usedOptionFallback: usedOptionFallback,
  clientX: clientX,
  clientY: clientY
}) {
  return {
    option: describeElement(optionItem),
    clickTarget: describeElement(clickTarget),
    rawClickTarget: describeElement(rawClickTarget),
    clickTargetInsideOption: clickTargetInsideOption,
    usedOptionFallback: usedOptionFallback,
    ...undefined !== clientX && undefined !== clientY ? { clientX: Math.round(clientX), clientY: Math.round(clientY) } : {}
  }
}
function clickOptionDirectly(option, clickTarget) {
  return (0, _dom.triggerEvents)(clickTarget, ["focus", "mousedown", "mouseup", "click"]),
    clickTarget.click?.(),
    describeOptionClick({
      optionItem: option,
      clickTarget: clickTarget,
      clickTargetInsideOption: true,
      usedOptionFallback: clickTarget !== option
    })
}
function scrollListForMoreOptions(listContainer) {
  if (!listContainer || "function" != typeof listContainer.dispatchEvent) return false;
  let scrollTop = Number(listContainer.scrollTop) || 0,
    clientHeight = Number(listContainer.clientHeight) || 0,
    scrollHeight = Number(listContainer.scrollHeight) || 0,
    scrollStep = Math.max(96, Math.floor(.75 * clientHeight) || 160),
    maxScrollTop = scrollHeight > clientHeight ? scrollHeight - clientHeight : scrollTop + scrollStep,
    nextScrollTop = Math.min(scrollTop + scrollStep, maxScrollTop);
  return !(nextScrollTop <= scrollTop)
    && (listContainer.scrollTop = nextScrollTop,
      listContainer.dispatchEvent(createFocusEvent("scroll")),
      true)
}
function findVisibleActiveListContainer() {
  if ("undefined" == typeof document || "function" != typeof document.querySelectorAll) return null;
  let listContainers = Array.from(document.querySelectorAll(ACTIVE_LISTBOX_CONTAINER_CSS));
  return listContainers.find(isElementRendered) ?? null
}
function clickSearchOption(option) {
  option.scrollIntoView?.({ block: "center", inline: "nearest" });
  let fallbackTarget = getOptionClickTarget(option);
  if ("function" != typeof option.getBoundingClientRect
    || "undefined" == typeof document
    || "function" != typeof document.elementFromPoint)
    return clickOptionDirectly(option, fallbackTarget);
  let optionRect = option.getBoundingClientRect();
  if (!optionRect.width || !optionRect.height) return clickOptionDirectly(option, fallbackTarget);
  let clickX = optionRect.left + Math.min(16, optionRect.width / 2),
    clickY = optionRect.top + optionRect.height / 2,
    hitElement = document.elementFromPoint(clickX, clickY),
    isHitInsideOption = !hitElement || hitElement === option || !!option.contains?.(hitElement),
    clickTarget = isHitInsideOption ? hitElement ?? option : fallbackTarget;
  for (let eventType of [
    "pointerover", "mouseover", "pointermove", "mousemove", "pointerdown", "mousedown", "pointerup",
    "mouseup", "click"
  ])
    dispatchPointerLikeEvent(clickTarget, eventType, clickX, clickY);
  return option.click?.(),
    describeOptionClick({
      optionItem: option,
      clickTarget: clickTarget,
      rawClickTarget: hitElement,
      clickTargetInsideOption: isHitInsideOption,
      usedOptionFallback: !isHitInsideOption,
      clientX: clickX,
      clientY: clickY
    })
}
async function fillSearchBoxInputField(input, values, isMulti = false, { continueAfterUncommittedOption: continueAfterUncommittedOption = false } = {}) {
  if (!input) return console.error("Input element not found"), [];
  let targetOption = null,
    getRoot = () => getSearchFieldRoot(input),
    root = getRoot(),
    isSkillsField = isSkillsSearchField(input, root),
    skillSelections = new Map,
    toValueKey = isSkillsField ? toSymbolCompactKey : toCompactKey,
    isValueSelected = value => isSkillsField
      ? includesSkillValue(
        getSelectedItemTexts(getRoot()),
        skillSelections.get(toValueKey(value))?.optionText ?? value
      )
      : hasSelectedValue(getRoot(), value),
    isSchoolField = isSchoolSearchField(input, root),
    isFieldOfStudyField = isFieldOfStudySearchField(input, root),
    isEducationField = isSchoolField || isFieldOfStudyField,
    useStrictMatch = isSkillsField || isSchoolField,
    shouldFillMultiple = isSkillsField && (isMulti || isMultiSelectRoot(root)),
    disallowFuzzy = isSkillsField || isEducationField,
    canSkipNonMatchingOptions = !(isSkillsField || isEducationField),
    canScrollVirtualizedList = isSkillsField || isEducationField,
    shouldRetryOnMismatch = !shouldFillMultiple && (useStrictMatch || isFieldOfStudyField),
    isSingleValue = !shouldFillMultiple,
    canRetryCommit = shouldFillMultiple || isEducationField,
    mismatchRetryCounts = new Map,
    commitRetryCounts = new Map,
    pendingCommitBaseline = null,
    selectedItemsXpath = (0, _rulesContract.searchDropdown).selectedItemsXp(),
    pollIntervalMs = (0, _rulesContract.searchDropdown).pollIntervalMs(),
    commitWaitMs = (0, _rulesContract.searchDropdown).multiSelectCommitWaitMs(),
    commitRetryLimit = (0, _rulesContract.searchDropdown).multiSelectCommitRetryLimit(),
    activeListWaitRetry = (0, _rulesContract.searchDropdown).activeListWaitRetry(),
    getSelectedItems = () => (0, _xpath.getOrderedNodesSafe)(selectedItemsXpath, getRoot()),
    waitForValueSelected = value => (0, _observer.waitForCondition)(
      () => isValueSelected(value),
      { timeout: commitWaitMs, interval: pollIntervalMs }
    ),
    waitForSelectedCountAbove = (baselineCount, timeoutMs) => (0, _observer.waitForCondition)(() => getSelectedItems().length > baselineCount, {
      timeout: timeoutMs,
      interval: pollIntervalMs,
      observeTarget: getRoot() ?? undefined
    }),
    shouldRetryCommit = async value => {
      if (!canRetryCommit || isValueSelected(value)) return false;
      let valueKey = toValueKey(value),
        retryCount = commitRetryCounts.get(valueKey) ?? 0;
      return !(retryCount >= commitRetryLimit) && (commitRetryCounts.set(valueKey, retryCount + 1),
        targetOption = null,
        true)
    };
  for (let valueIndex = 0; valueIndex < values.length; valueIndex += 1) {
    let value = values[valueIndex],
      currentRoot = getRoot(),
      fieldInfo = describeSearchField(input, currentRoot),
      valueText = toDebugSnippet(value);
    if (isSingleValue && null !== pendingCommitBaseline) {
      let committedLate = await (0, _observer.waitForCondition)(() => getSelectedItems().length > pendingCommitBaseline, {
        timeout: commitWaitMs,
        interval: pollIntervalMs,
        observeTarget: getRoot() ?? undefined
      });
      if (pendingCommitBaseline = null, committedLate) break
    }
    if (isValueSelected(value)) {
      if (!shouldFillMultiple) break;
      continue
    }
    if (!shouldFillMultiple
      && getSelectedItems().length > 0
      && (await clearWorkdaySearchSelection(input),
        targetOption = null,
        await (0, _delay.delay)((0, _rulesContract.searchDropdown).settleDelayMs())),
      (targetOption || getSelectedItems().length > 0) && !shouldFillMultiple)
      break;
    await (0, _delay.delay)((0, _rulesContract.searchDropdown).settleDelayMs());
    let existingInputs = collectExistingSearchInputs();
    openSearchPrompt(input),
      await (0, _delay.delay)((0, _rulesContract.searchDropdown).promptOpenDelayMs());
    let activeInput = await (0, _getTargetOrTimeoutDefault.default)(
        () => findActiveSearchInput(input, existingInputs, false),
        () => false,
        existingInputs.size > 0
          ? (0, _rulesContract.searchDropdown).activeInputWaitRetryStale()
          : (0, _rulesContract.searchDropdown).activeInputWaitRetry()
      )
      ?? findActiveSearchInput(input, existingInputs, true)
      ?? input;
    activeInputOwners.set(activeInput, input);
    let canFindContainer = "function" == typeof activeInput.closest,
      filledCountBefore = getSelectedItems().length,
      listContainer = findActiveListContainer(input, activeInput, existingInputs)
        ?? (canFindContainer
          ? await (0, _getTargetOrTimeoutDefault.default)(
            () => findActiveListContainer(input, activeInput, existingInputs),
            () => false,
            activeListWaitRetry
          )
          : null),
      optionItemsXpath = (0, _rulesContract.searchDropdown).optionItemsXp(),
      activeListOptionItemsXpath = (0, _rulesContract.searchDropdown).activeListOptionItemsXp(),
      virtualScrollEveryNRetry = (0, _rulesContract.searchDropdown).virtualScrollEveryNRetry(),
      resubmitRetryInterval = (0, _rulesContract.searchDropdown).resubmitRetryInterval(),
      defaultOptionStableRetry = (0, _rulesContract.searchDropdown).defaultOptionStableRetry(),
      getOptions = () => (listContainer = listContainer ?? findActiveListContainer(input, activeInput, existingInputs))
        ? (0, _xpath.getOrderedNodesSafe)(optionItemsXpath, listContainer)
        : (0, _xpath.getOrderedNodesSafe)(activeListOptionItemsXpath),
      initialOptionSignature = getOptionsSignature(getOptions()),
      retryAfterMismatch = async() => {
        if (!shouldRetryOnMismatch || !hasOtherSelectedValue(getRoot(), value)) return false;
        let valueKey = toValueKey(value),
          mismatchCount = mismatchRetryCounts.get(valueKey) ?? 0;
        return !(mismatchCount >= (0, _rulesContract.searchDropdown).mismatchRetryLimit())
          && (mismatchRetryCounts.set(valueKey, mismatchCount + 1),
            await clearWorkdaySearchSelection(input),
            targetOption = null,
            valueIndex -= 1,
            true)
      },
      startedAt = Date.now();
    if (typeSearchText(activeInput, value + ""),
      submitSearchText(activeInput),
      listContainer = listContainer
        ?? (canFindContainer
          ? await (0, _getTargetOrTimeoutDefault.default)(
            () => findActiveListContainer(input, activeInput, existingInputs),
            () => false,
            activeListWaitRetry
          )
          : null),
      await retryAfterMismatch())
      continue;
    let noMatchRetryCount = 0,
      retryCount = 0,
      resubmitCount = 0,
      scrollCount = 0,
      lastOptionSignature = "",
      stableCount = 0,
      hasLoggedNoMatch = false,
      noMatchStableRetry = isEducationField
        ? (0, _rulesContract.searchDropdown).educationNoMatchStableRetry()
        : isSkillsField
          ? (0, _rulesContract.searchDropdown).skillsOptionMaxRetry() + 1
          : (0, _rulesContract.searchDropdown).defaultNoMatchStableRetry(),
      maxSearchOptionRetry = isSkillsField
        ? (0, _rulesContract.searchDropdown).skillsOptionMaxRetry()
        : (0, _rulesContract.searchDropdown).slowOptionMaxRetry(),
      selectedDuringSearch = false,
      findMatchingOption = (candidateOptions, matchOptions = {}) => findBestWorkdaySearchOption(value + "", candidateOptions, {
        strict: matchOptions.strict ?? useStrictMatch,
        allowFuzzy: !disallowFuzzy,
        allowFirstCandidateFallback: false,
        allowExpandedMatch: !isSchoolField
      });
    if (logSearchDebug("start", {
      field: fieldInfo,
      value: valueText,
      valueIndex: valueIndex,
      valuesCount: values.length,
      multi: isMulti,
      shouldFillMultiple: shouldFillMultiple,
      noMatchStableRetry: noMatchStableRetry,
      maxSearchOptionRetry: maxSearchOptionRetry
    }),
      targetOption = await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          if (isValueSelected(value))
            return selectedDuringSearch = true,
              logSearchDebug("selected-during-search", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount
              }),
              null;
          if (isSingleValue && getSelectedItems().length > filledCountBefore)
            return selectedDuringSearch = true,
              logSearchDebug("committed-during-search", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                filledCountBeforeSelect: filledCountBefore,
                filledCountAfterSelect: getSelectedItems().length
              }),
              null;
          let options = getOptions(),
            optionSignature = getOptionsSignature(options),
            optionsAreStale = !!initialOptionSignature && optionSignature === initialOptionSignature;
          if (optionsAreStale) {
            let strictMatchedOption = findMatchingOption(options, { strict: true });
            return strictMatchedOption
              && logSearchDebug("match", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                optionText: toDebugSnippet(strictMatchedOption.textContent),
                optionsAreStale: true,
                optionsCount: options.length
              }),
              strictMatchedOption
          }
          let matchedOption = findMatchingOption(options);
          return matchedOption
            && logSearchDebug("match", {
              field: fieldInfo,
              value: valueText,
              elapsedMs: Date.now() - startedAt,
              retryCount: retryCount,
              resubmitCount: resubmitCount,
              optionText: toDebugSnippet(matchedOption.textContent),
              optionsAreStale: false,
              optionsCount: options.length
            }),
            matchedOption
        },
        () => {
          if (isValueSelected(value))
            return selectedDuringSearch = true,
              logSearchDebug("selected-during-search", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount
              }),
              true;
          if (isSingleValue && getSelectedItems().length > filledCountBefore)
            return selectedDuringSearch = true,
              logSearchDebug("committed-during-search", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                filledCountBeforeSelect: filledCountBefore,
                filledCountAfterSelect: getSelectedItems().length
              }),
              true;
          retryCount += 1;
          let options = getOptions(),
            optionSignature = getOptionsSignature(options),
            optionsAreStale = !!initialOptionSignature && optionSignature === initialOptionSignature,
            matchedOption = optionsAreStale ? findMatchingOption(options, { strict: true }) : findMatchingOption(options);
          if (matchedOption) return noMatchRetryCount = 0,
            lastOptionSignature = "",
            stableCount = 0,
            false;
          let hasNoMatches = hasNoMatchesResult(options, listContainer),
            hasSearchableOptions = options.some(option => !isNoItemsOption(option));
          if (hasNoMatches) {
            hasLoggedNoMatch
              || (hasLoggedNoMatch = true,
                logSearchDebug("no-match-observed", {
                  field: fieldInfo,
                  value: valueText,
                  elapsedMs: Date.now() - startedAt,
                  retryCount: retryCount,
                  resubmitCount: resubmitCount,
                  noMatchStableRetry: noMatchStableRetry,
                  optionsCount: options.length,
                  hasSearchableOptions: hasSearchableOptions
                })),
              lastOptionSignature = "",
              stableCount = 0,
              noMatchRetryCount += 1;
            let shouldSkipNoMatch = noMatchRetryCount >= noMatchStableRetry;
            return shouldSkipNoMatch
              && logSearchDebug("no-match-skip", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                noMatchRetryCount: noMatchRetryCount,
                noMatchStableRetry: noMatchStableRetry,
                optionsCount: options.length,
                hasSearchableOptions: hasSearchableOptions
              }),
              shouldSkipNoMatch
          }
          if (canScrollVirtualizedList
            && hasSearchableOptions
            && !hasNoMatches
            && retryCount % virtualScrollEveryNRetry == 0
            && scrollListForMoreOptions(listContainer ?? findVisibleActiveListContainer()))
            return scrollCount += 1,
              logSearchDebug("virtualized-scroll", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                scrollCount: scrollCount,
                optionsCount: options.length,
                optionSignature: toDebugSnippet(optionSignature)
              }),
              false;
          let canResubmit = shouldFillMultiple || isSkillsField || isEducationField,
            shouldResubmit = canResubmit && options.length > 0 && retryCount % resubmitRetryInterval == 0 && (shouldFillMultiple || resubmitCount < 1);
          if (shouldResubmit) {
            let currentInput = findActiveSearchInput(input);
            typeSearchText(currentInput, value + ""),
              submitSearchText(currentInput),
              resubmitCount += 1,
              logSearchDebug("resubmit", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                optionsCount: options.length,
                optionsAreStale: optionsAreStale
              })
          }
          if (canSkipNonMatchingOptions
            && hasSearchableOptions
            && !hasNoMatches
            && (resubmitCount > 0 || retryCount >= resubmitRetryInterval)) {
            optionSignature === lastOptionSignature ? stableCount += 1 : (lastOptionSignature = optionSignature, stableCount = 1);
            let shouldSkipNonMatching = stableCount >= defaultOptionStableRetry;
            return shouldSkipNonMatching
              && logSearchDebug("non-matching-options-skip", {
                field: fieldInfo,
                value: valueText,
                elapsedMs: Date.now() - startedAt,
                retryCount: retryCount,
                resubmitCount: resubmitCount,
                stableCount: stableCount,
                optionsCount: options.length,
                optionSignature: toDebugSnippet(optionSignature)
              }),
              shouldSkipNonMatching
          }
          return lastOptionSignature = "",
            stableCount = 0,
            noMatchRetryCount = 0,
            false
        },
        maxSearchOptionRetry
      ),
      !await retryAfterMismatch()) {
      if (selectedDuringSearch) {
        if (logSearchDebug("end-selected-during-search", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount: retryCount,
          resubmitCount: resubmitCount
        }),
          !shouldFillMultiple)
          break;
        continue
      }
      if (targetOption) {
        isSkillsField
          && skillSelections.set(toValueKey(value), {
            requestedValue: String(value),
            optionText: targetOption.textContent?.trim() ?? ""
          });
        let clickInfo = clickSearchOption(targetOption),
          filledCountAfter = getSelectedItems().length,
          didCommitAfterClick = await waitForSelectedCountAbove(
            filledCountBefore,
            (0, _rulesContract.searchDropdown).clickCommitWaitMs()
          );
        if (didCommitAfterClick && (filledCountAfter = getSelectedItems().length),
          !didCommitAfterClick) {
          pressEnter(activeInput);
          let didCommitAfterEnter = await waitForSelectedCountAbove(filledCountBefore, commitWaitMs);
          filledCountAfter = getSelectedItems().length,
            isSingleValue
              && !didCommitAfterEnter
              && filledCountAfter <= filledCountBefore
              && (pendingCommitBaseline = filledCountBefore)
        }
        if (logSearchDebug("end-option-clicked", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount: retryCount,
          resubmitCount: resubmitCount,
          didCommitAfterClick: didCommitAfterClick,
          filledCountBeforeSelect: filledCountBefore,
          filledCountAfterSelect: filledCountAfter,
          click: clickInfo
        }),
          (0, _dom.triggerEvents)(activeInput, ["keypress"]),
          filledCountAfter <= filledCountBefore && !await waitForValueSelected(value) && await shouldRetryCommit(value)) {
          valueIndex -= 1;
          continue
        }
        if (!shouldFillMultiple) {
          if (continueAfterUncommittedOption && getSelectedItems().length <= filledCountBefore) {
            targetOption = null;
            continue
          }
          break
        }
        await (0, _delay.delay)((0, _rulesContract.searchDropdown).multiNextValueDelayMs()),
          (0, _dom.triggerEvents)(activeInput, ["keypress"])
      } else
        logSearchDebug("end-no-option", {
          field: fieldInfo,
          value: valueText,
          elapsedMs: Date.now() - startedAt,
          retryCount: retryCount,
          resubmitCount: resubmitCount,
          noMatchRetryCount: noMatchRetryCount,
          maxSearchOptionRetry: maxSearchOptionRetry
        })
    }
  }
  return (0, _utils.triggerTabEvent)(input),
    await (0, _delay.delay)((0, _rulesContract.searchDropdown).closeAfterTabDelayMs()),
    await closeSearchDropdownWithEscape(input),
    blurByClickingMainContent({ allowPageClickFallback: isActiveListOpen() }),
    await (0, _observer.waitForCondition)(() => !isActiveListOpen(), {
      timeout: (0, _rulesContract.searchDropdown).promptCloseTimeoutMs(),
      interval: (0, _rulesContract.searchDropdown).pollIntervalMs(),
      observeTarget: document.body
    }),
    blurSearchInputs(input),
    [...skillSelections.values()]
}
async function fillMyWorkdaySearchRule(rule, values) {
  return await fillSearchBoxInputField(
    rule.$input,
    values,
    false,
    { continueAfterUncommittedOption: isSourceSearchRule(rule) }
  ),
    hasCommittedWorkdaySourceSearchValue(rule)
}
function blurByClickingMainContent({ allowPageClickFallback: allowPageClickFallback = false } = {}) {
  let mainContent = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.pageShell).mainContentXp());
  if (allowPageClickFallback && clickPageOutsideDropdown(),
    mainContent) {
    mainContent.focus?.(),
      allowPageClickFallback && mainContent.click?.();
    let clickRepeat = (0, _rulesContract.pageShell).containerBlurClickRepeat();
    for (let i = 0; i < clickRepeat; i++)
      (0, _dom.triggerEvents)(mainContent, ["click"]),
        (0, _dom.triggerEvents)(mainContent, ["mousedown"]),
        (0, _dom.triggerEvents)(mainContent, ["mouseup"])
  }
}
async function fillListboxButtonField(button, values) {
  let initialText = getButtonText(button),
    fiberSelected = await selectViaFiber(button, values);
  if (fiberSelected && await isListboxValueStablyCommitted(button, values, initialText)) return true;
  let controlsId = button.getAttribute("aria-controls"),
    optionsXpath = controlsId
      ? (0, _rulesContract.listboxDropdown).optionsByIdXp(controlsId)
      : (0, _rulesContract.listboxDropdown).optionsXp(),
    pollIntervalMs = (0, _rulesContract.listboxDropdown).waitPollIntervalMs(),
    optionWaitMs = (0, _rulesContract.listboxDropdown).optionWaitMs(),
    commitWaitMs = (0, _rulesContract.listboxDropdown).commitWaitMs(),
    attemptLimit = (0, _rulesContract.listboxDropdown).domAttemptLimit(),
    matchedOption = null;
  for (let attempt = 0; attempt < attemptLimit; attempt += 1) {
    0 === (0, _xpath.getOrderedNodesSafe)(optionsXpath).length && dispatchClick(button),
      await (0, _observer.waitForCondition)(() => (0, _xpath.getOrderedNodesSafe)(optionsXpath).length > 0, {
        timeout: optionWaitMs,
        interval: pollIntervalMs,
        observeTarget: document.body
      });
    let options = (0, _xpath.getOrderedNodesSafe)(optionsXpath);
    for (let value of values) if (matchedOption = (0, _select.findMatchOption)(options, value)) break;
    if (!matchedOption) break;
    let option = matchedOption;
    if ((0, _dom.triggerEvents)(option, ["mousedown", "mouseup", "click"]),
      await (0, _observer.waitForCondition)(
        () => isListboxValueCommitted(button, values, initialText, option),
        { timeout: commitWaitMs, interval: pollIntervalMs, observeTarget: button }
      ),
      await isListboxValueStablyCommitted(button, values, initialText, option)
        || (option.click?.(),
          await (0, _observer.waitForCondition)(
            () => isListboxValueCommitted(button, values, initialText, option),
            { timeout: commitWaitMs, interval: pollIntervalMs, observeTarget: button }
          ),
          await isListboxValueStablyCommitted(button, values, initialText, option)))
      return true
  }
  return button.attributes.getNamedItem("aria-expanded")?.value === "true"
    && (dispatchClick(button),
      await (0, _observer.waitForCondition)(() => 0 === (0, _xpath.getOrderedNodesSafe)(optionsXpath).length, {
        timeout: optionWaitMs,
        interval: pollIntervalMs,
        observeTarget: document.body
      })),
    !!(matchedOption && await isListboxValueStablyCommitted(button, values, initialText, matchedOption))
}
function isElementAttached(element) {
  return !!element
    && false !== element.isConnected
    && ("function" != typeof document.contains || document.contains(element) || false !== element.isConnected)
}
function normalizeRuleLabel(label) {
  return (label || "").replace("*", "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findMatchingRule(rule, rules) {
  let normalizedLabel = normalizeRuleLabel(rule.label);
  return rules.find(candidate => candidate.type === rule.type && normalizeRuleLabel(candidate.label) === normalizedLabel)
}
async function fillMyWorkdayListboxRule(rule, values, loadRules = _rules.getRules) {
  let filled = !!isElementAttached(rule.$input) && await fillListboxButtonField(rule.$input, values);
  if (filled) return true;
  let refreshedRule = findMatchingRule(rule, await loadRules());
  return !!refreshedRule
    && refreshedRule.$input !== rule.$input
    && (Object.assign(rule, refreshedRule),
      await fillListboxButtonField(rule.$input, values))
}
function prepareMyWorkdayQuestionnaireListboxRule(rule, values) {
  return (0, _questionnaireCommit.prepareQuestionnaireCommit)(rule, values, selectViaFiber)
}
function dispatchClick(element) {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
}
function normalizeListboxText(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function getButtonText(button) {
  return normalizeListboxText(button.textContent || "")
}
function isPlaceholderText(text) {
  return !text || text === (0, _rulesContract.placeholders).selectOneText()
}
function isListboxValueCommitted(button, values, initialText, option) {
  if (false === button.isConnected && "function" == typeof document.contains && !document.contains(button))
    return false;
  let currentText = getButtonText(button);
  if (isPlaceholderText(currentText)) return false;
  let expectedTexts = [...values.map(value => normalizeListboxText(value)), normalizeListboxText(option?.textContent || "")].filter(Boolean);
  return !!expectedTexts.some(expectedText => currentText === expectedText || currentText.includes(expectedText) || expectedText.includes(currentText))
    || !!option && currentText !== initialText
}
async function isListboxValueStablyCommitted(button, values, initialText, option) {
  return !!isListboxValueCommitted(button, values, initialText, option)
    && (await (0, _delay.delay)((0, _rulesContract.listboxDropdown).stableCommitWaitMs()),
      isListboxValueCommitted(button, values, initialText, option))
}
async function fillSkills(skills) {
  let maxSkillCount = 39,
    skillsToFill = (skills ?? []).slice(0, maxSkillCount);
  if (0 === skillsToFill.length) return false;
  await (0, _delay.delay)(150), blurByClickingMainContent();
  let searchInput = (0, _xpath.getFirstOrderedNode)('//*[@data-automation-id="skillsSection" or @data-automation-id="formField-skills" or contains(@id, "skills")]//input[@placeholder="Search"]');
  if (!searchInput) return false;
  let deleteButtons = document.querySelectorAll("#Skills-section ~ div li div[data-automation-id=DELETE_charm]");
  if (deleteButtons.length > 0) {
    for (let deleteButton of Array.from(deleteButtons))
      await (0, _delay.delay)(100),
        (0, _dom.triggerEvents)(deleteButton, ["mousedown", "mouseup", "click"]);
    await (0, _delay.delay)(150)
  }
  let skillSelections = await fillSearchBoxInputField(searchInput, skillsToFill, true);
  await (0, _delay.delay)(100), blurByClickingMainContent();
  let summary = getWorkdaySkillsFillSummary(
    skillsToFill,
    getSelectedItemTexts(getSearchFieldRoot(searchInput)),
    skillSelections
  );
  return console.info(`[MyWorkday][autofill-debug] skills:summary ${JSON.stringify(summary)}`),
    0 === summary.missingSkills.length
}
async function preclickAddButtons() {
  let myExperiencePage = (0, _xpath.getFirstOrderedNodeSafe)('//div[@data-automation-id="applyFlowMyExpPage"]');
  myExperiencePage
    && (await deleteEmploymentEntries(),
      0 === countEmploymentGroups()
        && (await addEmploymentEntry(),
          await (0, _observer.waitForCondition)(isLoadingCleared, { timeout: 1e3, observeTarget: document.body })),
      await deleteEducationEntries(),
      0 === countEducationGroups()
        && (await addEducationEntry(),
          await (0, _observer.waitForCondition)(isLoadingCleared, { timeout: 1e3, observeTarget: document.body })))
}
function buildLabelledByCondition(labelledByIds) {
  return labelledByIds.map(labelledById => `@aria-labelledby="${labelledById}"`).join(" or ")
}
function getEmploymentSectionXpath(labelledByIds) {
  return (0, _rulesContract.experienceSections).employmentSectionXp(
    (0, _rules.myExperienceEmploymentSectionXpath)(),
    buildLabelledByCondition(labelledByIds)
  )
}
function getEducationSectionXpath() {
  return (0, _rulesContract.experienceSections).groupAnyXp(buildEducationSectionPredicateXp())
}
async function deleteEmploymentEntries() {
  let deleteButtons = (0, _xpath.getOrderedNodesSafe)(
    './/button[text()="Delete"]',
    (0, _xpath.getFirstOrderedNodeSafe)(getEmploymentSectionXpath((0, _rulesContract.experienceSections).employmentSectionDeleteLabelledByIds()))
  );
  if (deleteButtons.length > 0) for (let deleteButton of deleteButtons) deleteButton.click(), await (0, _delay.delay)(300)
}
async function deleteEducationEntries() {
  let deleteButtons = (0, _xpath.getOrderedNodesSafe)(
    './/button[text()="Delete"]',
    (0, _xpath.getFirstOrderedNodeSafe)(getEducationSectionXpath())
  );
  if (deleteButtons.length > 0) for (let deleteButton of deleteButtons) deleteButton.click(), await (0, _delay.delay)(300)
}
async function addEmploymentEntry() {
  let countBefore = countEmploymentGroups(),
    addButton = (0, _xpath.getFirstOrderedNodeSafe)(
      `.//button[
      @data-automation-id="add-button"
      or @data-automation-id="Add"
      or @data-automation-id="Add Another"
      or @aria-label="Add Another Work Experience" or @aria-label="Add Work Experience"
      or text()="Add Another"
      or text()="Add"
    ]`,
      (0, _xpath.getFirstOrderedNodeSafe)(getEmploymentSectionXpath((0, _rulesContract.experienceSections).employmentSectionAddLabelledByIds()))
    );
  addButton
    && (addButton.click(),
      await (0, _observer.waitForCondition)(() => countEmploymentGroups() > countBefore && isLoadingCleared(), {
        timeout: 1500,
        interval: (0, _rulesContract.pageShell).sectionAddWaitPollIntervalMs(),
        observeTarget: document.body
      }))
}
async function addEducationEntry() {
  let countBefore = countEducationGroups(),
    addButton = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.experienceSections).educationAddButtonXp(buildEducationSectionPredicateXp()),
      (0, _xpath.getFirstOrderedNodeSafe)(getEducationSectionXpath())
    );
  addButton
    && (addButton.click(),
      await (0, _observer.waitForCondition)(() => countEducationGroups() > countBefore && isLoadingCleared(), {
        timeout: 1500,
        interval: (0, _rulesContract.pageShell).sectionAddWaitPollIntervalMs(),
        observeTarget: document.body
      }))
}
function countEducationGroups() {
  return (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.experienceSections).groupAnyXp((0, _rules.educationGroupXpath)())).length
}
function countEmploymentGroups() {
  return (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.experienceSections).groupAnyXp((0, _rules.employmentGroupXpath)())).length
}
async function expandForm(profile) {
  await ensureEducationEntries(profile.education.length),
    await ensureEmploymentEntries(profile.workExperience.length)
}
async function ensureEducationEntries(targetCount) {
  for (let count = countEducationGroups(); count < targetCount; count += 1) {
    await addEducationEntry();
    let newCount = countEducationGroups();
    if (newCount <= count) break;
    count = newCount - 1
  }
}
async function ensureEmploymentEntries(targetCount) {
  for (let count = countEmploymentGroups(); count < targetCount; count += 1) {
    await addEmploymentEntry();
    let newCount = countEmploymentGroups();
    if (newCount <= count) break;
    count = newCount - 1
  }
}
async function blurPage() {
  blurByClickingMainContent(),
    clickSelectedListboxOptions(),
    closeOpenListboxes()
}
function clickSelectedListboxOptions() {
  let selectedOptions = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.listboxDropdown).selectedOptionXp());
  for (let option of selectedOptions)
    option.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
}
function closeOpenListboxes() {
  let openListboxes = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.listboxDropdown).openNoSelectionXp());
  for (let listbox of openListboxes) {
    let listboxId = listbox.getAttribute("id"),
      listboxButton = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.listboxDropdown).buttonByControlsXp(listboxId ?? ""));
    listboxButton && listboxButton.click()
  }
}
async function fillMyWorkdayDateField(dateField, value) {
  let dateParts = (0, _dateParts.getWorkdayDatePartsForField)(dateField, value);
  if (!dateParts.year) return false;
  console.info(
    "[MyWorkday][autofill-debug] date-fill:start",
    { value: value, dateParts: dateParts, target: describeDateField(dateField) }
  );
  let fiberResult = await setDateViaFiber(dateField, dateParts.month, dateParts.day, dateParts.year);
  if (console.info("[MyWorkday][autofill-debug] date-fill:fiber-result", {
    value: value,
    dateParts: dateParts,
    fiberResult: fiberResult,
    target: describeDateField(dateField)
  }),
    fiberResult.success) {
    await fillDateSectionInputs(dateField, dateParts);
    let postCommitFiberResult = await setDateViaFiber(dateField, dateParts.month, dateParts.day, dateParts.year);
    console.info("[MyWorkday][autofill-debug] date-fill:post-commit-sync", {
      value: value,
      dateParts: dateParts,
      fiberResult: postCommitFiberResult,
      target: describeDateField(dateField)
    }),
      await (0, _delay.delay)(350);
    let hasRequiredError = (0, _dateParts.hasWorkdayDateRequiredError)(dateField);
    return console.info("[MyWorkday][autofill-debug] date-fill:committed", {
      value: value,
      dateParts: dateParts,
      hasRequiredError: hasRequiredError,
      target: describeDateField(dateField)
    }),
      !hasRequiredError
        || (console.warn("[MyWorkday][autofill-debug] date-fill:required-error", {
          value: value,
          dateParts: dateParts,
          fiberResult: fiberResult,
          postCommitFiberResult: postCommitFiberResult,
          target: describeDateField(dateField)
        }),
          false)
  }
  let monthInput = dateField.querySelector('[data-automation-id="dateSectionMonth-input"]'),
    yearInput = dateField.querySelector('[data-automation-id="dateSectionYear-input"]'),
    dayInput = dateField.querySelector('[data-automation-id="dateSectionDay-input"]');
  return dayInput && await setDateInputValue(dayInput, dateParts.day || "01"),
    monthInput && await setDateInputValue(monthInput, dateParts.month ?? ""),
    yearInput && await setDateInputValue(yearInput, dateParts.year),
    await blurDateInputs(dateField),
    console.info(
      "[MyWorkday][autofill-debug] date-fill:fallback",
      { value: value, dateParts: dateParts, target: describeDateField(dateField) }
    ),
    false
}
function describeDateField(dateField) {
  let monthInput = dateField.querySelector('[data-automation-id="dateSectionMonth-input"]'),
    dayInput = dateField.querySelector('[data-automation-id="dateSectionDay-input"]'),
    yearInput = dateField.querySelector('[data-automation-id="dateSectionYear-input"]');
  return {
    automationId: dateField.getAttribute("data-automation-id"),
    text: dateField.textContent?.replace(/\s+/g, " ").trim().slice(0, 240),
    month: monthInput?.value ?? null,
    day: dayInput?.value ?? null,
    year: yearInput?.value ?? null,
    hasRequiredError: (0, _rulesContract.pageText).dateRequiredErrorPattern().test(dateField.textContent || "")
  }
}
async function fillDateSectionInputs(dateField, dateParts) {
  let monthInput = dateField.querySelector('[data-automation-id="dateSectionMonth-input"]'),
    dayInput = dateField.querySelector('[data-automation-id="dateSectionDay-input"]'),
    yearInput = dateField.querySelector('[data-automation-id="dateSectionYear-input"]');
  monthInput && undefined !== dateParts.month && await setDateInputValue(monthInput, dateParts.month),
    dayInput && dateParts.day && await setDateInputValue(dayInput, dateParts.day),
    yearInput && await setDateInputValue(yearInput, dateParts.year),
    await blurDateInputs(dateField)
}
async function blurDateInputs(dateField) {
  let dateInputs = Array.from(dateField.querySelectorAll('[data-automation-id="dateSectionMonth-input"], [data-automation-id="dateSectionDay-input"], [data-automation-id="dateSectionYear-input"]'));
  for (let dateInput of dateInputs)
    dateInput.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: false, relatedTarget: null, view: window }));
  dateField.dispatchEvent(new FocusEvent("focusout", { bubbles: true, cancelable: false, relatedTarget: null, view: window })),
    dateField.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(50)
}
async function setDateInputValue(input, value) {
  input.focus(),
    await (0, _delay.delay)(20),
    input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function isContainerLoadingCleared(containerXpath) {
  let container = (0, _xpath.getFirstOrderedNodeSafe)(containerXpath);
  if (!container) return false;
  let descendants = container.querySelectorAll("*"),
    loadingPattern = (0, _rulesContract.pageText).loadingTextPattern();
  for (let descendant of descendants) {
    let text = descendant.textContent?.trim();
    if (text && loadingPattern.test(text)) return false
  }
  return true
}
function isLoadingCleared() {
  return isContainerLoadingCleared('//div[@data-automation-id="applyFlowMyExpPage"]')
}
function getActiveStepTitle() {
  return document.querySelector(_rulesContract.pageShell.activeStepTitleCss())?.textContent?.trim() || ""
}
function isMyWorkdayFormReadyForAutofill() {
  let hasFormFields = document.querySelectorAll('div[data-automation-id^="formField-"]').length > 0,
    hasMyExperiencePage = !!document.querySelector('[data-automation-id="applyFlowMyExpPage"]');
  return (!!hasFormFields || !!hasMyExperiencePage)
    && (!(0, _rulesContract.pageText).selfIdentifyStepTitlePattern().test(getActiveStepTitle())
      || !!document.querySelector('[data-automation-id="formField-disabilityStatus"] input[type="checkbox"], [data-automation-id="formField-disabilityStatus"] input[type="radio"]'))
}
async function waitPageClean() {
  let applyFlowPageXpath = (0, _rulesContract.pageShell).applyFlowPageXp();
  await (0, _observer.waitForCondition)(() => isContainerLoadingCleared(applyFlowPageXpath), {
    timeout: (0, _rulesContract.pageShell).loadingClearTimeoutMs(),
    interval: (0, _rulesContract.pageShell).loadingClearIntervalMs(),
    observeTarget: document.body
  }),
    await (0, _observer.waitForCondition)(() => isMyWorkdayFormReadyForAutofill(), {
      timeout: (0, _rulesContract.pageShell).formReadyTimeoutMs(),
      interval: (0, _rulesContract.pageShell).formReadyIntervalMs(),
      observeTarget: document.body
    });
  let lastFieldCount = -1,
    maxRounds = (0, _rulesContract.pageShell).fieldCountStableMaxRounds(),
    intervalMs = (0, _rulesContract.pageShell).fieldCountStableIntervalMs();
  for (let round = 0; round < maxRounds; round++) {
    let formFields = document.querySelectorAll('[data-automation-id^="formField-"]'),
      fieldCount = formFields.length;
    if (fieldCount > 0 && fieldCount === lastFieldCount) break;
    lastFieldCount = fieldCount, await (0, _delay.delay)(intervalMs)
  }
}
let NEXT_BUTTON_SELECTOR = 'button[data-automation-id="pageFooterNextButton"], button[data-automation-id="bottom-navigation-next-button"]',
  activeSubmitTracking = null,
  isStepChangeListenerBound = false,
  stepChangeListenerWindow = null,
  pendingStepAdvance = null;
function cloneSnapshot(value) {
  if (null == value || "object" != typeof value) return value;
  if ("function" == typeof structuredClone) try {
    return structuredClone(value)
  } catch {}
  return JSON.parse(JSON.stringify(value))
}
function buildBaselineSnapshot(payload) {
  let snapshot = cloneSnapshot(payload.submitSnapshot || {}),
    additionalSubmitData = payload.additionalSubmitData || {};
  return undefined !== additionalSubmitData.education
    && (snapshot.education = cloneSnapshot(additionalSubmitData.education)),
    undefined !== additionalSubmitData.employment
      && (snapshot.employment = cloneSnapshot(additionalSubmitData.employment)),
    snapshot
}
function updateBaselineFromPayload(baseline, payload) {
  baseline
    && (baseline.snapshot = buildBaselineSnapshot(payload),
      baseline.educationTraceRunId = (0, _educationItemTrace.getEducationTraceRunIdFromRecords)(payload.additionalSubmitData?.education)
        ?? baseline.educationTraceRunId)
}
function captureStepContext() {
  return { step: (0, _pagenation.getMyWorkdayStepState)() }
}
function normalizeStepTitle(title) {
  return (title || "").trim().replace(/\s+/g, " ").toLowerCase()
}
function isSameStep(stepA, stepB) {
  return !!stepA
    && !!stepB
    && stepA.index === stepB.index
    && stepA.total === stepB.total
    && normalizeStepTitle(stepA.title) === normalizeStepTitle(stepB.title)
}
function hasStepAdvanced(bindStep, currentStep) {
  return !!bindStep && !!currentStep && currentStep.index > bindStep.index
}
function isEmptyObject(record) {
  return 0 === Object.keys(record).length
}
function hasMeaningfulValue(value) {
  if (Array.isArray(value)) return value.some(hasMeaningfulValue);
  if (value && "object" == typeof value)
    return Object.entries(value)
      .some(([key, nestedValue]) => key !== _snapshotAlignment.MYWORKDAY_EDUCATION_SNAPSHOT_INDEX_KEY
        && key !== _educationItemTrace.EDUCATION_TRACE_KEY
        && hasMeaningfulValue(nestedValue));
  if (null == value) return false;
  let normalizedValue = String(value).trim().toLowerCase();
  return !(0, _rulesContract.placeholders).emptySnapshotValues().includes(normalizedValue)
}
function hasNoMeaningfulValues(record) {
  return !Object.values(record).some(hasMeaningfulValue)
}
function getAnswerPairSkipReason({
  autofillSnapshot: autofillSnapshot,
  additionalSubmitData: additionalSubmitData,
  bindContext: bindContext,
  submitContext: submitContext,
  submitSnapshot: submitSnapshot
}) {
  if (isEmptyObject(submitSnapshot) && hasNoMeaningfulValues(additionalSubmitData ?? {})) return "empty_submit_snapshot";
  let hasBindStep = !!bindContext?.step,
    hasSubmitStep = !!submitContext.step,
    isSameStepContext = !!hasBindStep && !!hasSubmitStep && isSameStep(bindContext?.step, submitContext.step);
  if (hasBindStep && hasSubmitStep && !isSameStepContext) return "workday_step_changed";
  let commonKeyCount = Object.keys(autofillSnapshot).filter(key => Object.prototype.hasOwnProperty.call(submitSnapshot, key)).length;
  return isSameStepContext || 0 !== commonKeyCount ? null : "no_common_submit_keys"
}
function buildExtraDataWithStepContext({ bindContext: bindContext, extraData: extraData, submitContext: submitContext }) {
  return bindContext
    ? {
      ...extraData,
      pageContext: {
        ...extraData.pageContext ?? {},
        myworkday: { bindStep: bindContext.step, submitStep: submitContext.step, stale: false }
      }
    }
    : extraData
}
function unbindMyWorkdaySubmitTracking(tracking = null) {
  return tracking
    && (tracking.button.removeEventListener("click", tracking.handler, true),
      tracking.button.removeEventListener("click", tracking.handler),
      activeSubmitTracking === tracking && (activeSubmitTracking = null)),
    null
}
function clearActiveMyWorkdaySubmitTracking() {
  return activeSubmitTracking = unbindMyWorkdaySubmitTracking(activeSubmitTracking),
    null
}
function ensureStepChangeListener() {
  "undefined" != typeof window
    && "function" == typeof window.addEventListener
    && (isStepChangeListenerBound && stepChangeListenerWindow === window
      || (window.addEventListener(
        _pagenation.MYWORKDAY_STEP_CHANGE_EVENT,
        clearActiveMyWorkdaySubmitTracking
      ),
        isStepChangeListenerBound = true,
        stepChangeListenerWindow = window))
}
function isPhoneKey(key) {
  let lowerKey = key.toLowerCase();
  return (0, _rulesContract.submitTracking).phoneKeyKeywords().some(keyword => lowerKey.includes(keyword))
    || (0, _rulesContract.submitTracking).phoneKeyPatterns().some(pattern => pattern.test(lowerKey))
}
function isPhoneCountryCodeKey(key) {
  let normalizedKey = key.toLowerCase().replace(/\*/g, "").replace(/[:\uff1a]\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim(),  // \uff1a = full-width :
    compactKey = normalizedKey.replace(/\s+/g, "");
  return (0, _rulesContract.submitTracking).phoneCountryCodeKeys().includes(compactKey)
}
function isSkillsKey(key) {
  let normalizedKey = key.toLowerCase().replace(/\*/g, "").replace(/[:\uff1a]\s*$/, "").replace(/\s+/g, " ").trim();  // \uff1a = full-width :
  return (0, _rulesContract.fieldLabels).skillsFieldLabels().includes(normalizedKey)
}
function sortStringValues(values) {
  return values.every(item => "string" == typeof item)
    ? [...values].sort((left, right) => {
      let leftKey = left.trim().toLowerCase(),
        rightKey = right.trim().toLowerCase(),
        comparison = leftKey.localeCompare(rightKey);
      return comparison || left.localeCompare(right)
    })
    : values
}
function normalizePhoneDigits(value) {
  let digits = value.replace(/\D/g, "");
  return digits || value
}
function normalizeCountryCode(value) {
  let codeMatch = value.match(/\+(\d{1,4})\b/);
  if (codeMatch?.[1]) return`+${codeMatch[1]}`;
  let digits = value.replace(/\D/g, "");
  return digits && digits.length <= 4 ? `+${digits}` : value
}
function looksLikeFormattedPhone(value) {
  let trimmed = value.trim(), digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return false;
  let withoutExtension = trimmed.replace(/\s*(?:ext\.?|x)\s*\d+\s*$/i, "");
  return !/[^0-9\s()+.-]/.test(withoutExtension) && /[().-]/.test(withoutExtension)
}
function normalizeSnapshotValue(value, key = "") {
  if (Array.isArray(value)) {
    let normalizedItems = value.map(item => normalizeSnapshotValue(item, key));
    return isSkillsKey(key) ? sortStringValues(normalizedItems) : normalizedItems
  }
  return value && "object" == typeof value
    ? Object.fromEntries(Object.entries(value)
      .map(([entryKey, entryValue]) => [entryKey, normalizeSnapshotValue(entryValue, entryKey)]))
    : "string" == typeof value && isPhoneCountryCodeKey(key)
      ? normalizeCountryCode(value)
      : "string" == typeof value && (isPhoneKey(key) || looksLikeFormattedPhone(value)) ? normalizePhoneDigits(value) : value
}
function isSelfIdentifyKey(key) {
  return (0, _rules.isWorkdaySelfIdentifyLabel)(key)
}
function isEmptyArrayValue(value) {
  if (Array.isArray(value)) return 0 === value.length;
  if ("string" != typeof value) return false;
  let trimmed = value.trim();
  if ("[]" === trimmed) return true;
  try {
    let parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) && 0 === parsed.length
  } catch {
    return false
  }
}
function alignSelfIdentifyValues(autofillFields, submitFields) {
  let emptySelfIdentifyEntry = Object.entries(submitFields).find(([key, value]) => isSelfIdentifyKey(key) && isEmptyArrayValue(value));
  if (!emptySelfIdentifyEntry) return autofillFields;
  let alignedFields = autofillFields,
    emptyValue = emptySelfIdentifyEntry[1];
  for (let key of Object.keys(autofillFields))
    isSelfIdentifyKey(key)
      && (alignedFields === autofillFields && (alignedFields = { ...autofillFields }),
        alignedFields[key] = emptyValue);
  return alignedFields
}
function createFocusEvent(eventType) {
  let eventInit = {
    bubbles: true,
    cancelable: false,
    ..."undefined" != typeof window ? { view: window } : {}
  };
  return "function" == typeof FocusEvent && ["focus", "focusin", "blur", "focusout"].includes(eventType)
    ? new FocusEvent(eventType, eventInit)
    : new Event(eventType, eventInit)
}
function shouldCommitInput(input) {
  if (input.disabled) return false;
  if (input.tagName?.toUpperCase() === "INPUT") {
    let inputType = (input.getAttribute("type") || input.type || "").toLowerCase();
    if (["hidden", "checkbox", "radio", "file", "button", "submit", "reset"].includes(inputType)) return false
  }
  let isRendered = "function" != typeof input.getClientRects || input.getClientRects().length > 0;
  if (!isRendered) return false;
  let hasValue = String(input.value ?? "").trim().length > 0,
    isInvalid = "true" === input.getAttribute("aria-invalid");
  return hasValue || isInvalid
}
function commitVisibleWorkdayInputsBeforeSubmit(root = document) {
  let inputs = Array.from(root.querySelectorAll((0, _rulesContract.submitTracking).commitInputCss())),
    committedCount = 0;
  for (let input of inputs)
    shouldCommitInput(input)
      && (input.focus?.(),
        input.dispatchEvent(createFocusEvent("focus")),
        input.dispatchEvent(createFocusEvent("focusin")),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        input.blur?.(),
        input.dispatchEvent(createFocusEvent("blur")),
        input.dispatchEvent(createFocusEvent("focusout")),
        committedCount++);
  return committedCount
}
function getButtonLabel(button) {
  return (button.textContent || button.innerText || button.getAttribute?.("aria-label") || button.getAttribute?.("title") || "")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function isSubmitButton(button) {
  let label = getButtonLabel(button);
  return (0, _rulesContract.submitTracking).submitButtonTextKeywords().some(keyword => label.includes(keyword))
}
function getStepStateFromEvent(event) {
  let state = event?.detail?.state;
  return state && "number" == typeof state.index && "number" == typeof state.total && "string" == typeof state.title
    ? state
    : (0, _pagenation.getMyWorkdayStepState)()
}
function cancelPendingStepAdvance() {
  pendingStepAdvance?.cleanup(), pendingStepAdvance = null
}
function sendAnswerPair(payload, baseline) {
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)(payload),
    updateBaselineFromPayload(baseline, payload)
}
function sendAnswerPairAfterStepAdvance({ baseline: baseline, bindContext: bindContext, payload: payload }) {
  let timeoutId;
  if (!bindContext.step || "undefined" == typeof window || "function" != typeof window.addEventListener) return;
  cancelPendingStepAdvance();
  let cleanup = () => {
      window.removeEventListener?.(_pagenation.MYWORKDAY_STEP_CHANGE_EVENT, handleStepChange),
        timeoutId && clearTimeout(timeoutId),
        pendingStepAdvance?.cleanup === cleanup && (pendingStepAdvance = null)
    },
    handleStepChange = event => {
      let stepState = getStepStateFromEvent(event);
      hasStepAdvanced(bindContext.step, stepState) && (cleanup(), sendAnswerPair(payload, baseline))
    };
  window.addEventListener(_pagenation.MYWORKDAY_STEP_CHANGE_EVENT, handleStepChange),
    "function" == typeof window.setTimeout
      && (timeoutId = window.setTimeout(
        () => {
          cleanup(),
            console.warn("[MyWorkday] skip autofill_answer_pair:", {
              reason: "workday_step_not_advanced",
              bindStep: bindContext.step,
              submitStep: (0, _pagenation.getMyWorkdayStepState)()
            })
        },
        (0, _rulesContract.submitTracking).forwardStepWaitTimeoutMs()
      )),
    pendingStepAdvance = { cleanup: cleanup }
}
function buildAnswerPairPayload(autofillSnapshot, extraData = {}, bindContext, fallbackTraceRunId) {
  "undefined" != typeof document
    && "function" == typeof document.querySelectorAll
    && commitVisibleWorkdayInputsBeforeSubmit();
  let normalizedAutofill = normalizeSnapshotValue(autofillSnapshot),
    educationTraceRunId = (0, _educationItemTrace.getEducationTraceRunIdFromRecords)(normalizedAutofill.education) ?? fallbackTraceRunId,
    normalizedSubmit = normalizeSnapshotValue((0, _rules.getFormSnapshot)({
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: educationTraceRunId ?? undefined
    })),
    { education: submitEducation, employment: submitEmployment, ...submitFields } = normalizedSubmit,
    { education: autofillEducation, employment: autofillEmployment, ...autofillFields } = normalizedAutofill,
    alignedAutofillFields = alignSelfIdentifyValues(autofillFields, submitFields),
    submitContext = bindContext ? captureStepContext() : { step: null },
    skipReason = bindContext
      ? getAnswerPairSkipReason({
        autofillSnapshot: alignedAutofillFields,
        additionalSubmitData: { education: submitEducation, employment: submitEmployment },
        bindContext: bindContext,
        submitContext: submitContext,
        submitSnapshot: submitFields
      })
      : null;
  return skipReason
    ? (console.warn("[MyWorkday] skip autofill_answer_pair:", {
      reason: skipReason,
      bindStep: bindContext?.step,
      submitStep: submitContext.step,
      autofillKeys: Object.keys(alignedAutofillFields),
      submitKeys: Object.keys(submitFields)
    }),
      null)
    : (0,
      _snapshotAlignment.alignMyWorkdayEducationAnswerPairTrackingData)({
      ...bindContext?.fields ? { fields: bindContext.fields } : {},
      formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
      autofillSnapshot: (0, _reporting.filterWorkdayReportingSnapshot)(alignedAutofillFields),
      submitSnapshot: (0, _reporting.filterWorkdayReportingSnapshot)(submitFields),
      additionalAutofillData: { education: autofillEducation, employment: autofillEmployment },
      additionalSubmitData: { education: submitEducation, employment: submitEmployment },
      extraData: buildExtraDataWithStepContext({
        bindContext: bindContext,
        extraData: extraData,
        submitContext: submitContext
      }),
      source: "myworkday"
    })
}
function submitHandler(autofillSnapshot, extraData = {}, bindContext) {
  let payload = buildAnswerPairPayload(autofillSnapshot, extraData, bindContext);
  payload && sendAnswerPair(payload)
}
function createSubmitClickHandler({ baseline: baseline, bindContext: bindContext, button: button, extraData: extraData }) {
  return () => {
    let payload = buildAnswerPairPayload(
      baseline.snapshot,
      extraData,
      bindContext,
      baseline.educationTraceRunId
    );
    if (payload) {
      if (isSubmitButton(button)) {
        cancelPendingStepAdvance(), sendAnswerPair(payload, baseline);
        return
      }
      sendAnswerPairAfterStepAdvance({ baseline: baseline, bindContext: bindContext, payload: payload })
    }
  }
}
function bindMyWorkdaySubmitTracking(autofillSnapshot, previousTracking = null, extraData = {}, educationTraceRunId, rules) {
  ensureStepChangeListener(),
    unbindMyWorkdaySubmitTracking(previousTracking),
    activeSubmitTracking
      && activeSubmitTracking !== previousTracking
      && unbindMyWorkdaySubmitTracking(activeSubmitTracking);
  let nextButton = document.querySelector(NEXT_BUTTON_SELECTOR);
  if (!nextButton) return null;
  let bindContext = captureStepContext();
  rules && (bindContext.fields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)(rules));
  let baseline = {
      snapshot: cloneSnapshot(autofillSnapshot),
      educationTraceRunId: (0, _educationItemTrace.getEducationTraceRunIdFromRecords)(autofillSnapshot?.education)
        ?? educationTraceRunId
        ?? null
    },
    handleClick = createSubmitClickHandler({
      baseline: baseline,
      bindContext: bindContext,
      button: nextButton,
      extraData: extraData
    });
  return nextButton.addEventListener("click", handleClick, true),
    activeSubmitTracking = { button: nextButton, handler: handleClick, context: bindContext }
}
