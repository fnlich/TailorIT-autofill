// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillGreenhouseGeographicCountry",
    () => _country.fillGreenhouseGeographicCountry
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseBuiltInGeographicCountryControl",
    () => _country.isGreenhouseBuiltInGeographicCountryControl
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseGeographicCountryLabel",
    () => _country.isGreenhouseGeographicCountryLabel
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseGeographicCountryRule",
    () => _country.isGreenhouseGeographicCountryRule
  ),
  parcelHelpers.export(
    exports,
    "resolveGreenhouseCountryOption",
    () => _country.resolveGreenhouseCountryOption
  ),
  parcelHelpers.export(
    exports,
    "resetReactFiberInjectionStateForTests",
    () => resetReactFiberInjectionStateForTests
  ),
  parcelHelpers.export(exports, "findReactSelectInput", () => findReactSelectInput),
  parcelHelpers.export(exports, "findVisibleReactSelectMenu", () => findVisibleReactSelectMenu),
  parcelHelpers.export(exports, "dismissAllReactSelectMenus", () => dismissAllReactSelectMenus),
  parcelHelpers.export(
    exports,
    "clearGreenhouseAutocompleteField",
    () => clearGreenhouseAutocompleteField
  ),
  parcelHelpers.export(exports, "fillTextField", () => fillTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(
    exports,
    "reinitializeEducationAndEmployment",
    () => reinitializeEducationAndEmployment
  ),
  parcelHelpers.export(exports, "countEducationSections", () => countEducationSections),
  parcelHelpers.export(exports, "countEmploymentSections", () => countEmploymentSections),
  parcelHelpers.export(exports, "deleteEducationSections", () => deleteEducationSections),
  parcelHelpers.export(exports, "deleteEmploymentSections", () => deleteEmploymentSections),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(
    exports,
    "fillCurrentEmploymentCheckboxes",
    () => fillCurrentEmploymentCheckboxes
  ),
  parcelHelpers.export(
    exports,
    "fillCountryFieldFirstOption",
    () => fillCountryFieldFirstOption
  ),
  parcelHelpers.export(exports, "fillAutocompleteField", () => fillAutocompleteField),
  parcelHelpers.export(exports, "isResumeRequired", () => isResumeRequired),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "getGreenhouseCoverLetterInput",
    () => getGreenhouseCoverLetterInput
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseCoverLetterRequired",
    () => isGreenhouseCoverLetterRequired
  ),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "fillConsentCheckbox", () => fillConsentCheckbox),
  parcelHelpers.export(exports, "fillAcknowledgeCheckbox", () => fillAcknowledgeCheckbox),
  parcelHelpers.export(
    exports,
    "fillNestedAcknowledgeCheckbox",
    () => fillNestedAcknowledgeCheckbox
  );
var _messaging = require("@plasmohq/messaging"),
  _checkbox = require("~contents/crawler/utils/checkbox"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _answer2 = require("~contents/sites/greenhouse/answer"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _addAnotherButton = require("./add-another-button"),
  _attachmentUpload = require("./attachment-upload"),
  _locationOperation = require("./location-operation"),
  _race = require("./race"),
  _reactSelectSearch = require("./react-select-search"),
  _rulesContract = require("./rules-contract"),
  _country = require("./country");
let getPhoneCountrySearchMap = _rulesContract.phone.countrySearchMap,
  getPhoneCountrySearchDefault = _rulesContract.phone.countrySearchDefault,
  getConsentLabelPrefix = _rulesContract.consent.labelPrefix,
  getAcknowledgeKeyword = _rulesContract.consent.acknowledgeKeyword,
  getCoverLetterKeyword = _rulesContract.upload.coverLetterKeyword,
  getReactSelectWaitTimeoutMs = _rulesContract.reactSelect.waitTimeoutMs,
  getReactSelectInjectTimeoutMs = _rulesContract.reactSelect.injectTimeoutMs,
  REACT_SELECT_REQUEST_EVENT = "__ti_react_select_request",
  REACT_SELECT_RESPONSE_EVENT = "__ti_react_select_response",
  REACT_SELECT_CLICK_REQUEST_EVENT = "__ti_react_select_click_request",
  REACT_SELECT_CLICK_RESPONSE_EVENT = "__ti_react_select_click_response",
  isReactFiberScriptInjected = false,
  hasReactFiberInjectionFailed = false;
function resetReactFiberInjectionStateForTests() {
  isReactFiberScriptInjected = false,
    hasReactFiberInjectionFailed = false
}
async function ensureReactFiberScriptInjected() {
  if (isReactFiberScriptInjected) return true;
  if (hasReactFiberInjectionFailed) return false;
  try {
    let injectResponse = await new Promise((resolve, reject) => {
      let timeoutId = setTimeout(
        () => {
          reject(Error("injectReactSelectFiber timed out"))
        },
        getReactSelectInjectTimeoutMs()
      );
      Promise.resolve((0, _messaging.sendToBackground)({ name: "injectReactSelectFiber" }))
        .then(
          response => {
            clearTimeout(timeoutId), resolve(response ?? {})
          },
          injectError => {
            clearTimeout(timeoutId), reject(injectError)
          }
        )
    });
    if (injectResponse?.success === false) throw Error("injectReactSelectFiber returned success=false");
    return isReactFiberScriptInjected = true, true
  } catch (error) {
    return hasReactFiberInjectionFailed = true,
      console.warn("[ReactFiber] failed to inject main world script:", error),
      false
  }
}
async function selectOptionViaReactFiber(container, candidates) {
  let anchorSelector;
  let isInjected = await ensureReactFiberScriptInjected();
  if (!isInjected) return false;
  let anchorElement = container.querySelector((0, _rulesContract.reactSelect).inputPrimary())
    || container.querySelector((0, _rulesContract.reactSelect).control())
    || container.querySelector((0, _rulesContract.reactSelect).any());
  if (!anchorElement) return false;
  if (anchorElement.id) anchorSelector = `#${CSS.escape(anchorElement.id)}`;
  else {
    let fiberId = `__ti_fiber_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    anchorElement.setAttribute("data-ti-fiber-id", fiberId),
      anchorSelector = `[data-ti-fiber-id="${fiberId}"]`
  }
  let requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(REACT_SELECT_RESPONSE_EVENT, handleResponse),
          resolve(false)
      },
      (0, _rulesContract.timing).fiberResponseTimeoutMs()
    );
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(REACT_SELECT_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          anchorElement?.removeAttribute("data-ti-fiber-id"),
          resolve(!!detail.success))
    }
    document.addEventListener(REACT_SELECT_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(REACT_SELECT_REQUEST_EVENT, {
        detail: {
          anchorSelector: anchorSelector,
          candidates: candidates,
          requestId: requestId
        }
      }))
  })
}
async function clickOptionViaReactFiber(optionElement, container) {
  let isInjected = await ensureReactFiberScriptInjected();
  if (!isInjected) return false;
  let optionMarkerId = `__ti_opt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  optionElement.setAttribute("data-ti-fiber-opt", optionMarkerId);
  let anchorElement = container.querySelector((0, _rulesContract.reactSelect).inputPrimary())
      || container.querySelector((0, _rulesContract.reactSelect).control()),
    anchorSelector = "";
  if (anchorElement?.id) anchorSelector = `#${CSS.escape(anchorElement.id)}`;
  else if (anchorElement) {
    let anchorMarkerId = `__ti_anc_${Date.now()}`;
    anchorElement.setAttribute("data-ti-fiber-id", anchorMarkerId),
      anchorSelector = `[data-ti-fiber-id="${anchorMarkerId}"]`
  }
  let optionSelector = `[data-ti-fiber-opt="${optionMarkerId}"]`,
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(REACT_SELECT_CLICK_RESPONSE_EVENT, handleResponse),
          removeMarkerAttributes(),
          resolve(false)
      },
      (0, _rulesContract.timing).fiberResponseTimeoutMs()
    );
    function removeMarkerAttributes() {
      optionElement.removeAttribute("data-ti-fiber-opt"),
        anchorElement?.removeAttribute("data-ti-fiber-id")
    }
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(REACT_SELECT_CLICK_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          removeMarkerAttributes(),
          resolve(!!detail.success))
    }
    document.addEventListener(REACT_SELECT_CLICK_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(REACT_SELECT_CLICK_REQUEST_EVENT, {
        detail: {
          optionSelector: optionSelector,
          anchorSelector: anchorSelector,
          requestId: requestId
        }
      }))
  })
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value"),
    valueSetter = valueDescriptor?.set;
  if (valueSetter) {
    valueSetter.call(input, value);
    return
  }
  input.value = value
}
function findAddAnotherButton(sectionKind, sectionRoot) {
  let addAnotherButtonXpath = (0, _rulesContract.extraction).addAnotherButtonXp(sectionKind),
    scopedCandidates = (0, _xpath.getOrderedNodesSafe)(addAnotherButtonXpath, sectionRoot)
      .map(button => (0, _addAnotherButton.describeGreenhouseAddAnotherButton)(button)),
    scopedChoice = (0, _addAnotherButton.chooseGreenhouseAddAnotherButton)(scopedCandidates, sectionKind);
  if (scopedChoice?.element) return scopedChoice.element;
  let globalCandidates = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).addAnotherButtonGlobalXp(sectionKind))
      .map(button => (0, _addAnotherButton.describeGreenhouseAddAnotherButton)(button)),
    globalChoice = (0, _addAnotherButton.chooseGreenhouseAddAnotherButton)(globalCandidates, sectionKind);
  return globalChoice?.element ?? null
}
async function typeIntoInput(input, text) {
  (0, _dom.triggerEvents)(input, ["focus", "mousedown", "mouseup"]),
    input.value
      && (setNativeInputValue(input, ""),
        (0, _dom.triggerEvents)(input, ["input"]),
        await (0, _delay.delay)((0, _rulesContract.timing).inputClearDelayMs())),
    setNativeInputValue(input, text),
    (0, _dom.triggerEvents)(input, ["input", "change"]),
    await (0, _delay.delay)((0, _rulesContract.timing).inputSettleDelayMs())
}
function normalizeOptionText(text) {
  return text.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim()
}
function isExactMatchFieldLabel(label) {
  return (0, _rulesContract.optionLists).exactMatchFieldLabels().includes(label.trim().toLowerCase())
}
function findMatchingOption(options, candidates, allowPartialMatch = true, requireUniqueExactMatch = false) {
  let normalizedCandidates = candidates.map(candidate => normalizeOptionText(candidate).toLowerCase()).filter(Boolean);
  if (0 === normalizedCandidates.length || 0 === options.length) return null;
  let optionEntries = options.map(option => ({
    option: option,
    text: normalizeOptionText(option.textContent || "").toLowerCase()
  }));
  for (let exactCandidate of normalizedCandidates) {
    let exactMatches = optionEntries.filter(entry => entry.text === exactCandidate);
    if (exactMatches.length) return requireUniqueExactMatch && 1 !== exactMatches.length ? null : exactMatches[0].option
  }
  if (!allowPartialMatch) return null;
  for (let prefixCandidate of normalizedCandidates) {
    let prefixMatch = optionEntries.find(entry => entry.text.startsWith(prefixCandidate));
    if (prefixMatch) return prefixMatch.option
  }
  for (let partialCandidate of normalizedCandidates) {
    let partialMatch = optionEntries.find(entry => entry.text.includes(partialCandidate));
    if (partialMatch) return partialMatch.option
  }
  return null
}
function isElementVisible(element) {
  return !!element && null !== element.offsetParent
}
function findReactSelectInput(container) {
  return container.querySelector((0, _rulesContract.reactSelect).inputByIdPrefix())
    || container.querySelector((0, _rulesContract.reactSelect).inputPlain())
}
function findReactSelectToggle(container) {
  for (let toggleSelector of (0, _rulesContract.reactSelect).toggleChain()) {
    let toggle = container.querySelector(toggleSelector);
    if (toggle) return toggle
  }
  return null
}
function findVisibleMenuByListboxId(listboxId) {
  let listbox = document.getElementById(listboxId),
    menu = listbox?.closest(_rulesContract.reactSelect.menu());
  return isElementVisible(menu) ? menu : null
}
function findVisibleReactSelectMenu(container, input) {
  let listboxId = input?.getAttribute("aria-controls") || (input?.id ? `react-select-${input.id}-listbox` : null);
  if (listboxId) {
    let controlledMenu = findVisibleMenuByListboxId(listboxId);
    if (controlledMenu) return controlledMenu
  }
  let containerMenu = container.querySelector((0, _rulesContract.reactSelect).menu());
  return isElementVisible(containerMenu)
    ? containerMenu
    : listboxId
      ? null
      : Array
          .from(document.querySelectorAll((0, _rulesContract.reactSelect).menu()))
          .filter(isElementVisible)
          .at(-1)
        ?? null
}
function dismissAllReactSelectMenus() {
  let visibleMenus = Array.from(document.querySelectorAll((0, _rulesContract.reactSelect).menu()))
    .filter(isElementVisible);
  for (let visibleMenu of visibleMenus) {
    let selectContainer = visibleMenu.closest(_rulesContract.reactSelect.control())?.parentElement,
      selectInput = selectContainer?.querySelector(_rulesContract.reactSelect.inputByIdPrefix())
        || selectContainer?.querySelector(_rulesContract.reactSelect.inputPlain());
    selectInput
      && (selectInput.dispatchEvent(new KeyboardEvent(
        "keydown",
        { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }
      )),
        selectInput.blur())
  }
  let allMenus = document.querySelectorAll((0, _rulesContract.reactSelect).menu());
  for (let menu of allMenus) isElementVisible(menu) && (menu.style.display = "none")
}
function getMenuOptionsSnapshot(menu) {
  return Array
    .from(menu.querySelectorAll((0, _rulesContract.reactSelect).option()))
    .map(option => option.textContent?.trim() ?? "")
    .join("\n")
}
function getReactSelectDisplayValue(container) {
  let valueContainer = container.querySelector((0, _rulesContract.reactSelect).valueContainer()),
    singleValueText = valueContainer?.querySelector(_rulesContract.reactSelect.singleValue())?.textContent?.replace(
          /\s+/g,
          " "
        )
        .trim()
      ?? "";
  if (singleValueText) return singleValueText;
  let hiddenInputValue = Array.from(container.querySelectorAll("input")).find(input => input.value.trim() && ("hidden" === input.type || "true" === input.getAttribute("aria-hidden") || input.tabIndex === -1))?.value.trim()
    ?? "";
  if (hiddenInputValue) return hiddenInputValue;
  let placeholderText = valueContainer?.querySelector(_rulesContract.reactSelect.placeholder())?.textContent?.replace(
          /\s+/g,
          " "
        )
        .trim()
      ?? "",
    valueContainerText = valueContainer?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  return valueContainerText
    && valueContainerText !== placeholderText
    && !(0, _rulesContract.synth).reactSelectPlaceholderTexts().includes(valueContainerText)
    ? valueContainerText
    : ""
}
function hasReactSelectValue(container) {
  return getReactSelectDisplayValue(container).length > 0
}
function normalizeComparableText(text) {
  return text.trim().toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, "")
}
function isOptionCommitted(container, optionText, optionValue) {
  if (false === container.isConnected) return false;
  let valueContainer = container.querySelector((0, _rulesContract.reactSelect).valueContainer()),
    selectedLabels = [
        valueContainer?.querySelector(_rulesContract.reactSelect.singleValue())?.textContent ?? "",
        ...(0, _xpath.getOrderedNodesSafe)(
            (0, _rulesContract.reactSelect).multiValueLabelXp(),
            container
          )
          .map(labelNode => labelNode.textContent ?? "")
      ].map(normalizeComparableText)
      .filter(Boolean),
    normalizedOptionText = normalizeComparableText(optionText),
    selectRoot = valueContainer?.closest?.(_rulesContract.reactSelect.containerLoose()) ?? container,
    hiddenInputs = Array.from(selectRoot.querySelectorAll('input[type="hidden"]'))
      .filter(hiddenInput => (hiddenInput.closest?.(_rulesContract.reactSelect.containerLoose()) ?? container) === selectRoot),
    hasMatchingHiddenValue = !!optionValue && hiddenInputs.some(hiddenInput => hiddenInput.value === optionValue),
    hasMatchingLabel = !!normalizedOptionText
      && (selectedLabels.length
        ? selectedLabels.includes(normalizedOptionText)
        : normalizeComparableText(getReactSelectDisplayValue(container)) === normalizedOptionText);
  return hasMatchingLabel
    ? !optionValue || 0 === hiddenInputs.length || hasMatchingHiddenValue
    : 0 === selectedLabels.length && hasMatchingHiddenValue
}
async function clearGreenhouseAutocompleteField(container) {
  if (!container || false === container.isConnected) return false;
  let clearIndicator = container.querySelector((0, _rulesContract.reactSelect).clearIndicator());
  if (clearIndicator) {
    if ((0, _dom.triggerEvents)(clearIndicator, ["mousedown", "mouseup", "click"]),
      clearIndicator.click?.(),
      await (0, _delay.delay)((0, _rulesContract.timing).clearSettleDelayMs()),
      !hasReactSelectValue(container))
      return true
  } else if (!hasReactSelectValue(container)) return true;
  let selectedValueCount = Math.max(
    1,
    (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.reactSelect).multiValueLabelXp(),
      container
    ).length
  );
  for (let key of ["Backspace", "Delete"])
    for (let i = 0; i < selectedValueCount; i++) {
      let input = findReactSelectInput(container);
      if (!input || false === input.isConnected) return false;
      input.focus(),
        setNativeInputValue(input, ""),
        (0, _dom.triggerEvents)(input, ["input", "change"]),
        await (0, _delay.delay)((0, _rulesContract.timing).inputClearDelayMs());
      let currentInput = findReactSelectInput(container);
      if (!currentInput || false === currentInput.isConnected) return false;
      let keyCode = "Backspace" === key ? 8 : 46;
      for (let eventType of ["keydown", "keyup"])
        currentInput.dispatchEvent(new KeyboardEvent(
          eventType,
          { key: key, code: key, keyCode: keyCode, bubbles: true, cancelable: true }
        ));
      if (await (0, _delay.delay)((0, _rulesContract.timing).clearSettleDelayMs()),
        !hasReactSelectValue(container))
        return (0, _dom.triggerEvents)(currentInput, ["blur"]),
          document.body?.click?.(),
          await (0, _delay.delay)((0, _rulesContract.timing).clearSettleDelayMs()),
          !hasReactSelectValue(container)
    }
  return false
}
async function waitForReactSelectValue(container) {
  let hasValue = await (0, _observer.waitForCondition)(() => hasReactSelectValue(container), {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: (0, _rulesContract.timing).rsPollIntervalMs(),
    observeTarget: container
  });
  return hasValue
    || (await (0, _delay.delay)((0, _rulesContract.timing).rsRecheckDelayMs()),
      hasValue = hasReactSelectValue(container)),
    hasValue
}
function clickElement(element) {
  ["mousedown", "mouseup", "click"].forEach(eventType => {
    let MouseEventCtor = "function" == typeof MouseEvent ? MouseEvent : Event;
    element.dispatchEvent(new MouseEventCtor(eventType, { bubbles: true, cancelable: true }))
  }),
    element.click()
}
async function commitReactSelectOption(container, input, option) {
  let optionText = option.textContent ?? "",
    optionValue = option.getAttribute("data-value") || option.getAttribute("value"),
    isCommitted = () => isOptionCommitted(container, optionText, optionValue);
  if (isCommitted()) return true;
  clickElement(option);
  let committed = await (0, _observer.waitForCondition)(isCommitted, {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: (0, _rulesContract.timing).rsPollIntervalMs()
  });
  if (committed
    || (clickElement(option),
      await (0, _delay.delay)((0, _rulesContract.timing).rsRecheckDelayMs()),
      committed = isCommitted()),
    !committed) {
    let clickedViaFiber = await clickOptionViaReactFiber(option, container);
    clickedViaFiber
      && (await (0, _delay.delay)((0, _rulesContract.timing).rsRecheckDelayMs()),
        committed = isCommitted())
  }
  return !!committed
    && ((0, _dom.triggerEvents)(input, ["change", "blur"]),
      document.body.click(),
      await (0, _delay.delay)((0, _rulesContract.timing).rsCommitDelayMs()),
      isCommitted())
}
async function closeReactSelectMenu(container, input) {
  let menu = findVisibleReactSelectMenu(container, input);
  if (!menu) return;
  let KeyboardEventCtor = "function" == typeof KeyboardEvent ? KeyboardEvent : Event;
  input.dispatchEvent(new KeyboardEventCtor(
    "keydown",
    { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }
  )),
    input.blur(),
    document.body.click();
  let isClosed = await (0, _observer.waitForCondition)(() => !findVisibleReactSelectMenu(container, input), {
    timeout: (0, _rulesContract.timing).rsCloseTimeoutMs(),
    interval: (0, _rulesContract.timing).rsPollIntervalMs()
  });
  !isClosed && "style" in menu && (menu.style.display = "none")
}
function getMenuSearchState(menu, previousOptionsSnapshot) {
  return (0, _reactSelectSearch.getReactSelectMenuSearchState)({
    hasNoOptionsNotice: !!menu.querySelector((0, _rulesContract.reactSelect).noOptionsNotice()),
    currentOptionsSnapshot: getMenuOptionsSnapshot(menu),
    previousOptionsSnapshot: previousOptionsSnapshot
  })
}
function isMenuSearchSettled(menu, previousOptionsSnapshot) {
  return (0, _reactSelectSearch.isReactSelectMenuSearchSettled)({
    hasLoadingNotice: !!menu.querySelector((0, _rulesContract.reactSelect).loadingNotice()),
    hasNoOptionsNotice: !!menu.querySelector((0, _rulesContract.reactSelect).noOptionsNotice()),
    currentOptionsSnapshot: getMenuOptionsSnapshot(menu),
    previousOptionsSnapshot: previousOptionsSnapshot
  })
}
async function openReactSelectMenu(container, input, toggle, openOptions) {
  let visibleMenu = findVisibleReactSelectMenu(container, input);
  if (visibleMenu && !openOptions?.forceTrigger) return visibleMenu;
  let trigger = toggle ?? findReactSelectToggle(container);
  if (!trigger || "function" != typeof trigger.dispatchEvent) return null;
  (0, _dom.triggerEvents)(trigger, ["mousedown", "mouseup", "click"]);
  let isOpened = await (0, _observer.waitForCondition)(() => !!findVisibleReactSelectMenu(container, input), {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: (0, _rulesContract.timing).rsMenuPollIntervalMs(),
    observeTarget: container
  });
  return isOpened ? findVisibleReactSelectMenu(container, input) : null
}
function findMenuOptionByText(menu, text) {
  let options = Array.from(menu.querySelectorAll((0, _rulesContract.reactSelect).option())),
    normalizedText = text.trim().toLowerCase();
  for (let option of options)
    if (option.textContent?.trim().toLowerCase() === normalizedText) return option;
  for (let partialOption of options)
    if (partialOption.textContent?.trim().toLowerCase().includes(normalizedText)) return partialOption;
  return null
}
async function fillTextField(rule, answer, inputOverride) {
  let input = inputOverride ?? rule.$input;
  return !!input
    && (await (0, _dom.fillInputTextField)(
      input,
      (0, _answer2.resolveGreenhouseDateInputValue)(rule.label, answer, input)
    ),
      true)
}
async function fillSelectField(rule, answer) {
  let candidates = Array.isArray(answer) ? answer : [answer];
  if (!rule.$input)
    return console.warn(`Cannot fill select field for label: "${rule.label}" - $input is undefined`),
      false;
  let container = rule.$input.closest("div, li, span") || rule.$input.parentElement || rule.$input;
  if (!container)
    return console.warn(`Cannot find container for select field with label: "${rule.label}"`),
      false;
  if (await selectOptionViaReactFiber(container, candidates)) return await (0, _delay.delay)((0, _rulesContract.timing).rsCommitDelayMs()),
    true;
  let input = findReactSelectInput(container),
    toggle = findReactSelectToggle(container) || container.querySelector((0, _rulesContract.reactSelect).indicators());
  if (input && toggle) {
    let menu = await openReactSelectMenu(container, input, toggle),
      initialOptionsSnapshot = menu ? getMenuOptionsSnapshot(menu) : null;
    if (menu && "options-ready" === getMenuSearchState(menu, null))
      for (let candidate of candidates) {
        let option = findMenuOptionByText(menu, candidate);
        if (!option) continue;
        clickElement(option);
        let hasValue = await (0, _observer.waitForCondition)(() => hasReactSelectValue(container), {
          timeout: getReactSelectWaitTimeoutMs(),
          interval: (0, _rulesContract.timing).rsPollIntervalMs(),
          observeTarget: container
        });
        if (!hasValue) {
          let clickedViaFiber = await clickOptionViaReactFiber(option, container);
          clickedViaFiber
            && (await (0, _delay.delay)((0, _rulesContract.timing).rsRecheckDelayMs()),
              hasValue = hasReactSelectValue(container))
        }
        if (hasValue) return await (0, _delay.delay)((0, _rulesContract.timing).rsCommitDelayMs()),
          true
      }
    for (let searchCandidate of candidates) {
      let currentMenu = findVisibleReactSelectMenu(container, input),
        previousOptionsSnapshot = currentMenu ? getMenuOptionsSnapshot(currentMenu) : initialOptionsSnapshot;
      await typeIntoInput(input, searchCandidate);
      let isMenuVisible = await (0, _observer.waitForCondition)(() => !!findVisibleReactSelectMenu(container, input), {
        timeout: (0, _rulesContract.timing).rsMenuAppearTimeoutMs(),
        interval: (0, _rulesContract.timing).rsMenuPollIntervalMs(),
        observeTarget: document.body
      });
      if (isMenuVisible || (isMenuVisible = !!await openReactSelectMenu(container, input, toggle)),
        !isMenuVisible) continue;
      let searchMenu = findVisibleReactSelectMenu(container, input);
      if (!searchMenu) continue;
      let isSearchResolved = await (0, _observer.waitForCondition)(() => {
        let visibleMenu = findVisibleReactSelectMenu(container, input);
        return !!visibleMenu && "pending" !== getMenuSearchState(visibleMenu, previousOptionsSnapshot)
      }, {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: (0, _rulesContract.timing).rsMenuPollIntervalMs(),
        observeTarget: document.body
      });
      if (!isSearchResolved
        || "no-options" === getMenuSearchState(
          searchMenu = findVisibleReactSelectMenu(container, input) ?? searchMenu,
          previousOptionsSnapshot
        )) continue;
      let matchedOption = findMenuOptionByText(searchMenu, searchCandidate);
      if (matchedOption) {
        clickElement(matchedOption);
        let isValueCommitted = await (0, _observer.waitForCondition)(() => hasReactSelectValue(container), {
          timeout: getReactSelectWaitTimeoutMs(),
          interval: (0, _rulesContract.timing).rsPollIntervalMs(),
          observeTarget: container
        });
        if (!isValueCommitted) {
          let isClickedViaFiber = await clickOptionViaReactFiber(matchedOption, container);
          isClickedViaFiber
            && (await (0, _delay.delay)((0, _rulesContract.timing).rsRecheckDelayMs()),
              isValueCommitted = hasReactSelectValue(container))
        }
        if (isValueCommitted) return await (0, _delay.delay)((0, _rulesContract.timing).rsCommitDelayMs()),
          true
      }
    }
    (0, _dom.triggerEvents)(toggle, ["mousedown", "click"])
  }
  if ("SELECT" === rule.$input.tagName) {
    let selectElement = rule.$input, matchedNativeOption = null;
    for (let nativeOption of Array.from(selectElement.options))
      if (nativeOption.text?.trim().toLowerCase() === candidates[0].toLowerCase()) {
        matchedNativeOption = nativeOption;
        break
      }
    if (matchedNativeOption)
      return selectElement.value = matchedNativeOption.value,
        matchedNativeOption.selected = true,
        (0, _dom.triggerEvents)(selectElement, ["change", "blur"]),
        await (0, _delay.delay)((0, _rulesContract.timing).nativeSelectCommitDelayMs()),
        true
  }
  return false
}
async function reinitializeEducationAndEmployment() {
  await deleteEmploymentSections(),
    await deleteEducationSections()
}
function countEducationSections() {
  return (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.sections).educationItemXp()).length
}
function countEmploymentSections() {
  return (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.sections).employmentItemXp()).length
}
async function deleteEducationSections() {
  let educationSection = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.sections).educationXp());
  if (educationSection) {
    let removeButtons = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.sections).removeEducationXp(),
      educationSection
    );
    for (let i = 0; i < removeButtons.length; i++) {
      let currentSection = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.sections).educationXp());
      if (!currentSection) break;
      let currentRemoveButtons = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.sections).removeEducationXp(),
          currentSection
        ),
        removeButton = currentRemoveButtons[0];
      if (!removeButton?.isConnected || removeButton.matches(":disabled")) break;
      removeButton.click(),
        await (0, _delay.delay)((0, _rulesContract.timing).sectionRemoveDelayMs());
      let updatedSection = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.sections).educationXp());
      if (updatedSection
        && (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.sections).removeEducationXp(),
          updatedSection
        ).length >= currentRemoveButtons.length)
        break
    }
    removeButtons.length > 0 && await (0, _delay.delay)((0, _rulesContract.timing).sectionRemoveSettleMs())
  }
}
async function deleteEmploymentSections() {
  let employmentSection = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.sections).employmentXp());
  if (employmentSection) {
    let removeButtons = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.sections).removeEmploymentXp(),
      employmentSection
    );
    for (let i = 0; i < removeButtons.length; i++) {
      let currentSection = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.sections).employmentXp());
      if (!currentSection) break;
      let currentRemoveButtons = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.sections).removeEmploymentXp(),
          currentSection
        ),
        removeButton = currentRemoveButtons[0];
      if (!removeButton?.isConnected || removeButton.matches(":disabled")) break;
      removeButton.click(),
        await (0, _delay.delay)((0, _rulesContract.timing).sectionRemoveDelayMs());
      let updatedSection = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.sections).employmentXp());
      if (updatedSection
        && (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.sections).removeEmploymentXp(),
          updatedSection
        ).length >= currentRemoveButtons.length)
        break
    }
    removeButtons.length > 0 && await (0, _delay.delay)((0, _rulesContract.timing).sectionRemoveSettleMs())
  }
}
async function addEducationSection(targetCount) {
  let educationSection = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.sections).educationScopedXp(),
    document
  );
  if (!(targetCount <= 0) && educationSection) {
    let existingForms = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).educationFormNestedXp(),
        educationSection
      ),
      sectionsToAdd = targetCount - existingForms.length;
    if (sectionsToAdd <= 0) return;
    for (let i = 0; i < sectionsToAdd; i++) {
      let currentSection = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.sections).educationScopedXp(),
        document
      );
      if (!currentSection?.isConnected) break;
      let currentCount = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).educationFormNestedXp(),
        currentSection
      ).length;
      if (currentCount >= targetCount) break;
      let addButton = findAddAnotherButton("education", currentSection);
      if (!addButton?.isConnected || addButton.matches(":disabled")) break;
      addButton.click(),
        await (0, _delay.delay)((0, _rulesContract.timing).addSectionRenderDelayMs());
      let updatedSection = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.sections).educationScopedXp(),
        document
      );
      if (!updatedSection
        || (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.extraction).educationFormNestedXp(),
          updatedSection
        ).length <= currentCount)
        break
    }
    await (0, _delay.delay)((0, _rulesContract.timing).addSectionSettleMs())
  }
}
async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  let employmentSection = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.sections).employmentScopedXp(),
    document
  );
  if (employmentSection) {
    let existingForms = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).employmentFormFlatXp(),
        employmentSection
      ),
      sectionsToAdd = targetCount - (existingForms?.length || 0);
    if (sectionsToAdd <= 0) return;
    for (let i = 0; i < sectionsToAdd; i++) {
      let currentSection = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.sections).employmentScopedXp(),
        document
      );
      if (!currentSection?.isConnected) break;
      let currentCount = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).employmentFormFlatXp(),
        currentSection
      ).length;
      if (currentCount >= targetCount) break;
      let addButton = findAddAnotherButton("employment", currentSection);
      if (!addButton?.isConnected || addButton.matches(":disabled")) break;
      addButton.click(),
        await (0, _delay.delay)((0, _rulesContract.timing).addSectionRenderDelayMs());
      let updatedSection = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.sections).employmentScopedXp(),
        document
      );
      if (!updatedSection
        || (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.extraction).employmentFormFlatXp(),
          updatedSection
        ).length <= currentCount)
        break
    }
  }
}
function isTruthyFlag(value) {
  if (true === value || 1 === value) return true;
  if ("string" == typeof value) {
    let normalized = value.trim().toLowerCase();
    return "true" === normalized || "1" === normalized || "yes" === normalized
  }
  return false
}
let getCurrentEmploymentCheckboxSelector = _rulesContract.controls.currentEmploymentCheckbox;
function getCurrentEmploymentCheckboxes() {
  try {
    return Array.from(document.querySelectorAll(getCurrentEmploymentCheckboxSelector()))
  } catch (error) {
    return console.warn(
      "[greenhouse] CURRENT_EMPLOYMENT_CHECKBOX selector unavailable, skipping ticking current employment" /*zh*/,
      error
    ),
      []
  }
}
function getCurrentEmploymentCheckbox(index) {
  let checkboxes = getCurrentEmploymentCheckboxes();
  return checkboxes[index] || null
}
async function fillCurrentEmploymentCheckboxes(workExperiences) {
  if (Array.isArray(workExperiences) && 0 !== workExperiences.length && 0 !== getCurrentEmploymentCheckboxes().length)
    for (let i = 0; i < workExperiences.length; i++) {
      let workExperience = workExperiences[i],
        isCurrent = workExperience?.isCurrent,
        isExplicitlyNotCurrent = false === isCurrent || 0 === isCurrent || ["false", "0", "no"].includes(String(isCurrent ?? "").trim().toLowerCase());
      if (!workExperience || !isTruthyFlag(isCurrent) && !isExplicitlyNotCurrent) continue;
      let shouldBeChecked = isTruthyFlag(isCurrent),
        checkbox = getCurrentEmploymentCheckbox(i);
      !checkbox
        || checkbox.disabled
        || checkbox.matches(":disabled")
        || checkbox.checked === shouldBeChecked
        || (shouldBeChecked ? await (0, _checkbox.fillCheckbox)(checkbox, true) : checkbox.click(),
          await (0, _delay.delay)((0, _rulesContract.timing).checkboxClickDelayMs()))
    }
}
async function fillCountryFieldFirstOption(country, phoneCountryAnswer) {
  if (String(phoneCountryAnswer ?? "").trim()) return;
  let countryContainer = document.querySelector((0, _rulesContract.phone).countryContainer());
  if (!countryContainer) return;
  let countryInput = countryContainer.querySelector((0, _rulesContract.phone).countryInput());
  if (!countryInput) return;
  let searchText = getPhoneCountrySearchMap()[country] ?? getPhoneCountrySearchDefault();
  countryInput.focus(),
    countryInput.value = "",
    await typeIntoInput(countryInput, searchText);
  let listbox = null;
  if (await (0, _observer.waitForCondition)(
    () => {
      if (listbox = document.getElementById((0, _rulesContract.phone).countryListboxId())) return true;
      let menu = document.querySelector((0, _rulesContract.reactSelect).menu());
      if (menu) {
        let listboxId = (0, _rulesContract.phone).countryListboxId();
        if (listbox = Array.from(menu.querySelectorAll("[id]")).find(node => node.id === listboxId) ?? null) return true
      }
      return null !== (listbox = document.querySelector('[role="listbox"]'))
    },
    {
      timeout: getReactSelectWaitTimeoutMs(),
      interval: (0, _rulesContract.timing).phoneListboxPollIntervalMs(),
      observeTarget: document.body
    }
  ),
    !listbox)
    return;
  await (0, _observer.waitForCondition)(() => listbox.querySelectorAll((0, _rulesContract.reactSelect).option()).length > 0, {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: (0, _rulesContract.timing).phoneListboxPollIntervalMs(),
    observeTarget: listbox
  });
  let firstOption = listbox.querySelector((0, _rulesContract.reactSelect).firstEnabledOption());
  firstOption
    && (firstOption.click(),
      await (0, _delay.delay)((0, _rulesContract.timing).phoneCountryCommitDelayMs()),
      countryInput.blur())
}
async function fillAutocompleteField(rule, answer, options = {}) {
  let candidates = Array.isArray(answer) ? answer : [answer],
    fillOptions = {
      ...options,
      allowPartialMatch: options.allowPartialMatch ?? !isExactMatchFieldLabel(rule.label)
    },
    container = rule.$input;
  if (!container && (0, _race.isGreenhouseRaceLabel)(rule.label)) {
    let raceContainer = (0, _race.findGreenhouseRaceContainer)();
    if (!raceContainer) return false;
    container = raceContainer,
      rule.$input = raceContainer,
      rule.$label = (0, _xpath.getFirstOrderedNodeSafe)(".//label", raceContainer)
  }
  return !!container
    && !!container.querySelector((0, _rulesContract.reactSelect).control())
    && await fillReactSelectAutocomplete(container, candidates, fillOptions)
}
async function fillReactSelectAutocomplete(container, candidates, fillOptions) {
  let canSelectViaFiber = 1 === candidates.length && false !== fillOptions.allowPartialMatch;
  return canSelectViaFiber
    && await selectOptionViaReactFiber(container, candidates)
    && await waitForReactSelectValue(container)
    ? (await (0, _delay.delay)((0, _rulesContract.timing).rsCommitDelayMs()),
      true)
    : fillReactSelectBySearch(container, candidates, fillOptions)
}
async function fillReactSelectBySearch(container, candidates, fillOptions) {
  let allowPartialMatch = false !== fillOptions.allowPartialMatch,
    requireUniqueExactMatch = true === fillOptions.requireUniqueExactMatch,
    control = container.querySelector((0, _rulesContract.reactSelect).control());
  if (!control) return false;
  let input = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.reactSelect).inputXp(), container);
  if (input) {
    let cityCountryFallback = fillOptions.locationCityCountryFallback,
      searchTerms = [...candidates, ...cityCountryFallback ? [cityCountryFallback.city] : []];
    for (let termIndex = 0; termIndex < searchTerms.length; termIndex++) {
      let searchTerm = searchTerms[termIndex],
        pickOption = (menuOptions, exactOnly = false) => {
          if (!cityCountryFallback || termIndex < candidates.length) return findMatchingOption(
            menuOptions,
            [searchTerm],
            !exactOnly && allowPartialMatch,
            requireUniqueExactMatch
          );
          let enabledOptions = menuOptions.filter(option => option.getAttribute?.("aria-disabled") !== "true"),
            cityCountryLabel = (0, _locationOperation.getGreenhouseCityCountryOptionLabel)(
              enabledOptions.map(enabledOption => enabledOption.textContent?.trim() ?? ""),
              cityCountryFallback
            );
          return cityCountryLabel
            ? enabledOptions.find(labelledOption => labelledOption.textContent?.trim() === cityCountryLabel) ?? null
            : null
        },
        menu = null;
      termIndex > 0
        ? (await closeReactSelectMenu(container, input),
          menu = await openReactSelectMenu(container, input, control, { forceTrigger: true }))
        : menu = findVisibleReactSelectMenu(container, input);
      let previousOptionsSnapshot = menu ? getMenuOptionsSnapshot(menu) : null,
        preloadedOption = menu ? pickOption(
          Array.from(menu.querySelectorAll((0, _rulesContract.reactSelect).option())),
          true
        ) : null;
      if (preloadedOption) {
        if (await commitReactSelectOption(container, input, preloadedOption)) return fillOptions.onCommittedValue?.(preloadedOption.textContent?.trim() ?? ""),
          true;
        (0, _dom.triggerEvents)(input, ["blur"]), document.body.click();
        continue
      }
      menu && await closeReactSelectMenu(container, input),
        await typeIntoInput(input, searchTerm);
      let retryCount = 0;
      for (; !input.value && retryCount < (0, _rulesContract.timing).inputRetryCount();)
        await (0, _delay.delay)((0, _rulesContract.timing).inputRetryDelayMs()),
          await typeIntoInput(input, searchTerm),
          retryCount++;
      let isMenuVisible = await (0, _observer.waitForCondition)(() => !!findVisibleReactSelectMenu(container, input), {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: (0, _rulesContract.timing).rsMenuPollIntervalMs()
      });
      if (isMenuVisible || (isMenuVisible = !!await openReactSelectMenu(container, input, control)),
        !isMenuVisible) continue;
      let searchMenu = findVisibleReactSelectMenu(container, input);
      if (!searchMenu) continue;
      let isSearchSettled = await (0, _observer.waitForCondition)(() => {
        let visibleMenu = findVisibleReactSelectMenu(container, input);
        return !!visibleMenu && isMenuSearchSettled(visibleMenu, previousOptionsSnapshot)
      }, {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: (0, _rulesContract.timing).rsMenuPollIntervalMs()
      });
      if (!isSearchSettled
        || "no-options" === getMenuSearchState(
          searchMenu = findVisibleReactSelectMenu(container, input) ?? searchMenu,
          previousOptionsSnapshot
        )) continue;
      await (0, _delay.delay)((0, _rulesContract.timing).rsCommitDelayMs());
      let optionElements = Array.from(searchMenu.querySelectorAll((0, _rulesContract.reactSelect).option())),
        matchedOption = pickOption(optionElements);
      if (matchedOption) {
        if (!await commitReactSelectOption(container, input, matchedOption)) {
          (0, _dom.triggerEvents)(input, ["blur"]), document.body.click();
          continue
        }
        return fillOptions.onCommittedValue?.(matchedOption.textContent?.trim() ?? ""),
          true
      }
    }
    document.body.click()
  }
  return false
}
function isResumeRequired() {
  let resumeGroup = document.querySelector((0, _rulesContract.upload).resumeGroup());
  if (resumeGroup) return "false" !== resumeGroup.getAttribute("aria-required");
  let resumeFieldset = document.querySelector((0, _rulesContract.upload).resumeFieldset());
  if (resumeFieldset) {
    let label = resumeFieldset.querySelector("label");
    if (label && /[*\uff0a]/.test(label.textContent || "")) return true;  // \uff0a = full-width *
    let fileInput = resumeFieldset.querySelector('input[type="file"]');
    return !!fileInput?.hasAttribute("required") || fileInput?.getAttribute("aria-required") === "true"
  }
  return true
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress = () => {}) {
  let isRequired = isResumeRequired();
  updateFieldRequiredStatus({ label: "Resume/CV", required: isRequired });
  try {
    (0, _cancellation.checkpoint)();
    let initialUrl = window.location.href,
      resumeContainer = document.querySelector((0, _rulesContract.upload).resumeContainer()),
      initialFileInput = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.upload).resumeFileInputXp()),
      form = resumeContainer?.closest("form") ?? initialFileInput?.form ?? null,
      dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
    (0, _cancellation.checkpoint)();
    let currentContainer = document.querySelector((0, _rulesContract.upload).resumeContainer());
    if (window.location.href !== initialUrl
      || resumeContainer && currentContainer?.closest("form") !== form
      || 1 !== dataTransfer.files.length
      || 0 === dataTransfer.files[0].size) {
      updateMissedProgress("Resume/CV");
      return
    }
    let removeFileButton = currentContainer?.querySelector(_rulesContract.upload.removeFileButton());
    removeFileButton && removeFileButton.click();
    let attachButtonXpath = (0, _rulesContract.upload).resumeAttachButtonXp();
    removeFileButton
      && await (0, _observer.waitForCondition)(() => !!(0, _xpath.getFirstOrderedNodeSafe)(attachButtonXpath), {
        timeout: (0, _rulesContract.timing).resumeAttachWaitTimeoutMs(),
        interval: (0, _rulesContract.timing).resumeAttachWaitIntervalMs()
      }),
      (0, _cancellation.checkpoint)();
    let attachButton = (0, _xpath.getFirstOrderedNodeSafe)(attachButtonXpath);
    if (attachButton) {
      let preventFileDialog = event => {
        let target = event.target;
        target?.tagName === "INPUT" && "file" === target.type && event.preventDefault()
      };
      document.addEventListener("click", preventFileDialog, true);
      try {
        (0, _dom.triggerEvents)(attachButton, ["focus", "click"]),
          await (0, _cancellation.cancellableDelay)((0, _rulesContract.timing).resumeAttachDelayMs())
      } finally {
        document.removeEventListener("click", preventFileDialog, true)
      }
    }
    let fileInput = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.upload).resumeFileInputXp())
      ?? (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.upload).resumeFileInputFallbackXp());
    if (!fileInput || fileInput.form !== form) {
      updateMissedProgress("Resume/CV");
      return
    }
    let uploadResult = await (0, _attachmentUpload.uploadGreenhouseAttachment)({
      kind: "resume",
      input: fileInput,
      files: dataTransfer,
      performUpload: () => (0, _dom.uploadFiles)(fileInput, dataTransfer, () => {}, () => {}, "Resume/CV", isRequired)
    });
    "accepted" === uploadResult.status ? updateFilledProgress("Resume/CV") : updateMissedProgress("Resume/CV")
  } catch (error) {
    throw updateMissedProgress("Resume/CV"), error
  }
}
let getCoverLetterFileInputXpath = _rulesContract.upload.coverLetterFileInputXp,
  getFileUploadContainerSelector = _rulesContract.controls.fileUploadContainer;
function findFileUploadContainer(input) {
  try {
    return input.closest(getFileUploadContainerSelector())
  } catch (error) {
    return console.warn(
      "[greenhouse] FILE_UPLOAD_CONTAINER selector unavailable, treating as container not found" /*zh*/,
      error
    ),
      null
  }
}
function normalizeLabelText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getFileUploadLabelText(input) {
  let uploadContainer = findFileUploadContainer(input),
    labelledById = uploadContainer?.getAttribute("aria-labelledby"),
    labelledByText = labelledById ? document.getElementById(labelledById)?.textContent : "",
    uploadLabelText = uploadContainer?.querySelector(_rulesContract.upload.uploadLabel())?.textContent;
  return [labelledByText, uploadLabelText].filter(Boolean).join(" ")
}
function isCoverLetterFileInput(input) {
  return normalizeLabelText(getFileUploadLabelText(input)).includes(getCoverLetterKeyword())
}
function getGreenhouseCoverLetterInput() {
  let input = (0, _xpath.getFirstOrderedNodeSafe)(getCoverLetterFileInputXpath());
  return input || (Array.from(document.querySelectorAll('input[type="file"]')).find(isCoverLetterFileInput) ?? null)
}
function isGreenhouseCoverLetterRequired(input) {
  let uploadContainer = findFileUploadContainer(input),
    containerAriaRequired = uploadContainer?.getAttribute("aria-required");
  if ("true" === containerAriaRequired) return true;
  if ("false" === containerAriaRequired) return false;
  let inputAriaRequired = input.getAttribute("aria-required");
  return "true" === inputAriaRequired
    || "false" !== inputAriaRequired
      && (!!input.hasAttribute("required") || /[*\uff0a]/.test(getFileUploadLabelText(input)))  // \uff0a = full-width *
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress = () => {}) {
  let input = getGreenhouseCoverLetterInput();
  if (input) {
    let isRequired = isGreenhouseCoverLetterRequired(input);
    updateFieldRequiredStatus({ label: "Cover Letter", required: isRequired, type: "file" });
    try {
      (0, _cancellation.checkpoint)();
      let form = input.form,
        initialUrl = window.location.href,
        dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo);
      (0, _cancellation.checkpoint)();
      let currentInput = getGreenhouseCoverLetterInput();
      if (!currentInput || currentInput.form !== form || window.location.href !== initialUrl) {
        updateMissedProgress("Cover Letter");
        return
      }
      let uploadResult = await (0, _attachmentUpload.uploadGreenhouseAttachment)({
        kind: "cover_letter",
        input: currentInput,
        files: dataTransfer,
        performUpload: () => (0, _dom.uploadFiles)(currentInput, dataTransfer, () => {}, () => {}, "Cover Letter", isRequired)
      });
      "accepted" === uploadResult.status ? updateFilledProgress("Cover Letter") : updateMissedProgress("Cover Letter")
    } catch (error) {
      throw updateMissedProgress("Cover Letter"), error
    }
  }
}
async function fillConsentCheckbox() {
  let labelPrefix = getConsentLabelPrefix(),
    consentLabels = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.consent).consentLabelXp(labelPrefix));
  if (consentLabels && 0 !== consentLabels.length)
    for (let i = 0; i < consentLabels.length; i++) {
      let label = consentLabels[i],
        checkbox = document.getElementById(label.htmlFor) || label.querySelector("input[type='checkbox']");
      checkbox
        && !checkbox.checked
        && (checkbox.click(),
          await (0, _delay.delay)((0, _rulesContract.timing).checkboxClickDelayMs()))
    }
}
async function fillAcknowledgeCheckbox() {
  let acknowledgeLabels = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.consent).acknowledgeLabelXp());
  if (acknowledgeLabels && 0 !== acknowledgeLabels.length)
    for (let i = 0; i < acknowledgeLabels.length; i++) {
      let label = acknowledgeLabels[i], checkbox = null;
      if (label.htmlFor && (checkbox = document.getElementById(label.htmlFor)),
        !checkbox) {
        let fieldset = label.closest((0, _rulesContract.consent).checkboxFieldset());
        fieldset && (checkbox = fieldset.querySelector('input[type="checkbox"]'))
      }
      if (checkbox || (checkbox = label.querySelector('input[type="checkbox"]')),
        !checkbox) {
        let wrapper = label.closest((0, _rulesContract.consent).checkboxWrapper());
        wrapper && (checkbox = wrapper.querySelector('input[type="checkbox"]'))
      }
      if (!checkbox) {
        let parentLabel = label.closest("label");
        parentLabel && parentLabel !== label && (checkbox = parentLabel.querySelector('input[type="checkbox"]'))
      }
      checkbox
        && !checkbox.checked
        && (checkbox.click(),
          await (0, _delay.delay)((0, _rulesContract.timing).acknowledgeClickDelayMs()))
    }
}
async function fillNestedAcknowledgeCheckbox() {
  let nestedLabels = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.consent).nestedAcknowledgeLabelXp());
  if (nestedLabels && 0 !== nestedLabels.length)
    for (let i = 0; i < nestedLabels.length; i++) {
      let label = nestedLabels[i],
        checkbox = label.querySelector('input[type="checkbox"]');
      if (checkbox && !checkbox.checked) {
        let isAcknowledgeLabel = label.textContent?.toLowerCase().includes(getAcknowledgeKeyword()) || false;
        isAcknowledgeLabel
          && (checkbox.click(),
            await (0, _delay.delay)((0, _rulesContract.timing).acknowledgeClickDelayMs()))
      }
    }
}
