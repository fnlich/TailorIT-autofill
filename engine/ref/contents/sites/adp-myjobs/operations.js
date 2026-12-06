var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "expandAdpMyJobsCollapsedSection",
    () => _sections.expandAdpMyJobsCollapsedSection
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "ensureEducationSectionCount",
    () => ensureEducationSectionCount
  ),
  parcelHelpers.export(
    exports,
    "ensureEmploymentEmployerCount",
    () => ensureEmploymentEmployerCount
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "getAdpMyJobsResumeUploadDom",
    () => getAdpMyJobsResumeUploadDom
  ),
  parcelHelpers.export(exports, "hasAdpMyJobsResumeUploadUI", () => hasAdpMyJobsResumeUploadUI),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "normalizeDateToMDY", () => normalizeDateToMDY),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(
    exports,
    "getCurrentAdpMyJobsPhoneInput",
    () => getCurrentAdpMyJobsPhoneInput
  ),
  parcelHelpers.export(
    exports,
    "fillAdpMyJobsPhoneCountryCode",
    () => fillAdpMyJobsPhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "commitAdpMyJobsSdfHostValue",
    () => commitAdpMyJobsSdfHostValue
  ),
  parcelHelpers.export(exports, "fillAdpMyJobsPhoneNumber", () => fillAdpMyJobsPhoneNumber),
  parcelHelpers.export(
    exports,
    "fillAutofillInfoContactLocationSelects",
    () => fillAutofillInfoContactLocationSelects
  ),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled);
var _messaging = require("@plasmohq/messaging"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _filler = require("~contents/shared/filler"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _country = require("../adp-shared/country"),
  _deepQuery = require("./deep-query"),
  _radioOptions = require("./radio-options"),
  _sections = require("./sections");
async function setInputValueWithEvents(input, value) {
  (0, _dom.triggerEvents)(input, ["focus", "mousedown", "mouseup"]),
    input.value = value,
    (0, _dom.triggerEvents)(input, ["input", "change"]),
    await (0, _delay.delay)(300)
}
function getOwnerWindow(target) {
  let node = target;
  return node?.ownerDocument?.defaultView || window
}
function createEvent(target, eventType, eventInit) {
  let ownerWindow = getOwnerWindow(target);
  return new ownerWindow.Event(eventType, eventInit)
}
function createCustomEvent(target, eventType, eventInit) {
  let ownerWindow = getOwnerWindow(target);
  return new ownerWindow.CustomEvent(eventType, eventInit)
}
async function preFillForm(retryCount = 0) {
  await (0, _delay.delay)(200),
    retryCount > 0
      && document.querySelector('.page-content-container[aria-label="Education History"]')
      && 0 === (0, _sections.getAdpMyJobsEducationSections)().length
      && await ensureEducationSectionCount(1);
  let employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (employmentContainer) {
    let repeatingForm = employmentContainer.querySelector("rm-repeating-form"),
      hasEmployerFields = !!repeatingForm?.querySelector("sdf-input, sdf-select-simple, sdf-radio-group, sdf-checkbox")
        && !!repeatingForm?.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)");
    if (!hasEmployerFields) {
      let addEmployerButton = repeatingForm?.querySelector('sdf-button[aria-label*="Add employer" i], sdf-button[aria-label*="Add Employer" i]')
        || Array.from(repeatingForm?.querySelectorAll("sdf-button") || [])
          .find(button => (button.textContent || "").toLowerCase().includes("add employer"))
        || null;
      if (addEmployerButton) {
        await clickSdfButton(addEmployerButton);
        let startTime = Date.now();
        for (; Date.now() - startTime < 3e3;) {
          let hasVisibleLabel = !!repeatingForm?.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)");
          if (hasVisibleLabel) break;
          await (0, _delay.delay)(150)
        }
      }
    }
  }
}
async function ensureEducationSectionCount(targetCount) {
  if (!Number.isSafeInteger(targetCount) || targetCount <= 0) return;
  let educationContainer = document.querySelector('.page-content-container[aria-label="Education History"]');
  if (educationContainer)
    for (; (0, _sections.getAdpMyJobsEducationSections)().length < targetCount;) {
      let countBefore = (0, _sections.getAdpMyJobsEducationSections)().length,
        addEducationButton = Array.from(educationContainer.querySelectorAll("sdf-button"))
          .find(button => /^add (?:education|school)$/i.test((button.getAttribute("aria-label") || button.textContent || "").trim()));
      if (!addEducationButton) return;
      await clickSdfButton(addEducationButton);
      for (let i = 0; i < 30 && !((0, _sections.getAdpMyJobsEducationSections)().length > countBefore); i++)
        await (0, _delay.delay)(100);
      if ((0, _sections.getAdpMyJobsEducationSections)().length <= countBefore) return
    }
}
async function ensureEmploymentEmployerCount(targetCount) {
  if (!targetCount || targetCount <= 0) return;
  let employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (!employmentContainer) return;
  let repeatingForm = employmentContainer.querySelector("rm-repeating-form");
  if (!repeatingForm) return;
  let countEmployerBoxes = () => {
      let expandableBoxes = Array.from(repeatingForm.querySelectorAll("sdf-expandable-box")),
        employerBoxes = expandableBoxes.filter(box => {
          let headerText = (box.querySelector('[slot="header"]')?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() || "";
          return headerText.includes("employer")
        });
      return employerBoxes.length
    },
    getMaxEmployerIndex = () => {
      let formGroups = Array.from(repeatingForm.querySelectorAll("adp-form-group[data-name]")),
        maxIndex = 0;
      for (let formGroup of formGroups) {
        let dataName = formGroup.getAttribute("data-name") || "",
          indexMatch = dataName.match(/_(\d+)\s*$/);
        if (indexMatch) {
          let employerIndex = parseInt(indexMatch[1], 10);
          Number.isNaN(employerIndex) || (maxIndex = Math.max(maxIndex, employerIndex))
        }
      }
      return maxIndex
    },
    getEmployerCount = () => {
      let boxCount = countEmployerBoxes();
      if (boxCount > 0) return boxCount;
      let maxEmployerIndex = getMaxEmployerIndex();
      if (maxEmployerIndex > 0) return maxEmployerIndex;
      let removeButtons = Array.from(repeatingForm.querySelectorAll("sdf-button"))
        .filter(button => ((button.getAttribute("aria-label") || "").toLowerCase().includes("remove")
            || (button.textContent || "").toLowerCase().includes("remove"))
          && true !== button.hidden);
      return removeButtons.length > 0
        ? removeButtons.length
        : repeatingForm.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)") ? 1 : 0
    },
    currentCount = getEmployerCount(),
    missingCount = Math.max(0, targetCount - currentCount);
  if (0 !== missingCount)
    for (let i = 0; i < missingCount; i++) {
      let addEmployerButton = findAddEmployerButton(repeatingForm);
      if (!addEmployerButton) break;
      let countBefore = getEmployerCount();
      await clickSdfButton(addEmployerButton);
      let startTime = Date.now();
      for (; Date.now() - startTime < 5e3;) {
        let countNow = getEmployerCount();
        if (countNow > countBefore) break;
        await (0, _delay.delay)(150)
      }
      if ((currentCount = getEmployerCount()) <= countBefore) {
        let retryButton = findAddEmployerButton(repeatingForm);
        if (retryButton) {
          await clickSdfButton(retryButton);
          let retryStartTime = Date.now();
          for (; Date.now() - retryStartTime < 5e3;) {
            let countAfterRetry = getEmployerCount();
            if (countAfterRetry > countBefore) break;
            await (0, _delay.delay)(150)
          }
          currentCount = getEmployerCount()
        }
      }
      if (currentCount >= targetCount) break
    }
}
function findAddEmployerButton(repeatingForm) {
  let addEmployerButton = repeatingForm.querySelector('sdf-button[aria-label*="Add employer" i], sdf-button[aria-label*="Add Employer" i]')
    || Array.from(repeatingForm.querySelectorAll("sdf-button"))
      .find(button => (button.textContent || "").toLowerCase().includes("add employer"))
    || null;
  return addEmployerButton
}
function isElementEnabled(element) {
  return !!(element?.isConnected
    && !element.hasAttribute("disabled")
    && !element.matches(":disabled")
    && !element.closest('fieldset[disabled], [aria-disabled="true"]'))
}
async function clickSdfButton(sdfButton) {
  if (!isElementEnabled(sdfButton)) return;
  try {
    sdfButton.scrollIntoView?.({ block: "center", inline: "center" })
  } catch {}
  await (0, _delay.delay)(80);
  let innerButton = sdfButton.shadowRoot?.querySelector("button, [role='button']"),
    clickTarget = innerButton || sdfButton;
  isElementEnabled(sdfButton)
    && isElementEnabled(clickTarget)
    && ((0, _dom.triggerEvents)(sdfButton, ["mousedown", "mouseup"]),
      isElementEnabled(sdfButton) && isElementEnabled(clickTarget) && (clickTarget.click(), await (0, _delay.delay)(120)))
}
async function uploadResume(resumeUrl, onFieldFound, onFieldFilled) {
  let uploadDom = getAdpMyJobsResumeUploadDom();
  if (console.debug("[ADP MyJobs][ResumeUpload] surface resolved", {
    hasGroup: !!uploadDom.group,
    hasInput: !!uploadDom.input,
    hasUploadButton: !!uploadDom.uploadButton
  }),
    !uploadDom.input
      && uploadDom.uploadButton
      && (clickResumeUploadButton(uploadDom.uploadButton),
        await (0, _delay.delay)(300)),
    !uploadDom.input) {
    let resolvedDom = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let currentDom = getAdpMyJobsResumeUploadDom();
        return currentDom.input ? currentDom : null
      },
      () => false,
      80
    );
    uploadDom = resolvedDom || getAdpMyJobsResumeUploadDom()
  }
  let fileInput = uploadDom.input;
  if (!fileInput)
    return console.warn(
      "[ADP MyJobs][ResumeUpload] input not found",
      { hasGroup: !!uploadDom.group, hasUploadButton: !!uploadDom.uploadButton }
    ),
      false;
  try {
    let pdfBlob = await (0, _answer.fetchPdfAsBlob)(resumeUrl);
    await (0, _dom.uploadFiles)(fileInput, pdfBlob, () => {}, () => {}, "Resume/CV")
  } catch (error) {
    return console.error(
      "[ADP MyJobs][ResumeUpload] file assignment failed",
      { reason: error instanceof Error ? error.message : "unknown" }
    ),
      false
  }
  let hasAttachedFile = (fileInput.files?.length || 0) > 0;
  if (!hasAttachedFile) return console.warn("[ADP MyJobs][ResumeUpload] input did not retain a file"),
    false;
  let saveButton = findEnabledSaveButton(fileInput);
  console.debug(
    "[ADP MyJobs][ResumeUpload] save action resolved",
    { hasEnabledSaveButton: !!saveButton }
  ),
    saveButton && (clickResumeSaveButton(saveButton),
      await (0, _delay.delay)(300));
  let readbackState = { hasGroup: false, hasCurrentInput: false, hasEnabledPreview: false },
    uploaded = !!await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let latestDom = getAdpMyJobsResumeUploadDom();
        return !!(readbackState = readResumeUploadState(latestDom, hasAttachedFile)).hasEnabledPreview || null
      },
      () => false,
      100
    );
  return console.debug(
    "[ADP MyJobs][ResumeUpload] ADP readback",
    { uploaded: uploaded, hasAttachedFile: hasAttachedFile, ...readbackState }
  ),
    !!uploaded && (onFieldFound({ label: "Resume/CV", required: true }),
      onFieldFilled("Resume/CV"),
      true)
}
let RESUME_GROUP_SELECTOR = 'adp-form-group[data-name="resume"], adp-form-group[id$="__group__resume"]',
  RESUME_UPLOAD_BUTTON_SELECTOR = 'sdf-button[aria-label^="upload" i], [role="button"][aria-label^="upload" i], sdf-button[icon="action-refresh"], sdf-button[icon="action-upload"]',
  RESUME_PREVIEW_BUTTON_SELECTOR = 'sdf-button[aria-label^="open resume" i], [role="button"][aria-label^="open resume" i], sdf-button[icon="action-show"]',
  FILE_INPUT_SELECTOR = 'input[type="file"]',
  FOCUS_PANE_SELECTOR = "sdf-focus-pane",
  SAVE_BUTTON_SELECTOR = 'sdf-button[aria-label="save" i], button[aria-label="save" i], [role="button"][aria-label="save" i]';
function getAdpMyJobsResumeUploadDom(root = document) {
  let group = (0, _deepQuery.querySelectorDeep)(RESUME_GROUP_SELECTOR, root),
    searchRoot = group || root,
    uploadButton = (0, _deepQuery.querySelectorDeep)(RESUME_UPLOAD_BUTTON_SELECTOR, searchRoot),
    groupInput = group ? (0, _deepQuery.querySelectorDeep)(FILE_INPUT_SELECTOR, group) : null,
    fileInputs = querySelectorAllDeep(FILE_INPUT_SELECTOR, root);
  return {
    group: group,
    input: groupInput || (group || 1 !== fileInputs.length ? null : fileInputs[0]),
    uploadButton: uploadButton && isElementVisible(uploadButton) ? uploadButton : null
  }
}
function hasAdpMyJobsResumeUploadUI() {
  let{ input: input, uploadButton: uploadButton } = getAdpMyJobsResumeUploadDom();
  return !!(input || uploadButton)
}
function clickResumeUploadButton(uploadButton) {
  let innerButton = (0, _deepQuery.querySelectorDeep)("button, [role='button']", uploadButton),
    clickTarget = innerButton || uploadButton;
  (0, _dom.triggerEvents)(clickTarget, ["mousedown", "mouseup", "click"]);
  try {
    let ownerWindow = getOwnerWindow(clickTarget);
    clickTarget.dispatchEvent(new ownerWindow.MouseEvent("click", { bubbles: true, cancelable: true, composed: true }))
  } catch {}
  try {
    clickTarget.click?.()
  } catch {}
}
function clickResumeSaveButton(saveButton) {
  let innerButton = (0, _deepQuery.querySelectorDeep)("button, [role='button']", saveButton),
    clickTarget = innerButton || saveButton;
  (0, _dom.triggerEvents)(clickTarget, ["mousedown", "mouseup"]);
  try {
    clickTarget.click?.()
  } catch {}
}
function findEnabledSaveButton(fileInput) {
  let focusPane = querySelectorAllDeep(FOCUS_PANE_SELECTOR, document)
    .find(pane => isElementVisible(pane) && (0, _deepQuery.querySelectorDeep)(FILE_INPUT_SELECTOR, pane) === fileInput);
  if (!focusPane) return null;
  let saveButton = (0, _deepQuery.querySelectorDeep)(SAVE_BUTTON_SELECTOR, focusPane);
  return saveButton
    && isElementVisible(saveButton)
    && !saveButton.hasAttribute("disabled")
    && "true" !== saveButton.getAttribute("aria-disabled")
    ? saveButton
    : null
}
function readResumeUploadState({ group: group, input: input }, hasAttachedFile) {
  if (!group || !hasAttachedFile) return { hasGroup: !!group, hasCurrentInput: !!input, hasEnabledPreview: false };
  let previewButton = (0, _deepQuery.querySelectorDeep)(RESUME_PREVIEW_BUTTON_SELECTOR, group),
    hasEnabledPreview = !!(previewButton && !previewButton.hasAttribute("disabled") && "true" !== previewButton.getAttribute("aria-disabled"));
  return {
    hasGroup: true,
    hasCurrentInput: !!input,
    hasEnabledPreview: hasEnabledPreview
  }
}
async function removeResume() {
  let{ group: group } = getAdpMyJobsResumeUploadDom(),
    removeButton = group
        && querySelectorAllDeep(
            'button[aria-label*="Delete"], button[aria-label*="Remove"], button[class*="delete"], button[class*="remove"], sdf-button[aria-label*="Delete"], sdf-button[aria-label*="Remove"]',
            group
          )
          .find(button => !button.hasAttribute("disabled") && "true" !== button.getAttribute("aria-disabled"))
      || null;
  if (removeButton) {
    removeButton.click(), await (0, _delay.delay)(500);
    let confirmButton = document.querySelector('button[class*="confirm"]')
      || Array.from(document.querySelectorAll("button"))
        .find(button => {
          let buttonText = (button.textContent || "").trim().toLowerCase();
          return "confirm" === buttonText || "yes" === buttonText || "ok" === buttonText
        })
      || null;
    confirmButton && (confirmButton.click(), await (0, _delay.delay)(500))
  }
}
async function fillInputTextField(input, value) {
  if (!input
    || false === input.isConnected
    || input.disabled
    || input.readOnly
    || input.getAttribute?.("aria-disabled") === "true")
    return false;
  if (!(input instanceof HTMLInputElement) && !(input instanceof HTMLTextAreaElement)) {
    let host = input;
    (host.tagName || "").toLowerCase();
    let innerInput = (0, _deepQuery.querySelectorDeep)("input, textarea", host);
    if (innerInput) return await fillInputTextField(innerInput, value);
    try {
      host.click()
    } catch {}
    await (0, _delay.delay)(50);
    let revealedInput = (0, _deepQuery.querySelectorDeep)("input, textarea", host);
    if (revealedInput) return await setInputValueWithEvents(revealedInput, value),
      blurField(revealedInput),
      await (0, _delay.delay)(80),
      false !== revealedInput.isConnected && revealedInput.value === value;
    let wasValueSet = setSdfHostValue(host, value);
    dispatchInputAndChange(host, value),
      host.dispatchEvent(createCustomEvent(host, "sdfInput", { bubbles: true, composed: true, detail: { value: value } })),
      host.dispatchEvent(createCustomEvent(host, "sdfChange", { bubbles: true, composed: true, detail: { value: value } })),
      host.dispatchEvent(createCustomEvent(host, "valueChange", { bubbles: true, composed: true, detail: value }));
    let ownerWindow = getOwnerWindow(host);
    host.dispatchEvent(new ownerWindow.KeyboardEvent("keydown", { bubbles: true, composed: true })),
      host.dispatchEvent(new ownerWindow.KeyboardEvent("keyup", { bubbles: true, composed: true })),
      host.dispatchEvent(new ownerWindow.FocusEvent("focusout", { bubbles: true, composed: true }));
    try {
      host.blur?.()
    } catch {}
    return await (0, _delay.delay)(wasValueSet ? 120 : 200),
      wasValueSet && false !== host.isConnected && "string" == typeof host.value && host.value === value
  }
  return (await setInputValueWithEvents(input, value),
    blurField(input),
    await (0, _delay.delay)(80),
    input.getAttribute?.("aria-invalid") === "true" && input.value)
    ? (await setInputValueWithEvents(input, ""),
      blurField(input),
      console.debug(
        "[ADP MyJobs][Text] value rejected by ADP validation",
        { cleared: "" === input.value }
      ),
      false)
    : false !== input.isConnected && input.value === value
}
async function fillDateField(dateField, answer) {
  let rawDate = Array.isArray(answer) ? String(answer[0] ?? "") : String(answer ?? "");
  if (!rawDate) return false;
  let isUnavailable = element => !element?.isConnected
    || element.matches(":disabled")
    || true === element.disabled
    || null !== element.closest('[aria-disabled="true"], [aria-readonly="true"]')
    || true === element.readOnly;
  if (isUnavailable(dateField)) return false;
  let formattedDate = normalizeDateToMDY(rawDate);
  if (!formattedDate) return false;
  try {
    dateField.click()
  } catch {}
  await (0, _delay.delay)(50);
  let innerInput = (0, _deepQuery.querySelectorDeep)("input", dateField);
  if (innerInput)
    return !isUnavailable(innerInput)
      && ((0, _dom.triggerEvents)(innerInput, ["focus", "mousedown", "mouseup"]),
        !(isUnavailable(dateField) || isUnavailable(innerInput))
          && (innerInput.value = formattedDate,
            (0, _dom.triggerEvents)(innerInput, ["input", "change"]),
            await (0, _delay.delay)(300),
            blurField(innerInput),
            !isUnavailable(dateField)
              && !isUnavailable(innerInput)
              && innerInput.value === formattedDate
              && innerInput.checkValidity()
              && "true" !== innerInput.getAttribute("aria-invalid")));
  if (isUnavailable(dateField)) return false;
  try {
    dateField.value = formattedDate
  } catch {}
  try {
    dateField.setAttribute("value", formattedDate)
  } catch {}
  return (0, _dom.triggerEvents)(dateField, ["input", "change"]),
    blurField(dateField),
    await (0, _delay.delay)(200),
    !isUnavailable(dateField) && dateField.value === formattedDate && "true" !== dateField.getAttribute("aria-invalid")
}
let MONTH_ABBREVIATIONS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function normalizeDateToMDY(dateText) {
  let year, month;
  let trimmedDate = dateText.trim().replace(/T.*$/, ""),
    day = 1,
    isoMatch = trimmedDate.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?$/),
    mdyMatch = trimmedDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/),
    monthYearMatch = trimmedDate.match(/^(\d{1,2})[-/](\d{4})$/),
    monthNameMatch = trimmedDate.match(/^([a-z]{3,})\.?\s+(\d{4})$/i);
  if (isoMatch) year = Number(isoMatch[1]),
    month = Number(isoMatch[2]),
    isoMatch[3] && (day = Number(isoMatch[3]));
  else if (mdyMatch) year = Number(mdyMatch[3]),
    month = Number(mdyMatch[1]),
    day = Number(mdyMatch[2]);
  else if (monthYearMatch) year = Number(monthYearMatch[2]),
    month = Number(monthYearMatch[1]);
  else {
    if (!monthNameMatch)
      return console.debug(
        "[ADP MyJobs][Date] unsupported answer format",
        { shape: trimmedDate.replace(/\d/g, "d").replace(/[a-z]/gi, "a") }
      ),
        "";
    year = Number(monthNameMatch[2]),
      month = MONTH_ABBREVIATIONS.indexOf(monthNameMatch[1].slice(0, 3).toLowerCase()) + 1
  }
  let date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day),
    date.setUTCHours(0, 0, 0, 0),
    year < 1
      || month < 1
      || month > 12
      || day < 1
      || date.getUTCFullYear() !== year
      || date.getUTCMonth() !== month - 1
      || date.getUTCDate() !== day)
    ? ""
    : `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${String(year).padStart(4, "0")}`
}
function setSdfHostValue(host, value) {
  let wasSet = false;
  try {
    "value" in host && (host.value = value, wasSet = true)
  } catch {}
  try {
    host.setAttribute("value", value), wasSet = true
  } catch {}
  try {
    let sdfHost = host;
    "function" == typeof sdfHost.setValue && (sdfHost.setValue(value), wasSet = true),
      "function" == typeof sdfHost.setAttributeValue && (sdfHost.setAttributeValue(value), wasSet = true)
  } catch {}
  return wasSet
}
function dispatchInputAndChange(element, value) {
  let ownerWindow = getOwnerWindow(element);
  try {
    element.dispatchEvent(new ownerWindow.InputEvent(
      "input",
      { bubbles: true, composed: true, data: value, inputType: "insertText" }
    ))
  } catch {
    element.dispatchEvent(createEvent(element, "input", { bubbles: true, composed: true }))
  }
  element.dispatchEvent(createEvent(element, "change", { bubbles: true, composed: true }))
}
function blurField(element) {
  let ownerWindow = getOwnerWindow(element);
  try {
    element.dispatchEvent(new ownerWindow.FocusEvent("focusout", { bubbles: true, composed: true }))
  } catch {}
  try {
    element.blur?.()
  } catch {}
}
async function fillSelectField(field, values) {
  let label = field.label, targetValue = (values?.[0] ?? "").trim();
  if (!targetValue)
    throw new _filler.FillError(`(Select) No value to select for label: "${label}" (backend may not have returned this field)`);
  let selectElement = resolveSelectElement(field.$input, label);
  if (!selectElement) throw new _filler.FillError(`(Select) Could not find field for label: "${label}"`);
  if ("string" == typeof selectElement.tagName && "sdf-select-simple" === String(selectElement.tagName).toLowerCase()) {
    await selectSdfOption(selectElement, targetValue);
    return
  }
  if (selectElement instanceof HTMLSelectElement) {
    if (!selectElement.isConnected
      || selectElement.matches(":disabled")
      || "true" === selectElement.getAttribute("aria-disabled"))
      return false;
    selectElement.focus(), await (0, _delay.delay)(100);
    let matchedOption = Array.from(selectElement.options)
      .find(option => option.textContent?.trim().toLowerCase() === targetValue.toLowerCase()
        || option.value.toLowerCase() === targetValue.toLowerCase());
    if (matchedOption) {
      if (matchedOption.disabled
        || matchedOption.parentElement instanceof HTMLOptGroupElement && matchedOption.parentElement.disabled)
        return false;
      selectElement.value = matchedOption.value,
        selectElement.dispatchEvent(createEvent(selectElement, "input", { bubbles: true })),
        selectElement.dispatchEvent(createEvent(selectElement, "change", { bubbles: true })),
        await (0, _delay.delay)(100),
        selectElement.blur(),
        await (0, _delay.delay)(100)
    } else
      throw new _filler.FillError(`(Select) Option not found: "${targetValue}" for label: "${label}"`);
    return selectElement.isConnected
      && !selectElement.matches(":disabled")
      && "true" !== selectElement.getAttribute("aria-invalid")
      && selectElement.validity.valid
      && selectElement.value === matchedOption.value
      && selectElement.selectedOptions[0] === matchedOption
  }
  if (selectElement instanceof HTMLInputElement) {
    selectElement.focus(), await (0, _delay.delay)(150);
    let dropdownButton = selectElement.parentElement?.querySelector('button[aria-label*="Open"], button[class*="dropdown"], button[class*="arrow"]');
    dropdownButton && (dropdownButton.click(), await (0, _delay.delay)(300)),
      selectElement.value = targetValue,
      selectElement.dispatchEvent(createEvent(selectElement, "input", { bubbles: true })),
      await (0, _delay.delay)(300);
    let listboxIds = (selectElement.getAttribute("aria-controls") || selectElement.getAttribute("aria-owns") || "").split(/\s+/)
        .filter(Boolean),
      ownerDocument = selectElement.ownerDocument,
      listbox = listboxIds.length
        ? listboxIds.map(listboxId => ownerDocument.getElementById(listboxId))
          .find(candidate => candidate?.getAttribute("role") === "listbox")
        : (() => {
          let visibleListboxes = Array.from(ownerDocument.querySelectorAll('[role="listbox"]'))
            .filter(listboxElement => !listboxElement.closest('[hidden], [aria-hidden="true"], [inert]')
              && ownerDocument.defaultView?.getComputedStyle(listboxElement).display !== "none");
          return 1 === visibleListboxes.length ? visibleListboxes[0] : null
        })();
    if (listbox) {
      let optionNodes = (0, _xpath.getOrderedNodesSafe)('.//*[@role="option"]', listbox),
        matchedOptionNode = optionNodes.find(optionNode => {
          let optionText = optionNode.textContent?.trim().toLowerCase() || "";
          return (0, _choiceMatch.isExactChoiceMatch)(optionText, targetValue.toLowerCase())
        });
      matchedOptionNode && (matchedOptionNode.click(), await (0, _delay.delay)(200))
    }
    selectElement.blur(), await (0, _delay.delay)(100)
  }
}
function getPhoneFormGroup(input) {
  let rootNode = input.getRootNode?.(),
    shadowHost = rootNode?.host,
    phoneGroup = shadowHost?.closest?.("adp-form-group[data-name='phone']");
  return phoneGroup || ("undefined" != typeof document ? document.querySelector("adp-form-group[data-name='phone']") : null)
}
function getPhoneCountrySelect(input) {
  let phoneGroup = getPhoneFormGroup(input),
    phoneNumberInput = phoneGroup?.querySelector("sdf-phone-number-input");
  return phoneNumberInput
    ? (0, _deepQuery.querySelectorDeep)(
      'sdf-select-simple[embedded-context="phone-number"]',
      phoneNumberInput
    )
    : input
}
function getCurrentAdpMyJobsPhoneInput(input) {
  let phoneGroup = getPhoneFormGroup(input),
    phoneNumberInput = phoneGroup?.querySelector("sdf-phone-number-input"),
    telInput = phoneNumberInput ? (0, _deepQuery.querySelectorDeep)('input[type="tel"], input', phoneNumberInput) : null;
  return telInput || input
}
function getPhoneCountryOptions(countrySelect) {
  return getSelectOptions(countrySelect)
    .map(item => {
      let countryName = item.getAttribute("aria-label")?.trim() || item.textContent?.replace(/\s+/g, " ").trim() || "",
        iso2 = item.getAttribute("value")?.trim().toLowerCase() || "",
        country = (0, _phoneCountryCode.getCountryByIso2)(iso2);
      return {
        countryName: countryName,
        dialCode: country?.dialCode || "",
        iso2: iso2,
        label: countryName,
        element: item
      }
    })
    .filter(countryOption => countryOption.countryName && countryOption.dialCode)
}
function createPhoneCountryMatcher(targetCountry) {
  let normalizedName = normalizeText(targetCountry.countryName),
    normalizedIso2 = normalizeText(targetCountry.iso2 || "");
  return (text, ariaLabel, optionValue) => [text, ariaLabel, optionValue].some(candidate => {
    let normalizedCandidate = normalizeText(candidate);
    return normalizedCandidate === normalizedName || normalizedCandidate === normalizedIso2
  })
}
function resolveFallbackPhoneCountry(answer) {
  let iso2 = (0, _phoneCountryCode.resolvePhoneCountryIso2)({ answer: answer }),
    country = (0, _phoneCountryCode.getCountryByIso2)(iso2);
  return country
    ? {
      countryName: country.name,
      dialCode: country.dialCode,
      iso2: country.iso2,
      label: country.name,
      element: null
    }
    : null
}
async function fillAdpMyJobsPhoneCountryCode(field, values) {
  if (field.label !== _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL) return false;
  let answer = String(values?.[0] ?? "").trim(),
    countrySelect = getPhoneCountrySelect(field.$input),
    countryOptions = countrySelect ? getPhoneCountryOptions(countrySelect) : [],
    matchedOption = (0, _phoneCountryCode.findPhoneCountryOption)(
      answer,
      countryOptions,
      { bareDialPolicy: "reject-shared" }
    ),
    fallbackOption = matchedOption ? null : resolveFallbackPhoneCountry(answer),
    targetOption = matchedOption || fallbackOption,
    matcher = targetOption ? createPhoneCountryMatcher(targetOption) : undefined,
    currentMatches = !!(countrySelect && targetOption && matcher && isSdfSelectValueSelected(countrySelect, targetOption.countryName, matcher));
  if (console.debug("[ADP MyJobs][PhoneCountryCode] selection resolved", {
    hasAnswer: !!answer,
    optionCount: countryOptions.length,
    targetFound: !!matchedOption,
    fallbackTargetFound: !!fallbackOption,
    currentMatches: currentMatches
  }),
    !countrySelect || !targetOption || !matcher)
    return false;
  if (currentMatches) return true;
  await selectSdfOption(countrySelect, targetOption.countryName, matcher);
  let committed = isSdfSelectValueSelected(countrySelect, targetOption.countryName, matcher);
  return console.debug("[ADP MyJobs][PhoneCountryCode] selection committed", { committed: committed }),
    committed
}
async function commitAdpMyJobsSdfHostValue(host, value) {
  let marker = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  host.setAttribute("data-ti-sdf-target", marker);
  try {
    let response = await (0, _messaging.sendToBackground)({ name: "setAdpSdfValue", body: { marker: marker, value: value } });
    return response?.success ? String(response.value ?? "") : ""
  } catch (error) {
    return console.warn("[ADP MyJobs][SdfValue] main world write failed", { error: String(error) }),
      ""
  } finally {
    host.removeAttribute("data-ti-sdf-target")
  }
}
async function fillAdpMyJobsPhoneNumber(input, phoneNumber, commitValue = commitAdpMyJobsSdfHostValue) {
  let phoneInput = getCurrentAdpMyJobsPhoneInput(input),
    phoneHost = phoneInput.getRootNode?.()?.host,
    expectedDigits = phoneNumber.replace(/\D/g, "");
  if (!expectedDigits || phoneHost?.tagName?.toLowerCase() !== "sdf-phone-number-input") return false;
  let actualDigits = (await commitValue(phoneHost, expectedDigits)).replace(/\D/g, ""),
    committed = actualDigits.endsWith(expectedDigits) && actualDigits.length - expectedDigits.length <= 3;
  return console.debug("[ADP MyJobs][PhoneCountryCode] national phone readback", {
    expectedLength: expectedDigits.length,
    actualLength: actualDigits.length,
    committed: committed
  }),
    committed
}
async function selectCountryWithRollback(countrySelect, country) {
  let previousCountry = getSelectedOptionText(countrySelect);
  try {
    await selectSdfOption(countrySelect, country, createCountryOptionMatcher(country))
  } catch (error) {
    throw await restoreContactCountry(
      countrySelect,
      previousCountry,
      createCountryOptionMatcher(previousCountry)
    ),
      error
  }
}
async function fillAutofillInfoContactLocationSelects(contactLocation) {
  let result = { country: false, state: false },
    { country: country, state: state } = contactLocation;
  if (!country && !state) return result;
  let countrySelect = getContactLocationSelect("country");
  if (country && countrySelect && !isSdfSelectValueSelected(countrySelect, country, createCountryOptionMatcher(country))) {
    try {
      await selectCountryWithRollback(countrySelect, country)
    } catch (error) {
      console.warn("[ADP MyJobs] Failed to fill contact country:", error)
    }
    await (0, _delay.delay)(600)
  }
  result.country = !!(country && countrySelect && isSdfSelectValueSelected(countrySelect, country, createCountryOptionMatcher(country)));
  let stateSelect = getContactLocationSelect("state"),
    isCountryReady = !country || result.country;
  if (state && stateSelect && isCountryReady && !isSdfSelectValueSelected(stateSelect, state))
    try {
      await selectSdfOption(stateSelect, state)
    } catch (stateError) {
      console.warn("[ADP MyJobs] Failed to fill contact state:", stateError)
    }
  return result.state = !!(state && stateSelect && isSdfSelectValueSelected(stateSelect, state)),
    result
}
function getContactLocationSelect(groupName) {
  return findSelectByGroupName(groupName)
}
function findSelectByGroupName(groupName) {
  let normalizedName = groupName.toLowerCase(),
    formGroups = Array.from(document.querySelectorAll("adp-form-group[data-name]"))
      .filter(formGroup => formGroup.getAttribute("data-name")?.toLowerCase() === normalizedName),
    selects = formGroups.flatMap(matchedGroup => Array.from(matchedGroup.querySelectorAll("sdf-select-simple")));
  return selects.find(select => isElementVisible(select))
    || selects.find(connectedSelect => connectedSelect.isConnected)
    || null
}
function isInFormGroup(element, groupName) {
  return element?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() === groupName
}
function isVisibleSelectInGroup(element, groupName) {
  return element && isInFormGroup(element, groupName) && isElementVisible(element)
}
function isSdfSelectValueSelected(select, expectedValue, matcher) {
  let normalizedExpected = normalizeText(expectedValue);
  if (!normalizedExpected) return false;
  let matchesExpected = (text, ariaLabel = "", optionValue = "") => matcher
      ? matcher(text, ariaLabel, optionValue)
      : [text, ariaLabel, optionValue].some(candidate => normalizeText(candidate) === normalizedExpected),
    shadowRoot = select.shadowRoot,
    selectedLabel = shadowRoot?.querySelector?.("#selected-label span, [part='selected-label'] span, #selected-label")?.textContent
      || "";
  if (matchesExpected(selectedLabel)) return true;
  let selectedItems = Array.from(select.querySelectorAll('sdf-select-item[aria-selected="true"], sdf-select-item[selected]'));
  return selectedItems.some(item => matchesExpected(
    item.textContent || "",
    item.getAttribute("aria-label") || "",
    item.getAttribute("value") || ""
  ))
}
function createCountryOptionMatcher(country) {
  return (text, ariaLabel, optionValue) => [text, ariaLabel, optionValue].some(candidate => (0, _country.isAdpCountryOptionMatch)(country, candidate))
}
function getSelectedOptionText(select) {
  let shadowRoot = select.shadowRoot,
    selectedLabel = shadowRoot?.querySelector?.("#selected-label span, [part='selected-label'] span, #selected-label")?.textContent?.replace(
          /\s+/g,
          " "
        )
        .trim()
      || "";
  if (selectedLabel) return selectedLabel;
  let selectedItem = shadowRoot?.querySelector?.('sdf-select-item[aria-selected="true"], sdf-select-item[selected]')
    || select.querySelector('sdf-select-item[aria-selected="true"], sdf-select-item[selected]');
  return selectedItem?.textContent?.replace(/\s+/g, " ").trim()
    || selectedItem?.getAttribute("aria-label")?.trim()
    || selectedItem?.getAttribute("value")?.trim()
    || ""
}
async function restoreContactCountry(select, previousCountry, matcher) {
  if (!(!previousCountry || isSdfSelectValueSelected(select, previousCountry, matcher)))
    try {
      await selectSdfOption(select, previousCountry, matcher)
    } catch (error) {
      console.warn("[ADP MyJobs] Failed to restore contact country:", error)
    }
}
function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase()
}
function resolveSelectElement(input, label) {
  let labelGroupName = getGroupNameFromLabel(label),
    inputGroupName = input?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() || "",
    groupName = isMatchingGroupName(inputGroupName, labelGroupName) ? inputGroupName : labelGroupName || inputGroupName;
  if (!groupName || isVisibleSelectInGroup(input, groupName)) return input;
  let groupSelect = findSelectByGroupName(groupName);
  return groupSelect || input
}
function isMatchingGroupName(inputGroupName, labelGroupName) {
  return !!inputGroupName
    && (!labelGroupName
      || inputGroupName === labelGroupName
      || "phonetype" === labelGroupName && /^phone\d*type$/.test(inputGroupName))
}
function getGroupNameFromLabel(label) {
  let normalizedLabel = label.replace(/\u00a0/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  return "country" === normalizedLabel
    ? "country"
    : "phone type" === normalizedLabel
      ? "phonetype"
      : "state" === normalizedLabel
        || "province" === normalizedLabel
        || "state/province" === normalizedLabel
        || "state / province" === normalizedLabel
        || "province/state" === normalizedLabel
        || "province / state" === normalizedLabel
        ? "state"
        : ""
}
async function fillCheckboxField(field, values) {
  let label = field.label;
  if (!values || 0 === values.length) return;
  let checkboxes = field.$checkboxs || [];
  if (0 !== checkboxes.length)
    for (let checkbox of checkboxes) {
      if (checkbox instanceof HTMLInputElement) {
        let inputCheckbox = checkbox,
          labelElement = findCheckboxLabel(inputCheckbox),
          labelText = labelElement?.textContent?.trim().toLowerCase() || "",
          shouldCheck = values.some(answer => {
            let normalizedAnswer = String(answer).toLowerCase();
            return (0, _choiceMatch.isExactChoiceMatch)(labelText, normalizedAnswer)
              || 1 === checkboxes.length && ["true", "yes", "y", "on", "1"].includes(normalizedAnswer)
          });
        inputCheckbox.checked !== shouldCheck && (inputCheckbox.click(), await (0, _delay.delay)(100));
        continue
      }
      let sdfCheckbox = checkbox,
        isChecked = "true" === sdfCheckbox.getAttribute("aria-checked"),
        checkboxLabel = sdfCheckbox.getAttribute("label") || sdfCheckbox.textContent || (1 === checkboxes.length ? label : ""),
        shouldBeChecked = values.some(answerValue => (0, _choiceMatch.isExactChoiceMatch)(checkboxLabel, answerValue)
          || 1 === checkboxes.length && ["true", "yes", "y", "on", "1"].includes(String(answerValue).toLowerCase().trim()));
      isChecked !== shouldBeChecked && (sdfCheckbox.click(), await (0, _delay.delay)(100))
    }
}
async function fillRadioGroupFiled(field, values) {
  let label = field.label, answer = values?.[0];
  if (!answer) return;
  let radios = (field.$radios || []).filter(_radioOptions.isSdfRadioAvailable);
  if (0 === radios.length) return;
  let normalizedAnswer = String(answer).trim().toLowerCase(),
    matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios,
      normalizedAnswer,
      _radioOptions.getSdfRadioButtonText,
      radio => radio.getAttribute("value")
    );
  if (!matchedRadio) throw new _filler.FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
  let targetRadio = matchedRadio,
    radioGroup = field.$radioParent || targetRadio.closest("sdf-radio-group") || targetRadio,
    otherRadios = radios.filter(candidateRadio => candidateRadio !== targetRadio);
  await clickSdfRadio(targetRadio);
  let startTime = Date.now();
  for (; Date.now() - startTime < 1200;) {
    let isTargetChecked = "true" === targetRadio.getAttribute("aria-checked"),
      areOthersUnchecked = otherRadios.every(otherRadio => "true" !== otherRadio.getAttribute("aria-checked")),
      groupValue = radioGroup?.value;
    if (isTargetChecked && (areOthersUnchecked || groupValue)) break;
    await (0, _delay.delay)(60)
  }
  blurField(radioGroup), await (0, _delay.delay)(200)
}
function findCheckboxLabel(checkbox) {
  let associatedLabel = checkbox.labels?.[0];
  if (associatedLabel) return associatedLabel;
  let wrappingLabel = checkbox.closest("label");
  if (wrappingLabel) return wrappingLabel;
  if (checkbox.id) {
    let labelForId = document.querySelector(`label[for="${checkbox.id}"]`);
    if (labelForId) return labelForId
  }
  let container = checkbox.closest("label, div, fieldset");
  if (container) {
    let nestedLabel = container.querySelector("label");
    if (nestedLabel) return nestedLabel
  }
  return null
}
async function clickSdfRadio(radio) {
  let shadowRoot = radio.shadowRoot,
    innerControl = shadowRoot?.querySelector('[role="radio"]')
      || shadowRoot?.querySelector("button")
      || shadowRoot?.querySelector("input")
      || null,
    clickTarget = innerControl || radio;
  (0, _dom.triggerEvents)(clickTarget, ["focus", "mousedown", "mouseup"]);
  try {
    let ownerWindow = getOwnerWindow(clickTarget);
    clickTarget.dispatchEvent(new ownerWindow.MouseEvent("click", { bubbles: true, composed: true, cancelable: true }))
  } catch {}
  try {
    clickTarget.click()
  } catch {}
  if (clickTarget !== radio) {
    try {
      let radioWindow = getOwnerWindow(radio);
      radio.dispatchEvent(new radioWindow.MouseEvent("click", { bubbles: true, composed: true, cancelable: true }))
    } catch {}
    try {
      radio.click()
    } catch {}
  }
  (0, _dom.triggerEvents)(clickTarget, ["click", "change"]),
    await (0, _delay.delay)(120)
}
function findListbox(root, select) {
  let selectListbox = (0, _deepQuery.querySelectorDeep)(
    "sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content [role='listbox'], sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content #listbox, sdf-floating-pane:not(.floating-pane-hidden) .list.floating-pane-content [role='listbox'], [role='listbox'], #listbox",
    select
  );
  if (selectListbox) return selectListbox;
  let rootListbox = (0, _deepQuery.querySelectorDeep)(
    "sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content [role='listbox'], sdf-floating-pane:not(.floating-pane-hidden) .floating-pane-content #listbox, .floating-pane-content [role='listbox'], .floating-pane-content #listbox, .list.floating-pane-content [role='listbox']",
    root
  );
  if (rootListbox) return rootListbox;
  let floatingPane = (0, _deepQuery.querySelectorDeep)("sdf-floating-pane", select);
  if (floatingPane) {
    let paneListbox = (0, _deepQuery.querySelectorDeep)("[role='listbox'], #listbox", floatingPane);
    if (paneListbox) return paneListbox
  }
  return root.querySelector(".floating-pane-content #listbox")
    || root.querySelector(".list.floating-pane-content [role='listbox']")
    || root.querySelector(".floating-pane-content [role='listbox']")
    || root.querySelector("[role='listbox']")
    || (0, _deepQuery.querySelectorDeep)("[role='listbox']", select)
}
function findVisibleFilterInput(select) {
  let filterSelector = 'input[part="filter-input"], input#select-filter-input, input.filter, input[aria-label*="filter" i], input[placeholder*="Filter" i]',
    selectFilterInputs = select ? querySelectorAllDeep(filterSelector, select) : [],
    documentFilterInputs = querySelectorAllDeep(
      `sdf-floating-pane:not(.floating-pane-hidden) ${filterSelector}, ${filterSelector}`,
      document
    ),
    uniqueFilterInputs = [...selectFilterInputs, ...documentFilterInputs].filter((filterInput, index, allInputs) => allInputs.indexOf(filterInput) === index);
  return uniqueFilterInputs.find(candidateInput => isElementVisible(candidateInput)) || null
}
function clearFilterInput(filterInput) {
  try {
    filterInput.select?.()
  } catch {}
  try {
    filterInput.ownerDocument.execCommand?.("delete")
  } catch {}
  setNativeInputValue(filterInput, "")
}
function setNativeInputValue(input, value) {
  let ownerWindow = getOwnerWindow(input),
    valueDescriptor = Object.getOwnPropertyDescriptor(ownerWindow.HTMLInputElement.prototype, "value");
  valueDescriptor?.set?.call(input, value)
}
function dispatchFilterInputEvents(filterInput, filterText, select, eventOptions = {}) {
  let ownerWindow = getOwnerWindow(filterInput),
    inputData = eventOptions.data ?? filterText,
    key = eventOptions.key ?? (1 === inputData.length ? inputData : "Unidentified"),
    code = eventOptions.code ?? getKeyboardCode(key);
  filterInput.dispatchEvent(new ownerWindow.KeyboardEvent(
    "keydown",
    { bubbles: true, cancelable: true, composed: true, key: key, code: code }
  )),
    inputData
      && filterInput.dispatchEvent(new ownerWindow.KeyboardEvent(
        "keypress",
        { bubbles: true, cancelable: true, composed: true, key: key, code: code }
      ));
  try {
    filterInput.dispatchEvent(new ownerWindow.InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      composed: true,
      data: inputData,
      inputType: eventOptions.inputType || (inputData ? "insertText" : "deleteContentBackward")
    }))
  } catch {}
  filterInput.dispatchEvent(new ownerWindow.InputEvent("input", {
    bubbles: true,
    cancelable: true,
    composed: true,
    data: inputData,
    inputType: eventOptions.inputType || (inputData ? "insertText" : "deleteContentBackward")
  })),
    filterInput.dispatchEvent(new ownerWindow.CustomEvent(
      "sdfFilter",
      { bubbles: true, cancelable: true, composed: true, detail: filterText }
    )),
    filterInput.dispatchEvent(new ownerWindow.CustomEvent("sdfFilter", {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: { value: filterText, filterText: filterText, search: filterText }
    }));
  try {
    select?.setAttribute("search", filterText)
  } catch {}
  select?.dispatchEvent(new ownerWindow.CustomEvent(
    "sdfFilter",
    { bubbles: true, cancelable: true, composed: true, detail: filterText }
  )),
    select?.dispatchEvent(new ownerWindow.CustomEvent("sdfFilter", {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: { value: filterText, filterText: filterText, search: filterText }
    })),
    filterInput.dispatchEvent(new ownerWindow.KeyboardEvent(
      "keyup",
      { bubbles: true, cancelable: true, composed: true, key: key, code: code }
    )),
    filterInput.dispatchEvent(new ownerWindow.Event("change", { bubbles: true, cancelable: true, composed: true }))
}
function getKeyboardCode(key) {
  return /^[a-z]$/i.test(key)
    ? `Key${key.toUpperCase()}`
    : /^[0-9]$/.test(key) ? `Digit${key}` : " " === key ? "Space" : "Backspace" === key ? "Backspace" : ""
}
function getSelectItemsInViewport() {
  let selectItems = querySelectorAllDeep("sdf-select-item", document.body),
    viewportWidth = document.documentElement.clientWidth,
    viewportHeight = document.documentElement.clientHeight;
  return selectItems.filter(item => {
    let rect = item.getBoundingClientRect?.();
    return !!rect
      && !(rect.width <= 0)
      && !(rect.height <= 0)
      && rect.top < viewportHeight
      && rect.left < viewportWidth
      && rect.bottom > 0
      && rect.right > 0
  })
}
function getSelectOptions(select) {
  let shadowRoot = select.shadowRoot,
    shadowOptions = shadowRoot ? Array.from(shadowRoot.querySelectorAll("sdf-select-item, [role='option']")) : [];
  return shadowOptions.length > 0
    ? shadowOptions.filter(option => {
      let optionText = option.textContent?.replace(/\s+/g, " ").trim()
        || option.getAttribute("aria-label")?.trim()
        || option.getAttribute("value")?.trim()
        || "";
      return !!optionText
    })
    : querySelectorAllDeep("sdf-select-item, [role='option']", select)
}
function getListboxOptions(listbox) {
  let selectItems = Array.from(listbox.querySelectorAll("sdf-select-item")),
    roleOptions = Array.from(listbox.querySelectorAll("[role='option']"));
  return selectItems.length > 0 ? selectItems : roleOptions
}
function isElementVisible(element) {
  if (!element) return false;
  let computedStyle = window.getComputedStyle(element);
  if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
  let rect = element.getBoundingClientRect?.();
  return !!rect && rect.width > 0 && rect.height > 0
}
function getVisibleSelectOptions(select) {
  let listbox = findListbox(document, select);
  if (isElementVisible(listbox)) {
    let listboxOptions = getListboxOptions(listbox);
    if (listboxOptions.length > 0) return listboxOptions
  }
  let visibleOptions = getSelectOptions(select).filter(option => isElementVisible(option));
  return visibleOptions.length > 0 ? visibleOptions : getSelectItemsInViewport()
}
async function selectSdfOption(select, optionText, matcher) {
  let trimmedText = optionText.trim(),
    lowerText = trimmedText.toLowerCase();
  await (0, _sections.expandAdpMyJobsCollapsedSection)(select);
  let selectInput = getVisibleSelectInput(select),
    triggerElement = (0, _deepQuery.querySelectorDeep)(
      ".trigger-button[role='button'], [part='frame'][role='button'], [role='button'][aria-expanded], [part='input-container'], .select-input, sdf-icon.expansion-control, [part='expansion-trigger-control']",
      select
    ),
    trigger = selectInput
      || (triggerElement && isElementVisible(triggerElement) ? triggerElement : null)
      || Array.from(select.querySelectorAll("button"))
        .find(button => {
          let buttonId = (button.id || "").toLowerCase(),
            ariaLabel = (button.getAttribute("aria-label") || "").toLowerCase();
          return !buttonId.includes("clear") && !ariaLabel.includes("clear")
        })
      || select;
  selectInput && (selectInput.focus(), await (0, _delay.delay)(80)),
    await dispatchPointerClick(trigger),
    await (0, _delay.delay)(350);
  let listbox = findListbox(document, select);
  isElementVisible(listbox) || (await dispatchPointerClick(select),
    await (0, _delay.delay)(350));
  let options = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    let visibleOptions = getVisibleSelectOptions(select);
    if (visibleOptions.length > 0) {
      options = visibleOptions;
      break
    }
    let currentListbox = findListbox(document, select),
      isListboxVisible = isElementVisible(currentListbox);
    if (currentListbox && isListboxVisible) {
      let selectItems = Array.from(currentListbox.querySelectorAll("sdf-select-item")),
        roleOptions = Array.from(currentListbox.querySelectorAll("[role='option']")),
        listboxOptions = selectItems.length > 0 ? selectItems : roleOptions;
      if (listboxOptions.length > 0) {
        options = listboxOptions;
        break
      }
    }
    await (0, _delay.delay)(100)
  }
  if (0 === options.length && (options = getSelectItemsInViewport()),
    0 === options.length)
    throw new _filler.FillError(`(Select) No options found for: "${trimmedText}"`);
  let matchIndex = findMatchingOptionIndex(options, trimmedText, lowerText, matcher);
  if (matchIndex < 0) {
    await resetSelectFilter(select);
    let scrolledOption = await findOptionByScrollingToIndex(select, trimmedText, lowerText, matcher);
    scrolledOption && (options = [scrolledOption], matchIndex = 0)
  }
  if (matchIndex < 0) {
    let lazyLoadedOption = await findOptionByScrollingList(select, trimmedText, lowerText, matcher);
    lazyLoadedOption && (options = [lazyLoadedOption], matchIndex = 0)
  }
  if (matchIndex < 0)
    for (let retryAttempt = 0; retryAttempt < 35; retryAttempt++) {
      let retryListbox = findListbox(document, select),
        retryOptions = getVisibleSelectOptions(select);
      if (0 === retryOptions.length
        && retryListbox
        && isElementVisible(retryListbox)
        && retryOptions.push(...Array.from(retryListbox.querySelectorAll("sdf-select-item, [role='option']"))),
        0 === retryOptions.length && retryOptions.push(...getSelectItemsInViewport()),
        retryOptions.length > 0
          && (matchIndex = findMatchingOptionIndex(options = retryOptions, trimmedText, lowerText, matcher)) >= 0)
        break;
      await (0, _delay.delay)(100)
    }
  if (matchIndex < 0)
    throw document.body.click(),
      new _filler.FillError(`(Select) Option "${optionText}" not found in list`);
  let targetOption = options[matchIndex],
    optionValue = targetOption.getAttribute("value");
  if (await clickSelectOption(targetOption, select, optionValue),
    await (0, _delay.delay)(400),
    !isSdfSelectValueSelected(select, trimmedText, matcher))
    throw new _filler.FillError(`(Select) Option "${optionText}" was not selected`);
  closeSelectDropdown(select), blurField(select)
}
async function dispatchPointerClick(element) {
  try {
    element.scrollIntoView?.({ block: "center", inline: "nearest" })
  } catch {}
  await (0, _delay.delay)(50);
  let ownerWindow = getOwnerWindow(element),
    eventInit = { bubbles: true, cancelable: true, composed: true, view: ownerWindow };
  try {
    element.dispatchEvent(new ownerWindow.PointerEvent("pointerdown", eventInit)),
      element.dispatchEvent(new ownerWindow.PointerEvent("pointerup", eventInit))
  } catch {}
  try {
    element.dispatchEvent(new ownerWindow.MouseEvent("mousedown", eventInit)),
      element.dispatchEvent(new ownerWindow.MouseEvent("mouseup", eventInit)),
      element.dispatchEvent(new ownerWindow.MouseEvent("click", eventInit))
  } catch {
    (0, _dom.triggerEvents)(element, ["mousedown", "mouseup", "click"])
  }
}
async function resetSelectFilter(select) {
  let filterInput = findVisibleFilterInput(select);
  if (!filterInput?.value) return;
  let clearButton = findFilterClearButton(select);
  clearButton && (await dispatchPointerClick(clearButton),
    await (0, _delay.delay)(250)),
    filterInput.value
      && (clearFilterInput(filterInput),
        dispatchFilterInputEvents(filterInput, "", select, { inputType: "deleteContentBackward" }),
        await (0, _delay.delay)(250)),
    closeSelectDropdown(select),
    await (0, _delay.delay)(150),
    await dispatchPointerClick(select),
    await (0, _delay.delay)(350)
}
function findFilterClearButton(select) {
  let clearButtonSelector = 'button.filter-input-clear, button[aria-label="[CLEAR_BUTTON]"], [role="button"].filter-input-clear',
    clearButtons = querySelectorAllDeep(clearButtonSelector, select);
  return clearButtons.find(button => isElementVisible(button)) || null
}
function getVisibleSelectInput(select) {
  let input = (0, _deepQuery.querySelectorDeep)("input", select);
  return input && isElementVisible(input) ? input : null
}
async function findOptionByScrollingToIndex(select, optionText, lowerText, matcher) {
  let allOptions = getSelectOptions(select),
    optionIndex = findMatchingOptionIndex(allOptions, optionText, lowerText, matcher);
  if (optionIndex < 0) return null;
  try {
    allOptions[optionIndex].scrollIntoView({ block: "center", inline: "nearest" })
  } catch {}
  await scrollListboxToIndex(select, optionIndex),
    await (0, _delay.delay)(350);
  let visibleOptions = getVisibleSelectOptions(select),
    visibleIndex = findMatchingOptionIndex(visibleOptions, optionText, lowerText, matcher);
  if (visibleIndex >= 0) return visibleOptions[visibleIndex];
  let targetOption = allOptions[optionIndex];
  return isElementVisible(targetOption) ? targetOption : null
}
async function scrollListboxToIndex(select, optionIndex) {
  let listbox = findListbox(document, select),
    visibleOptions = getVisibleSelectOptions(select),
    scrollContainer = findScrollableAncestor(listbox, visibleOptions),
    scrollTarget = scrollContainer || listbox;
  if (!scrollTarget || optionIndex < 0) return;
  let optionHeights = visibleOptions.map(option => option.getBoundingClientRect?.().height || 0).filter(height => height > 0),
    optionHeight = optionHeights[0] || 40,
    viewportHeight = scrollContainer?.clientHeight || listbox?.clientHeight || 6 * optionHeight,
    scrollTop = Math.max(0, optionIndex * optionHeight - Math.floor(viewportHeight / 2));
  try {
    scrollTarget.scrollTop = scrollTop;
    let ownerWindow = getOwnerWindow(scrollTarget);
    scrollTarget.dispatchEvent(new ownerWindow.WheelEvent(
      "wheel",
      { bubbles: true, cancelable: true, composed: true, deltaY: scrollTop }
    )),
      scrollTarget.dispatchEvent(createEvent(scrollTarget, "scroll", { bubbles: true }))
  } catch {}
  await (0, _delay.delay)(250)
}
let SCROLL_STALL_TIMEOUT_MS = 4e3,
  SCROLL_SEARCH_TIMEOUT_MS = 2e4;
async function findOptionByScrollingList(select, optionText, lowerText, matcher) {
  clearFilterValue(select), await (0, _delay.delay)(250);
  let startTime = Date.now(),
    lastChangeTime = startTime,
    lastSignature = "";
  for (let attempt = 0; attempt < 80; attempt++) {
    let visibleOptions = getVisibleSelectOptions(select),
      matchIndex = findMatchingOptionIndex(visibleOptions, optionText, lowerText, matcher);
    if (matchIndex >= 0) return visibleOptions[matchIndex];
    let signature = getOptionsSignature(visibleOptions);
    if (signature !== lastSignature) lastSignature = signature, lastChangeTime = Date.now();
    else if (Date.now() - lastChangeTime >= SCROLL_STALL_TIMEOUT_MS) break;
    if (Date.now() - startTime >= SCROLL_SEARCH_TIMEOUT_MS) break;
    await scrollListboxDown(select, visibleOptions)
  }
  return null
}
function clearFilterValue(select) {
  let filterInput = (0, _deepQuery.querySelectorDeep)(
    'input[part="filter-input"], input#select-filter-input, input.filter, input[aria-label*="filter" i], input[placeholder*="Filter" i]',
    select
  );
  filterInput
    && filterInput.value
    && (setNativeInputValue(filterInput, ""),
      dispatchFilterInputEvents(filterInput, "", select, { inputType: "deleteContentBackward" }))
}
async function scrollListboxDown(select, options) {
  let listbox = findListbox(document, select),
    scrollContainer = findScrollableAncestor(listbox, options),
    wheelTarget = scrollContainer || listbox || options[options.length - 1] || select,
    lastOption = options[options.length - 1];
  try {
    lastOption?.scrollIntoView({ block: "end", inline: "nearest" })
  } catch {}
  try {
    if (scrollContainer) {
      let ownerWindow = getOwnerWindow(scrollContainer);
      scrollContainer.scrollTop = Math.min(
        scrollContainer.scrollHeight,
        scrollContainer.scrollTop + Math.max(360, scrollContainer.clientHeight)
      ),
        scrollContainer.dispatchEvent(new ownerWindow.WheelEvent(
          "wheel",
          { bubbles: true, cancelable: true, composed: true, deltaY: 900 }
        )),
        scrollContainer.dispatchEvent(createEvent(scrollContainer, "scroll", { bubbles: true }))
    } else
      listbox
        && (listbox.scrollTop = listbox.scrollHeight,
          listbox.dispatchEvent(createEvent(listbox, "scroll", { bubbles: true })))
  } catch {}
  try {
    let wheelWindow = getOwnerWindow(wheelTarget);
    wheelTarget.dispatchEvent(new wheelWindow.WheelEvent(
      "wheel",
      { bubbles: true, cancelable: true, composed: true, deltaY: 900 }
    ))
  } catch {}
  await (0, _delay.delay)(350)
}
function findScrollableAncestor(listbox, options) {
  let ancestor = (listbox || options[options.length - 1])?.parentElement || null;
  for (; ancestor && ancestor !== document.body;) {
    let computedStyle = window.getComputedStyle(ancestor),
      isScrollable = ancestor.scrollHeight > ancestor.clientHeight && ["auto", "scroll", "overlay"].includes(computedStyle.overflowY);
    if (isScrollable) return ancestor;
    ancestor = ancestor.parentElement
  }
  return null
}
function getOptionsSignature(options) {
  let lastOptionTexts = options.slice(-3)
    .map(option => (option.textContent || option.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim());
  return`${options.length}:${lastOptionTexts.join("|")}`
}
function closeSelectDropdown(select) {
  let ownerWindow = getOwnerWindow(select || document.body);
  try {
    document.dispatchEvent(new ownerWindow.KeyboardEvent(
      "keydown",
      { bubbles: true, cancelable: true, composed: true, key: "Escape", code: "Escape" }
    )),
      document.dispatchEvent(new ownerWindow.KeyboardEvent(
        "keyup",
        { bubbles: true, cancelable: true, composed: true, key: "Escape", code: "Escape" }
      ))
  } catch {}
  try {
    document.body.click()
  } catch {}
  let openSelects = Array.from(document.querySelectorAll("sdf-select-simple.open"));
  for (let openSelect of openSelects)
    openSelect.classList.remove("open"),
      hideFloatingPanes(openSelect),
      blurField(openSelect);
  select?.classList.remove("open"),
    select && hideFloatingPanes(select)
}
function hideFloatingPanes(select) {
  let floatingPanes = querySelectorAllDeep("sdf-floating-pane", select);
  for (let pane of floatingPanes)
    pane.classList.add("floating-pane-hidden"),
      pane.setAttribute("aria-hidden", "true")
}
async function clickSelectOption(option, _select, _optionValue) {
  try {
    option.scrollIntoView({ block: "nearest", inline: "nearest" }),
      await (0, _delay.delay)(80);
    let innerSpan = option.querySelector("span"),
      clickTarget = innerSpan || option,
      ownerWindow = getOwnerWindow(clickTarget),
      eventInit = { bubbles: true, cancelable: true, composed: true, view: ownerWindow };
    try {
      clickTarget.dispatchEvent(new ownerWindow.PointerEvent("pointerdown", eventInit)),
        clickTarget.dispatchEvent(new ownerWindow.PointerEvent("pointerup", eventInit))
    } catch {}
    try {
      clickTarget.dispatchEvent(new ownerWindow.MouseEvent("mousedown", eventInit)),
        clickTarget.dispatchEvent(new ownerWindow.MouseEvent("mouseup", eventInit))
    } catch {
      (0, _dom.triggerEvents)(clickTarget, ["mousedown", "mouseup"])
    }
    await (0, _delay.delay)(50);
    try {
      clickTarget.dispatchEvent(new ownerWindow.MouseEvent(
        "click",
        { bubbles: true, cancelable: true, composed: true, view: ownerWindow }
      ))
    } catch {}
    try {
      clickTarget.click()
    } catch {}
    if (innerSpan) {
      let optionWindow = getOwnerWindow(option);
      try {
        option.dispatchEvent(new optionWindow.MouseEvent(
          "mousedown",
          { bubbles: true, cancelable: true, composed: true, view: optionWindow }
        )),
          option.dispatchEvent(new optionWindow.MouseEvent(
            "click",
            { bubbles: true, cancelable: true, composed: true, view: optionWindow }
          ))
      } catch {
        (0, _dom.triggerEvents)(option, ["mousedown", "click"])
      }
      option.click()
    }
    await (0, _delay.delay)(150)
  } catch {}
}
function findMatchingOptionIndex(options, optionText, lowerText, matcher) {
  for (let i = 0; i < options.length; i++) {
    let option = options[i],
      text = (option.textContent || "").replace(/\s+/g, " ").trim().toLowerCase(),
      ariaLabel = (option.getAttribute("aria-label") || "").trim().toLowerCase(),
      lowerValue = (option.getAttribute("value") || "").trim().toLowerCase(),
      rawValue = (option.getAttribute("value") || "").trim();
    if (matcher?.(option.textContent || "", option.getAttribute("aria-label") || "", rawValue)
      || !matcher
        && (text && (0, _choiceMatch.isExactChoiceMatch)(text, lowerText)
          || ariaLabel && (0, _choiceMatch.isExactChoiceMatch)(ariaLabel, lowerText)
          || lowerValue
            && (lowerValue === lowerText || rawValue === optionText || (0, _choiceMatch.isExactChoiceMatch)(lowerValue, lowerText))))
      return i
  }
  return -1
}
function querySelectorAllDeep(selector, root = document) {
  let rootNode = root,
    matches = [],
    collectMatches = node => {
      matches.push(...Array.from(node.querySelectorAll(selector)))
    };
  collectMatches(rootNode);
  let queue = [],
    enqueueChildren = element => {
      if (element instanceof ShadowRoot) {
        queue.push(...Array.from(element.children));
        return
      }
      element.shadowRoot && queue.push(element.shadowRoot),
        queue.push(...Array.from(element.children))
    };
  for (rootNode instanceof Document
    ? queue.push(...Array.from(rootNode.documentElement.children))
    : (rootNode instanceof HTMLElement && rootNode.shadowRoot && queue.push(rootNode.shadowRoot),
      queue.push(...Array.from(rootNode.children))); queue.length;) {
    let currentNode = queue.shift();
    collectMatches(currentNode), enqueueChildren(currentNode)
  }
  return Array.from(new Set(matches))
}
