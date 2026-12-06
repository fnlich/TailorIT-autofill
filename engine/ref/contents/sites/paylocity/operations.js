var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "dispatchClickSequence", () => dispatchClickSequence),
  parcelHelpers.export(exports, "dispatchMousedown", () => dispatchMousedown),
  parcelHelpers.export(
    exports,
    "PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS",
    () => PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS
  ),
  parcelHelpers.export(
    exports,
    "isPaylocityPersonalStateControlId",
    () => isPaylocityPersonalStateControlId
  ),
  parcelHelpers.export(
    exports,
    "isPaylocityPersonalAddressInput",
    () => isPaylocityPersonalAddressInput
  ),
  parcelHelpers.export(
    exports,
    "getPaylocityPersonalAddressInputMode",
    () => getPaylocityPersonalAddressInputMode
  ),
  parcelHelpers.export(
    exports,
    "getPaylocityPersonalLocationProgress",
    () => getPaylocityPersonalLocationProgress
  ),
  parcelHelpers.export(
    exports,
    "fillPaylocityPersonalStateField",
    () => fillPaylocityPersonalStateField
  ),
  parcelHelpers.export(
    exports,
    "getPaylocityMissingPersonalAddressRules",
    () => getPaylocityMissingPersonalAddressRules
  ),
  parcelHelpers.export(
    exports,
    "reconcilePaylocityPersonalAddress",
    () => reconcilePaylocityPersonalAddress
  ),
  parcelHelpers.export(
    exports,
    "isPaylocityPersonalAddressRule",
    () => isPaylocityPersonalAddressRule
  ),
  parcelHelpers.export(
    exports,
    "orderPaylocityPersonalAddressRules",
    () => orderPaylocityPersonalAddressRules
  ),
  parcelHelpers.export(
    exports,
    "createPaylocitySingleFlight",
    () => createPaylocitySingleFlight
  ),
  parcelHelpers.export(
    exports,
    "waitForPaylocityPersonalAddressQuiet",
    () => waitForPaylocityPersonalAddressQuiet
  ),
  parcelHelpers.export(
    exports,
    "fillPaylocityPersonalAddressField",
    () => fillPaylocityPersonalAddressField
  ),
  parcelHelpers.export(
    exports,
    "hasPaylocityCoverLetterSlot",
    () => hasPaylocityCoverLetterSlot
  ),
  parcelHelpers.export(
    exports,
    "hasPaylocityCoverLetterUploadCapability",
    () => hasPaylocityCoverLetterUploadCapability
  ),
  parcelHelpers.export(
    exports,
    "hasUploadedPaylocityCoverLetter",
    () => hasUploadedPaylocityCoverLetter
  ),
  parcelHelpers.export(
    exports,
    "getPaylocityCoverLetterStatus",
    () => getPaylocityCoverLetterStatus
  ),
  parcelHelpers.export(exports, "normalizePaylocityCountry", () => normalizePaylocityCountry),
  parcelHelpers.export(exports, "fillCountry", () => fillCountry),
  parcelHelpers.export(
    exports,
    "fillPaylocitySmsConsentDefault",
    () => fillPaylocitySmsConsentDefault
  ),
  parcelHelpers.export(
    exports,
    "fillListboxSelectButtonField",
    () => fillListboxSelectButtonField
  ),
  parcelHelpers.export(
    exports,
    "fillPaylocityEducationDegreeObtained",
    () => fillPaylocityEducationDegreeObtained
  ),
  parcelHelpers.export(
    exports,
    "fillPaylocityEducationGraduationDate",
    () => fillPaylocityEducationGraduationDate
  ),
  parcelHelpers.export(exports, "fillSearchBoxInputField", () => fillSearchBoxInputField),
  parcelHelpers.export(exports, "fillListboxButtonField", () => fillListboxButtonField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills),
  parcelHelpers.export(exports, "preclickAddButtons", () => preclickAddButtons),
  parcelHelpers.export(exports, "expandFormFromProfile", () => expandFormFromProfile),
  parcelHelpers.export(exports, "expandForm", () => expandForm),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "fillAvailableToStartField", () => fillAvailableToStartField),
  parcelHelpers.export(exports, "fillPaylocityDateField", () => fillPaylocityDateField),
  parcelHelpers.export(exports, "isLoadingCleared", () => isLoadingCleared),
  parcelHelpers.export(exports, "waitPageClean", () => waitPageClean),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _addressSearchDom = require("./address-search-dom"),
  _input = require("~contents/crawler/utils/input"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _xpath = require("~core/xpath"),
  _url = require("~store/url"),
  _delay = require("~utils/delay"),
  _rules = require("./rules"),
  _profile = require("~store/profile"),
  _date = require("./date");
async function dispatchClickSequence(element, stepDelay = 30, afterDelay = 100) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(stepDelay),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(stepDelay),
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(afterDelay)
}
async function dispatchMousedown(element, afterDelay = 100) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(afterDelay)
}
let waitForSelector = async(root, selector, maxAttempts = 10, interval = 100) => {
    let element = root.querySelector(selector), attempt = 0;
    for (; !element && attempt < maxAttempts;)
      await (0, _delay.delay)(interval),
        element = root.querySelector(selector),
        attempt++;
    return element
  },
  PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS = 100,
  PERSONAL_COUNTRY_CONTROL_IDS = new Set(["public-site-address-country-select-wrapper", "public-site-address-country"]),
  PERSONAL_ADDRESS_CONTROL_ORDER = [
    "public-site-address-address-1", "public-site-address-address-2", "public-site-address-city",
    "public-site-address-county", "public-site-address-us-state-select-wrapper",
    "public-site-address-us-state", "public-site-address-zip"
  ],
  PERSONAL_ADDRESS_TEXT_INPUT_IDS = new Set([
    "public-site-address-address-1", "public-site-address-address-2", "public-site-address-city",
    "public-site-address-county", "public-site-address-zip"
  ]),
  PERSONAL_STATE_CONTROL_IDS = new Set(["public-site-address-us-state-select-wrapper", "public-site-address-us-state"]);
function isPaylocityPersonalStateControlId(controlId) {
  return PERSONAL_STATE_CONTROL_IDS.has(controlId)
}
function isPaylocityPersonalAddressInput(input) {
  return !!input && PERSONAL_ADDRESS_TEXT_INPUT_IDS.has(input.id)
}
function getPaylocityPersonalAddressInputMode(input) {
  return "list" === input.getAttribute("aria-autocomplete") ? "list" : "text"
}
function getRuleControlId(rule) {
  let input = rule?.$input;
  return input && (input.id || input.querySelector("input")?.id) || ""
}
let PERSONAL_ADDRESS_LABEL_ALIASES = {
  "public-site-address-address-1": ["Address Line 1", "Address 1"],
  "public-site-address-address-2": ["Address Line 2", "Address 2"],
  "public-site-address-city": ["City", "Locality"],
  "public-site-address-county": ["County"],
  "public-site-address-us-state-select-wrapper": ["State", "Administrative Area", "Province"],
  "public-site-address-us-state": ["State", "Administrative Area", "Province"],
  "public-site-address-zip": ["Zip Code", "Zip", "Postal Code", "Postal"]
};
function getPersonalAddressAnswerValue(rule, record) {
  let controlId = getRuleControlId(rule),
    labels = [rule.label, ...PERSONAL_ADDRESS_LABEL_ALIASES[controlId] ?? []];
  for (let label of labels) {
    let matchedKey = Object.keys(record).find(key => (0, _answer.isMatched)(label, key));
    if (!matchedKey) continue;
    let answerValue = record[matchedKey];
    if (Array.isArray(answerValue)) {
      let firstNonEmpty = answerValue.find(item => String(item ?? "").trim());
      if (undefined !== firstNonEmpty) return firstNonEmpty;
      continue
    }
    if (String(answerValue ?? "").trim()) return answerValue
  }
}
function getLiveAddressRule(rule) {
  let controlId = getRuleControlId(rule),
    liveInput = controlId && "undefined" != typeof document ? document.getElementById(controlId) : null;
  return liveInput ? { ...rule, $input: liveInput } : rule.$input && false !== rule.$input.isConnected ? rule : null
}
function readLiveRuleValue(rule) {
  let input = rule.$input;
  if (!input) return "";
  if ("undefined" != typeof HTMLInputElement && input instanceof HTMLInputElement)
    return input.value.trim();
  let committedValue = readSelectCommittedValue(input),
    controlId = getRuleControlId(rule);
  return (PERSONAL_COUNTRY_CONTROL_IDS.has(controlId) || isPaylocityPersonalStateControlId(controlId))
    && "input" === committedValue.source
    ? ""
    : committedValue.value.trim()
}
function isEmptyOrPlaceholderValue(rule, value) {
  let trimmedValue = value.trim();
  if (!trimmedValue) return true;
  let controlId = getRuleControlId(rule);
  return (isPaylocityPersonalStateControlId(controlId) || PERSONAL_COUNTRY_CONTROL_IDS.has(controlId))
    && /^(select|choose|please select|--)/i.test(trimmedValue)
}
function getPaylocityPersonalLocationProgress(rules, options = {}) {
  let getLiveRule = options.getLiveRule ?? getLiveAddressRule,
    readLiveValue = options.readLiveValue ?? readLiveRuleValue,
    filledControlIds = [],
    missingControlIds = [];
  for (let rule of rules) {
    let controlId = getRuleControlId(rule);
    if (!isPaylocityPersonalAddressRule(rule) && !PERSONAL_COUNTRY_CONTROL_IDS.has(controlId)) continue;
    let liveRule = getLiveRule(rule);
    if (!liveRule) continue;
    let input = liveRule.$input,
      isValidControl = input?.isConnected === true
        && !input.disabled
        && input.matches?.(":disabled") !== true
        && input.getAttribute?.("aria-disabled") !== "true"
        && input.getAttribute?.("aria-invalid") !== "true"
        && input.validity?.valid !== false
        && !(0, _addressSearchDom.hasUnselectedPaylocityAddressSearch)(input)
        && !input.querySelector?.('[aria-invalid="true"]'),
      hasValue = !isEmptyOrPlaceholderValue(liveRule, readLiveValue(liveRule));
    (isValidControl && hasValue ? filledControlIds : missingControlIds).push(controlId)
  }
  return { filledControlIds: filledControlIds, missingControlIds: missingControlIds }
}
function findLiveStateControl(controlId) {
  if ("undefined" == typeof document) return null;
  let element = document.getElementById(controlId);
  return element ? controlId.endsWith("-select-wrapper") ? element : element.closest('[id*="-select-wrapper"]') || element : null
}
function getOwnedListbox(control) {
  if ("undefined" == typeof document) return null;
  let innerControl = control.querySelector("input, button"),
    listboxId = control.getAttribute("aria-controls")
      || control.getAttribute("aria-owns")
      || innerControl?.getAttribute("aria-controls")
      || innerControl?.getAttribute("aria-owns");
  return listboxId ? document.getElementById(listboxId) : null
}
function getListboxOptions(listbox) {
  let titledOptions = Array.from(listbox.querySelectorAll("div[title]"));
  return titledOptions.length > 0
    ? titledOptions
    : Array.from(listbox.querySelectorAll("li[role='option'], li, div[role='option']"))
}
async function waitForPersonalAddressCondition(condition) {
  if (condition()) return true;
  let addressSection = document.querySelector('[data-automation-id="public-site-address"]');
  if (!addressSection) return false;
  let deadline = Date.now() + 1500;
  for (; Date.now() < deadline;)
    if (await waitForPaylocityPersonalAddressQuiet(
      addressSection,
      { quietMs: 100, timeoutMs: Math.min(500, deadline - Date.now()) }
    ),
      condition()) return true;
  return false
}
async function fillPaylocityPersonalStateField(controlId, values, options = {}) {
  if (!isPaylocityPersonalStateControlId(controlId)) return false;
  let candidateValues = values.map(value => String(value).trim()).filter(Boolean);
  if (0 === candidateValues.length) return false;
  let findLiveControl = options.findLiveControl ?? findLiveStateControl,
    getListbox = options.getOwnedListbox ?? getOwnedListbox,
    getOptions = options.getOptions ?? getListboxOptions,
    readCommittedValue = options.readCommittedValue ?? (controlElement => readSelectCommittedValue(controlElement).value),
    waitForReady = options.waitForReady ?? waitForPersonalAddressCondition,
    waitForCommitted = options.waitForCommitted ?? waitForPersonalAddressCondition,
    openControl = options.openControl
      ?? (async stateControl => {
        let trigger = stateControl.querySelector("input, button") || stateControl;
        await dispatchClickSequence(trigger, 50, 0)
      }),
    clickOption = options.clickOption
      ?? (async option => {
        option.scrollIntoView({ block: "center" }),
          await dispatchClickSequence(option, 50, 0)
      }),
    control = findLiveControl(controlId);
  if (!control) return false;
  if (matchesAnyCandidate(readCommittedValue(control), candidateValues)) return true;
  await openControl(control);
  let findTargetOption = () => {
      let liveControl = findLiveControl(controlId);
      if (!liveControl) return null;
      let listbox = getListbox(liveControl);
      if (!listbox) return null;
      let matchingOptions = getOptions(listbox)
        .filter(optionElement => matchesAnyCandidate(
          optionElement.getAttribute?.("title")?.trim() || optionElement.textContent?.trim() || "",
          candidateValues
        ));
      return 1 === matchingOptions.length ? matchingOptions[0] : null
    },
    isReady = await waitForReady(() => !!findTargetOption()),
    targetOption = isReady ? findTargetOption() : null;
  if (!targetOption)
    return console.warn(
      "[Paylocity][PersonalAddress][State] fill failed",
      { controlId: controlId, reason: "owned_option_not_ready" }
    ),
      false;
  await clickOption(targetOption);
  let isCommitted = await waitForCommitted(() => {
    let committedControl = findLiveControl(controlId);
    return !!(committedControl && matchesAnyCandidate(readCommittedValue(committedControl), candidateValues))
  });
  return console.info(
    "[Paylocity][PersonalAddress][State] committed readback",
    { controlId: controlId, committed: isCommitted }
  ),
    isCommitted
}
function getPaylocityMissingPersonalAddressRules(rules, record, options = {}) {
  let getAnswerValue = options.getAnswerValue ?? getPersonalAddressAnswerValue,
    readLiveValue = options.readLiveValue ?? readLiveRuleValue,
    getLiveRule = options.getLiveRule ?? getLiveAddressRule;
  return orderPaylocityPersonalAddressRules(rules.filter(isPaylocityPersonalAddressRule))
    .filter(rule => {
      let liveRule = getLiveRule(rule);
      if (!liveRule) return false;
      let answerValue = getAnswerValue(liveRule, record);
      return "" !== String(answerValue ?? "").trim() && isEmptyOrPlaceholderValue(liveRule, readLiveValue(liveRule))
    })
}
async function reconcilePaylocityPersonalAddress(params) {
  let getLiveRule = params.getLiveRule ?? getLiveAddressRule,
    readLiveValue = params.readLiveValue ?? readLiveRuleValue,
    missingRuleOptions = {
      getAnswerValue: params.getAnswerValue,
      getLiveRule: getLiveRule,
      readLiveValue: readLiveValue
    },
    attemptedControlIds = [],
    filledControlIds = [],
    fillRuleAndVerify = async rule => {
      let liveRule = getLiveRule(rule);
      if (!liveRule) return false;
      let controlId = getRuleControlId(liveRule),
        getAnswerValue = params.getAnswerValue ?? getPersonalAddressAnswerValue,
        answerValue = getAnswerValue(liveRule, params.record);
      attemptedControlIds.push(controlId),
        await params.fillRule(liveRule, answerValue);
      let refreshedRule = getLiveRule(rule),
        isFilled = !!(refreshedRule && !isEmptyOrPlaceholderValue(refreshedRule, readLiveValue(refreshedRule)));
      return isFilled && filledControlIds.push(controlId), isFilled
    },
    addressLine1Rule = getPaylocityMissingPersonalAddressRules(params.rules, params.record, missingRuleOptions)
      .find(candidateRule => "public-site-address-address-1" === getRuleControlId(candidateRule));
  if (addressLine1Rule) {
    let liveAddressRule = getLiveRule(addressLine1Rule),
      usesAutocomplete = !!liveAddressRule?.$input && "list" === getPaylocityPersonalAddressInputMode(liveAddressRule.$input),
      addressFilled = await fillRuleAndVerify(addressLine1Rule);
    addressFilled && usesAutocomplete && await params.waitForQuiet()
  }
  let visitedControlIds = new Set(attemptedControlIds);
  for (let i = 0; i < params.rules.length; i++) {
    let nextRule = getPaylocityMissingPersonalAddressRules(params.rules, params.record, missingRuleOptions)
      .find(missingRule => {
        let candidateControlId = getRuleControlId(missingRule);
        return "public-site-address-address-1" !== candidateControlId && !visitedControlIds.has(candidateControlId)
      });
    if (!nextRule) break;
    let nextControlId = getRuleControlId(nextRule);
    visitedControlIds.add(nextControlId),
      await fillRuleAndVerify(nextRule)
  }
  let missingControlIds = getPaylocityMissingPersonalAddressRules(params.rules, params.record, missingRuleOptions)
    .map(getRuleControlId);
  return {
    attemptedControlIds: attemptedControlIds,
    filledControlIds: filledControlIds,
    missingControlIds: missingControlIds
  }
}
function isPaylocityPersonalAddressRule(rule) {
  let controlId = getRuleControlId(rule);
  return PERSONAL_ADDRESS_CONTROL_ORDER.includes(controlId)
}
function orderPaylocityPersonalAddressRules(rules) {
  return rules
    .map((rule, index) => ({ rule: rule, originalIndex: index }))
    .sort((left, right) => {
      let leftIndex = PERSONAL_ADDRESS_CONTROL_ORDER.indexOf(getRuleControlId(left.rule)),
        rightIndex = PERSONAL_ADDRESS_CONTROL_ORDER.indexOf(getRuleControlId(right.rule)),
        leftRank = -1 === leftIndex ? Number.MAX_SAFE_INTEGER : leftIndex,
        rightRank = -1 === rightIndex ? Number.MAX_SAFE_INTEGER : rightIndex;
      return leftRank - rightRank || left.originalIndex - right.originalIndex
    })
    .map(({ rule: sortedRule }) => sortedRule)
}
function createPaylocitySingleFlight(task) {
  let pendingPromise = null;
  return (...args) => {
    if (pendingPromise) return console.info("[Paylocity] coalesced duplicate Autofill start"),
      pendingPromise;
    let promise = task(...args);
    pendingPromise = promise;
    let releasePending = () => {
      pendingPromise === promise && (pendingPromise = null)
    };
    return promise.then(releasePending, releasePending), promise
  }
}
function waitForPaylocityPersonalAddressQuiet(target, options = {}) {
  let quietMs = options.quietMs ?? 150,
    timeoutMs = options.timeoutMs ?? 1500,
    observe = options.observe
      ?? ((observeTarget, onMutation) => {
        if ("function" != typeof MutationObserver) return () => {};
        let observer = new MutationObserver(onMutation);
        return observer.observe(observeTarget, { attributes: true, childList: true, subtree: true }),
          () => observer.disconnect()
      });
  return new Promise(resolve => {
    let quietTimer,
      timeoutTimer,
      isSettled = false,
      stopObserving = () => {},
      settle = isQuiet => {
        isSettled
          || (isSettled = true,
            clearTimeout(quietTimer),
            clearTimeout(timeoutTimer),
            stopObserving(),
            resolve(isQuiet))
      },
      resetQuietTimer = () => {
        clearTimeout(quietTimer),
          quietTimer = setTimeout(() => settle(true), quietMs)
      };
    stopObserving = observe(target, resetQuietTimer),
      timeoutTimer = setTimeout(() => settle(false), timeoutMs),
      resetQuietTimer()
  })
}
function findLiveAddressInput(controlId) {
  let element = document.getElementById(controlId);
  return element instanceof HTMLInputElement && element.isConnected ? element : null
}
function isAddressInputCommitted(input, expectedValue) {
  return !!(input?.isConnected
    && !input.disabled
    && !input.readOnly
    && input.validity.valid
    && "true" !== input.getAttribute("aria-invalid")
    && input.value.trim() === expectedValue)
}
async function fillPaylocityPersonalAddressField(input, value, options = {}) {
  if (!isPaylocityPersonalAddressInput(input) || !value.trim()) return false;
  let findLiveInput = options.findLiveInput ?? findLiveAddressInput,
    wait = options.wait ?? _delay.delay,
    trimmedValue = value.trim(),
    liveInput = findLiveInput(input.id);
  if (!liveInput || !liveInput.isConnected || liveInput.disabled || liveInput.readOnly) return false;
  let mode = getPaylocityPersonalAddressInputMode(liveInput);
  if (console.info(
    "[Paylocity][PersonalAddress] fill start",
    { controlId: liveInput.id, mode: mode, valueLength: trimmedValue.length }
  ),
    "text" === mode) {
    let writeText = options.writeText ?? _input.fillDefaultInputField;
    await writeText(liveInput, trimmedValue),
      await wait(PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS);
    let refreshedInput = findLiveInput(input.id),
      isCommitted = isAddressInputCommitted(refreshedInput, trimmedValue);
    return console.info(
      "[Paylocity][PersonalAddress] fill readback",
      { controlId: input.id, mode: mode, committed: isCommitted }
    ),
      isCommitted
  }
  return await (options.resolveAddress ?? (0, _addressSearchDom.fillPaylocityAddressWithClientSearch))(
    liveInput,
    trimmedValue,
    options.record ?? {}
  )
}
function findSectionByLabel(matchLabel) {
  let labels = Array.from(document.querySelectorAll("label")),
    matchedLabel = labels.find(label => matchLabel(label.textContent?.trim().toLowerCase() || ""));
  return matchedLabel?.closest(".section-wrapper")
}
function getCoverLetterElements() {
  let section = findSectionByLabel(labelText => labelText.includes("cover letter"))
      || document.getElementById("btn-coverLetter")?.closest(".section-wrapper"),
    fileInput = section?.querySelector('input[type="file"]#btn-coverLetter')
      || document.querySelector('input[type="file"]#btn-coverLetter'),
    triggerButton = section?.querySelector('button[data-automation-id="btn-coverLetter"]')
      || document.querySelector('button[data-automation-id="btn-coverLetter"]'),
    uploadedFileName = section?.querySelector("tbody tr td span.color-blue") || null,
    removeButton = (section?.querySelector("a.button.secondary.icon, button.button.secondary.icon")
        ?? section?.querySelector('[aria-label="Remove File"]')?.closest("a,button"))
      || null;
  return {
    section: section,
    input: fileInput,
    triggerButton: triggerButton,
    uploadedFileName: uploadedFileName,
    removeButton: removeButton
  }
}
function findResumeFileInput() {
  let resumeSection = findSectionByLabel(labelText => labelText.includes("resume") || labelText.includes("curriculum vitae") || labelText.includes("cv")),
    sectionInput = isContainerVisible(resumeSection) && resumeSection?.querySelector('input[type="file"]') || null;
  if (sectionInput) return sectionInput;
  let forceUploadModal = document.getElementById("forceUploadResumeModal");
  if (isContainerVisible(forceUploadModal)) {
    let modalInput = forceUploadModal.querySelector('input[type="file"]#btn-forceResume, input[type="file"][id*="resume" i]');
    if (modalInput) return modalInput
  }
  let resumeInput = Array.from(document.querySelectorAll('input[type="file"]#btn-resume, input[type="file"][id*="resume" i]'))
    .find(isInVisibleContainer);
  return resumeInput
    || Array.from(document.querySelectorAll('input[type="file"]:not(#btn-coverLetter)'))
      .find(fileInput => isInVisibleContainer(fileInput) && looksLikeResumeInput(fileInput))
    || null
}
function isInVisibleContainer(input) {
  let container = input.closest(".section-wrapper, #forceUploadResumeModal, .modal");
  return container ? isContainerVisible(container) : isElementVisible(input)
}
function looksLikeResumeInput(input) {
  let container = input.closest(".section-wrapper, #forceUploadResumeModal, .modal"),
    descriptor = [input.id, input.name, input.getAttribute("data-automation-id"), container?.textContent]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  return descriptor.includes("resume") || descriptor.includes("curriculum vitae") || /\bcv\b/.test(descriptor)
}
function isContainerVisible(element) {
  return isElementVisible(element)
}
function isElementVisible(element) {
  if (!element || element.hasAttribute("hidden") || "true" === element.getAttribute("aria-hidden")) return false;
  let view = element.ownerDocument?.defaultView || ("undefined" != typeof window ? window : null),
    style = view?.getComputedStyle?.(element);
  return (!style || "none" !== style.display && "hidden" !== style.visibility && "0" !== style.opacity)
    && ("function" != typeof element.getClientRects || element.getClientRects().length > 0)
}
function hasPaylocityCoverLetterSlot() {
  let{ section: section, input: input, triggerButton: triggerButton } = getCoverLetterElements();
  return !!section && !!input && !!triggerButton
}
function hasPaylocityCoverLetterUploadCapability() {
  let coverLetter = getCoverLetterElements();
  if (!coverLetter.section || !coverLetter.input || !coverLetter.triggerButton) return false;
  let hasUploadedFile = !!coverLetter.uploadedFileName?.textContent?.trim();
  return !hasUploadedFile || !!coverLetter.removeButton
}
function hasUploadedPaylocityCoverLetter() {
  let{ uploadedFileName: uploadedFileName, removeButton: removeButton } = getCoverLetterElements();
  return !!uploadedFileName?.textContent?.trim() && !!removeButton
}
async function getPaylocityCoverLetterStatus() {
  return await waitPageClean(),
    await (0, _observer.waitForCondition)(
      () => hasPaylocityCoverLetterUploadCapability(),
      { timeout: 5e3, interval: 100, observeTarget: document.body }
    ),
    hasPaylocityCoverLetterUploadCapability() ? "required" : ""
}
async function clearUploadedCoverLetter() {
  let{ section: section, uploadedFileName: uploadedFileName, removeButton: removeButton } = getCoverLetterElements();
  return !uploadedFileName?.textContent?.trim()
    || !!removeButton
      && (await dispatchClickSequence(removeButton),
        await (0, _observer.waitForCondition)(
          () => {
            let coverLetter = getCoverLetterElements();
            return !coverLetter.uploadedFileName?.textContent?.trim() && !coverLetter.triggerButton?.disabled
          },
          { timeout: 4e3, interval: 100, observeTarget: section || document.body }
        ))
}
function normalizePaylocityCountry(country) {
  if ("string" == typeof country) {
    let trimmedCountry = country.trim(),
      lowerCountry = trimmedCountry.toLowerCase();
    return "ca" === lowerCountry || "canada" === lowerCountry
      ? "Canada"
      : "us" === lowerCountry
        || "usa" === lowerCountry
        || "united states" === lowerCountry
        || "united states of america" === lowerCountry
        ? "United States"
        : "uk" === lowerCountry
          || "gb" === lowerCountry
          || "gbr" === lowerCountry
          || "great britain" === lowerCountry
          || "united kingdom" === lowerCountry
          ? "United Kingdom"
          : trimmedCountry
  }
  return ""
}
function getCountryCandidateValues(country) {
  let normalizedCountry = normalizePaylocityCountry(country);
  return "Canada" === normalizedCountry
    ? ["Canada", "CANADA"]
    : "United States" === normalizedCountry
      ? ["United States", "United States of America", "USA", "UNITED STATES"]
      : normalizedCountry ? [normalizedCountry] : []
}
function findCountryControl() {
  let wrapper = document.getElementById("public-site-address-country-select-wrapper");
  if (wrapper) return wrapper;
  let countryInput = document.getElementById("public-site-address-country"),
    container = countryInput?.closest('[id*="-select-wrapper"], .pcty-input-select-full-container, [role="combobox"]');
  return container
    || document.querySelector('[id*="address-country"][id*="-select-wrapper"], [data-automation-id*="country"][id*="-select-wrapper"]')
}
let COUNTRY_SEARCH_POLL_ATTEMPTS = 20,
  COUNTRY_COMMIT_POLL_ATTEMPTS = 12,
  COUNTRY_POLL_INTERVAL_MS = 50,
  COUNTRY_OPEN_ATTEMPTS = 2,
  COUNTRY_SEARCH_RECOVERY_LIMIT = 2;
function readCountryDisplayValue(control) {
  return control.querySelector(".input-select-input-single-value")?.textContent?.trim() || ""
}
function stringifyForLog(value) {
  return JSON.stringify(value)
}
async function simulateTyping(input, text) {
  let prototype = Object.getPrototypeOf(input),
    nativeValueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set,
    setValue = (nextValue, previousValue) => {
      nativeValueSetter ? nativeValueSetter.call(input, nextValue) : input.value = nextValue;
      let valueTracker = input._valueTracker;
      valueTracker?.setValue?.(previousValue)
    };
  setValue("", input.value),
    input.dispatchEvent("function" == typeof InputEvent
      ? new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: null })
      : new Event("input", { bubbles: true }));
  let typedValue = "";
  for (let character of text) {
    input.dispatchEvent("function" == typeof KeyboardEvent
      ? new KeyboardEvent("keydown", { key: character, bubbles: true, cancelable: true })
      : new Event("keydown", { bubbles: true, cancelable: true })),
      "function" == typeof InputEvent
        && input.dispatchEvent(new InputEvent(
          "beforeinput",
          { data: character, inputType: "insertText", bubbles: true, cancelable: true }
        ));
    let updatedValue = `${typedValue}${character}`;
    setValue(updatedValue, typedValue),
      input.dispatchEvent("function" == typeof InputEvent
        ? new InputEvent("input", { data: character, inputType: "insertText", bubbles: true })
        : new Event("input", { bubbles: true })),
      input.dispatchEvent("function" == typeof KeyboardEvent
        ? new KeyboardEvent("keyup", { key: character, bubbles: true, cancelable: true })
        : new Event("keyup", { bubbles: true, cancelable: true })),
      typedValue = updatedValue,
      await (0, _delay.delay)(10)
  }
  input.dispatchEvent(new Event("change", { bubbles: true }))
}
function findExpandedListbox(control, input) {
  if ("true" !== control.getAttribute("aria-expanded")) return null;
  let listboxId = input.getAttribute("aria-controls")
    || input.getAttribute("aria-owns")
    || control.getAttribute("aria-controls")
    || control.getAttribute("aria-owns");
  if (listboxId) {
    let listbox = document.getElementById(listboxId);
    if (listbox) return listbox
  }
  let baseId = (control.id || input.id || "").replace(/\./g, "-").replace(/-select-wrapper$/, "");
  if (baseId) {
    let dropdownContainer = document.querySelector(`[id*="${baseId}"][id*="dropdown-list-container"]`);
    if (dropdownContainer) return dropdownContainer
  }
  return null
}
function getCountrySearchState(fallbackControl) {
  let control = findCountryControl() || fallbackControl,
    input = control.querySelector("input");
  return input && false !== input.isConnected ? { control: control, input: input, listbox: findExpandedListbox(control, input) } : null
}
async function openCountrySearch(fallbackControl, phase) {
  let reason = "missing_search_input";
  for (let attempt = 0; attempt < COUNTRY_OPEN_ATTEMPTS; attempt++) {
    let searchState = getCountrySearchState(fallbackControl);
    if (!searchState) {
      reason = "missing_search_input",
        await (0, _delay.delay)(COUNTRY_POLL_INTERVAL_MS);
      continue
    }
    if (searchState.listbox) return searchState;
    "true" !== searchState.control.getAttribute("aria-expanded")
      && await dispatchClickSequence(searchState.input, 50, 100);
    for (let pollIndex = 0; pollIndex < COUNTRY_SEARCH_POLL_ATTEMPTS; pollIndex++) {
      let polledState = getCountrySearchState(fallbackControl);
      if (polledState) {
        if (polledState.listbox) return polledState;
        if ("true" !== polledState.control.getAttribute("aria-expanded")) {
          reason = "not_expanded";
          break
        }
        reason = "missing_owned_listbox"
      } else reason = "missing_search_input";
      await (0, _delay.delay)(COUNTRY_POLL_INTERVAL_MS)
    }
  }
  return console.warn(`[Paylocity][Country] search unavailable phase=${phase} reason=${reason}`),
    null
}
function getCountryOptions(listbox) {
  let menuList = listbox.querySelector(".pcty-input-select__menu-list") || listbox,
    titledOptions = Array.from(menuList.querySelectorAll("div[title]"));
  return titledOptions.length > 0
    ? titledOptions
    : Array.from(menuList.querySelectorAll("li, [role='option'], .pcty-input-select__option"))
}
function getOptionLabel(option) {
  return option.getAttribute("title")?.trim() || option.textContent?.trim() || ""
}
function findUniqueMatchingOption(options, candidateValues) {
  let matches = options.filter(option => matchesAnyCandidate(getOptionLabel(option), candidateValues));
  return 1 === matches.length ? matches[0] : null
}
async function closeCountrySearch(fallbackControl) {
  let control = findCountryControl() || fallbackControl,
    input = control.querySelector("input");
  input
    && (await simulateTyping(input, ""),
      "true" === control.getAttribute("aria-expanded") && await dispatchClickSequence(input),
      input.blur())
}
async function selectCountryOption(control, candidateValues) {
  let currentValue = readCountryDisplayValue(control);
  if (matchesAnyCandidate(currentValue, candidateValues))
    return console.info(`[Paylocity][Country] already committed currentValue=${stringifyForLog(currentValue)} candidateValues=${stringifyForLog(candidateValues)}`),
      true;
  let input = control.querySelector("input");
  if (!input)
    return console.warn(`[Paylocity][Country] fill failed reason=missing_search_input currentValue=${stringifyForLog(currentValue)} candidateValues=${stringifyForLog(candidateValues)}`),
      false;
  let searchState = await openCountrySearch(control, "initial");
  if (!searchState)
    return console.warn(`[Paylocity][Country] fill failed reason=search_unavailable phase=initial currentValue=${stringifyForLog(currentValue)} candidateValues=${stringifyForLog(candidateValues)}`),
      false;
  (input = searchState.input).focus(),
    await simulateTyping(input, candidateValues[0]);
  let matchedOption = null,
    mountedOptionValues = [],
    recoveryAttempts = 0;
  for (let i = 0; i < COUNTRY_SEARCH_POLL_ATTEMPTS; i++) {
    let currentState = getCountrySearchState(control),
      isNotExpanded = !currentState || "true" !== currentState.control.getAttribute("aria-expanded"),
      isInputReplaced = !!(currentState && currentState.input !== input);
    if (isNotExpanded || isInputReplaced || false === input.isConnected) {
      if (recoveryAttempts >= COUNTRY_SEARCH_RECOVERY_LIMIT
        || (recoveryAttempts++,
          console.info(`[Paylocity][Country] search recovery attempt=${recoveryAttempts} reason=${isNotExpanded ? "not_expanded" : isInputReplaced ? "input_replaced" : "input_disconnected"}`),
          !(currentState = await openCountrySearch(control, "recovery"))))
        break;
      (input = currentState.input).focus(),
        await simulateTyping(input, candidateValues[0])
    }
    let listbox = currentState?.listbox;
    if (listbox) {
      let options = getCountryOptions(listbox);
      if (mountedOptionValues = options.map(getOptionLabel).filter(Boolean).slice(0, 20),
        matchedOption = findUniqueMatchingOption(options, candidateValues)) break
    }
    await (0, _delay.delay)(COUNTRY_POLL_INTERVAL_MS)
  }
  if (!matchedOption)
    return console.warn(`[Paylocity][Country] fill failed reason=no_unique_exact_option searchTerm=${stringifyForLog(candidateValues[0])} candidateValues=${stringifyForLog(candidateValues)} mountedOptionValues=${stringifyForLog(mountedOptionValues)}`),
      await closeCountrySearch(control),
      false;
  matchedOption.scrollIntoView({ block: "center" }),
    await dispatchClickSequence(matchedOption);
  let settledControl = findCountryControl() || control;
  settledControl.querySelector("input")?.blur();
  for (let attempt = 0; attempt < COUNTRY_COMMIT_POLL_ATTEMPTS; attempt++) {
    let liveControl = findCountryControl() || control;
    if (matchesAnyCandidate(readCountryDisplayValue(liveControl), candidateValues))
      return console.info(`[Paylocity][Country] committed committedValue=${stringifyForLog(readCountryDisplayValue(liveControl))} candidateValues=${stringifyForLog(candidateValues)}`),
        true;
    await (0, _delay.delay)(COUNTRY_POLL_INTERVAL_MS)
  }
  return console.warn(`[Paylocity][Country] fill failed reason=commit_readback_mismatch committedValue=${stringifyForLog(readCountryDisplayValue(findCountryControl() || control))} candidateValues=${stringifyForLog(candidateValues)}`),
    await closeCountrySearch(control),
    false
}
async function waitForCountryCleared(control) {
  for (let attempt = 0; attempt < COUNTRY_COMMIT_POLL_ATTEMPTS; attempt++) {
    let liveControl = findCountryControl() || control;
    if (!readCountryDisplayValue(liveControl)) return true;
    await (0, _delay.delay)(COUNTRY_POLL_INTERVAL_MS)
  }
  return false
}
async function restoreCountryValue(control, previousValue) {
  if (previousValue) return await selectCountryOption(control, [previousValue]);
  await closeCountrySearch(control);
  let liveControl = findCountryControl() || control;
  if (!readCountryDisplayValue(liveControl)) return true;
  let clearButton = liveControl.querySelector(".css-b40bim")
    || liveControl.querySelector("[aria-label='delete']")?.closest("[tabindex]");
  return !!clearButton && (await dispatchClickSequence(clearButton),
    await waitForCountryCleared(liveControl))
}
async function fillCountryWithRollback(control, candidateValues) {
  let previousValue = readCountryDisplayValue(control);
  if (await selectCountryOption(control, candidateValues)) return true;
  let liveControl = findCountryControl() || control,
    currentValue = readCountryDisplayValue(liveControl),
    isUnchanged = previousValue ? matchesAnyCandidate(currentValue, [previousValue]) : !currentValue;
  if (isUnchanged) return await closeCountrySearch(liveControl), false;
  let isRestored = await restoreCountryValue(liveControl, previousValue);
  return isRestored || console.warn("[Paylocity][Country] rollback failed", { reason: "not_restored" }),
    await closeCountrySearch(liveControl),
    false
}
async function fillCountry(country) {
  let candidateValues = getCountryCandidateValues((0, _autofillCountry.resolveAutofillCountry)(country));
  if (0 === candidateValues.length)
    return console.warn("[Paylocity][Country] fill skipped reason=empty_source_country"),
      false;
  let countryControl = findCountryControl();
  return countryControl
    ? (console.info(`[Paylocity][Country] fill start sourceCountry=${stringifyForLog(normalizePaylocityCountry(country))} candidateValues=${stringifyForLog(candidateValues)} currentValue=${stringifyForLog(readCountryDisplayValue(countryControl))}`),
      await fillCountryWithRollback(countryControl, candidateValues))
    : (console.warn(`[Paylocity][Country] fill failed reason=missing_country_control sourceCountry=${stringifyForLog(normalizePaylocityCountry(country))} candidateValues=${stringifyForLog(candidateValues)}`),
      false)
}
function normalizeOptionText(text) {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function matchesAnyCandidate(value, candidates) {
  let normalizedValue = normalizeOptionText(value);
  return "" !== normalizedValue && candidates.some(candidate => normalizeOptionText(candidate) === normalizedValue)
}
function readSelectCommittedValue(control) {
  let displayValue = Array
    .from(control.querySelectorAll(".input-select-input-single-value, .rw-input"))
    .map(element => element.textContent?.trim() || "")
    .find(Boolean);
  if (displayValue) return { source: "display", value: displayValue };
  let inputValue = control.querySelector("input")?.value?.trim();
  if (inputValue) return { source: "input", value: inputValue };
  let tagValue = Array
    .from(control.querySelectorAll("button[aria-label]"))
    .map(button => button.getAttribute("aria-label")?.trim() || "")
    .map(ariaLabel => ariaLabel.match(/^(.+?)\s+Dismiss$/i)?.[1]?.trim() || "")
    .find(Boolean);
  return tagValue ? { source: "tag", value: tagValue } : { source: "none", value: "" }
}
async function fillPaylocitySmsConsentDefault(dropdown, defaultValue) {
  let isFillable = () => {
      let displayInput = dropdown.querySelector(".rw-input"),
        displayText = displayInput?.textContent?.trim();
      return dropdown.isConnected
        && dropdown.getClientRects().length > 0
        && !dropdown.closest('[hidden], [inert], [aria-disabled="true"], fieldset:disabled')
        && "true" !== dropdown.getAttribute("aria-readonly")
        && "true" !== dropdown.getAttribute("aria-busy")
        && !!displayInput
        && ("" === displayText || "--" === displayText)
    },
    isExpanded = () => "true" === dropdown.getAttribute("aria-expanded");
  if (!isFillable() || "false" !== dropdown.getAttribute("aria-expanded")) return;
  let findTargetOption = () => {
    if (!isFillable() || !isExpanded()) return null;
    let listbox = getOwnedListbox(dropdown);
    if (!listbox) return null;
    let matchingOptions = getListboxOptions(listbox)
      .filter(option => !option.closest('[aria-disabled="true"], [disabled], [hidden], [inert]')
        && matchesAnyCandidate(getOptionLabel(option), [defaultValue]));
    return 1 === matchingOptions.length ? matchingOptions[0] : null
  };
  try {
    dropdown.click(),
      await (0, _observer.waitForCondition)(
        () => !isFillable() || !!findTargetOption(),
        { timeout: 500, observeTarget: dropdown.ownerDocument.body }
      ),
      (0, _cancellation.checkpoint)();
    let targetOption = findTargetOption();
    if (!targetOption) return;
    targetOption.click(),
      await (0, _observer.waitForCondition)(
        () => !isFillable() || !isExpanded(),
        { timeout: 500, observeTarget: dropdown }
      )
  } finally {
    isFillable() && isExpanded() && dropdown.click()
  }
}
async function fillListboxSelectButtonField(control, values, useExactMatch = false) {
  if (!control || !Array.isArray(values) || 1 !== values.length || !String(values[0] ?? "").trim()) return false;
  let initialReadback = readSelectCommittedValue(control),
    currentValue = initialReadback.value,
    isPlaceholder = /^(select|choose|please select|--)/i.test(currentValue) || "" === currentValue;
  if (console.info("[Paylocity][Select] committed readback", {
    controlId: control.id || "unknown",
    stage: "before_fill",
    source: initialReadback.source,
    hasCommittedValue: !!currentValue,
    isPlaceholder: isPlaceholder
  }),
    !isPlaceholder && values.length > 0) {
    let firstValue = String(values[0]).trim();
    if (useExactMatch ? matchesAnyCandidate(currentValue, values) : (0, _answer.isMatched)(currentValue, firstValue)) return true
  }
  let input = control.querySelector("input") || null,
    trigger = input || control;
  await dispatchClickSequence(trigger, 50, 300);
  let listbox = null,
    listboxId = control.getAttribute("aria-controls");
  if (listboxId && (listbox = document.getElementById(listboxId)),
    !listbox) {
    let ownedId = control.getAttribute("aria-owns") || trigger.getAttribute("aria-owns");
    ownedId && (listbox = document.getElementById(ownedId))
  }
  if (!listbox) {
    let controlId = control.id || trigger.id || "";
    if (controlId) {
      let baseId = controlId.replace(/\./g, "-").replace(/-select-wrapper$/, ""),
        containerSelector = `[id*="${baseId}"][id*="dropdown-list-container"]`,
        dropdownContainer = document.querySelector(containerSelector);
      dropdownContainer && null !== dropdownContainer.offsetParent && (listbox = dropdownContainer)
    }
  }
  if (!listbox) {
    let popupContainers = document.querySelectorAll(".rw-popup-container");
    popupContainers.length > 0 && (listbox = popupContainers[popupContainers.length - 1])
  }
  if (!listbox) return await dispatchClickSequence(trigger), false;
  let menuList = listbox.querySelector(".pcty-input-select__menu-list") || listbox,
    options = [],
    titledOptions = menuList.querySelectorAll("div[title]");
  if (titledOptions.length > 0) options = Array.from(titledOptions);
  else {
    let ownedListId = control.getAttribute("aria-owns");
    if (ownedListId) {
      let ownedList = document.getElementById(ownedListId);
      ownedList && (options = Array.from(ownedList.querySelectorAll("li")))
    }
    0 === options.length && (options = Array.from(menuList.querySelectorAll("ul li, div[role='option']")))
  }
  let optionLabels = options.map(option => option.getAttribute("title")?.trim() || option.textContent?.trim() || ""),
    matchedIndex = -1;
  if (values.length > 0)
    for (let candidateValue of values) {
      let matchingIndices = optionLabels.flatMap((label, index) => {
        let optionElement = options[index],
          isDisabled = optionElement.hasAttribute("disabled")
            || "true" === optionElement.getAttribute("aria-disabled")
            || !!optionElement.closest('[aria-disabled="true"], [hidden]');
        return isDisabled
          ? []
          : (useExactMatch ? matchesAnyCandidate(label, [candidateValue]) : (0, _answer.isMatched)(label, candidateValue))
            ? [index]
            : []
      });
      if (-1 !== (matchedIndex = 1 === matchingIndices.length ? matchingIndices[0] : -1)) break
    }
  if (-1 === matchedIndex) return await dispatchClickSequence(trigger), false;
  {
    let selectedOption = options[matchedIndex];
    selectedOption.scrollIntoView({ block: "center" }),
      await (0, _delay.delay)(50),
      await dispatchClickSequence(selectedOption),
      await (0, _delay.delay)(100);
    let finalReadback = readSelectCommittedValue(control),
      committedValue = finalReadback.value,
      isCommitted = !!(committedValue
        && (useExactMatch
          ? matchesAnyCandidate(committedValue, values)
          : values.some(expectedValue => (0, _answer.isMatched)(committedValue, expectedValue))));
    return console.info("[Paylocity][Select] committed readback", {
      controlId: control.id || "unknown",
      stage: "after_selection",
      source: finalReadback.source,
      hasCommittedValue: !!committedValue,
      committed: isCommitted
    }),
      isCommitted
  }
}
async function fillPaylocityEducationDegreeObtained(section, values) {
  if (!section) return false;
  let dropdownTrigger = await waitForSelector(section, 'div[data-for*="Obtained"]');
  if (!dropdownTrigger) return false;
  dropdownTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(100);
  let degreeList = await waitForSelector(section, 'ul[id*="educationHistory.degreeId"]');
  if (!degreeList) return false;
  let options = Array.from(degreeList.querySelectorAll("li"));
  if (0 === options.length) return false;
  let candidateValues = (values ?? []).map(value => String(value).trim()).filter(Boolean),
    matchedOption = null;
  for (let candidate of candidateValues) {
    let matchIndex = options.findIndex(option => (0, _answer.isMatched)(option.textContent?.trim() || "", candidate));
    if (-1 !== matchIndex) {
      matchedOption = options[matchIndex];
      break
    }
  }
  return !!matchedOption && (matchedOption.click(), await (0, _delay.delay)(100), true)
}
async function fillPaylocityEducationGraduationDate(section, dateValue) {
  if (!section) return false;
  let dateInput = await waitForSelector(section, 'input[id*="txt-educationHistory-graduationDate"]');
  return !!dateInput && await fillPaylocityDateField(dateInput, dateValue)
}
async function fillSearchBoxInputField(input, values, allowMultiple = false) {
  if (!input || !values || 0 === values.length) return;
  let candidateValues = values.map(value => String(value).trim()).filter(Boolean);
  for (let candidate of candidateValues) {
    input.focus(),
      await (0, _delay.delay)(50),
      input.value = candidate,
      (0, _dom.triggerEvents)(input, ["input", "change"]),
      await (0, _delay.delay)(100);
    let popup = document.querySelector('.rw-popup-container, [role="listbox"]');
    if (popup) {
      let options = Array.from(popup.querySelectorAll('li, [role="option"]')),
        matchedOption = options.find(option => (0, _answer.isMatched)(option.textContent?.trim() || "", candidate));
      matchedOption
        ? await dispatchClickSequence(matchedOption)
        : (input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true })),
          await (0, _delay.delay)(100))
    }
    if (!allowMultiple) break
  }
  input.blur(), await (0, _delay.delay)(100)
}
async function fillListboxButtonField(button, values) {
  if (!button || !values || 0 === values.length) return;
  button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(200);
  let listbox = document.querySelector('[role="listbox"]');
  if (!listbox) return;
  let options = Array.from(listbox.querySelectorAll('[role="option"]')),
    isSelected = false;
  for (let value of values) {
    let matchedOption = options.find(option => (0, _answer.isMatched)(option.textContent?.trim() || "", value));
    if (matchedOption) {
      await dispatchClickSequence(matchedOption), isSelected = true;
      break
    }
  }
  await dispatchClickSequence(button)
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = findResumeFileInput();
  if (!fileInput) return;
  let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  dataTransfer
    && (await (0, _dom.uploadFiles)(
      fileInput,
      dataTransfer,
      updateFieldRequiredStatus,
      updateFilledProgress
    ),
      await (0, _delay.delay)(500))
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterSlot = getCoverLetterElements();
  if (!coverLetterSlot.input || !coverLetterSlot.triggerButton) return false;
  let isCleared = await clearUploadedCoverLetter();
  if (!isCleared) return false;
  await (0, _dom.uploadFiles)(
    coverLetterSlot.input,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Cover Letter"
  );
  let expectedFileName = `${coverLetter.coverLetterName}.pdf`.toLowerCase();
  return await (0, _observer.waitForCondition)(
    () => {
      let currentSlot = getCoverLetterElements(),
        uploadedName = currentSlot.uploadedFileName?.textContent?.trim().toLowerCase() || "";
      return uploadedName.includes(expectedFileName) || !!uploadedName && !!currentSlot.removeButton
    },
    {
      timeout: 5e3,
      interval: 100,
      observeTarget: coverLetterSlot.section || document.body
    }
  )
}
let SKILL_COMMIT_ATTEMPTS = 2,
  SKILL_READBACK_POLL_ATTEMPTS = 8,
  SKILL_READBACK_POLL_INTERVAL_MS = 50;
function normalizeSkill(value) {
  return`${value ?? ""}`.trim().toLowerCase()
}
function getSkillsInput() {
  return document.getElementById("info.skills")
}
function getSkillsTagsContainer(input) {
  return input.closest(".react-tagsinput")
}
function readSkillTags(container) {
  return Array
    .from(container.querySelectorAll(".react-tagsinput-tag"))
    .map(tag => {
      let removeText = tag.querySelector(".react-tagsinput-remove")?.textContent || "",
        tagText = tag.textContent || "";
      return removeText && tagText.endsWith(removeText) ? tagText.slice(0, -removeText.length).trim() : tagText.trim()
    })
    .filter(Boolean)
}
function setNativeInputValue(input, value) {
  let inputPrototype = input.ownerDocument?.defaultView?.HTMLInputElement?.prototype
      || ("undefined" != typeof HTMLInputElement ? HTMLInputElement.prototype : undefined),
    nativeValueSetter = inputPrototype ? Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set : undefined,
    previousValue = input.value;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value;
  let valueTracker = input._valueTracker;
  valueTracker?.setValue?.(previousValue)
}
function enterSkillTag(input, skill) {
  input.focus(),
    input.dispatchEvent(new Event("focusin", { bubbles: true, composed: true })),
    setNativeInputValue(input, skill),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  let enterKeyInit = {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true,
    composed: true
  };
  for (let eventType of ["keydown", "keypress", "keyup"])
    input.dispatchEvent("function" == typeof KeyboardEvent
      ? new KeyboardEvent(eventType, enterKeyInit)
      : new Event(eventType, { bubbles: true, cancelable: true }))
}
async function waitForSkillCommitted(skill) {
  let normalizedSkill = normalizeSkill(skill);
  for (let attempt = 0; attempt < SKILL_READBACK_POLL_ATTEMPTS; attempt += 1) {
    let input = getSkillsInput(),
      container = input ? getSkillsTagsContainer(input) : null;
    if (container && readSkillTags(container).some(tag => normalizeSkill(tag) === normalizedSkill)) return true;
    await (0, _delay.delay)(SKILL_READBACK_POLL_INTERVAL_MS)
  }
  return false
}
async function fillSkills(skills) {
  let uniqueSkills = Array.from(new Map((skills ?? [])
        .flatMap(skillEntry => `${skillEntry ?? ""}`.split(","))
        .map(part => part.trim())
        .filter(Boolean)
        .map(skill => [normalizeSkill(skill), skill]))
      .values()),
    input = getSkillsInput(),
    container = input ? getSkillsTagsContainer(input) : null;
  if (!input || !container)
    return console.warn("[Paylocity][Skills] fill failed", {
      reason: input ? "container_not_found" : "input_not_found",
      requestedCount: uniqueSkills.length
    }),
      false;
  if (0 === uniqueSkills.length)
    return console.info("[Paylocity][Skills] fill skipped", { reason: "empty_skill_list" }),
      false;
  console.info("[Paylocity][Skills] fill start", {
    requestedCount: uniqueSkills.length,
    existingCount: readSkillTags(container).length
  });
  let committedCount = 0;
  for (let[itemIndex, skillName]of uniqueSkills.entries()) {
    let liveInput = getSkillsInput(),
      liveContainer = liveInput ? getSkillsTagsContainer(liveInput) : null,
      alreadyPresent = !!liveContainer && readSkillTags(liveContainer).some(tag => normalizeSkill(tag) === normalizeSkill(skillName));
    if (alreadyPresent) {
      committedCount += 1;
      continue
    }
    let isCommitted = false;
    for (let attempt = 1; attempt <= SKILL_COMMIT_ATTEMPTS; attempt += 1) {
      let attemptInput = getSkillsInput(),
        attemptContainer = attemptInput ? getSkillsTagsContainer(attemptInput) : null;
      if (!attemptInput || !attemptContainer) {
        console.warn("[Paylocity][Skills] item failed", {
          reason: attemptInput ? "container_replaced" : "input_replaced",
          itemIndex: itemIndex,
          requestedCount: uniqueSkills.length,
          attempt: attempt
        });
        break
      }
      if (attemptContainer.click(),
        enterSkillTag(attemptInput, skillName),
        isCommitted = await waitForSkillCommitted(skillName)) {
        committedCount += 1;
        break
      }
      setNativeInputValue(attemptInput, ""),
        attemptInput.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
        console.warn(
          "[Paylocity][Skills] commit readback failed",
          { itemIndex: itemIndex, requestedCount: uniqueSkills.length, attempt: attempt }
        )
    }
  }
  let isComplete = committedCount === uniqueSkills.length;
  return console.info("[Paylocity][Skills] fill complete", {
    requestedCount: uniqueSkills.length,
    committedCount: committedCount,
    missingCount: uniqueSkills.length - committedCount,
    complete: isComplete
  }),
    isComplete
}
async function preclickAddButtons() {
  let addWorkHistoryButton = (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddWorkHistory')]"),
    workHistorySection = addWorkHistoryButton?.closest(".section-wrapper"),
    addEducationButton = (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddEducation')]"),
    educationSection = addEducationButton?.closest(".section-wrapper");
  if (workHistorySection) {
    await deleteAllWorkHistorySections(),
      await (0, _delay.delay)(100);
    let workHistoryCount = countWorkHistorySections();
    0 === workHistoryCount
      ? (await addWorkHistorySection(),
        await (0, _delay.delay)(150),
        workHistoryCount = countWorkHistorySections(),
        await (0, _observer.waitForCondition)(isLoadingCleared, { timeout: 500, observeTarget: document.body }))
      : console.warn(`Failed to delete all employment sections, remaining: ${workHistoryCount}`)
  }
  if (educationSection) {
    let profileEducationCount = _profile.useProfileStore.getState().userProfile?.profile?.education?.length || 0;
    await deleteAllEducationSections(),
      await (0, _delay.delay)(100);
    let educationCount = countEducationSections();
    0 === educationCount && profileEducationCount > 0
      ? (await addEducationSection(),
        await (0, _delay.delay)(150),
        educationCount = countEducationSections(),
        await (0, _observer.waitForCondition)(isLoadingCleared, { timeout: 500, observeTarget: document.body }))
      : educationCount > profileEducationCount
        && console.warn(`Failed to delete all education sections, remaining: ${educationCount}`)
  }
}
async function deleteAllWorkHistorySections() {
  await deleteSectionsUntilEmpty(countWorkHistorySections, findDeleteWorkHistoryButton)
}
function findDeleteWorkHistoryButton() {
  return (0, _xpath.getFirstOrderedNodeSafe)("//button[contains(@data-automation-id, 'btn-delete-workhistory') or contains(@data-automationid, 'btn-delete-workhistory') or contains(normalize-space(.), 'Delete This Work History') or contains(normalize-space(.), 'Delete This Employment History')]")
}
async function deleteAllEducationSections() {
  await deleteSectionsUntilEmpty(countEducationSections, findDeleteEducationButton)
}
async function deleteSectionsUntilEmpty(getCount, findDeleteButton) {
  let currentCount = getCount(), deleteButton = findDeleteButton();
  for (; deleteButton && currentCount > 0;) {
    deleteButton.click(),
      await (0, _observer.waitForCondition)(
        () => getCount() < currentCount,
        { timeout: 1e3, observeTarget: document.body }
      );
    let nextCount = getCount();
    if (nextCount >= currentCount) break;
    currentCount = nextCount, deleteButton = findDeleteButton()
  }
}
function findDeleteEducationButton() {
  return (0, _xpath.getFirstOrderedNodeSafe)("//button[contains(@data-automation-id, 'btn-delete-educationhistory') or contains(normalize-space(.), 'Delete This Education History')]")
}
async function addWorkHistorySection() {
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddWorkHistory')]");
  addButton && (addButton.click(), await (0, _delay.delay)(200))
}
async function addEducationSection() {
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@class, 'section-wrapper')]//button[contains(@data-automation-id, 'AddEducation')]");
  addButton && (addButton.click(), await (0, _delay.delay)(200))
}
function countWorkHistorySections() {
  return (0, _xpath.getOrderedNodesSafe)("//div[contains(@class, 'work-history-group')]").length
}
function countEducationSections() {
  return (0, _xpath.getOrderedNodesSafe)("//div[contains(@class, 'education-history-group')]").length
}
async function expandFormFromProfile(options = {}) {
  let{ expandEducation: expandEducation = true, expandEmployment: expandEmployment = true } = options,
    profile = _profile.useProfileStore.getState().userProfile?.profile;
  profile
    && (await expandSectionsToTarget({
      getCurrentCount: countEducationSections,
      getTargetCount: () => profile.education?.length || 0,
      addSection: addEducationSection,
      enabled: expandEducation,
      settleDelay: 150,
      waitTimeout: 500
    }),
      await expandSectionsToTarget({
        getCurrentCount: countWorkHistorySections,
        getTargetCount: () => profile.workExperience?.length || 0,
        addSection: addWorkHistorySection,
        enabled: expandEmployment,
        settleDelay: 150,
        waitTimeout: 500
      }))
}
async function expandForm(profile) {
  await expandSectionsToTarget({
    getCurrentCount: countEducationSections,
    getTargetCount: () => profile.education?.length || 0,
    addSection: addEducationSection,
    settleDelay: 200,
    waitTimeout: 1500
  }),
    await expandSectionsToTarget({
      getCurrentCount: countWorkHistorySections,
      getTargetCount: () => profile.workExperience?.length || 0,
      addSection: addWorkHistorySection,
      settleDelay: 200,
      waitTimeout: 1500
    })
}
async function expandSectionsToTarget({
  getCurrentCount: getCurrentCount,
  getTargetCount: getTargetCount,
  addSection: addSection,
  enabled: enabled = true,
  settleDelay: settleDelay,
  waitTimeout: waitTimeout
}) {
  if (!enabled) return;
  let targetCount = getTargetCount(),
    currentCount = getCurrentCount();
  for (; currentCount < targetCount;) {
    await addSection(),
      await (0, _delay.delay)(settleDelay),
      await (0, _observer.waitForCondition)(
        isLoadingCleared,
        { timeout: waitTimeout, observeTarget: document.body }
      ),
      await (0, _delay.delay)(100);
    let nextCount = getCurrentCount();
    if (nextCount === currentCount) break;
    currentCount = nextCount
  }
}
async function blurPage() {
  let mainElement = document.querySelector("main") || document.body;
  mainElement.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(100)
}
async function typeCharacters(input, text, initialValue = "") {
  let typedValue = initialValue;
  for (let i = 0; i < text.length; i++) {
    let character = text[i], keyCode = character.charCodeAt(0);
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: character,
      keyCode: keyCode,
      code: `Digit${character}`,
      bubbles: true,
      cancelable: true
    })),
      typedValue += character,
      input.value = typedValue,
      input.dispatchEvent(new KeyboardEvent("keyup", {
        key: character,
        keyCode: keyCode,
        code: `Digit${character}`,
        bubbles: true,
        cancelable: true
      })),
      await (0, _delay.delay)(200)
  }
}
async function fillAvailableToStartField(input, dateValue) {
  if (!input) return;
  let date = (0, _dayjsDefault.default)(dateValue);
  if (!date.isValid()) return;
  let formattedDate = date.format("YYYY-MM-DD");
  input.click(),
    await (0, _delay.delay)(200),
    input.focus(),
    await (0, _delay.delay)(200),
    input.value = "",
    input.select(),
    await (0, _delay.delay)(200),
    await typeCharacters(input, formattedDate, ""),
    (0, _dom.triggerEvents)(input, ["change"]),
    await (0, _delay.delay)(200),
    input.blur(),
    await (0, _delay.delay)(200),
    await blurPage()
}
async function fillPaylocityDateField(input, dateValue) {
  if (input instanceof HTMLInputElement) {
    let dateFormat = (0, _date.inferPaylocityDateFormat)(input);
    if (!dateFormat)
      return console.warn("[Paylocity][Date] fill skipped: unsupported format", {
        controlId: input.id,
        controlType: input.getAttribute("type") || input.type || null,
        placeholder: input.getAttribute("placeholder") || input.placeholder || null
      }),
        false;
    let formattedValue = (0, _date.formatPaylocityDateValue)(dateValue, dateFormat);
    if (!formattedValue)
      return console.warn("[Paylocity][Date] fill skipped: invalid source date", {
        controlId: input.id,
        dateFormat: dateFormat,
        source: (0, _date.summarizePaylocityDateValue)(dateValue)
      }),
        false;
    console.info("[Paylocity][Date] fill start", {
      controlId: input.id,
      controlType: input.getAttribute("type") || input.type || null,
      placeholder: input.getAttribute("placeholder") || input.placeholder || null,
      dateFormat: dateFormat,
      source: (0, _date.summarizePaylocityDateValue)(dateValue),
      target: (0, _date.summarizePaylocityDateValue)(formattedValue)
    }),
      await (0, _input.fillDefaultInputField)(input, formattedValue),
      await (0, _delay.delay)(50);
    let readbackValue = input.value?.trim() || "",
      isCommitted = readbackValue === formattedValue
        && false !== input.isConnected
        && !input.matches(":disabled")
        && !input.readOnly
        && "true" !== input.getAttribute("aria-invalid")
        && input.checkValidity();
    return console.info("[Paylocity][Date] fill readback", {
      controlId: input.id,
      dateFormat: dateFormat,
      committed: isCommitted,
      value: (0, _date.summarizePaylocityDateValue)(readbackValue)
    }),
      isCommitted
  }
  return console.warn("[Paylocity][Date] fill skipped: target is not an input"),
    false
}
function isLoadingCleared() {
  let loadingIndicators = document.querySelectorAll('[data-automation-id*="loading"], .loading, .spinner, [aria-busy="true"]');
  return 0 === loadingIndicators.length
}
async function waitPageClean() {
  await (0, _observer.waitForCondition)(isLoadingCleared, { timeout: 3e3, observeTarget: document.body }),
    await (0, _delay.delay)(200)
}
function submitHandler(autofillSnapshot, rules = [], answer) {
  let submitSnapshot = (0, _rules.getFormSnapshot)(rules),
    falconData = (0,
      _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(answer),
    { education: submitEducation, employment: submitEmployment, ...submitRest } = submitSnapshot,
    { education: autofillEducation, employment: autofillEmployment, ...autofillRest } = autofillSnapshot;
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillRest,
    submitSnapshot: submitRest,
    additionalAutofillData: { education: autofillEducation, employment: autofillEmployment },
    additionalSubmitData: { education: submitEducation, employment: submitEmployment },
    ...falconData ? { extraData: { falcon: falconData } } : {},
    source: "paylocity"
  })
}
