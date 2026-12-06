var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preclickAddButtons", () => _addButtons.preclickAddButtons),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "syncFilledTextProgressFromCurrentValues",
    () => syncFilledTextProgressFromCurrentValues
  ),
  parcelHelpers.export(exports, "fillCustomSelectField", () => fillCustomSelectField),
  parcelHelpers.export(exports, "fillNativeMultiSelectField", () => fillNativeMultiSelectField),
  parcelHelpers.export(
    exports,
    "normalizeRecruitingCountryValue",
    () => normalizeRecruitingCountryValue
  ),
  parcelHelpers.export(
    exports,
    "getRecruitingClientStateValue",
    () => getRecruitingClientStateValue
  ),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "hasResumeUploadInput", () => hasResumeUploadInput),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "addSingleEmploymentSection", () => addSingleEmploymentSection),
  parcelHelpers.export(exports, "getVisibleEmploymentCount", () => getVisibleEmploymentCount),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "getSelectOptionsElement", () => getSelectOptionsElement);
var _constants = require("~constants"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _fieldLabel = require("~utils/fieldLabel"),
  _cancellation = require("~contents/methods/cancellation"),
  _documentUpload = require("./document-upload"),
  _addButtons = require("../adp-shared/add-buttons");
async function preFillForm() {}
function getCurrentTextValue(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return "";
  let input = rule.$input;
  if (!input || "string" != typeof input.value || input.disabled || input.readOnly) return "";
  let inputType = input.getAttribute?.("type")?.toLowerCase() || "";
  return ["hidden", "file", "button", "submit", "reset"].includes(inputType) ? "" : input.value.trim()
}
function syncFilledTextProgressFromCurrentValues(rules, fieldStatus, updateFilledProgress) {
  let filledLabels = new Set((fieldStatus.filledFields || []).map(label => (0, _fieldLabel.normalizeFieldLabel)(label)));
  for (let rule of rules) {
    let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule.label);
    !(!normalizedLabel || filledLabels.has(normalizedLabel))
      && getCurrentTextValue(rule)
      && (updateFilledProgress(rule.label),
        filledLabels.add(normalizedLabel))
  }
}
async function fillCustomSelectField(selectElement, value, location) {
  let firstValue = Array.isArray(value) ? value[0] : value,
    selectId = selectElement.getAttribute("id") || "",
    fieldLabel = getSelectFieldLabel(selectElement),
    ariaLabel = selectElement.getAttribute("aria-label") || "";
  if (isCountryField(fieldLabel, selectId, ariaLabel)) {
    let countryValue = normalizeRecruitingCountryValue(location.country);
    return !!countryValue
      && (selectElement?.tagName === "TABLE"
        ? fillDojoSelectField(selectElement, countryValue)
        : selectElement?.tagName === "SELECT"
          ? (0, _dom.fillSelectField)(selectElement, [countryValue])
          : fillMdfSelectField(selectElement, countryValue))
  }
  if (isStateProvinceField(fieldLabel, selectId, ariaLabel)) {
    let stateValue = getRecruitingClientStateValue(location);
    return !!stateValue
      && (selectElement?.tagName === "TABLE"
        ? fillDojoSelectField(selectElement, stateValue, { retryNoMatch: true })
        : selectElement?.tagName === "SELECT"
          ? (0, _dom.fillSelectField)(selectElement, [stateValue])
          : fillMdfSelectField(selectElement, stateValue))
  }
  return selectElement?.tagName === "TABLE"
    ? fillDojoSelectField(selectElement, firstValue)
    : selectElement?.tagName === "SELECT"
      ? (0, _dom.fillSelectField)(selectElement, (Array.isArray(value) ? value : [value]).map(String))
      : fillMdfSelectField(selectElement, firstValue)
}
function normalizeOptionText(text) {
  return text.replace(/[\u200B\u00a0]/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function fillNativeMultiSelectField(select, values) {
  if (!select?.isConnected || !select.multiple || select.disabled) return false;
  let normalizedAnswers = values.map(value => normalizeOptionText(String(value ?? ""))).filter(Boolean);
  if (!normalizedAnswers.length) return false;
  let enabledOptions = Array.from(select.options).filter(option => option.value && !option.disabled),
    matchedOptions = new Set;
  for (let answer of normalizedAnswers) {
    let exactMatch = enabledOptions.find(option => normalizeOptionText(option.text) === answer),
      partialMatches = enabledOptions.filter(option => {
        let optionText = normalizeOptionText(option.text);
        return optionText.includes(answer) || answer.includes(optionText)
      }),
      matchedOption = exactMatch ?? (1 === partialMatches.length ? partialMatches[0] : undefined);
    if (!matchedOption)
      return console.warn(
        "[ADP Recruiting][MultiSelect] incomplete answer match",
        { optionCount: enabledOptions.length, answerCount: normalizedAnswers.length }
      ),
        false;
    matchedOptions.add(matchedOption)
  }
  for (let option of (select.focus(), Array.from(select.options)))
    option.selected = matchedOptions.has(option);
  select.dispatchEvent(new Event("input", { bubbles: true })),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    select.blur();
  let selectedOptions = Array.from(select.selectedOptions);
  return select.isConnected
    && selectedOptions.length === matchedOptions.size
    && selectedOptions.every(selectedOption => matchedOptions.has(selectedOption))
}
function normalizeRecruitingCountryValue(country) {
  let normalizedCountry = String(country ?? "").trim().toLowerCase();
  return normalizedCountry
    ? "canada" === normalizedCountry || "ca" === normalizedCountry
      ? "Canada"
      : "us" === normalizedCountry
        || "usa" === normalizedCountry
        || "united states" === normalizedCountry
        || "united states of america" === normalizedCountry
        ? "United States"
        : ""
    : ""
}
function getRecruitingClientStateValue(location) {
  let state = String(location.state ?? "").trim();
  return state ? resolveStateName(state) || state : ""
}
function resolveStateName(state) {
  let trimmedState = state.trim();
  if (!trimmedState) return "";
  let stateCode = trimmedState.replace(/\./g, "").toUpperCase();
  if (_constants.STATE_MAP[stateCode]) return _constants.STATE_MAP[stateCode];
  let lowerState = trimmedState.toLowerCase();
  return Object.values(_constants.STATE_MAP).find(stateName => stateName.toLowerCase() === lowerState) || ""
}
function normalizeLabelKey(label) {
  return label.replace(/[^a-z]/gi, "").toLowerCase()
}
function isCountryField(fieldLabel, elementId, ariaLabel) {
  let labelKey = normalizeLabelKey(fieldLabel);
  return labelKey ? "country" === labelKey : [elementId, ariaLabel].some(candidate => "country" === normalizeLabelKey(candidate))
}
function isStateProvinceField(fieldLabel, elementId, ariaLabel) {
  let stateLabelKeys = [
      "state", "province", "stateprovince", "provincestate", "stateregion", "stateterritory",
      "stateprov", "stateprovinceterritory"
    ],
    labelKey = normalizeLabelKey(fieldLabel);
  return labelKey
    ? stateLabelKeys.includes(labelKey)
    : [elementId, ariaLabel].some(candidate => stateLabelKeys.includes(normalizeLabelKey(candidate)))
}
function getSelectFieldLabel(element) {
  let validatedField = element.closest(".mdf-validated-field"),
    mdfLabelText = validatedField?.querySelector(".mdf-label")?.textContent?.trim() || "";
  if (mdfLabelText) return mdfLabelText;
  let elementWrapper = element.closest("div.element"),
    labelText = elementWrapper?.querySelector("label")?.textContent?.trim() || "";
  return labelText || ""
}
async function fillDojoSelectField(trigger, value, options = {}) {
  if (!trigger || !String(value || "").trim()) return false;
  let maxAttempts = options.retryNoMatch ? 3 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    trigger.focus(),
      (0, _dom.triggerEvents)(trigger, ["mousedown", "mouseup", "click"]),
      await (0, _delay.delay)(0 === attempt ? 250 : 350);
    let menuOptions = getDojoMenuOptions(trigger);
    0 === menuOptions.length
      && ((0, _dom.triggerEvents)(trigger, ["mousedown", "mouseup", "click"]),
        await (0, _delay.delay)(300),
        menuOptions = getDojoMenuOptions(trigger));
    let selectResult = await selectDojoMenuOption(trigger, value, menuOptions);
    if (null !== selectResult) return selectResult;
    attempt < maxAttempts - 1 && (await closeSelectDropdown(trigger),
      await (0, _delay.delay)(350))
  }
  return console.warn(
    "[adp-recruiting][dojo-select] no-match",
    { triggerId: trigger.getAttribute("id") || "", value: value }
  ),
    false
}
async function selectDojoMenuOption(trigger, value, menuOptions) {
  for (let menuOption of menuOptions) {
    let optionText = menuOption.textContent?.trim();
    if (!(0, _answer.isMatched)(optionText, value)) continue;
    let clickTargets = getDojoMenuItemClickTargets(menuOption);
    for (let clickTarget of clickTargets)
      if ((0, _dom.triggerEvents)(clickTarget, ["mousedown", "mouseup", "click"]),
        clickTarget.click(),
        await (0, _delay.delay)(200),
        isDojoSelectValueApplied(trigger, value, optionText))
        return true;
    if (forceSetDojoStateValue(trigger, value, optionText)) return true;
    return false
  }
  return null
}
function getDojoMenuItemClickTargets(menuOption) {
  let candidates = [menuOption.closest("td.dijitMenuItemLabel"), menuOption.closest("tr"), menuOption].filter(Boolean);
  return candidates.filter((candidate, index) => candidates.indexOf(candidate) === index)
}
function isDojoSelectValueApplied(trigger, value, optionText = "") {
  let displayText = getDojoSelectDisplayText(trigger);
  return !(!displayText || /please\s+specify|select/i.test(displayText))
    && ((0, _answer.isMatched)(displayText, optionText)
      || (0, _answer.isMatched)(displayText, value)
      || (0, _answer.isMatched)(optionText, displayText))
}
function getDojoSelectDisplayText(trigger) {
  let labelElement = Array.from(trigger.querySelectorAll(".dijitSelectLabel, .dijitButtonText, [role='option']"))
    .find(node => node.textContent?.trim());
  return (labelElement?.textContent || trigger.textContent || "").trim()
}
function forceSetDojoStateValue(trigger, value, optionText = "") {
  let hiddenInput = trigger.querySelector('input[type="hidden"]');
  if (!hiddenInput) return false;
  let fieldLabel = getSelectFieldLabel(trigger),
    inputName = hiddenInput.getAttribute("name") || "",
    inputId = hiddenInput.getAttribute("id") || "",
    triggerId = trigger.getAttribute("id") || "",
    isStateField = [fieldLabel, inputName, inputId, triggerId].some(identifier => /state|province/i.test(identifier));
  if (!isStateField) return false;
  let stateName = resolveStateName(optionText || value);
  if (!stateName) return false;
  let stateCode = getStateCodeByName(stateName);
  if (!stateCode) return false;
  hiddenInput.value = stateCode,
    hiddenInput.setAttribute("value", stateCode);
  let innerLabel = trigger.querySelector(".dijitSelectLabel .label");
  innerLabel && (innerLabel.textContent = stateName);
  let selectLabel = trigger.querySelector(".dijitSelectLabel");
  return selectLabel && (selectLabel.textContent = stateName),
    (0, _dom.triggerEvents)(hiddenInput, ["input", "change"]),
    (0, _dom.triggerEvents)(trigger, ["change", "blur"]),
    isDojoSelectValueApplied(trigger, value, stateName)
}
function getStateCodeByName(stateName) {
  return Object.entries(_constants.STATE_MAP).find(([, name]) => name.toLowerCase() === stateName.trim().toLowerCase())?.[0]
    || ""
}
async function fillMdfSelectField(selectInput, value) {
  try {
    let sdfSelect = selectInput.closest("sdf-select-simple");
    if (sdfSelect) return await fillSdfSelectSimple(sdfSelect, value);
    let optionElements = await getSelectOptionsElement(selectInput, false);
    if (!optionElements) return console.error("No options found for select input:", selectInput, "options: ", optionElements),
      false;
    for (let optionElement of optionElements) {
      let optionText = optionElement.textContent?.trim();
      if ((0, _answer.isMatched)(optionText, value))
        return optionElement.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
          optionElement.click(),
          await (0, _delay.delay)(200),
          true
    }
    return false
  } finally {
    await closeSelectDropdown(selectInput)
  }
}
async function fillSdfSelectSimple(sdfSelect, value) {
  try {
    let input = sdfSelect.querySelector("input");
    if (!input) return false;
    input.focus(),
      await (0, _delay.delay)(100),
      input.click(),
      await (0, _delay.delay)(300);
    let menuId = input.getAttribute("aria-controls"), menu = null;
    if (menuId && (menu = document.getElementById(menuId)), !menu) {
      let menus = Array.from(document.querySelectorAll("menu[role='menu'], ul[role='menu']")),
        visibleMenus = menus.filter(menuElement => null !== menuElement.offsetParent && "none" !== menuElement.style.display);
      visibleMenus.length > 0 && (menu = visibleMenus[visibleMenus.length - 1])
    }
    if (!menu) return false;
    let menuItems = menu.querySelectorAll("li[role='menuitem'], li[role='option'], [role='menuitem'], [role='option']");
    for (let menuItem of menuItems) {
      let itemElement = menuItem;
      if (null === itemElement.offsetParent) continue;
      let itemText = itemElement.textContent?.trim() || "";
      if ((0, _answer.isMatched)(itemText, value))
        return itemElement.focus(),
          await (0, _delay.delay)(50),
          itemElement.click(),
          await (0, _delay.delay)(200),
          true
    }
    return false
  } catch (error) {
    return console.error("Error filling sdf-select-simple:", error),
      false
  }
}
function getResumeUploadContainer() {
  return _documentUpload.getRecruitingDocumentUploadSlot("resume")?.container || null
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadSlot = (0, _documentUpload.getRecruitingDocumentUploadSlot)("cover-letter");
  if (!uploadSlot)
    throw console.info("[ADP Recruiting][Documents] cover letter input unavailable"),
      Error("Could not find cover letter upload input");
  let isRequired = "required" === (0, _documentUpload.getRecruitingCoverLetterStatus)();
  console.info("[ADP Recruiting][Documents] uploading cover letter", { required: isRequired });
  let previousDocLink = uploadSlot.container.querySelector(".docLink a"),
    previousDocLinkHtml = previousDocLink?.outerHTML || "",
    wasChecked = !!uploadSlot.container.querySelector(".docBoxChecked"),
    dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter);
  if ((0, _cancellation.checkpoint)(), !dataTransfer.files.length)
    throw Error("Cover letter download returned no file");
  await (0, _dom.uploadFiles)(
    uploadSlot.input,
    dataTransfer,
    updateFieldRequiredStatus,
    () => {},
    "Cover Letter",
    isRequired
  );
  for (let attempt = 0; attempt < 75; attempt++) {
    (0, _cancellation.checkpoint)();
    let currentSlot = (0, _documentUpload.getRecruitingDocumentUploadSlot)("cover-letter"),
      currentDocLink = currentSlot?.container.querySelector(".docLink a"),
      isChecked = !!currentSlot?.container.querySelector(".docBoxChecked"),
      hasDocLinkChanged = !wasChecked || currentDocLink !== previousDocLink || (currentDocLink?.outerHTML || "") !== previousDocLinkHtml;
    if (isChecked && currentDocLink && hasDocLinkChanged) {
      updateFilledProgress("Cover Letter"),
        console.info("[ADP Recruiting][Documents] cover letter upload confirmed");
      return
    }
    await (0, _delay.delay)(200)
  }
  throw console.info(
    "[ADP Recruiting][Documents] cover letter upload not confirmed",
    { inputHasFile: !!uploadSlot.input.files?.length }
  ),
    Error("Cover letter upload confirmation timed out")
}
function hasResumeUploadInput() {
  return !!getResumeUploadContainer()?.querySelector('input[type="file"]')
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let container = getResumeUploadContainer();
  if (!container) throw Error("Could not find resume upload container");
  let fileInput = container.querySelector('input[type="file"]');
  if (!fileInput) throw Error("Could not find resume upload input");
  await (0, _dom.uploadFiles)(
    fileInput,
    await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV"
  )
}
async function addSingleEmploymentSection() {
  let addButton = (0, _xpath.getFirstOrderedNode)('.//div[@id="theAddRepeatButton"]');
  return addButton
    ? (addButton.focus(),
      await (0, _delay.delay)(100),
      addButton.click(),
      await (0, _delay.delay)(500),
      true)
    : (console.warn("Add Employer button not found"), false)
}
function getVisibleEmploymentCount() {
  let repeatSections = (0, _xpath.getOrderedNodesSafe)(
      './/div[starts-with(@id, "_eformrender_repeat_")]',
      document
    ),
    visibleSections = repeatSections.filter(section => {
      let computedStyle = window.getComputedStyle(section);
      return "none" !== computedStyle.display
    });
  return visibleSections.length
}
async function fillRadioGroupField(rule, values) {
  let answer = values?.[0];
  if (!answer) return false;
  let radioRule = rule;
  if (radioRule.$radios && radioRule.$radios.length > 0) {
    let radios = Array.from(radioRule.$radios),
      exactMatches = radios.filter(radio => isRadioOptionMatched(
        radio.closest("label")?.textContent?.trim() || "",
        radio.value || "",
        answer,
        true
      ));
    for (let radio of exactMatches.length ? exactMatches : radios) {
      let labelText = radio.closest("label")?.textContent?.trim() || "",
        radioValue = radio.value || "",
        isMatch = isRadioOptionMatched(labelText, radioValue, answer);
      if (!isMatch) continue;
      if (!isRadioVisible(radio)) return false;
      if (isRadioChecked(radio)) return true;
      try {
        radio.focus()
      } catch (error) {}
      if (await (0, _delay.delay)(50),
        radio.click(),
        await (0, _delay.delay)(100),
        isRadioChecked(radio)) return true;
      let label = radio.closest("label");
      if (label && (label.click(),
        await (0, _delay.delay)(50),
        isRadioChecked(radio))) return true;
      return false
    }
  }
  let radioParent = rule.$radioParent || document,
    sdfRadioButtons = Array.from(radioParent.querySelectorAll("sdf-radio-button")),
    exactSdfMatches = sdfRadioButtons.filter(sdfRadio => isRadioOptionMatched(
      sdfRadio.getAttribute("label") || "",
      sdfRadio.getAttribute("value") || "",
      answer,
      true
    ));
  for (let sdfRadio of exactSdfMatches.length ? exactSdfMatches : sdfRadioButtons) {
    let sdfLabel = sdfRadio.getAttribute("label") || "",
      sdfValue = sdfRadio.getAttribute("value") || "",
      isSdfMatch = isRadioOptionMatched(sdfLabel, sdfValue, answer);
    if (isSdfMatch) {
      if (!isRadioVisible(sdfRadio)) return false;
      let isChecked = "true" === sdfRadio.getAttribute("aria-checked");
      if (isChecked) return true;
      sdfRadio.focus(),
        await (0, _delay.delay)(50),
        sdfRadio.click(),
        await (0, _delay.delay)(100);
      let innerRadio = sdfRadio.querySelector('input[type="radio"]');
      return innerRadio && !innerRadio.checked && (innerRadio.click(), await (0, _delay.delay)(50)),
        "true" === sdfRadio.getAttribute("aria-checked") || !!innerRadio && isRadioChecked(innerRadio)
    }
  }
  return false
}
function isRadioChecked(radio) {
  return radio.checked || "true" === radio.getAttribute("aria-checked")
}
function isRadioVisible(radio) {
  let label = radio.closest("label"),
    elements = [label, radio].filter(Boolean),
    rects = elements.map(element => element.getBoundingClientRect?.()).filter(Boolean);
  if (rects.length > 0 && rects.every(rect => rect.width <= 0 || rect.height <= 0)) return false;
  let getStyle = globalThis.window?.getComputedStyle;
  return !getStyle
    || elements.every(element => {
      let computedStyle = getStyle(element);
      return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
    })
}
function isRadioOptionMatched(labelText, optionValue, answer, exactOnly = false) {
  let normalizedLabel = normalizeRadioText(labelText),
    normalizedValue = normalizeRadioText(optionValue),
    normalizedAnswer = normalizeRadioText(answer);
  return !!normalizedAnswer
    && (normalizedLabel === normalizedAnswer
      || normalizedValue === normalizedAnswer
      || (0, _answer.isMatched)(labelText, answer)
      || (0, _answer.isMatched)(optionValue, answer)
      || !exactOnly && containsAllTokens(normalizedLabel, normalizedAnswer))
}
function normalizeRadioText(text) {
  return String(text || "").replace(/[^a-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function containsAllTokens(labelText, answerText) {
  let labelTokens = new Set(tokenize(labelText)),
    answerTokens = tokenize(answerText);
  return !(answerTokens.length < 2) && !(labelTokens.size < 2) && answerTokens.every(token => labelTokens.has(token))
}
function tokenize(text) {
  return text.split(/\s+/).map(token => token.trim()).filter(token => token.length > 1)
}
async function getSelectOptionsElement(selectInput, shouldClose = true) {
  try {
    selectInput.focus?.(),
      selectInput.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
      await (0, _delay.delay)(300);
    let ariaExpanded = selectInput.getAttribute("aria-expanded");
    "false" === ariaExpanded && console.error("Dropdown is not open, unable to get options.", selectInput);
    let listboxId = selectInput?.getAttribute("aria-controls"),
      optionElements = listboxId
        ? Array.from(document.querySelectorAll(`#${listboxId} .MDFSelectBox__option, #${listboxId} .vdl-list__option`))
          .filter(optionElement => !!optionElement.textContent?.trim())
        : [];
    if (0 === optionElements.length && (optionElements = getDojoMenuOptions(selectInput)),
      0 === optionElements.length) return null;
    return optionElements
  } finally {
    shouldClose && await closeSelectDropdown(selectInput)
  }
}
function getDojoMenuOptions(trigger) {
  let triggerId = trigger.getAttribute("id") || "",
    ownedMenuId = trigger.getAttribute("aria-owns") || "";
  if (!triggerId && !ownedMenuId) return [];
  let selectors = [
    ownedMenuId ? `#${ownedMenuId} td.dijitMenuItemLabel .label, #${ownedMenuId} td.dijitMenuItemLabel` : "",
    `table[aria-labelledby="${triggerId}"] td.dijitMenuItemLabel .label`,
    `table[aria-labelledby="${triggerId}"] td.dijitMenuItemLabel`,
    `#${triggerId}_menu td.dijitMenuItemLabel .label`,
    `#${triggerId}_menu td.dijitMenuItemLabel`,
    '.dijitPopup[style*="visibility: visible"] td.dijitMenuItemLabel .label',
    '.dijitPopup[style*="visibility: visible"] td.dijitMenuItemLabel'
  ];
  for (let selector of selectors) {
    if (!selector) continue;
    let visibleOptions = Array.from(document.querySelectorAll(selector))
      .filter(optionElement => {
        if (!optionElement.textContent?.trim()) return false;
        let popup = optionElement.closest(".dijitPopup");
        if (!popup) return true;
        let popupStyle = window.getComputedStyle(popup);
        return "none" !== popupStyle.display && "hidden" !== popupStyle.visibility
      });
    if (visibleOptions.length > 0) return visibleOptions
  }
  return []
}
async function closeSelectDropdown(element) {
  let focusOutEvent = "function" == typeof FocusEvent
    ? new FocusEvent("focusout", { bubbles: true, cancelable: true, view: window })
    : new Event("focusout", { bubbles: true, cancelable: true });
  element.dispatchEvent(focusOutEvent),
    await (0, _delay.delay)(100)
}
