// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveLiveGooglePhoneCountryCodeTrigger",
    () => resolveLiveGooglePhoneCountryCodeTrigger
  ),
  parcelHelpers.export(
    exports,
    "hasSelectedGooglePhoneCountryCode",
    () => hasSelectedGooglePhoneCountryCode
  ),
  parcelHelpers.export(exports, "collapseOpenComboboxes", () => collapseOpenComboboxes),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillGoogleCountryOption", () => fillGoogleCountryOption),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "addHigherEducationDegreeSection",
    () => addHigherEducationDegreeSection
  ),
  parcelHelpers.export(exports, "getDefaultEmailFromPage", () => getDefaultEmailFromPage),
  parcelHelpers.export(
    exports,
    "removeExcessAdditionalEmailSlots",
    () => removeExcessAdditionalEmailSlots
  ),
  parcelHelpers.export(
    exports,
    "removeExcessAdditionalPhoneSlots",
    () => removeExcessAdditionalPhoneSlots
  ),
  parcelHelpers.export(exports, "ensureAdditionalEmailSlots", () => ensureAdditionalEmailSlots),
  parcelHelpers.export(
    exports,
    "waitForAdditionalEmailInputsReady",
    () => waitForAdditionalEmailInputsReady
  ),
  parcelHelpers.export(
    exports,
    "retryFillAdditionalEmailsIfNeeded",
    () => retryFillAdditionalEmailsIfNeeded
  ),
  parcelHelpers.export(exports, "ensureAdditionalPhoneSlots", () => ensureAdditionalPhoneSlots),
  parcelHelpers.export(
    exports,
    "resetFormBaselineBeforeFetch",
    () => resetFormBaselineBeforeFetch
  ),
  parcelHelpers.export(
    exports,
    "ensureWorkExperienceJobSlots",
    () => ensureWorkExperienceJobSlots
  ),
  parcelHelpers.export(
    exports,
    "removeExcessWorkExperienceSlots",
    () => removeExcessWorkExperienceSlots
  ),
  parcelHelpers.export(exports, "syncWorkExperienceSlots", () => syncWorkExperienceSlots),
  parcelHelpers.export(exports, "syncContactAdditionalSlots", () => syncContactAdditionalSlots),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "clickSubmitButton", () => clickSubmitButton),
  parcelHelpers.export(exports, "fillFormsRadioGroup", () => fillFormsRadioGroup),
  parcelHelpers.export(exports, "fillFormsCheckbox", () => fillFormsCheckbox),
  parcelHelpers.export(exports, "fillFormsSelect", () => fillFormsSelect),
  parcelHelpers.export(exports, "uploadFormsResume", () => uploadFormsResume),
  parcelHelpers.export(exports, "sendAdvanceTrackingEvent", () => sendAdvanceTrackingEvent),
  parcelHelpers.export(exports, "sendFormsAdvanceSnapshot", () => sendFormsAdvanceSnapshot);
var _choiceMatch = require("~contents/methods/choice-match"),
  _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _rules = require("./rules"),
  _answer2 = require("./answer"),
  _url = require("~store/url");
let MATERIAL_INPUT_JSNAME = "YPqjbf",
  MATERIAL_INPUT_CLASS = "VfPpkd-fmcmS-wGMbrd",
  TEXT_FIELD_WRAPPER_SELECTOR = '[jsname="vhZMvf"], .Ufn6O',
  STATE_SELECT_RENDER_DELAY_MS = 300;
function isElementVisible(element) {
  if (!element?.isConnected) return false;
  let computedStyle = window.getComputedStyle(element);
  if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function normalizeText(text) {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim()
}
function getComboboxLabel(combobox) {
  let selectWrapper = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
  return normalizeText((combobox.getAttribute("aria-label") ?? "").trim()
    || (selectWrapper?.querySelector('[jsname="V67aGc"]')?.textContent ?? ""))
}
function getComboboxSelectedText(combobox) {
  return (combobox.querySelector('[jsname="Fb0Bif"]')?.textContent ?? "").trim()
    || (combobox.closest('[jsname="wSASue"]')?.querySelector('[jsname="Fb0Bif"]')?.textContent ?? "").trim()
}
function isCountryCallingCodeLabel(label) {
  return "country calling code" === normalizeText(label)
}
function getPhoneCountryCodeTextForInput(phoneInput) {
  let countryCodeTriggers = Array.from(phoneInput.ownerDocument.querySelectorAll('[role="combobox"]'))
    .filter(combobox => isElementVisible(combobox)
      && (0, _rules.isGooglePhoneCountryCodeControl)(combobox, getComboboxLabel(combobox))
      && _rules.getGooglePhoneCountryCodeScope(combobox)?.contains(phoneInput));
  return 1 === countryCodeTriggers.length ? normalizeText(getComboboxSelectedText(countryCodeTriggers[0])) : ""
}
function extractDialCodePrefix(phoneValue) {
  return phoneValue.trim().match(/^(\+\d{1,4})\s*/)?.[1] ?? ""
}
function findRemountedPhoneInput(staleInput) {
  let candidateInputs = Array.from(document.querySelectorAll('input[aria-label="Phone number"]'))
    .filter(input => input !== staleInput && input.isConnected && !input.disabled && isElementVisible(input));
  return 1 === candidateInputs.length ? candidateInputs[0] : null
}
async function waitForRemountedPhoneInput(originalInput, dialCodePrefix, expectedCountryCodeText) {
  if (!dialCodePrefix || "boolean" != typeof originalInput.isConnected) return null;
  let startTime = Date.now(), timeoutMs = 6500;
  for (; Date.now() - startTime < timeoutMs;) {
    if (originalInput.isConnected) {
      await (0, _delay.delay)(80);
      continue
    }
    let remountedInput = findRemountedPhoneInput(originalInput);
    if (!remountedInput) {
      await (0, _delay.delay)(80);
      continue
    }
    let currentDialCode = extractDialCodePrefix(remountedInput.value ?? ""),
      isCountryCodeMatched = !expectedCountryCodeText || getPhoneCountryCodeTextForInput(remountedInput) === expectedCountryCodeText;
    return currentDialCode === dialCodePrefix && isCountryCodeMatched ? remountedInput : null
  }
  return null
}
function resolveLiveGooglePhoneCountryCodeTrigger(trigger) {
  let isLiveCountryCodeTrigger = candidate => candidate.isConnected
    && isElementVisible(candidate)
    && (0, _rules.isGooglePhoneCountryCodeControl)(candidate, getComboboxLabel(candidate));
  if (isLiveCountryCodeTrigger(trigger)) return trigger;
  let liveTriggers = Array.from(document.querySelectorAll('[role="combobox"]')).filter(isLiveCountryCodeTrigger);
  return 1 === liveTriggers.length ? liveTriggers[0] : null
}
function hasSelectedGooglePhoneCountryCode(trigger, phoneInput, expectedText) {
  let liveTrigger = resolveLiveGooglePhoneCountryCodeTrigger(trigger);
  if (!liveTrigger || !phoneInput.isConnected) return false;
  let isPhoneInputInScope = _rules.getGooglePhoneCountryCodeScope(liveTrigger)?.contains(phoneInput);
  return !!isPhoneInputInScope && normalizeText(getComboboxSelectedText(liveTrigger)) === normalizeText(expectedText)
}
function findStateSelectNearInput(input) {
  let scopes = [
    input.closest("li.SQdjAf"),
    input.closest('div[jsname="rT1Nze"]'),
    input.closest(".rbgmcb"),
    input.closest('[jsname="wSASue"]'),
    input.parentElement
  ];
  for (let scope of scopes) {
    if (!scope) continue;
    let comboboxes = Array.from(scope.querySelectorAll('[role="combobox"]'));
    for (let combobox of comboboxes) {
      if (!isElementVisible(combobox)) continue;
      let comboboxLabel = getComboboxLabel(combobox);
      if ("state / province" === comboboxLabel || "state" === comboboxLabel) return combobox
    }
  }
  return null
}
function findStateSelectInScope(scope) {
  return scope
    ? Array.from(scope.querySelectorAll('[role="combobox"]'))
        .find(combobox => {
          if (!isElementVisible(combobox)) return false;
          let comboboxLabel = getComboboxLabel(combobox);
          return "state / province" === comboboxLabel || "state" === comboboxLabel
        })
      ?? null
    : null
}
async function waitForStateSelectNearInput(input, timeoutMs = 1200) {
  await (0, _delay.delay)(STATE_SELECT_RENDER_DELAY_MS);
  let startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    let stateSelect = findStateSelectNearInput(input);
    if (stateSelect) return stateSelect;
    await (0, _delay.delay)(80)
  }
  return findStateSelectNearInput(input)
}
function isStateValueMatch(selectedText, expectedState) {
  let normalizedSelected = normalizeText(selectedText),
    normalizedExpected = normalizeText(expectedState);
  if (!normalizedSelected || !normalizedExpected) return false;
  if (normalizedSelected === normalizedExpected) return true;
  let stateCode = 2 === normalizedExpected.length ? normalizedExpected : _answer2.STATE_PROVINCE_NAME_TO_CODE[normalizedExpected] ?? "";
  return !!stateCode
    && ((0, _choiceMatch.isExactChoiceMatch)(normalizedSelected, stateCode)
      || (0, _choiceMatch.isExactChoiceMatch)(normalizedSelected, normalizedExpected))
}
async function waitForSelectListbox(trigger, expectedLabel) {
  let normalizeLabel = labelText => (labelText || "").replace(/\s+/g, " ").trim().toLowerCase(),
    normalizedExpectedLabel = expectedLabel ? normalizeLabel(expectedLabel) : "",
    hasOptions = listboxElement => !!listboxElement && listboxElement.querySelectorAll('[role="option"]').length > 0,
    findVisibleListboxIn = container => {
      if (!container) return null;
      let listboxes = container.querySelectorAll('[role="listbox"]');
      for (let listboxNode of listboxes) {
        let listbox = listboxNode;
        if (isElementVisible(listbox) && hasOptions(listbox)) {
          if (normalizedExpectedLabel) {
            let listboxLabel = normalizeLabel((listbox.getAttribute("aria-label") ?? "").trim());
            if (listboxLabel && listboxLabel !== normalizedExpectedLabel) continue
          }
          return listbox
        }
      }
      return null
    },
    findListbox = () => {
      if ("country / region" === normalizedExpectedLabel) {
        let countrySelector = trigger.closest(".country-selector"),
          countrySelectorListbox = findVisibleListboxIn(countrySelector);
        if (countrySelectorListbox) return countrySelectorListbox;
        let countryWrapper = trigger.closest('[jsname="wSASue"]');
        if (countryWrapper) {
          let countryMenu = countryWrapper.querySelector('div[jsname="xl07Ob"]'),
            countryMenuListbox = countryMenu?.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"]`);
          if (countryMenuListbox
            && isElementVisible(countryMenuListbox)
            && countryMenuListbox.querySelectorAll('[role="option"]').length > 0) return countryMenuListbox
        }
        let countryFieldContainer = trigger.closest(".rbgmcb");
        if (countryFieldContainer) {
          let countryContainerListbox = countryFieldContainer.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"]`);
          if (countryContainerListbox
            && isElementVisible(countryContainerListbox)
            && countryContainerListbox.querySelectorAll('[role="option"]').length > 0) return countryContainerListbox
        }
        let countryNearbyListbox = findVisibleListboxIn(trigger.parentElement) || findVisibleListboxIn(trigger.parentElement?.parentElement ?? null);
        if (countryNearbyListbox) return countryNearbyListbox
      }
      if ("state / province" === normalizedExpectedLabel) {
        let stateWrapper = trigger.closest('[jsname="wSASue"]');
        if (stateWrapper) {
          let stateMenu = stateWrapper.querySelector('div[jsname="xl07Ob"]'),
            stateMenuListbox = stateMenu?.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"][aria-label="State / province"]`);
          if (stateMenuListbox
            && isElementVisible(stateMenuListbox)
            && stateMenuListbox.querySelectorAll('[role="option"]').length > 0) return stateMenuListbox
        }
        let stateListItem = trigger.closest("li.SQdjAf") ?? trigger.closest(".rbgmcb");
        if (stateListItem) {
          let stateItemListbox = stateListItem.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"][aria-label="State / province"]`);
          if (stateItemListbox
            && isElementVisible(stateItemListbox)
            && stateItemListbox.querySelectorAll('[role="option"]').length > 0) return stateItemListbox
        }
        let stateSection = trigger.closest('div[jsname="rT1Nze"]');
        if (stateSection) {
          let stateSectionListbox = stateSection.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"][aria-label="State / province"]`);
          if (stateSectionListbox
            && isElementVisible(stateSectionListbox)
            && stateSectionListbox.querySelectorAll('[role="option"]').length > 0) return stateSectionListbox
        }
        let stateNearbyListbox = findVisibleListboxIn(trigger.parentElement) || findVisibleListboxIn(trigger.parentElement?.parentElement ?? null);
        if (stateNearbyListbox) return stateNearbyListbox
      }
      let selectWrapper = trigger.closest('[jsname="wSASue"]');
      if (selectWrapper) {
        let menuSurface = selectWrapper.querySelector('div[jsname="xl07Ob"]'),
          menuListbox = menuSurface?.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"]`);
        if (menuListbox && isElementVisible(menuListbox) && menuListbox.querySelectorAll('[role="option"]').length > 0) return menuListbox
      }
      let controlsId = trigger.getAttribute("aria-controls");
      if (controlsId) {
        let controlledListbox = document.getElementById(controlsId);
        if (controlledListbox?.getAttribute("role") === "listbox"
          && isElementVisible(controlledListbox)
          && hasOptions(controlledListbox)) return controlledListbox
      }
      let selectRoot = trigger.closest('[jsname="QBGAS"]');
      if (selectRoot) {
        let rootListbox = selectRoot.querySelector(`ul[jsname="${_rules.LISTBOX_UL_JSNAME}"][role="listbox"]`)
          || selectRoot.querySelector('[role="listbox"]');
        if (rootListbox && isElementVisible(rootListbox) && rootListbox.querySelectorAll('[role="option"]').length > 0) return rootListbox
      }
      let nearbyListbox = findVisibleListboxIn(trigger.parentElement) || findVisibleListboxIn(trigger.parentElement?.parentElement ?? null);
      if (nearbyListbox) return nearbyListbox;
      let allListboxes = document.querySelectorAll('[role="listbox"]'),
        labelMatchedListboxes = [];
      for (let candidateListbox of allListboxes)
        if (isElementVisible(candidateListbox) && 0 !== candidateListbox.querySelectorAll('[role="option"]').length) {
          if (!normalizedExpectedLabel) return candidateListbox;
          {
            let candidateLabel = normalizeLabel((candidateListbox.getAttribute("aria-label") ?? "").trim());
            candidateLabel && candidateLabel === normalizedExpectedLabel && labelMatchedListboxes.push(candidateListbox)
          }
        }
      if (normalizedExpectedLabel && labelMatchedListboxes.length > 0) {
        let triggerWrapper = trigger.closest('[jsname="wSASue"]'),
          wrappedListbox = triggerWrapper ? labelMatchedListboxes.find(matchedListbox => triggerWrapper.contains(matchedListbox)) : null;
        if (wrappedListbox) return wrappedListbox;
        let triggerContainer = trigger.closest(".rbgmcb"),
          containerListboxes = triggerContainer ? labelMatchedListboxes.filter(scopedListbox => triggerContainer.contains(scopedListbox)) : [],
          nearestCandidates = containerListboxes.length > 0 ? containerListboxes : labelMatchedListboxes,
          triggerRect = trigger.getBoundingClientRect(),
          triggerCenterY = triggerRect.top + triggerRect.height / 2,
          nearestListbox = nearestCandidates[0],
          minDistance = 1 / 0;
        for (let candidate of nearestCandidates) {
          let candidateRect = candidate.getBoundingClientRect(),
            distance = Math.abs(candidateRect.top + candidateRect.height / 2 - triggerCenterY);
          distance < minDistance && (minDistance = distance, nearestListbox = candidate)
        }
        return nearestListbox
      }
      if (normalizedExpectedLabel) {
        for (let fallbackListbox of allListboxes)
          if (isElementVisible(fallbackListbox) && fallbackListbox.querySelectorAll('[role="option"]').length > 0) return fallbackListbox
      }
      return null
    },
    foundListbox = await (0, _getTargetOrTimeoutDefault.default)(findListbox, () => false, 8);
  if (foundListbox) return foundListbox;
  let isTriggerActive = trigger.isConnected && ("true" === trigger.getAttribute("aria-expanded") || document.activeElement === trigger);
  return isTriggerActive ? (0, _getTargetOrTimeoutDefault.default)(findListbox, () => false, 17) : null
}
async function waitForAutocompleteListbox(input) {
  let inputLabel = (input.getAttribute("aria-label") ?? "").trim(),
    normalizeLabel = labelText => (labelText || "").replace(/\s+/g, " ").trim().toLowerCase(),
    findListbox = () => {
      let controlsId = input.getAttribute("aria-controls");
      if (controlsId) {
        let controlledListbox = document.getElementById(controlsId);
        if (controlledListbox?.getAttribute("role") === "listbox" && isElementVisible(controlledListbox)) return controlledListbox
      }
      let autocompleteListboxes = document.querySelectorAll(`ul[jsname="${_rules.AUTOCOMPLETE_LISTBOX_JSNAME}"][role="listbox"]`);
      for (let listboxNode of autocompleteListboxes) {
        let listbox = listboxNode;
        if (isElementVisible(listbox)) {
          if (inputLabel) {
            let listboxLabel = normalizeLabel((listbox.getAttribute("aria-label") ?? "").trim()),
              normalizedInputLabel = normalizeLabel(inputLabel);
            if (listboxLabel
              && normalizedInputLabel
              && !(listboxLabel === normalizedInputLabel
                || listboxLabel.includes(normalizedInputLabel)
                || normalizedInputLabel.includes(listboxLabel))) continue
          }
          return listbox
        }
      }
      return null
    },
    foundListbox = await (0, _getTargetOrTimeoutDefault.default)(findListbox, () => false, 6);
  if (foundListbox) return foundListbox;
  let isInputActive = input.isConnected
    && ("" !== (input.value ?? "").trim() || "true" === input.getAttribute("aria-expanded") || document.activeElement === input);
  return isInputActive ? (0, _getTargetOrTimeoutDefault.default)(findListbox, () => false, 19) : null
}
function dispatchMouseEvent(target, eventType) {
  target.dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true, view: window }))
}
function dispatchPointerEvent(target, eventType) {
  try {
    target.dispatchEvent(new PointerEvent(eventType, { bubbles: true, cancelable: true, view: window }))
  } catch (error) {}
}
async function wakeAutocompleteInput(input, options = {}) {
  let holdBeforeClickMs = options.holdBeforeClickMs ?? 100,
    afterClickMs = options.afterClickMs ?? 220;
  dispatchPointerEvent(input, "pointerdown"),
    dispatchMouseEvent(input, "mousedown"),
    input.dispatchEvent(new FocusEvent("focus", { bubbles: true })),
    input.focus(),
    await (0, _delay.delay)(holdBeforeClickMs),
    dispatchPointerEvent(input, "pointerup"),
    dispatchMouseEvent(input, "mouseup"),
    dispatchMouseEvent(input, "click"),
    await (0, _delay.delay)(afterClickMs)
}
async function typeAutocompleteQuery(input, query, setInputValue, keydownDelayMs = 200) {
  setInputValue(query),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    await (0, _delay.delay)(keydownDelayMs);
  let keyChar = query?.trim()?.[0] || "a";
  input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: keyChar }))
}
function getOptionText(option) {
  let optionElement = option,
    optionText = (optionElement.textContent ?? "").replace(/\s+/g, " ").trim();
  return optionText
}
async function waitForListboxOptions(listbox, timeoutMs = 2200) {
  let pollIntervalMs = 100,
    fastPhaseMs = Math.min(timeoutMs, 700),
    fastAttempts = Math.max(1, Math.ceil(fastPhaseMs / pollIntervalMs));
  for (let i = 0; i < fastAttempts; i++) {
    let options = Array.from(listbox.querySelectorAll('li[role="option"]'));
    if (options.length > 0) return options;
    await (0, _delay.delay)(pollIntervalMs)
  }
  if (timeoutMs <= fastPhaseMs || !listbox.isConnected || !isElementVisible(listbox)) return [];
  let remainingMs = Math.max(0, timeoutMs - fastPhaseMs),
    remainingAttempts = Math.max(1, Math.ceil(remainingMs / pollIntervalMs));
  for (let j = 0; j < remainingAttempts; j++) {
    let lateOptions = Array.from(listbox.querySelectorAll('li[role="option"]'));
    if (lateOptions.length > 0) return lateOptions;
    await (0, _delay.delay)(pollIntervalMs)
  }
  return []
}
async function pickAutocompleteOption(input, value, optionWaitTimeoutMs = 2200, preferredLocationContext) {
  let listbox = await waitForAutocompleteListbox(input);
  if (!listbox) return false;
  let options = await waitForListboxOptions(listbox, optionWaitTimeoutMs),
    optionTexts = options.map(option => getOptionText(option)).filter(Boolean);
  if (0 === options.length) return false;
  let isPreferredWorkLocation = (0, _answer2.isPreferredWorkLocationLabel)(preferredLocationContext?.label ?? "")
      || (0, _answer2.isPreferredWorkLocationLabel)(input.getAttribute("aria-label") ?? ""),
    matchedOption = null;
  if (isPreferredWorkLocation) {
    let matchResult = (0, _answer2.findPreferredWorkLocationOptionIndex)(optionTexts, value);
    matchedOption = matchResult.index >= 0 ? options[matchResult.index] ?? null : null
  } else {
    let normalizedValue = (value || "").replace(/\s+/g, " ").trim().toLowerCase();
    for (let optionElement of options) {
      let optionText = (getOptionText(optionElement) || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (optionText && optionText === normalizedValue) {
        matchedOption = optionElement;
        break
      }
    }
  }
  if (!matchedOption) return false;
  try {
    let targetOption = matchedOption;
    dispatchPointerEvent(targetOption, "pointerdown"),
      dispatchMouseEvent(targetOption, "mousedown"),
      await (0, _delay.delay)(50),
      dispatchPointerEvent(targetOption, "pointerup"),
      dispatchMouseEvent(targetOption, "mouseup"),
      dispatchMouseEvent(targetOption, "click");
    try {
      targetOption.click()
    } catch (clickError) {}
    return await (0, _delay.delay)(120), true
  } catch (error) {
    return false
  }
}
function scrollIntoViewCenter(element) {
  try {
    element.scrollIntoView({ block: "center", inline: "nearest" })
  } catch {}
}
async function collapseCombobox(combobox) {
  if ("true" !== combobox.getAttribute("aria-expanded")) return;
  combobox.setAttribute("aria-expanded", "false");
  let selectWrapper = combobox.closest('[jsname="wSASue"]');
  selectWrapper && selectWrapper.classList.remove("VfPpkd-O1htCb-OWXEXe-UJflGc"),
    combobox.classList.remove(
      "VfPpkd-ksKsZd-mWPk3d-OWXEXe-AHe6Kc-XpnDCe",
      "VfPpkd-ksKsZd-mWPk3d"
    );
  let menuSurface = selectWrapper?.querySelector('div[jsname="xl07Ob"]');
  menuSurface
    && (menuSurface.classList.remove("VfPpkd-xl07Ob-XxIAqe-OWXEXe-FNFY6c"),
      menuSurface.style.display = "none",
      restoreDisplayNextFrame(menuSurface));
  try {
    combobox.blur()
  } catch {}
}
function restoreDisplayNextFrame(menuSurface) {
  requestAnimationFrame(() => {
    try {
      menuSurface.style.removeProperty("display")
    } catch {}
  })
}
async function collapseOpenComboboxes() {
  try {
    let openComboboxes = document.querySelectorAll('[role="combobox"][aria-expanded="true"]');
    for (let combobox of openComboboxes) {
      combobox.setAttribute("aria-expanded", "false");
      let selectWrapper = combobox.closest('[jsname="wSASue"]');
      selectWrapper && selectWrapper.classList.remove("VfPpkd-O1htCb-OWXEXe-UJflGc"),
        combobox.classList.remove(
          "VfPpkd-ksKsZd-mWPk3d-OWXEXe-AHe6Kc-XpnDCe",
          "VfPpkd-ksKsZd-mWPk3d"
        );
      let menuSurface = selectWrapper?.querySelector('div[jsname="xl07Ob"]');
      menuSurface
        && (menuSurface.classList.remove("VfPpkd-xl07Ob-XxIAqe-OWXEXe-FNFY6c"),
          menuSurface.style.display = "none",
          restoreDisplayNextFrame(menuSurface));
      try {
        combobox.blur()
      } catch {}
    }
  } catch {}
}
async function fillInputTextField(input, value, field, options = {}) {
  let text = null == value ? "" : String(value).trim();
  if (input.disabled || input.hasAttribute("readonly")) return false;
  let isStateField = "state" === (field?.label ?? "").trim().toLowerCase(),
    shouldPreferStateSelect = !!field?.__preferStateSelect;
  scrollIntoViewCenter(input);
  let textFieldWrapper = input.closest(TEXT_FIELD_WRAPPER_SELECTOR) || input.parentElement,
    isMaterialTextField = input.getAttribute("jsname") === MATERIAL_INPUT_JSNAME
      || input.classList.contains(MATERIAL_INPUT_CLASS)
      || textFieldWrapper !== input.parentElement,
    isAutocompleteCombobox = input instanceof HTMLInputElement
      && "combobox" === input.getAttribute("role")
      && ("list" === input.getAttribute("aria-autocomplete")
        || (field?.label ?? "").toLowerCase().includes("skill")
        || (input.getAttribute("aria-label") ?? "").toLowerCase().includes("skill")),
    shouldClickAwayToBlur = isMaterialTextField && !isAutocompleteCombobox,
    isStateSelectFilled = false;
  if ("" !== text && isStateField && shouldPreferStateSelect) {
    let stateSelect = findStateSelectNearInput(input);
    if (stateSelect || (stateSelect = await waitForStateSelectNearInput(input)),
      stateSelect) {
      let stateSelectLabel = stateSelect.closest('[jsname="wSASue"]') || stateSelect.parentElement || stateSelect;
      await fillSelectField(
        {
          ...field,
          label: "State / province",
          type: _enums.FIELD_TYPE.SELECT,
          $label: stateSelectLabel,
          $input: stateSelect,
          options: []
        },
        text
      );
      let selectedStateText = getComboboxSelectedText(stateSelect);
      isStateSelectFilled = isStateValueMatch(selectedStateText, text)
    }
  }
  if ("" === text) {
    try {
      let valueSetter = Object.getOwnPropertyDescriptor(
          input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
          "value"
        )?.set,
        applyValue = newValue => {
          try {
            valueSetter ? valueSetter.call(input, newValue) : input.value = newValue
          } catch {
            input.value = newValue
          }
        };
      applyValue(""),
        input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
        input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      let tracker = input?._valueTracker;
      tracker?.setValue && tracker.setValue(""),
        input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
        input.blur(),
        await (0, _delay.delay)(40);
      let focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null,
        isFocusStillInside = isMaterialTextField
          && !!focusedElement
          && (focusedElement === input || !!textFieldWrapper && textFieldWrapper.contains(focusedElement));
      if (shouldClickAwayToBlur)
        try {
          dispatchPointerEvent(input, "pointerdown"),
            dispatchMouseEvent(input, "mousedown"),
            await (0, _delay.delay)(15),
            dispatchPointerEvent(input, "pointerup"),
            dispatchMouseEvent(input, "mouseup"),
            dispatchMouseEvent(input, "click");
          try {
            input.click()
          } catch {}
          await (0, _delay.delay)(20);
          let clickAwayTarget = document.body || document.documentElement;
          if (clickAwayTarget) {
            dispatchPointerEvent(clickAwayTarget, "pointerdown"),
              dispatchMouseEvent(clickAwayTarget, "mousedown"),
              await (0, _delay.delay)(15),
              dispatchPointerEvent(clickAwayTarget, "pointerup"),
              dispatchMouseEvent(clickAwayTarget, "mouseup"),
              dispatchMouseEvent(clickAwayTarget, "click");
            try {
              clickAwayTarget.click()
            } catch {}
          }
          await (0, _delay.delay)(30),
            focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null,
            isFocusStillInside = isMaterialTextField
              && !!focusedElement
              && (focusedElement === input || !!textFieldWrapper && textFieldWrapper.contains(focusedElement))
        } catch {}
      if (isFocusStillInside) {
        let blurSink = document.createElement("button");
        blurSink.type = "button",
          blurSink.tabIndex = -1,
          blurSink.setAttribute("aria-hidden", "true"),
          blurSink.style.position = "fixed",
          blurSink.style.left = "-9999px",
          blurSink.style.top = "0",
          blurSink.style.width = "1px",
          blurSink.style.height = "1px",
          blurSink.style.opacity = "0",
          blurSink.style.pointerEvents = "none",
          document.body.appendChild(blurSink);
        try {
          blurSink.focus({ preventScroll: true })
        } catch {
          blurSink.focus()
        }
        await (0, _delay.delay)(20);
        try {
          blurSink.blur()
        } catch {}
        blurSink.remove(), await (0, _delay.delay)(20)
      }
    } catch {}
    return true
  }
  let isPhoneNumberInput = input instanceof HTMLInputElement && "phone number" === (input.getAttribute("aria-label") ?? "").toLowerCase(),
    dialCodePrefix = "";
  if (isPhoneNumberInput) {
    let currentPhoneValue = (input.value ?? "").trim(),
      dialCodeMatch = currentPhoneValue.match(/^(\+\d{1,4})\s*/);
    dialCodeMatch
      && (dialCodePrefix = dialCodeMatch[1] + " ",
        (text.startsWith(dialCodeMatch[1]) || text.startsWith("+")) && (dialCodePrefix = ""))
  }
  let countryCodeText = isPhoneNumberInput && dialCodePrefix ? getPhoneCountryCodeTextForInput(input) : "";
  try {
    input.focus(),
      input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      await (0, _delay.delay)(50);
    let nativeValueSetter = Object.getOwnPropertyDescriptor(
        input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
        "value"
      )?.set,
      setNativeValue = nextValue => {
        try {
          nativeValueSetter ? nativeValueSetter.call(input, nextValue) : input.value = nextValue
        } catch {
          input.value = nextValue
        }
      },
      finalValue = dialCodePrefix ? dialCodePrefix + text : text;
    isPhoneNumberInput
      || (setNativeValue(""),
        input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
        input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
        await (0, _delay.delay)(30)),
      setNativeValue(finalValue);
    try {
      input.dispatchEvent(new InputEvent(
        "input",
        { bubbles: true, composed: true, data: finalValue, inputType: "insertText" }
      ))
    } catch {
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }))
    }
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    let valueTracker = input?._valueTracker;
    if (valueTracker?.setValue && (isPhoneNumberInput || valueTracker.setValue(""),
      valueTracker.setValue(finalValue)),
      await (0, _delay.delay)(80),
      isPhoneNumberInput && false !== options.recoverGooglePhoneRemount) {
      let remountedInput = await waitForRemountedPhoneInput(input, dialCodePrefix.trim(), countryCodeText);
      if (remountedInput) return fillInputTextField(remountedInput, text, field, { recoverGooglePhoneRemount: false })
    }
    let hasPickedOption = false;
    if (isAutocompleteCombobox) {
      let comboboxInput = input,
        fieldLabel = (field?.label ?? "").trim().toLowerCase(),
        isPreferredWorkLocation = (0, _answer2.isPreferredWorkLocationLabel)(field?.label ?? "")
          || (0, _answer2.isPreferredWorkLocationLabel)(comboboxInput.getAttribute("aria-label") ?? ""),
        autocompleteTimings = {
          wake: { holdBeforeClickMs: 100, afterClickMs: 220 },
          keydownDelayMs: 200,
          beforePickDelayMs: 220,
          retryDelayMs: 300,
          optionWaitTimeoutMs: 2200,
          betweenItemsDelayMs: 150,
          clearInputDelayMs: 80
        };
      await wakeAutocompleteInput(comboboxInput, autocompleteTimings.wake);
      let isSingleLocationValue = fieldLabel.includes("location") && (fieldLabel.includes("prefer") || fieldLabel.includes("prefer working")),
        splitItems = isSingleLocationValue ? [text] : text.split(",").map(part => part.trim()).filter(Boolean),
        items = splitItems.length ? splitItems : [text];
      for (let i = 0; i < items.length; i++) {
        let item = items[i];
        await typeAutocompleteQuery(
          comboboxInput,
          item,
          setNativeValue,
          autocompleteTimings.keydownDelayMs
        ),
          await (0, _delay.delay)(autocompleteTimings.beforePickDelayMs);
        let isPicked = await pickAutocompleteOption(
          comboboxInput,
          item,
          autocompleteTimings.optionWaitTimeoutMs,
          { enabled: isPreferredWorkLocation, label: field?.label ?? "" }
        );
        isPicked
          || (await wakeAutocompleteInput(comboboxInput, autocompleteTimings.wake),
            await typeAutocompleteQuery(
              comboboxInput,
              item,
              setNativeValue,
              autocompleteTimings.keydownDelayMs
            ),
            await (0, _delay.delay)(autocompleteTimings.retryDelayMs),
            isPicked = await pickAutocompleteOption(
              comboboxInput,
              item,
              autocompleteTimings.optionWaitTimeoutMs,
              { enabled: isPreferredWorkLocation, label: field?.label ?? "" }
            )),
          hasPickedOption = hasPickedOption || isPicked;
        let hasMoreItems = i < items.length - 1;
        hasMoreItems
          && (isPicked && await (0, _delay.delay)(autocompleteTimings.betweenItemsDelayMs),
            setNativeValue(""),
            comboboxInput.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
            await (0, _delay.delay)(autocompleteTimings.clearInputDelayMs))
      }
    }
    await (0, _delay.delay)(60),
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
      input.blur(),
      await (0, _delay.delay)(40);
    let activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null,
      isFocusStuck = isMaterialTextField
        && !!activeElement
        && (activeElement === input || !!textFieldWrapper && textFieldWrapper.contains(activeElement));
    if (shouldClickAwayToBlur)
      try {
        dispatchPointerEvent(input, "pointerdown"),
          dispatchMouseEvent(input, "mousedown"),
          await (0, _delay.delay)(15),
          dispatchPointerEvent(input, "pointerup"),
          dispatchMouseEvent(input, "mouseup"),
          dispatchMouseEvent(input, "click");
        try {
          input.click()
        } catch {}
        await (0, _delay.delay)(20);
        let pageRoot = document.body || document.documentElement;
        if (pageRoot) {
          dispatchPointerEvent(pageRoot, "pointerdown"),
            dispatchMouseEvent(pageRoot, "mousedown"),
            await (0, _delay.delay)(15),
            dispatchPointerEvent(pageRoot, "pointerup"),
            dispatchMouseEvent(pageRoot, "mouseup"),
            dispatchMouseEvent(pageRoot, "click");
          try {
            pageRoot.click()
          } catch {}
        }
        await (0, _delay.delay)(30),
          activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null,
          isFocusStuck = isMaterialTextField
            && !!activeElement
            && (activeElement === input || !!textFieldWrapper && textFieldWrapper.contains(activeElement))
      } catch {}
    if (isFocusStuck) {
      let focusSink = document.createElement("button");
      focusSink.type = "button",
        focusSink.tabIndex = -1,
        focusSink.setAttribute("aria-hidden", "true"),
        focusSink.style.position = "fixed",
        focusSink.style.left = "-9999px",
        focusSink.style.top = "0",
        focusSink.style.width = "1px",
        focusSink.style.height = "1px",
        focusSink.style.opacity = "0",
        focusSink.style.pointerEvents = "none",
        document.body.appendChild(focusSink);
      try {
        focusSink.focus({ preventScroll: true })
      } catch {
        focusSink.focus()
      }
      await (0, _delay.delay)(20);
      try {
        focusSink.blur()
      } catch {}
      focusSink.remove(), await (0, _delay.delay)(20)
    } else await (0, _delay.delay)(20);
    if (isAutocompleteCombobox && "" === input.value.trim() && hasPickedOption) return true
  } catch (error) {
    try {
      input.value = dialCodePrefix ? dialCodePrefix + text : text,
        await (0, _delay.delay)(100)
    } catch (fallbackError) {
      return isStateSelectFilled
    }
  }
  if (isPhoneNumberInput && !input.isConnected) return false;
  let finalInputValue = (input.value ?? "").trim();
  return finalInputValue.length > 0 || isStateSelectFilled
}
function isStateProvinceLabel(label) {
  let normalizedLabel = (label || "").toLowerCase();
  return normalizedLabel.includes("state") && (normalizedLabel.includes("province") || "state" === normalizedLabel)
}
async function fillGoogleCountryOption(field, value) {
  let countryDataValue = (0, _answer2.resolveCountryDataValue)(value);
  return await clickGoogleListboxOption(field, value, countryDataValue ? [countryDataValue] : [], true)
}
async function fillGoogleStateOption(listbox, stateName) {
  let normalizedState = normalizeText(stateName),
    stateCode = 2 === normalizedState.length
      ? normalizedState.toUpperCase()
      : _answer2.STATE_PROVINCE_NAME_TO_CODE[normalizedState] ?? "";
  return await clickGoogleListboxOption(listbox, stateName, stateCode ? [stateCode] : [])
}
function getOptionLabelText(option) {
  let labelNode = option.querySelector('[jsname="K4r5Ff"]');
  return normalizeText((labelNode?.textContent ?? option.textContent ?? "").trim())
}
async function clickOptionWithPointerEvents(option) {
  try {
    option.scrollIntoView({ block: "nearest", inline: "nearest" })
  } catch {}
  let rect = option.getBoundingClientRect(),
    mouseEventInit = {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + Math.max(1, rect.width / 2),
      clientY: rect.top + Math.max(1, rect.height / 2),
      view: window
    };
  try {
    option.dispatchEvent(new PointerEvent("pointerdown", { ...mouseEventInit, pointerType: "mouse" })),
      option.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
      option.dispatchEvent(new PointerEvent("pointerup", { ...mouseEventInit, pointerType: "mouse" })),
      option.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
      option.dispatchEvent(new MouseEvent("click", mouseEventInit))
  } catch {}
  try {
    option.click()
  } catch {}
  await (0, _delay.delay)(120)
}
async function fillPhoneCountryCodeSelect(trigger, countryCodeLabel) {
  let liveTrigger = resolveLiveGooglePhoneCountryCodeTrigger(trigger);
  if (!liveTrigger) return false;
  scrollIntoViewCenter(liveTrigger),
    liveTrigger.focus(),
    liveTrigger.click();
  let listbox = await waitForSelectListbox(liveTrigger, "Country calling code");
  if (!listbox) return await collapseCombobox(liveTrigger), false;
  let normalizedTarget = normalizeText(countryCodeLabel),
    matchingOptions = Array.from(listbox.querySelectorAll('[role="option"], li[role="option"], [data-value]'))
      .filter(option => getOptionLabelText(option) === normalizedTarget);
  if (1 !== matchingOptions.length) return await collapseCombobox(liveTrigger), false;
  let targetOption = matchingOptions[0];
  await clickOptionWithPointerEvents(targetOption);
  let refreshedTrigger = resolveLiveGooglePhoneCountryCodeTrigger(liveTrigger),
    isOptionSelected = "true" === targetOption.getAttribute("aria-selected"),
    isTriggerUpdated = !!refreshedTrigger && normalizeText(getComboboxSelectedText(refreshedTrigger)) === normalizedTarget,
    isSelected = isOptionSelected && isTriggerUpdated;
  return await collapseCombobox(refreshedTrigger ?? liveTrigger),
    isSelected
}
async function clickGoogleListboxOption(listbox, optionText, dataValues, exactTextOnly = false) {
  if (!optionText.trim()) return null;
  let normalizedDataValues = dataValues.map(rawDataValue => String(rawDataValue ?? "").trim().toUpperCase()).filter(Boolean),
    matchedOption = null;
  for (let dataValue of normalizedDataValues)
    if (matchedOption = listbox.querySelector(`li[data-value="${dataValue}"]`)
      || listbox.querySelector(`[role="option"][data-value="${dataValue}"]`)
      || null)
      break;
  if (!matchedOption) {
    let normalizedText = normalizeText(optionText),
      options = Array.from(listbox.querySelectorAll('[role="option"], li[role="option"], [data-value]'));
    matchedOption = options.find(option => {
        let optionLabel = normalizeText(option.textContent || "");
        return optionLabel === normalizedText || !exactTextOnly && (0, _choiceMatch.isExactChoiceMatch)(optionLabel, normalizedText)
      })
      || null
  }
  if (!matchedOption) return null;
  let optionToClick = matchedOption,
    mouseEventTypes = ["mousedown", "mouseup", "click"];
  return mouseEventTypes.forEach(eventType => {
    let mouseEvent = new MouseEvent(eventType, { view: window, bubbles: true, cancelable: true, buttons: 1 });
    optionToClick.dispatchEvent(mouseEvent)
  }),
    await (0, _delay.delay)(120),
    matchedOption
}
async function waitForStateComboboxAfterCountry(countryCombobox, timeoutMs = 1200) {
  let addressContainer = countryCombobox.closest("li.SQdjAf")
    || countryCombobox.closest('div[jsname="rT1Nze"]')
    || countryCombobox.closest(".rbgmcb")
    || countryCombobox.closest('[jsname="wSASue"]');
  if (!addressContainer) return null;
  let countryDataValue = (0, _answer2.resolveCountryDataValue)(getComboboxSelectedText(countryCombobox));
  if (!countryDataValue) return null;
  await (0, _delay.delay)(STATE_SELECT_RENDER_DELAY_MS);
  let startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    let stateCombobox = findStateSelectInScope(addressContainer);
    if (stateCombobox) return stateCombobox;
    await (0, _delay.delay)(80)
  }
  return findStateSelectInScope(addressContainer)
}
async function fillSelectField(rule, answer) {
  let label = rule.label,
    debugWorkCountry = rule?.__debugWorkCountry,
    firstAnswer = Array.isArray(answer) ? answer?.[0] : answer,
    answerText = null == firstAnswer ? "" : String(firstAnswer).trim();
  if ("" === answerText && isStateProvinceLabel(label) || "" === answerText && (0, _rules.isCountryLabel)(label)) return;
  let inputNode = rule.$input;
  if (!inputNode) return;
  let combobox = "combobox" === inputNode.getAttribute("role") ? inputNode : inputNode.querySelector('[role="combobox"]') || inputNode;
  if (combobox.disabled || "true" === combobox.getAttribute("aria-disabled")) return;
  if (isCountryCallingCodeLabel(label)) return fillPhoneCountryCodeSelect(combobox, answerText);
  scrollIntoViewCenter(combobox),
    combobox.focus(),
    combobox.click();
  let listbox = await waitForSelectListbox(combobox, label);
  if (!listbox) {
    await collapseCombobox(combobox);
    return
  }
  if ((0, _rules.isCountryLabel)(label)) {
    let countryOption = await fillGoogleCountryOption(listbox, answerText);
    if (countryOption) {
      await collapseCombobox(combobox);
      let stateCombobox = await waitForStateComboboxAfterCountry(combobox),
        stateAnswer = String(debugWorkCountry?.state ?? "").trim();
      if (stateCombobox && stateAnswer && !isStateValueMatch(getComboboxSelectedText(stateCombobox), stateAnswer)) {
        let stateLabelNode = stateCombobox.closest('[jsname="wSASue"]') || stateCombobox.parentElement || stateCombobox;
        await fillSelectField(
          {
            label: "State / province",
            type: _enums.FIELD_TYPE.SELECT,
            $label: stateLabelNode,
            $input: stateCombobox,
            options: []
          },
          stateAnswer
        )
      }
      await (0, _delay.delay)(80);
      return
    }
  }
  if (isStateProvinceLabel(label)) {
    let stateOption = await fillGoogleStateOption(listbox, answerText);
    if (stateOption) {
      await collapseCombobox(combobox), await (0, _delay.delay)(80);
      return
    }
  }
  let normalizedAnswer = normalizeText(answerText),
    targetText = normalizedAnswer,
    getNormalizedOptionText = option => {
      let labelNode = option.querySelector('[jsname="K4r5Ff"]'),
        labelText = (labelNode?.textContent ?? "").trim(),
        fullText = (option.textContent ?? "").replace(/\s+/g, " ").trim(),
        dataValue = (option.getAttribute("data-value") ?? "").trim();
      return normalizeText(labelText || fullText || dataValue)
    },
    isOptionMatch = (option, target) => {
      let optionText = getNormalizedOptionText(option),
        dataValue = (option.getAttribute("data-value") ?? "").trim().toLowerCase();
      return !!target
        && (!!dataValue && dataValue === target
          || !!optionText
            && (optionText === target
              || !(0, _rules.isCountryLabel)(label) && !!(0, _choiceMatch.isExactChoiceMatch)(optionText, target)))
    },
    isStateAndProvinceLabel = fieldLabel => (fieldLabel || "").toLowerCase().includes("state") && (fieldLabel || "").toLowerCase().includes("province"),
    findMatchingOption = (candidates, fieldLabel) => {
      let found = null;
      for (let candidate of candidates)
        if (isOptionMatch(candidate, targetText)) {
          found = candidate;
          break
        }
      if (!found && fieldLabel && isStateAndProvinceLabel(fieldLabel) && targetText) {
        let stateCode = _answer2.STATE_PROVINCE_NAME_TO_CODE[targetText];
        if (stateCode) for (let stateCandidate of candidates) {
          let candidateText = getNormalizedOptionText(stateCandidate);
          if (candidateText === stateCode || candidateText === stateCode.toUpperCase()) {
            found = stateCandidate;
            break
          }
        }
      }
      return found
    },
    getOptionNodes = () => Array.from(listbox.querySelectorAll('[role="option"], li[role="option"], [data-value]')),
    findScrollContainer = node => {
      if (node.scrollHeight > node.clientHeight + 2) return node;
      let ancestor = node.parentElement, depth = 0;
      for (; ancestor && depth < 6;) {
        if (ancestor.scrollHeight > ancestor.clientHeight + 2) return ancestor;
        ancestor = ancestor.parentElement, depth++
      }
      return node
    },
    scrollContainer = findScrollContainer(listbox),
    scrollContainerBy = async(container, deltaY) => {
      try {
        container.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: deltaY }))
      } catch (error) {}
      container.scrollTop = Math.max(0, Math.min(container.scrollHeight, container.scrollTop + deltaY)),
        await (0, _delay.delay)(80)
    },
    clickOption = async option => {
      try {
        option.scrollIntoView({ block: "nearest", inline: "nearest" })
      } catch (error) {}
      let rect = option.getBoundingClientRect(),
        clientX = rect.left + Math.max(1, rect.width / 2),
        clientY = rect.top + Math.max(1, rect.height / 2),
        mouseEventInit = {
          bubbles: true,
          cancelable: true,
          clientX: clientX,
          clientY: clientY,
          view: window
        };
      try {
        option.dispatchEvent(new PointerEvent("pointerdown", { ...mouseEventInit, pointerType: "mouse" })),
          option.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
          option.dispatchEvent(new PointerEvent("pointerup", { ...mouseEventInit, pointerType: "mouse" })),
          option.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
          option.dispatchEvent(new MouseEvent("click", mouseEventInit))
      } catch (error) {}
      try {
        option.click()
      } catch (error) {}
      await (0, _delay.delay)(120)
    },
    scrollToEstimatedPosition = async(container, labels, target) => {
      if (!labels.length) return;
      let normalizedLabels = labels.map(rawLabel => normalizeText(String(rawLabel ?? "")))
        .filter(normalizedLabel => "" !== normalizedLabel);
      if (!normalizedLabels.length) return;
      let exactIndex = normalizedLabels.findIndex(normalizedLabel => normalizedLabel === target),
        targetIndex = exactIndex >= 0
          ? exactIndex
          : normalizedLabels.findIndex(normalizedLabel => (0, _choiceMatch.isExactChoiceMatch)(normalizedLabel, target));
      if (targetIndex < 0 || container.scrollHeight <= container.clientHeight) return;
      let scrollRatio = normalizedLabels.length <= 1 ? 0 : targetIndex / (normalizedLabels.length - 1),
        targetScrollTop = Math.max(0, (container.scrollHeight - container.clientHeight) * scrollRatio),
        scrollDelta = targetScrollTop - container.scrollTop;
      Math.abs(scrollDelta) > 2 && await scrollContainerBy(container, scrollDelta)
    },
    optionNodes = getOptionNodes(),
    matchedOption = findMatchingOption(optionNodes, label);
  if (!matchedOption && "" !== answerText.trim()) {
    let ruleOptions = Array.isArray(rule.options) ? rule.options.map(ruleOption => String(ruleOption ?? "").trim()).filter(Boolean) : [],
      renderedOptionTexts = optionNodes.map(optionNode => getNormalizedOptionText(optionNode)).filter(Boolean),
      optionLabels = ruleOptions.length ? ruleOptions : renderedOptionTexts;
    await scrollToEstimatedPosition(scrollContainer, optionLabels, targetText),
      matchedOption = findMatchingOption(optionNodes = getOptionNodes(), label)
  }
  if (!matchedOption && "" !== answerText.trim()) {
    let maxScrollSteps = 12;
    for (let direction of [1, -1]) {
      if (matchedOption) break;
      direction < 0
        && (scrollContainer.scrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight),
          await (0, _delay.delay)(80));
      for (let step = 0; step < maxScrollSteps; step++) {
        let previousScrollTop = scrollContainer.scrollTop,
          scrollStep = direction * (.85 * (scrollContainer.clientHeight || 280));
        if (await scrollContainerBy(scrollContainer, scrollStep),
          1 > Math.abs(scrollContainer.scrollTop - previousScrollTop)
            || (matchedOption = findMatchingOption(optionNodes = getOptionNodes(), label))) break
      }
    }
  }
  try {
    matchedOption && await clickOption(matchedOption)
  } catch {} finally {
    await collapseCombobox(combobox)
  }
  await (0, _delay.delay)(80)
}
async function fillCheckboxField(rule, answer) {
  let checkboxes = Array.from(rule.$checkboxs || []),
    options = rule.options,
    isCheckboxUsable = checkbox => !!checkbox && false !== checkbox.isConnected && !checkbox.disabled && !checkbox.matches?.(":disabled");
  if (checkboxes.length > 1 && options?.length) {
    let answers = Array.isArray(answer) ? answer : null == answer ? [] : [answer],
      normalizedAnswers = answers.map(answerItem => String(answerItem ?? "").trim().toLowerCase());
    if (!normalizedAnswers.length || normalizedAnswers.some(answerText => !answerText)) return false;
    let optionLabels = checkboxes.map((checkbox, index) => String(options[index] ?? checkbox.value ?? "").trim().toLowerCase());
    if (checkboxes.some(checkbox => !isCheckboxUsable(checkbox))
      || normalizedAnswers.some(answerText => !optionLabels.some(optionLabel => (0, _choiceMatch.isExactChoiceMatch)(optionLabel, answerText)))) return false;
    let desiredStates = optionLabels.map(optionLabel => normalizedAnswers.some(answerText => (0, _choiceMatch.isExactChoiceMatch)(optionLabel, answerText)));
    for (let i = 0; i < checkboxes.length; i++)
      checkboxes[i].checked !== desiredStates[i] && (checkboxes[i].click(), await (0, _delay.delay)(100));
    return checkboxes.every((checkbox, index) => isCheckboxUsable(checkbox) && checkbox.checked === desiredStates[index])
  }
  let singleCheckbox = checkboxes[0] || rule.$input;
  if (!isCheckboxUsable(singleCheckbox)) return false;
  let firstAnswer = Array.isArray(answer) ? answer[0] : answer;
  if (null == firstAnswer) return false;
  let normalizedAnswer = String(firstAnswer).trim().toLowerCase();
  if (!["yes", "true", "1", "y", "no", "false", "0", "n"].includes(normalizedAnswer)) return false;
  let shouldCheck = ["yes", "true", "1", "y"].includes(normalizedAnswer);
  return singleCheckbox.checked !== shouldCheck && (singleCheckbox.click(), await (0, _delay.delay)(120)),
    isCheckboxUsable(singleCheckbox) && singleCheckbox.checked === shouldCheck
}
async function fillRadioGroupFiled(rule, answer) {
  let firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  if (null == firstAnswer) return false;
  let normalizedAnswer = String(firstAnswer).trim().toLowerCase();
  if (!normalizedAnswer) return false;
  let label = rule.label?.trim?.() ?? "", radioGroup = null;
  if (label) {
    let radioGroups = document.querySelectorAll('[role="radiogroup"]');
    for (let group of radioGroups) {
      let groupNode = group,
        groupAriaLabel = (groupNode.getAttribute("aria-label") ?? "").replace(/\s+/g, " ").trim();
      if (groupAriaLabel.toLowerCase() === label.toLowerCase()) {
        radioGroup = groupNode;
        break
      }
    }
  }
  radioGroup || (radioGroup = rule.$radioParent || document.body);
  let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]')),
    getRadioLabelText = radio => {
      if (!radio.id) return "";
      try {
        let escapedId = "undefined" != typeof CSS && CSS.escape ? CSS.escape(radio.id) : radio.id.replace(/["\\]/g, "\\$&"),
          labelNode = document.querySelector(`label[for="${escapedId}"]`);
        return (labelNode?.textContent ?? "").trim().toLowerCase()
      } catch {
        return ""
      }
    },
    isRadioUsable = radio => !!radio
      && false !== radio.isConnected
      && !radio.disabled
      && !radio.matches?.(":disabled")
      && radio.getAttribute?.("aria-disabled") !== "true"
      && !radio.closest?.('[aria-disabled="true"]'),
    selectRadio = async radio => {
      if (!isRadioUsable(radio)) return false;
      if (isRadioUsable(radio) && radio.checked) return true;
      try {
        let radioWrapper = radio.closest('div[jscontroller="SU9Rsf"]') || radio.closest(".VfPpkd-GCYh9b");
        if (radioWrapper) simulateMouseClick(radioWrapper);
        else {
          let labelNode = null;
          if (radio.id) {
            let escapedId = "undefined" != typeof CSS && CSS.escape ? CSS.escape(radio.id) : radio.id.replace(/["\\]/g, "\\$&");
            labelNode = document.querySelector(`label[for="${escapedId}"]`)
          }
          labelNode ? simulateMouseClick(labelNode) : simulateMouseClick(radio)
        }
        for (let attempt = 0; attempt < 6; attempt++)
          if (await (0, _delay.delay)(80),
            isRadioUsable(radio) && radio.checked) return true;
        if (!isRadioUsable(radio)) return false;
        try {
          radio.checked = true,
            radio.dispatchEvent(new Event("change", { bubbles: true }))
        } catch {}
        return await (0, _delay.delay)(80),
          isRadioUsable(radio) && radio.checked
      } catch (error) {
        return false
      }
    },
    matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios,
      normalizedAnswer,
      getRadioLabelText,
      radio => radio.value
    );
  if (matchedRadio?.checked) return isRadioUsable(matchedRadio);
  if (await selectRadio(matchedRadio)) return isRadioUsable(matchedRadio) && true === matchedRadio.checked;
  let isYes = /^(yes|y|true|1)$/.test(normalizedAnswer),
    isNo = /^(no|n|false|0)$/.test(normalizedAnswer),
    isNotSure = /^(not sure|notsure|3)$/.test(normalizedAnswer);
  if (isYes) {
    let yesRadio = radios.find(radio => "1" === (radio.value ?? "").trim())
      ?? radios.find(radio => (0, _choiceMatch.isExactChoiceMatch)(getRadioLabelText(radio), "yes"));
    if (yesRadio?.checked) return isRadioUsable(yesRadio);
    if (await selectRadio(yesRadio)) return isRadioUsable(yesRadio) && true === yesRadio.checked
  }
  if (isNo) {
    let noRadio = radios.find(radio => "2" === (radio.value ?? "").trim())
      ?? radios.find(radio => (0, _choiceMatch.isExactChoiceMatch)(getRadioLabelText(radio), "no"));
    if (noRadio?.checked) return isRadioUsable(noRadio);
    if (await selectRadio(noRadio)) return isRadioUsable(noRadio) && true === noRadio.checked
  }
  if (isNotSure) {
    let notSureRadio = radios.find(radio => "3" === (radio.value ?? "").trim())
      ?? radios.find(radio => (0, _choiceMatch.isExactChoiceMatch)(getRadioLabelText(radio), "not sure"));
    if (notSureRadio?.checked) return isRadioUsable(notSureRadio);
    if (await selectRadio(notSureRadio)) return isRadioUsable(notSureRadio) && true === notSureRadio.checked
  }
  return false
}
async function removeResume() {
  let removeButtonNode = document.querySelector('button[jsname="w2GZgc"]')
      || document.querySelector('button[aria-label="Remove resume"]'),
    removeButton = removeButtonNode;
  if (removeButton && isElementVisible(removeButton) && !removeButton.disabled) try {
    simulateMouseClick(removeButton), await (0, _delay.delay)(500)
  } catch {}
}
function findResumeSection() {
  let profileResumeSection = document.querySelector('div[data-qa="using-careers-profile-editor"] div[jsname="Fnp2gb"]')
    ?? document.querySelector('div[jsname="CNN6Ub"] div[jsname="Fnp2gb"]');
  if (profileResumeSection && isElementVisible(profileResumeSection)) return profileResumeSection;
  let sections = document.querySelectorAll(".PukFX");
  for (let section of sections) {
    let heading = section.querySelector("h2.yEACXb");
    if (heading && /r[e\u00e9]sum[e\u00e9]/i.test((heading.textContent ?? "").trim())) return section
  }
  return document.querySelector("h2.yEACXb")?.closest(".PukFX") ?? null
}
function findResumeAutofillCheckbox(root = null) {
  let scope = root ?? findResumeSection() ?? document.body,
    autofillCheckbox = scope.querySelector('input[type="checkbox"][value="autofill"]');
  if (autofillCheckbox) return autofillCheckbox;
  let checkboxes = scope.querySelectorAll(`input[type="checkbox"][jsname="${MATERIAL_INPUT_JSNAME}"]`);
  for (let checkbox of checkboxes) {
    let containerText = (checkbox.closest("div")?.textContent ?? "").toLowerCase();
    if (containerText.includes("fill out your application")
      && (containerText.includes("résumé") || containerText.includes("resume")))
      return checkbox
  }
  return null
}
async function setCheckboxChecked(checkbox, shouldCheck) {
  try {
    if (!!checkbox.checked === shouldCheck) return;
    try {
      let clickTarget = checkbox.closest('[jsname="ij0uRe"]') || checkbox.closest("label") || checkbox.parentElement || checkbox;
      if (simulateMouseClick(clickTarget),
        await (0, _delay.delay)(120),
        !!checkbox.checked === shouldCheck) return
    } catch {}
    let nativeCheckedSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "checked")?.set;
    try {
      nativeCheckedSetter ? nativeCheckedSetter.call(checkbox, shouldCheck) : checkbox.checked = shouldCheck
    } catch {
      checkbox.checked = shouldCheck
    }
    let valueTracker = checkbox?._valueTracker;
    if (valueTracker?.setValue) try {
      valueTracker.setValue(shouldCheck ? "true" : "false")
    } catch {}
    checkbox.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
      checkbox.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
      await (0, _delay.delay)(80)
  } catch {}
}
async function uncheckResumeAutofillCheckbox(root = null) {
  let autofillCheckbox = findResumeAutofillCheckbox(root);
  autofillCheckbox && await setCheckboxChecked(autofillCheckbox, false)
}
let RESUME_FILE_INPUT_SELECTORS = [
  'input[type="file"][accept*=".pdf"]', 'input[type="file"][accept*="pdf"]',
  'input[type="file"][accept*="docx"]', 'input[type="file"]'
];
function collectFileInputs(root) {
  let fileInputs = [];
  for (let selector of RESUME_FILE_INPUT_SELECTORS) {
    let nodes = root.querySelectorAll?.(selector) ?? [];
    for (let node of nodes) {
      let input = node;
      input?.type === "file" && fileInputs.push(input)
    }
  }
  return fileInputs
}
function*walkFileInputsDeep(root) {
  for (let fileInput of collectFileInputs(root)) yield fileInput;
  let container = root === document ? document.body : root,
    allNodes = container.querySelectorAll?.("*") ?? [];
  for (let node of allNodes) {
    let shadowRoot = node.shadowRoot;
    shadowRoot && (yield*walkFileInputsDeep(shadowRoot))
  }
}
function findResumeFileInput(root = null) {
  let scope = root ?? findResumeSection() ?? document.body;
  for (let fileInput of walkFileInputsDeep(scope)) return fileInput;
  if (scope === document.body) return null;
  for (let documentFileInput of walkFileInputsDeep(document)) return documentFileInput;
  return null
}
function simulateMouseClick(target) {
  scrollIntoViewCenter(target), target.focus();
  let rect = target.getBoundingClientRect(),
    clientX = rect.left + rect.width / 2,
    clientY = rect.top + rect.height / 2,
    mouseEventInit = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: clientX,
      clientY: clientY
    };
  target.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
    target.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
    target.dispatchEvent(new MouseEvent("click", mouseEventInit))
}
async function clickResumeUploadButton(section) {
  let uploadButtonNode = section.querySelector('button[jsname="tyfiuf"]')
    ?? section.querySelector('button[aria-label*="Upload résumé"]')
    ?? section.querySelector('button[aria-label*="Browse for résumé"]');
  if (!uploadButtonNode || !isElementVisible(uploadButtonNode)) return;
  let uploadButton = uploadButtonNode;
  try {
    simulateMouseClick(uploadButton), await (0, _delay.delay)(500)
  } catch (error) {
    try {
      uploadButton.click(), await (0, _delay.delay)(500)
    } catch (clickError) {}
  }
}
function findMyComputerMenuItem(root) {
  let computerItem = root.querySelector('li[data-action="nRnv8d"]');
  if (computerItem && isElementVisible(computerItem)) return computerItem;
  let menuItem = Array.from(root.querySelectorAll('[role="menuitem"]'))
    .find(item => "My computer" === (item.textContent ?? "").trim());
  return menuItem && isElementVisible(menuItem) ? menuItem : null
}
async function openResumeUploadFromComputer(section) {
  let uploadButton = section.querySelector('button[jsname="tyfiuf"]')
      ?? section.querySelector('button[aria-label*="Upload résumé"]')
      ?? section.querySelector('button[aria-label*="Browse for résumé"]'),
    clickUploadButton = async() => {
      if (uploadButton && isElementVisible(uploadButton)) try {
        simulateMouseClick(uploadButton)
      } catch (error) {
        uploadButton.click()
      }
      await (0, _delay.delay)(400)
    };
  await clickResumeUploadButton(section),
    await (0, _delay.delay)(300);
  let computerMenuItem = findMyComputerMenuItem(section) ?? findMyComputerMenuItem(document);
  if (!computerMenuItem && uploadButton) {
    await clickUploadButton();
    for (let attempt = 0; attempt < 10
      && (await (0, _delay.delay)(150),
        !(computerMenuItem = findMyComputerMenuItem(section) ?? findMyComputerMenuItem(document))); attempt++)
      ;
  }
  if (computerMenuItem)
    try {
      simulateMouseClick(computerMenuItem),
        await (0, _delay.delay)(400)
    } catch (error) {
      try {
        computerMenuItem.click(), await (0, _delay.delay)(400)
      } catch (clickError) {}
    }
}
async function waitForResumeUploaded() {
  let uploadedIndicator = await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let removeButton = document.querySelector('button[jsname="w2GZgc"]');
      if (removeButton && isElementVisible(removeButton)) return removeButton;
      let uploadedFileNode = document.querySelector(".hTZttd") ?? document.querySelector(".MDVGcb");
      if (uploadedFileNode && isElementVisible(uploadedFileNode)) return uploadedFileNode;
      let resumePreviewNode = document.querySelector(".IPeaYc") ?? document.querySelector(".RvdIu");
      return resumePreviewNode && isElementVisible(resumePreviewNode) ? resumePreviewNode : null
    },
    () => false,
    100
  );
  uploadedIndicator && await (0, _delay.delay)(200)
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  await removeResume(),
    await (0, _delay.delay)(300),
    await uncheckResumeAutofillCheckbox();
  let resumeSection = findResumeSection();
  if (!resumeSection) return false;
  let dataTransfer = null;
  try {
    dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo)
  } catch (error) {
    return false
  }
  let fileInput = findResumeFileInput(resumeSection);
  if (fileInput) return await (0, _dom.uploadFiles)(
    fileInput,
    dataTransfer,
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV"
  ),
    dataTransfer = null,
    await waitForResumeUploaded(),
    true;
  let dropZone = resumeSection.querySelector('[jsaction*="drop:"]');
  if (dropZone) {
    scrollIntoViewCenter(dropZone);
    let dragEventInit = { bubbles: true, cancelable: true, dataTransfer: dataTransfer };
    dropZone.dispatchEvent(new DragEvent("dragenter", dragEventInit)),
      dropZone.dispatchEvent(new DragEvent("dragover", dragEventInit)),
      dropZone.dispatchEvent(new DragEvent("drop", dragEventInit)),
      dataTransfer = null,
      updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
      updateFilledProgress("Resume/CV")
  } else {
    let sourceInputId = "__ti_resume_source",
      sourceInput = document.createElement("input");
    sourceInput.type = "file",
      sourceInput.id = sourceInputId,
      sourceInput.style.display = "none",
      sourceInput.files = dataTransfer.files,
      document.body.appendChild(sourceInput),
      dataTransfer = null;
    try {
      await (0, _messaging.sendToBackground)({ name: "interceptFileInputClick" })
    } catch (error) {
      return sourceInput.remove(), false
    }
    await openResumeUploadFromComputer(resumeSection),
      await (0, _delay.delay)(1e3);
    let leftoverInput = document.getElementById(sourceInputId);
    if (leftoverInput) return leftoverInput.remove(), false;
    updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
      updateFilledProgress("Resume/CV")
  }
  return await waitForResumeUploaded(), true
}
async function addHigherEducationDegreeSection(targetCount) {
  if (!targetCount || targetCount <= 0) return;
  let educationSection = (0, _rules.findHigherEducationSection)(document.body);
  if (!educationSection) return;
  let getDegreeCount = async() => (await (0, _rules.getHigherEducationRules)()).length,
    currentCount = await getDegreeCount(),
    maxClicks = 15,
    maxPolls = 25;
  for (let clickAttempt = 0; clickAttempt < maxClicks && currentCount < targetCount; clickAttempt++) {
    let addDegreeButton = educationSection.querySelector('button[jsname="nyYKid"]');
    if (!addDegreeButton || !isElementVisible(addDegreeButton)) break;
    try {
      simulateMouseClick(addDegreeButton)
    } catch (error) {
      break
    }
    for (let pollAttempt = 0; pollAttempt < maxPolls; pollAttempt++) {
      await (0, _delay.delay)(120);
      let newCount = await getDegreeCount();
      if (newCount > currentCount) {
        currentCount = newCount;
        break
      }
    }
  }
}
function getDefaultEmailFromPage(root) {
  let emailInputs = root.querySelectorAll('input[aria-label="Email address"]');
  for (let i = 0; i < emailInputs.length; i++) {
    let emailInput = emailInputs[i];
    if (emailInput && isElementVisible(emailInput)) {
      let email = (emailInput.value ?? "").trim();
      if (email) return email
    }
  }
  return ""
}
function findAdditionalEmailList(root) {
  let lists = root.querySelectorAll("ul.ikelgc");
  for (let i = 0; i < lists.length; i++) {
    let list = lists[i],
      container = list.closest("div.rbgmcb"),
      addEmailButton = container?.querySelector('button[aria-label="ADD ANOTHER EMAIL"]')
        || container?.querySelector('button[jsname="OE1plb"]');
    if (addEmailButton && isElementVisible(addEmailButton)) return list
  }
  return null
}
function findVisibleInputByAriaLabel(root, ariaLabel) {
  let inputs = root.querySelectorAll(`input[aria-label="${ariaLabel}"]`);
  for (let i = 0; i < inputs.length; i++) {
    let input = inputs[i];
    if (!input || input.disabled || input.hasAttribute("readonly")) continue;
    let rect = input.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 || null !== input.offsetParent) return input
  }
  return null
}
async function removeExcessAdditionalEmailSlots(root, keepCount) {
  let emailList = findAdditionalEmailList(root);
  if (!emailList) return;
  let slotCount = emailList.querySelectorAll("li.eaK5Pc").length;
  for (; slotCount > keepCount;) {
    let slots = emailList.querySelectorAll("li.eaK5Pc"),
      lastSlot = slots[slots.length - 1],
      deleteButton = lastSlot.querySelector('button[jsname="O5Q14"]') || lastSlot.querySelector('button[aria-label="Delete email"]');
    if (!deleteButton) break;
    try {
      simulateMouseClick(deleteButton),
        await (0, _delay.delay)(280),
        slotCount = emailList.querySelectorAll("li.eaK5Pc").length
    } catch (error) {
      break
    }
  }
}
async function removeExcessAdditionalPhoneSlots(root, additionalCount) {
  let phoneList = root.querySelector("ul.DGl2rc");
  if (!phoneList) return;
  let targetSlotCount = 1 + additionalCount,
    slotCount = phoneList.querySelectorAll("li.TFPj6d").length;
  for (; slotCount > targetSlotCount;) {
    let slots = phoneList.querySelectorAll("li.TFPj6d"),
      lastSlot = slots[slots.length - 1],
      deleteButton = lastSlot.querySelector('button[aria-label="Delete phone number"]')
        || lastSlot.querySelector('button[jsname="MSc2Zd"]');
    if (!deleteButton || !isElementVisible(deleteButton)) break;
    try {
      simulateMouseClick(deleteButton),
        await (0, _delay.delay)(200),
        slotCount = phoneList.querySelectorAll("li.TFPj6d").length
    } catch (error) {
      break
    }
  }
}
async function ensureAdditionalEmailSlots(root, targetCount) {
  if (targetCount <= 0) return;
  let emailList = findAdditionalEmailList(root);
  if (!emailList) return;
  let container = emailList.closest("div.rbgmcb"),
    addEmailButton = container?.querySelector('button[aria-label="ADD ANOTHER EMAIL"]')
      || container?.querySelector('button[jsname="OE1plb"]')
      || root.querySelector('button[aria-label="ADD ANOTHER EMAIL"]')
      || root.querySelector('button[jsname="OE1plb"]');
  if (!addEmailButton || !isElementVisible(addEmailButton)) return;
  let slotCount = emailList.querySelectorAll("li.eaK5Pc").length;
  for (; slotCount < targetCount;)
    try {
      simulateMouseClick(addEmailButton),
        await (0, _delay.delay)(220),
        slotCount = emailList.querySelectorAll("li.eaK5Pc").length
    } catch (error) {
      break
    }
  emailList.querySelectorAll("li.eaK5Pc").length
}
async function waitForAdditionalEmailInputsReady(root, emailCount, timeoutMs = 1500) {
  if (!emailCount || emailCount <= 0) return;
  let deadline = Date.now() + timeoutMs,
    isEmailInputReady = index => {
      let ariaLabel = `Additional email address ${index}`;
      return !!findVisibleInputByAriaLabel(root, ariaLabel)
    };
  for (; Date.now() < deadline;) {
    let areAllReady = true;
    for (let i = 1; i <= emailCount; i++) if (!isEmailInputReady(i)) {
      areAllReady = false;
      break
    }
    if (areAllReady) return;
    await (0, _delay.delay)(80)
  }
}
async function retryFillAdditionalEmailsIfNeeded(root, answers, emailCount) {
  if (emailCount && !(emailCount <= 0))
    for (let i = 1; i <= emailCount; i++) {
      let ariaLabel = `Additional email address ${i}`,
        expectedEmail = String(answers?.[ariaLabel] ?? "").trim();
      if (!expectedEmail) continue;
      let emailInput = findVisibleInputByAriaLabel(root, ariaLabel);
      if (!emailInput) continue;
      let currentValue = (emailInput.value ?? "").trim();
      if (!currentValue || currentValue.toLowerCase() !== expectedEmail.toLowerCase())
        try {
          await (0, _delay.delay)(250),
            await fillInputTextField(emailInput, expectedEmail, undefined)
        } catch {}
    }
}
async function ensureAdditionalPhoneSlots(root, additionalCount) {
  if (additionalCount <= 0) return;
  let phoneList = root.querySelector("ul.DGl2rc");
  if (!phoneList) return;
  let addPhoneButton = root.querySelector('button[aria-label="ADD ANOTHER PHONE"]') || root.querySelector('button[jsname="Avlt0d"]');
  if (!addPhoneButton || !isElementVisible(addPhoneButton)) return;
  let targetSlotCount = additionalCount + 1,
    slotCount = phoneList.querySelectorAll("li.TFPj6d").length;
  for (; slotCount < targetSlotCount;)
    try {
      simulateMouseClick(addPhoneButton),
        await (0, _delay.delay)(180),
        slotCount = phoneList.querySelectorAll("li.TFPj6d").length
    } catch (error) {
      break
    }
}
async function clearInputByAriaLabel(root, ariaLabel) {
  try {
    let input = root.querySelector(`input[jsname="${MATERIAL_INPUT_JSNAME}"][aria-label="${ariaLabel}"]`);
    if (!input || "" === (input.value ?? "").trim()) return;
    await fillInputTextField(input, "", undefined),
      await (0, _delay.delay)(80)
  } catch {}
}
async function resetFormBaselineBeforeFetch(root) {
  await removeExcessAdditionalEmailSlots(root, 0),
    await (0, _delay.delay)(150),
    await removeExcessAdditionalPhoneSlots(root, 0),
    await (0, _delay.delay)(150),
    await uncheckResumeAutofillCheckbox(root),
    await clearInputByAriaLabel(root, "Middle name"),
    await clearSelectedComboboxes(root)
}
async function clearSelectedComboboxes(root) {
  let comboboxes = Array.from(root.querySelectorAll('[role="combobox"][jsname="oYxtQd"]'));
  for (let combobox of comboboxes) {
    if (!isElementVisible(combobox) || combobox.disabled || "true" === combobox.getAttribute("aria-disabled")) continue;
    let fieldWrapper = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    if (!fieldWrapper) continue;
    let labelNode = fieldWrapper.querySelector('[jsname="V67aGc"]'),
      label = (labelNode?.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase(),
      selectedTextNode = fieldWrapper.querySelector('[jsname="Fb0Bif"]'),
      selectedText = (selectedTextNode?.textContent ?? "").trim();
    if (!selectedText) continue;
    let scope = combobox.closest("li.TFPj6d")
        || combobox.closest("div.rbgmcb")
        || combobox.closest('[jsname="wSASue"]')
        || fieldWrapper,
      hasPhoneInput = Array.from(scope.querySelectorAll(`input[jsname="${MATERIAL_INPUT_JSNAME}"][aria-label]`))
        .some(input => {
          if (!isElementVisible(input)) return false;
          let ariaLabel = (input.getAttribute("aria-label") ?? "").toLowerCase();
          return ariaLabel.includes("phone")
        });
    if (!selectedText.includes("+") || !hasPhoneInput)
      try {
        scrollIntoViewCenter(combobox),
          combobox.focus(),
          combobox.click(),
          await (0, _delay.delay)(200);
        let listbox = await waitForSelectListbox(combobox, label);
        if (listbox) {
          let emptyOption = listbox.querySelector('[role="option"][data-value=""]');
          emptyOption && (emptyOption.click(), await (0, _delay.delay)(100))
        }
        await collapseCombobox(combobox), await (0, _delay.delay)(50)
      } catch {
        await collapseCombobox(combobox)
      }
  }
}
function findWorkExperienceList(section) {
  return section.querySelector('ul:has(input[debugid="work-experience-city-input"])')
}
function getWorkExperienceItems(section) {
  let list = findWorkExperienceList(section);
  return list ? Array.from(list.querySelectorAll(":scope > li")) : []
}
async function ensureWorkExperienceJobSlots(section, targetCount) {
  if (!targetCount || targetCount <= 0) return;
  let getJobCount = () => getWorkExperienceItems(section).length,
    findAddJobButton = () => {
      let buttons = Array.from(section.querySelectorAll('button[jsname="fVz3ib"], button[aria-label="ADD ANOTHER JOB"]'));
      for (let i = buttons.length - 1; i >= 0; i--) {
        let button = buttons[i];
        if (!button?.isConnected || !isElementVisible(button)) continue;
        let isDisabled = button.disabled || "true" === button.getAttribute("aria-disabled");
        if (!isDisabled) return button
      }
      return null
    },
    currentCount = getJobCount(),
    remaining = Math.max(0, targetCount - currentCount),
    addJobButton = findAddJobButton();
  if (!addJobButton || !isElementVisible(addJobButton)) return;
  let maxClicks = 15, maxPolls = 25;
  for (let clickAttempt = 0; clickAttempt < maxClicks && remaining > 0; clickAttempt++) {
    let currentAddButton = findAddJobButton();
    if (!currentAddButton) break;
    try {
      simulateMouseClick(currentAddButton)
    } catch (error) {
      break
    }
    for (let pollAttempt = 0; pollAttempt < maxPolls; pollAttempt++) {
      await (0, _delay.delay)(120);
      let newCount = getJobCount();
      if (newCount > currentCount) {
        remaining = Math.max(0, targetCount - (currentCount = newCount));
        break
      }
    }
  }
}
async function removeExcessWorkExperienceSlots(section, keepCount) {
  let getJobItems = () => getWorkExperienceItems(section),
    jobCount = getJobItems().length;
  for (; jobCount > keepCount;) {
    let jobItems = getJobItems(),
      lastJob = jobItems[jobItems.length - 1],
      removeButton = lastJob?.querySelector('button[jsname="ZDV2Ke"]')
        || lastJob?.querySelector('button[aria-label="REMOVE THIS JOB"]');
    if (!removeButton || !isElementVisible(removeButton)) break;
    try {
      simulateMouseClick(removeButton),
        await (0, _delay.delay)(200),
        jobCount = getJobItems().length
    } catch (error) {
      break
    }
  }
}
async function syncWorkExperienceSlots(root, jobCount) {
  let workExperienceSection = (0, _rules.findWorkExperienceSection)(root);
  workExperienceSection
    && (await removeExcessWorkExperienceSlots(workExperienceSection, jobCount),
      await (0, _delay.delay)(150),
      jobCount > 0 && (await ensureWorkExperienceJobSlots(workExperienceSection, jobCount),
        await (0, _delay.delay)(150)))
}
async function syncContactAdditionalSlots(root, emailCount, phoneCount) {
  await removeExcessAdditionalEmailSlots(root, 0),
    await (0, _delay.delay)(150),
    await removeExcessAdditionalPhoneSlots(root, 0),
    await (0, _delay.delay)(150),
    emailCount > 0 && (await ensureAdditionalEmailSlots(root, emailCount),
      await (0, _delay.delay)(150)),
    phoneCount > 0 && (await ensureAdditionalPhoneSlots(root, phoneCount),
      await (0, _delay.delay)(150))
}
async function preFillForm() {
  let mainForm = (0, _rules.findMainForm)(),
    root = mainForm || document.body,
    removeButtonSelector = 'button[data-mdc-deletable="true"], button[aria-label="REMOVE THIS JOB"], button[jsname="ZDV2Ke"], button[aria-label="REMOVE THIS DEGREE"], button[jsname="iwpXq"]',
    maxPasses = 8;
  for (let pass = 0; pass < maxPasses; pass++) {
    let removeButtons = Array.from(root.querySelectorAll(removeButtonSelector))
      .filter(node => {
        let button = node;
        return isElementVisible(button) && !button.disabled && "true" !== button.getAttribute("aria-disabled")
      });
    if (0 === removeButtons.length) break;
    for (let i = removeButtons.length - 1; i >= 0; i--) {
      let removeButton = removeButtons[i];
      if (removeButton?.isConnected) try {
        simulateMouseClick(removeButton), await (0, _delay.delay)(30)
      } catch {}
    }
    await (0, _delay.delay)(60)
  }
  try {
    root.scrollIntoView({ block: "start", inline: "nearest" })
  } catch {}
  await (0, _delay.delay)(200);
  try {
    let scroller = document.scrollingElement || document.documentElement,
      maxScrollTop = scroller.scrollHeight - scroller.clientHeight;
    for (let step = 0; step <= 4; step++)
      scroller.scrollTop = Math.floor(maxScrollTop * step / 4),
        await (0, _delay.delay)(150);
    for (let reverseStep = 4; reverseStep >= 0; reverseStep--)
      scroller.scrollTop = Math.floor(maxScrollTop * reverseStep / 4),
        await (0, _delay.delay)(100)
  } catch {}
  await (0, _delay.delay)(150)
}
function clickSubmitButton(submitXpath) {
  if (!submitXpath) return;
  let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitXpath, document);
  submitButton && !submitButton.disabled && submitButton.click()
}
async function blurFormsField(container) {
  container && (container.click(), await (0, _delay.delay)(50)),
    document.body.click(),
    await (0, _delay.delay)(150)
}
async function fillFormsRadioGroup(rule, answer) {
  let firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  if (null == firstAnswer) return;
  let answerText = String(firstAnswer).trim(),
    radioParent = rule.$radioParent || document.body,
    radios = Array.from(radioParent.querySelectorAll('[role="radio"]'));
  if (!answerText) {
    let hasCheckedRadio = radios.some(radio => "true" === radio.getAttribute("aria-checked"));
    if (hasCheckedRadio) {
      let clearSelectionButton = radioParent.querySelector('[jsname="CeL6Qc"]');
      clearSelectionButton
        && (scrollIntoViewCenter(clearSelectionButton),
          clearSelectionButton.click(),
          await (0, _delay.delay)(120))
    }
    return
  }
  let normalizedAnswer = answerText.toLowerCase(),
    alreadySelectedRadio = radios.find(radio => "true" === radio.getAttribute("aria-checked")
      && (radio.getAttribute("data-value") || radio.getAttribute("aria-label") || "").trim().toLowerCase() === normalizedAnswer);
  if (alreadySelectedRadio) return;
  let clickRadio = async radio => {
      if (!radio) return false;
      let clickTarget = radio.closest("label") || radio;
      return scrollIntoViewCenter(clickTarget),
        clickTarget.click(),
        await (0, _delay.delay)(120),
        true
    },
    exactRadio = radios.find(radio => {
      let dataValue = (radio.getAttribute("data-value") || "").trim().toLowerCase(),
        ariaLabel = (radio.getAttribute("aria-label") || "").trim().toLowerCase();
      return dataValue === normalizedAnswer || ariaLabel === normalizedAnswer
    });
  if (await clickRadio(exactRadio)) return;
  let fuzzyRadio = radios.find(radio => {
    let dataValue = (radio.getAttribute("data-value") || "").trim().toLowerCase(),
      ariaLabel = (radio.getAttribute("aria-label") || "").trim().toLowerCase();
    return (0, _choiceMatch.isExactChoiceMatch)(dataValue, normalizedAnswer)
      || (0, _choiceMatch.isExactChoiceMatch)(ariaLabel, normalizedAnswer)
  });
  if (await clickRadio(fuzzyRadio)) return;
  let isYes = /^(yes|y|true|1)$/.test(normalizedAnswer),
    isNo = /^(no|n|false|0)$/.test(normalizedAnswer);
  if (isYes) {
    let yesRadio = radios.find(radio => "yes" === (radio.getAttribute("data-value") || "").trim().toLowerCase()
      || "yes" === (radio.getAttribute("aria-label") || "").trim().toLowerCase());
    if (await clickRadio(yesRadio)) return
  }
  if (isNo) {
    let noRadio = radios.find(radio => "no" === (radio.getAttribute("data-value") || "").trim().toLowerCase()
      || "no" === (radio.getAttribute("aria-label") || "").trim().toLowerCase());
    if (await clickRadio(noRadio)) return
  }
  await blurFormsField(radioParent)
}
async function fillFormsCheckbox(rule, answer) {
  let group = rule.$checkboxs && rule.$checkboxs[0]?.closest('[role="group"], [role="list"]') || document.body,
    checkboxes = Array.from(group.querySelectorAll('[role="checkbox"]'));
  if (0 === checkboxes.length) return;
  let selectedValues = new Set,
    answers = Array.isArray(answer) ? answer : null == answer ? [] : [answer];
  for (let answerItem of answers) {
    let answerText = String(answerItem ?? "").trim();
    answerText && selectedValues.add(answerText.toLowerCase())
  }
  for (let checkbox of checkboxes) {
    let optionValue = (checkbox.getAttribute("data-value") || checkbox.getAttribute("aria-label") || "").trim().toLowerCase(),
      isChecked = "true" === checkbox.getAttribute("aria-checked"),
      shouldCheck = selectedValues.has(optionValue);
    if (shouldCheck && !isChecked) {
      let clickTarget = checkbox.closest("label") || checkbox;
      scrollIntoViewCenter(clickTarget),
        clickTarget.click(),
        await (0, _delay.delay)(100)
    } else if (!shouldCheck && isChecked) {
      let uncheckTarget = checkbox.closest("label") || checkbox;
      scrollIntoViewCenter(uncheckTarget),
        uncheckTarget.click(),
        await (0, _delay.delay)(100)
    }
  }
  await blurFormsField(group)
}
async function fillFormsSelect(rule, answer) {
  let firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  if (null == firstAnswer) return;
  let answerText = String(firstAnswer).trim();
  if (!answerText) return;
  let normalizedAnswer = answerText.toLowerCase(),
    selectNode = rule.$input;
  if (!selectNode) return;
  scrollIntoViewCenter(selectNode),
    selectNode.click(),
    await (0, _delay.delay)(300);
  let options = Array.from(selectNode.querySelectorAll('[role="option"], [data-value]')),
    matchedOption = options.find(option => {
        let dataValue = (option.getAttribute("data-value") || "").trim().toLowerCase(),
          optionText = (option.textContent || "").trim().toLowerCase();
        return dataValue === normalizedAnswer || optionText === normalizedAnswer
      })
      || options.find(option => {
        let dataValue = (option.getAttribute("data-value") || "").trim().toLowerCase(),
          optionText = (option.textContent || "").trim().toLowerCase();
        return (0, _choiceMatch.isExactChoiceMatch)(dataValue, normalizedAnswer)
          || (0, _choiceMatch.isExactChoiceMatch)(optionText, normalizedAnswer)
      });
  matchedOption && (matchedOption.click(), await (0, _delay.delay)(150)),
    await blurFormsField(selectNode)
}
function closeFormsPickerDialog() {
  let dialogs = document.querySelectorAll("div.picker-dialog");
  for (let node of dialogs) {
    let dialog = node;
    if ("none" === dialog.style.display) continue;
    try {
      let iframe = dialog.querySelector("iframe"),
        closeButton = iframe?.contentDocument?.querySelector("button[jsname=\"IYtByb\"], button[aria-label*=\"Close\"]" /*zh*/);
      if (closeButton) {
        closeButton.click();
        return
      }
    } catch {}
    dialog.style.display = "none";
    let backdrop = dialog.previousElementSibling;
    backdrop?.classList.contains("XKSfm-Sx9Kwc-xJ5Hnf") && (backdrop.style.display = "none");
    let backdropIframe = backdrop?.previousElementSibling;
    backdropIframe?.tagName === "IFRAME" && (backdropIframe.style.display = "none")
  }
}
async function uploadFormsResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress) {
  let dataTransfer;
  let questionBlocks = document.querySelectorAll('div[jsname="WsjYwc"], div.geS5n'),
    uploadBlock = null;
  for (let block of questionBlocks)
    if (block.querySelector("div.bj084d")) {
      uploadBlock = block;
      break
    }
  if (!uploadBlock) return false;
  updateFieldRequiredStatus({ label: "Resume/CV", required: true });
  let reportMissed = () => (updateMissedProgress?.("Resume/CV"), false),
    fileList = uploadBlock.querySelector('div[role="list"][jsname="kTlJSc"]');
  if (fileList && fileList.children.length > 0) {
    let removeFileButtons = Array.from(fileList.querySelectorAll('div[role="button"][jsname="f8vM4b"]'));
    for (let removeFileButton of removeFileButtons)
      scrollIntoViewCenter(removeFileButton),
        removeFileButton.click(),
        await (0, _delay.delay)(300);
    for (let attempt = 0; attempt < 20 && 0 !== fileList.children.length; attempt++)
      await (0, _delay.delay)(300);
    if (fileList.children.length > 0) return reportMissed()
  }
  try {
    dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo)
  } catch (error) {
    return reportMissed()
  }
  let addFileButton = uploadBlock.querySelector('div[role="button"][jsname="mWZCyf"]')
    ?? uploadBlock.querySelector('div[role="button"]');
  if (!addFileButton) return reportMissed();
  scrollIntoViewCenter(addFileButton);
  let rect = addFileButton.getBoundingClientRect(),
    clientX = rect.left + rect.width / 2,
    clientY = rect.top + rect.height / 2,
    mouseEventInit = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: clientX,
      clientY: clientY
    };
  addFileButton.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
    addFileButton.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
    addFileButton.dispatchEvent(new MouseEvent("click", mouseEventInit));
  let pickerIframe = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    await (0, _delay.delay)(500);
    let dialogs = document.querySelectorAll("div.picker-dialog");
    for (let node of dialogs) {
      let dialog = node;
      if ("none" === dialog.style.display || "true" === dialog.getAttribute("aria-hidden")) continue;
      let iframe = dialog.querySelector('iframe[src*="docs.google.com/picker"]');
      if (iframe) {
        pickerIframe = iframe;
        break
      }
    }
    if (pickerIframe) break
  }
  if (!pickerIframe) return reportMissed();
  let pickerDocument = null, pickerFileInput = null;
  for (let attempt = 0; attempt < 30; attempt++) {
    await (0, _delay.delay)(500);
    try {
      if ((pickerDocument = pickerIframe.contentDocument)
        && (pickerFileInput = pickerDocument.querySelector('input[type="file"]'))) break
    } catch (error) {
      break
    }
  }
  if (!pickerFileInput || !pickerDocument) return closeFormsPickerDialog(), reportMissed();
  try {
    pickerFileInput.files = dataTransfer.files,
      pickerFileInput.dispatchEvent(new Event("change", { bubbles: true }))
  } catch {}
  let isUploaded = false;
  for (let attempt = 0; attempt < 10; attempt++) {
    await (0, _delay.delay)(500);
    let uploadedList = uploadBlock.querySelector('div[role="list"][jsname="kTlJSc"]');
    if (uploadedList && uploadedList.children.length > 0) {
      isUploaded = true;
      break
    }
  }
  if (!isUploaded) {
    let sourceInputId = "__ti_resume_source";
    try {
      pickerDocument.getElementById(sourceInputId)?.remove();
      let sourceInput = pickerDocument.createElement("input");
      sourceInput.type = "file",
        sourceInput.id = sourceInputId,
        sourceInput.style.display = "none",
        sourceInput.files = dataTransfer.files,
        pickerDocument.body.appendChild(sourceInput)
    } catch {}
    try {
      await (0, _messaging.sendToBackground)({ name: "interceptFileInputClick", body: { allFrames: true } })
    } catch {}
    await (0, _delay.delay)(300);
    let browseButton = pickerDocument.querySelector('button[jsname="PX1Pzd"]') ?? pickerDocument.querySelector(".EeNpqb button");
    browseButton && browseButton.click();
    for (let attempt = 0; attempt < 60; attempt++) {
      await (0, _delay.delay)(500);
      let uploadedList = uploadBlock.querySelector('div[role="list"][jsname="kTlJSc"]');
      if (uploadedList && uploadedList.children.length > 0) {
        isUploaded = true;
        break
      }
    }
    try {
      pickerDocument.getElementById(sourceInputId)?.remove()
    } catch {}
  }
  return (closeFormsPickerDialog(), isUploaded) ? (updateFilledProgress("Resume/CV"), true) : reportMissed()
}
async function sendAdvanceTrackingEvent(tracking, getSiteName) {
  let rules = await (0, _rules.extractRules)({ eagerSelectOptions: false, silentLog: true }),
    submitSnapshot = await (0, _rules.getFormSnapshot)(rules),
    educationSnapshot = await (0, _rules.getStructuredEducationSnapshot)(false),
    workExperienceSnapshot = (0, _rules.getStructuredWorkExperienceSnapshot)(),
    stepFingerprint = (0, _rules.getCurrentStepFingerprint)(),
    fingerprintKey = tracking.getFingerprintKey(stepFingerprint),
    autofillSnapshot = tracking.getAutofillSnapshot(fingerprintKey, stepFingerprint, submitSnapshot),
    autofillStructured = tracking.getAutofillStructured(
      fingerprintKey,
      stepFingerprint,
      { education: educationSnapshot, employment: workExperienceSnapshot }
    ),
    additionalAutofillData = {};
  Array.isArray(autofillStructured.education)
    && autofillStructured.education.length > 0
    && (additionalAutofillData.education = autofillStructured.education),
    Array.isArray(autofillStructured.employment)
      && autofillStructured.employment.length > 0
      && (additionalAutofillData.employment = autofillStructured.employment);
  let additionalSubmitData = {};
  Array.isArray(educationSnapshot)
    && educationSnapshot.length > 0
    && (additionalSubmitData.education = educationSnapshot),
    Array.isArray(workExperienceSnapshot)
      && workExperienceSnapshot.length > 0
      && (additionalSubmitData.employment = workExperienceSnapshot),
    (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
      formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
      autofillSnapshot: autofillSnapshot,
      submitSnapshot: submitSnapshot,
      additionalAutofillData: additionalAutofillData,
      additionalSubmitData: additionalSubmitData,
      source: getSiteName()
    }),
    await collapseOpenComboboxes()
}
function sendFormsAdvanceSnapshot(tracking, getSiteName) {
  let submitSnapshot = (0, _rules.getGoogleFormsSnapshot)(),
    pageFingerprint = (0, _rules.getFormsPageFingerprint)(),
    fingerprintKey = tracking.getFingerprintKey(pageFingerprint),
    autofillSnapshot = tracking.getAutofillSnapshot(fingerprintKey, pageFingerprint, submitSnapshot);
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillSnapshot,
    submitSnapshot: submitSnapshot,
    source: getSiteName()
  })
}
