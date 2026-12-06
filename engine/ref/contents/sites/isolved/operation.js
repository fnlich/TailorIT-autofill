var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "hasResumeUploadUI", () => hasResumeUploadUI),
  parcelHelpers.export(exports, "clickButtonAndWait", () => clickButtonAndWait),
  parcelHelpers.export(exports, "submitEducationSection", () => submitEducationSection),
  parcelHelpers.export(exports, "submitEmploymentSection", () => submitEmploymentSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "removeResume", () => removeResume);
var _answer = require("~contents/methods/answer"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _cancellation = require("~contents/methods/cancellation"),
  _inlineAuth = require("./inline-auth"),
  _rules = require("./rules");
function isSourceSelect(select) {
  return "source_id" === select.id || "source_id" === select.name
}
async function preFillForm() {
  await (0, _delay.delay)(500),
    await (0, _inlineAuth.prepareInlineAuthEmail)(),
    (0, _inlineAuth.hasInlineAuthUI)() || await checkInfoUseConsent()
}
async function checkInfoUseConsent() {
  let consentCheckbox = document.querySelector('input[type="checkbox"]#info_use_consent, input[type="checkbox"][name="info_use_consent"]');
  !consentCheckbox
    || (0, _rules.isNonApplicationElement)(consentCheckbox)
    || consentCheckbox.checked
    || (0, _rules.isElementDisabled)(consentCheckbox)
    || (consentCheckbox.focus(),
      consentCheckbox.click(),
      await (0, _delay.delay)(50),
      consentCheckbox.blur())
}
async function fillInputTextField(input, text) {
  if ((0, _rules.isElementDisabled)(input)) return;
  input.focus(),
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
    await (0, _delay.delay)(100);
  let valueSetter = Object.getOwnPropertyDescriptor(
    input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  valueSetter ? valueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(50),
    valueSetter ? valueSetter.call(input, text) : input.value = text,
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    await (0, _delay.delay)(100),
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
    input.blur(),
    await (0, _delay.delay)(100)
}
async function fillSelectField(rule, answer) {
  let answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (!answerValue) return;
  let input = rule.$input;
  if (input instanceof HTMLSelectElement) {
    if ((0, _rules.isElementDisabled)(input)) return;
    input.focus(), await (0, _delay.delay)(100);
    let options = Array.from(input.options),
      matchedOption = options.find(option => option.textContent?.trim().toLowerCase() === String(answerValue).toLowerCase())
        || options.find(option => option.value.toLowerCase() === String(answerValue).toLowerCase());
    if (matchedOption) {
      if (("source_type_id" === input.id || "source_type_id" === input.name || "country_id" === input.id || "country_id" === input.name)
        && input.value === matchedOption.value) {
        input.blur();
        return
      }
      if (isSourceSelect(input)) {
        let optionIndex = options.indexOf(matchedOption),
          selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set,
          valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
        input.selectedIndex = optionIndex,
          selectedIndexSetter?.call(input, optionIndex),
          valueSetter?.call(input, matchedOption.value),
          matchedOption.selected = true
      } else input.value = matchedOption.value;
      input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100)
    }
    input.blur(), await (0, _delay.delay)(100);
    return
  }
  if (input instanceof HTMLElement) {
    if ((0, _rules.isElementDisabled)(input)) return;
    input.click(), await (0, _delay.delay)(300);
    let dropdown = document.querySelector('[role="listbox"], [class*="dropdown"], [class*="options"]');
    if (dropdown) {
      let optionElements = Array.from(dropdown.querySelectorAll('[role="option"], li, [class*="option"]')),
        matchedOptionElement = optionElements.find(optionElement => optionElement.textContent?.trim().toLowerCase() === String(answerValue).toLowerCase());
      matchedOptionElement
        ? (matchedOptionElement.click(), await (0, _delay.delay)(200))
        : (document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
          await (0, _delay.delay)(100))
    }
  }
}
async function fillCheckboxField(rule, answers) {
  if (!answers || 0 === answers.length) return;
  let checkboxes = rule.$checkboxs || [rule.$input];
  for (let answer of answers) {
    if (1 === checkboxes.length) {
      let singleCheckbox = checkboxes[0];
      if ((0, _rules.isElementDisabled)(singleCheckbox)) return;
      let singleLabelElement = document.querySelector(`label[for="${singleCheckbox.id}"]`),
        singleLabelText = singleLabelElement?.textContent?.trim()
          || singleCheckbox.closest("label")?.textContent?.trim()
          || singleCheckbox.value
          || "",
        normalizedAnswer = String(answer).toLowerCase().trim(),
        shouldCheck = "yes" === normalizedAnswer
          || "true" === normalizedAnswer
          || "1" === normalizedAnswer
          || normalizedAnswer === singleLabelText.toLowerCase().trim()
          || normalizedAnswer === singleCheckbox.value.toLowerCase().trim();
      singleCheckbox.checked !== shouldCheck
        && (singleCheckbox.focus(),
          await (0, _delay.delay)(50),
          singleCheckbox.click(),
          await (0, _delay.delay)(100),
          singleCheckbox.blur(),
          await (0, _delay.delay)(50));
      return
    }
    for (let checkbox of checkboxes) {
      if ((0, _rules.isElementDisabled)(checkbox)) continue;
      let labelElement = document.querySelector(`label[for="${checkbox.id}"]`),
        labelText = labelElement?.textContent?.trim() || checkbox.closest("label")?.textContent?.trim() || checkbox.value || "";
      if (labelText.toLowerCase() === String(answer).toLowerCase()
        || checkbox.value.toLowerCase() === String(answer).toLowerCase()) {
        checkbox.checked
          || (checkbox.focus(),
            await (0, _delay.delay)(50),
            checkbox.click(),
            await (0, _delay.delay)(100),
            checkbox.blur(),
            await (0, _delay.delay)(50));
        break
      }
    }
  }
}
async function fillRadioGroupFiled(rule, answer) {
  let answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (!answerValue) return;
  let radioParent = rule.$radioParent,
    radios = radioParent ? Array.from(radioParent.querySelectorAll('input[type="radio"]')) : [],
    matchedRadio = null;
  for (let radio of radios) {
    if ((0, _rules.isElementDisabled)(radio)) continue;
    let labelElement = document.querySelector(`label[for="${radio.id}"]`),
      labelText = labelElement?.textContent?.trim() || radio.closest("label")?.textContent?.trim() || radio.value || "";
    if (labelText.toLowerCase() === String(answerValue).toLowerCase()
      || radio.value.toLowerCase() === String(answerValue).toLowerCase()) {
      matchedRadio = radio;
      break
    }
  }
  matchedRadio
    && !matchedRadio.checked
    && (matchedRadio.focus(),
      await (0, _delay.delay)(50),
      matchedRadio.click(),
      await (0, _delay.delay)(100),
      matchedRadio.blur(),
      await (0, _delay.delay)(50))
}
async function uploadResume(resumeInfo) {
  let resumeDataTransfer;
  (0, _cancellation.checkpoint)();
  let resumeRequest = resumeInfo.tailor || resumeInfo.useOriginalResume || resumeInfo.diagnoseId || !resumeInfo.id
      ? resumeInfo
      : { ...resumeInfo, useOriginalResume: true },
    fileInput = getResumeFileInput(),
    form = fileInput?.form;
  if (!fileInput || !form) return false;
  let pageContext = capturePageContext(form);
  try {
    resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeRequest)
  } catch (error) {
    if ((0, _cancellation.checkpoint)(),
      error instanceof _cancellation.CancelledError) throw error;
    return console.error("[isolved:uploadResume] failed to prepare resume file", error),
      false
  }
  try {
    if ((0, _cancellation.checkpoint)(),
      !isPageContextCurrent(pageContext) || !fileInput.isConnected || null == fileInput.files) return false;
    fileInput.files = resumeDataTransfer.files,
      fileInput.dispatchEvent(new Event("input", { bubbles: true })),
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
  } catch (error) {
    if ((0, _cancellation.checkpoint)(),
      error instanceof _cancellation.CancelledError) throw error;
    return console.error("[isolved:uploadResume] failed to attach resume file", error),
      false
  }
  let uploadButton = await (0, _getTargetOrTimeoutDefault.default)(() => getUploadButton(), () => false, 300);
  if (!uploadButton
    || (await (0, _delay.delay)(100),
      (0, _cancellation.checkpoint)(),
      !isPageContextCurrent(pageContext) || !fileInput.isConnected)) return false;
  let targetFrame = getFormTargetFrame(form),
    uploadBaseline = captureUploadBaseline(pageContext.scope, targetFrame);
  form.requestSubmit(uploadButton.form === form && "submit" === uploadButton.type ? uploadButton : undefined);
  let isUploaded = await (0, _getTargetOrTimeoutDefault.default)(
    () => !!hasUploadCompleted(pageContext.scope, targetFrame, uploadBaseline) || null,
    () => !isPageContextCurrent(pageContext),
    300
  );
  return !!isUploaded
}
function getUploadButton() {
  let uploadButton = document.querySelector("#new_upload_button");
  if (!uploadButton || uploadButton.disabled) return null;
  let style = window.getComputedStyle(uploadButton);
  return "none" === style.display || "hidden" === style.visibility ? null : uploadButton
}
function getResumeFileInput() {
  let uploadResumeInput = Array.from(document.querySelectorAll('#upload_resume input[type="file"]'))
    .find(input => !(0, _rules.isNonApplicationElement)(input));
  return uploadResumeInput
    || Array.from(document.querySelectorAll('input[type="file"][accept*=".pdf"], input[type="file"][accept*="pdf"], input[type="file"]'))
      .find(input => !(0, _rules.isNonApplicationElement)(input))
}
function getCurrentStepKey() {
  let currentStep = document.querySelector("#steps .step.current");
  return`${currentStep?.getAttribute("data-file") || ""}:${currentStep?.textContent?.trim() || ""}`
}
function capturePageContext(form) {
  return {
    scope: form.closest("#landingStrip") || form,
    url: window.location.href,
    step: getCurrentStepKey()
  }
}
function isPageContextCurrent(pageContext) {
  return pageContext.scope.isConnected && window.location.href === pageContext.url && getCurrentStepKey() === pageContext.step
}
function getUploadedResumeFiles(scope) {
  return Array.from(scope.querySelectorAll(".uploaded-resumes-container .file"))
    .filter(file => !(0, _rules.isNonApplicationElement)(file))
}
function getUploadedResumeIds(scope) {
  return new Set(getUploadedResumeFiles(scope)
    .flatMap(file => {
      let dataId = file.querySelector("button.delete[data-id]")?.getAttribute("data-id");
      return dataId ? [dataId] : []
    }))
}
function getUploadIndicators(scope) {
  return Array.from(scope.querySelectorAll('[class*="file-name"], [class*="upload-success"], [class*="resume-name"], [class*="upload"] [class*="complete"]'))
    .filter(indicator => !(0, _rules.isNonApplicationElement)(indicator) && !indicator.closest(".uploaded-resumes-container"))
}
function getFrameDocument(frame) {
  try {
    return frame?.contentDocument || null
  } catch {
    return null
  }
}
function captureUploadBaseline(scope, frame) {
  return {
    ids: getUploadedResumeIds(scope),
    indicators: new Map(getUploadIndicators(scope).map(indicator => [indicator, indicator.textContent?.trim() || ""])),
    frameDocument: getFrameDocument(frame),
    frameText: getFrameText(frame)
  }
}
function getFormTargetFrame(form) {
  let targetName = form?.target?.trim();
  return targetName
    ? document.querySelector(`iframe[name="${targetName}"]`) || document.querySelector(`iframe#${targetName}`)
    : null
}
function getFrameText(frame) {
  try {
    return frame?.contentDocument?.body?.textContent?.trim().toLowerCase() || ""
  } catch {
    return ""
  }
}
function hasUploadCompleted(scope, frame, baseline) {
  if (Array.from(getUploadedResumeIds(scope)).some(id => !baseline.ids.has(id))
    || getUploadIndicators(scope)
      .some(indicator => {
        let indicatorText = indicator.textContent?.trim() || "";
        return !!(indicatorText && (!baseline.indicators.has(indicator) || baseline.indicators.get(indicator) !== indicatorText))
      }))
    return true;
  let frameText = getFrameText(frame);
  return !!frameText
    && (getFrameDocument(frame) !== baseline.frameDocument || frameText !== baseline.frameText)
    && !frameText.includes("error")
    && !frameText.includes("failed")
    && (frameText.includes("success") || frameText.includes("uploaded") || frameText.includes("complete"))
}
async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  let educationForms = document.querySelectorAll("#education_form"),
    missingCount = targetCount - educationForms.length;
  if (!(missingCount <= 0)) {
    for (let i = 0; i < missingCount; i++) {
      let addButton = (0, _rules.getAddEducationButton)()
        || document.querySelector('a[id*="add_education"], button[id*="add_education"]')
        || document.querySelector('a[class*="add-another"], button[class*="add-another"]')
        || Array.from(document.querySelectorAll("a, button"))
          .find(button => button.textContent?.toLowerCase().includes("add") && button.textContent?.toLowerCase().includes("education"));
      if (addButton) addButton.click(), await (0, _delay.delay)(300);
      else break
    }
    await (0, _delay.delay)(200)
  }
}
function hasResumeUploadUI() {
  return Array.from(document.querySelectorAll('#upload_resume input[type="file"], input[type="file"][accept*=".pdf"], input[type="file"][accept*="pdf"]'))
    .some(input => !(0, _rules.isNonApplicationElement)(input))
}
async function clickButtonAndWait(selector, isDone, timeout = 50) {
  let button = document.querySelector(selector);
  if (!button) return false;
  button.click();
  let isCompleted = await (0, _getTargetOrTimeoutDefault.default)(() => !!isDone() || null, () => false, timeout);
  return !!isCompleted
}
async function submitEducationSection(shouldWaitForClose) {
  let submitSelector = '#education_form input[type="submit"], #education_form button[type="submit"]';
  return await clickButtonAndWait(
    submitSelector,
    shouldWaitForClose ? () => !document.querySelector(submitSelector) : () => true,
    50
  )
}
async function submitEmploymentSection(shouldWaitForClose) {
  let submitSelector = "#submit_employment";
  return await clickButtonAndWait(
    submitSelector,
    shouldWaitForClose ? () => !document.querySelector(submitSelector) : () => true,
    50
  )
}
async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  let employmentContainer = document.querySelector('[id^="employment"]'),
    scope = employmentContainer || document.querySelector("#landingStrip") || document.body;
  if (!scope) return;
  let employmentForms = scope.querySelectorAll('[class*="employment"][class*="form"]:not([class*="container"]):not([class*="section"]), [class*="experience"][class*="form"]:not([class*="container"]):not([class*="section"])'),
    missingCount = targetCount - employmentForms.length;
  if (!(missingCount <= 0)) {
    for (let i = 0; i < missingCount; i++) {
      let addButton = (0, _rules.getAddEmploymentButton)()
        || scope.querySelector('a[id*="add_employment"], button[id*="add_employment"], a[id*="add_experience"], button[id*="add_experience"]')
        || scope.querySelector('a[class*="add-another"], button[class*="add-another"]')
        || Array.from(scope.querySelectorAll("a, button"))
          .find(button => button.textContent?.toLowerCase().includes("add")
            && (button.textContent?.toLowerCase().includes("employment")
              || button.textContent?.toLowerCase().includes("experience")));
      if (addButton) addButton.click(), await (0, _delay.delay)(300);
      else break
    }
    await (0, _delay.delay)(200)
  }
}
async function removeResume() {
  (0, _cancellation.checkpoint)();
  let form = getResumeFileInput()?.form;
  if (!form) return false;
  let pageContext = capturePageContext(form),
    uploadedFiles = getUploadedResumeFiles(pageContext.scope);
  if (0 === uploadedFiles.length) return true;
  if (1 !== uploadedFiles.length) return false;
  let deleteButton = uploadedFiles[0].querySelector("button.delete[data-id]");
  if (!deleteButton || (0, _rules.isElementDisabled)(deleteButton) || !deleteButton.getAttribute("data-id")) return false;
  (0, _cancellation.checkpoint)(), deleteButton.click();
  let isRemoved = await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let currentForm = getResumeFileInput()?.form;
      return !!(0 === getUploadedResumeFiles(pageContext.scope).length && currentForm && pageContext.scope.contains(currentForm))
        || null
    },
    () => !isPageContextCurrent(pageContext),
    50
  );
  return !!isRemoved
}
