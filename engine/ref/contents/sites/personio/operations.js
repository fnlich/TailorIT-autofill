var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPersonioCoverLetterUploadDom",
    () => getPersonioCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "getPersonioResumeStatus", () => getPersonioResumeStatus),
  parcelHelpers.export(exports, "hasUploadedPersonioResume", () => hasUploadedPersonioResume),
  parcelHelpers.export(
    exports,
    "getPersonioCoverLetterStatus",
    () => getPersonioCoverLetterStatus
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _salary = require("./salary");
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isCoverLetterText(text) {
  let normalizedText = normalizeText(text);
  return normalizedText.includes("anschreiben") || normalizedText.includes("cover letter")
}
function getNormalizedDocumentLabel(wrapper) {
  let labelledById = wrapper.getAttribute("aria-labelledby")?.trim(),
    labelElement = labelledById && document.getElementById(labelledById) || wrapper.querySelector('[class*="documentCategoryLabel"]');
  return normalizeText(labelElement?.textContent?.replace(/\(\s*optional\s*\)/gi, ""))
}
function getRawDocumentLabel(wrapper) {
  let labelledById = wrapper.getAttribute("aria-labelledby")?.trim(),
    labelElement = labelledById && document.getElementById(labelledById) || wrapper.querySelector('[class*="documentCategoryLabel"]');
  return labelElement?.textContent || ""
}
function getUploadFieldDom(container) {
  if (!container)
    return {
      container: null,
      input: null,
      uploadButton: null,
      uploadedList: null,
      uploadedFileName: null,
      deleteButton: null,
      labelText: ""
    };
  let fileInput = container.querySelector('input[type="file"]'),
    uploadButton = container.querySelector("button.add-file-button, button[class*='addFileButton']"),
    uploadedList = container.querySelector("[class*='uploadedFilesList'], [role='list'][aria-label*='Uploaded files']"),
    uploadedFileName = uploadedList?.querySelector("[class*='uploadedFileName']"),
    deleteButton = uploadedList?.querySelector("button[class*='removeFilePillButton'], button[aria-label^='Remove ']");
  return {
    container: container,
    input: fileInput,
    uploadButton: uploadButton,
    uploadedList: uploadedList,
    uploadedFileName: uploadedFileName,
    deleteButton: deleteButton,
    labelText: getNormalizedDocumentLabel(container)
  }
}
function findUploadFieldDom(predicate) {
  let wrappers = Array.from(document.querySelectorAll(".document-field-wrapper"));
  for (let wrapper of wrappers) {
    let fieldDom = getUploadFieldDom(wrapper);
    if (predicate(fieldDom)) return fieldDom
  }
  return getUploadFieldDom(null)
}
function isCoverLetterFieldDom(fieldDom) {
  let inputName = normalizeText(fieldDom.input?.name),
    inputId = normalizeText(fieldDom.input?.id),
    ariaLabel = normalizeText(fieldDom.input?.getAttribute("aria-label")),
    labelText = fieldDom.labelText;
  return inputName.includes("cover-letter")
    || inputId.includes("cover-letter")
    || isCoverLetterText(ariaLabel)
    || ariaLabel.includes("cover")
    || isCoverLetterText(labelText)
}
function isResumeFieldDom(fieldDom) {
  let inputName = normalizeText(fieldDom.input?.name),
    inputId = normalizeText(fieldDom.input?.id),
    ariaLabel = normalizeText(fieldDom.input?.getAttribute("aria-label")),
    labelText = fieldDom.labelText;
  return !isCoverLetterFieldDom(fieldDom)
    && (inputName.includes("cv")
      || inputName.includes("resume")
      || inputName.includes("lebenslauf")
      || inputId.includes("cv")
      || inputId.includes("resume")
      || inputId.includes("lebenslauf")
      || ariaLabel.includes("cv")
      || ariaLabel.includes("resume")
      || ariaLabel.includes("lebenslauf")
      || labelText.includes("cv")
      || labelText.includes("resume")
      || labelText.includes("lebenslauf"))
}
function isValidUploadFieldDom(fieldDom) {
  return !!fieldDom.container
    && !!fieldDom.input
    && "file" === fieldDom.input.type
    && !!fieldDom.uploadButton
    && fieldDom.container.classList.contains("document-field-wrapper")
}
function isElementVisible(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden") || "true" === node.getAttribute("aria-hidden")) return false;
    if ("undefined" != typeof window && "function" == typeof window.getComputedStyle) {
      let computedStyle = window.getComputedStyle(node);
      if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false
    }
  }
  return true
}
function hasUploadedFile(fieldDom, expectedFileName) {
  let uploadedFileName = normalizeText(fieldDom.uploadedFileName?.textContent),
    hasVisibleMatch = (selector, requireText = false) => Array.from(fieldDom.container?.querySelectorAll?.(selector) || [])
      .some(matchedElement => isElementVisible(matchedElement) && (!requireText || !!matchedElement.textContent?.trim()));
  return !(fieldDom.container?.getAttribute("aria-busy") === "true"
      || fieldDom.input?.getAttribute("aria-invalid") === "true"
      || hasVisibleMatch('[aria-busy="true"], [role="progressbar"], [class*="uploading"]')
      || hasVisibleMatch('[role="alert"], [class*="uploadError"]', true))
    && !!fieldDom.uploadedList
    && !!uploadedFileName
    && !!fieldDom.deleteButton
    && (!expectedFileName || uploadedFileName === normalizeText(expectedFileName))
}
function getUploadedFileName(fieldDom) {
  return fieldDom.uploadedFileName?.textContent?.trim() || ""
}
function getPersonioCoverLetterUploadDom() {
  let coverLetterInput = document.querySelector('input[type="file"]#doc-input-cover-letter[name="documents.cover-letter"]'),
    coverLetterWrapper = coverLetterInput?.closest(".document-field-wrapper")
      || document.querySelector('.document-field-wrapper[aria-labelledby="doc-label-cover-letter"]');
  return coverLetterWrapper ? getUploadFieldDom(coverLetterWrapper) : findUploadFieldDom(isCoverLetterFieldDom)
}
function getPersonioResumeUploadDom() {
  return findUploadFieldDom(isResumeFieldDom)
}
function isUploadFieldRequired(fieldDom) {
  let labelText = getRawDocumentLabel(fieldDom.container),
    isOptional = /\(\s*optional\s*\)/i.test(labelText);
  return !isOptional
    && !!(/\*|\(\s*(required|erforderlich)\s*\)/i.test(labelText)
      || fieldDom.input?.required
      || fieldDom.input?.getAttribute("aria-required") === "true"
      || fieldDom.container?.classList.contains("required")
      || fieldDom.container?.closest(".required, .mandatory, .must-fill"))
}
function getPersonioResumeStatus() {
  let resumeDom = getPersonioResumeUploadDom();
  return resumeDom.container && (resumeDom.input?.type === "file" || resumeDom.uploadedList)
    ? isUploadFieldRequired(resumeDom) ? "required" : "optional"
    : ""
}
function hasUploadedPersonioResume() {
  return hasUploadedFile(getPersonioResumeUploadDom())
}
function getPersonioCoverLetterStatus() {
  let coverLetterDom = getPersonioCoverLetterUploadDom(),
    isCoverLetterField = coverLetterDom.container?.getAttribute("aria-labelledby") === "doc-label-cover-letter"
      && coverLetterDom.input?.id === "doc-input-cover-letter"
      && coverLetterDom.input?.name === "documents.cover-letter"
      && isCoverLetterText(coverLetterDom.input?.getAttribute("aria-label"))
      && isCoverLetterText(coverLetterDom.labelText);
  if (!isCoverLetterField || !isValidUploadFieldDom(coverLetterDom)) return "";
  let resumeDom = getPersonioResumeUploadDom();
  return resumeDom.container && !isValidUploadFieldDom(resumeDom)
    ? ""
    : isUploadFieldRequired(coverLetterDom) ? "required" : "optional"
}
function isChoiceMatch(optionText, answer) {
  return (0, _choiceMatch.isExactChoiceMatch)(optionText, answer)
}
async function fillInputTextField(rule, value, countryCodeAnswer) {
  let input = rule.$input;
  if (!input) return;
  if ("field-salary_expectations" === input.id) {
    let formattedSalary = (0, _salary.formatPersonioSalary)(value);
    if (null === formattedSalary) return false;
    value = formattedSalary
  }
  if (!value || "" === value.trim()) return;
  /phone|telefon/i.test(rule.label) && (value = (0, _answer2.formatPhoneNumber)(value, countryCodeAnswer));
  let probeInput = input.cloneNode(false);
  if (probeInput.value = value,
    probeInput.value !== value
      || !probeInput.checkValidity()
      || input.maxLength >= 0 && value.length > input.maxLength
      || input.minLength > 0 && value.length < input.minLength)
    return false;
  await (0, _input.fillDefaultInputField)(input, value)
}
async function fillSelectField(rule, values) {
  if (!Array.isArray(values) || !values.length || values.some(value => "string" != typeof value || !value.trim())) return false;
  values = [...new Set(values.map(value => value.trim()))];
  let targetValue = values[0], select = rule.$input;
  if (!select
    || !select.isConnected
    || select.disabled
    || select.matches(":disabled")
    || !select.multiple && 1 !== values.length)
    return false;
  if (select.multiple) {
    if (select.matches(":disabled")) return false;
    let allOptions = Array.from(select.options),
      isSelectableOption = option => !option.disabled && !option.closest("optgroup[disabled]"),
      matchedOptions = values.map(value => (0, _choiceMatch.findExactChoice)(
        allOptions.filter(isSelectableOption),
        value,
        option => option.textContent,
        option => option.value
      ));
    if (matchedOptions.some(matchedOption => !matchedOption)) return false;
    let selectedOptions = new Set(matchedOptions);
    if (allOptions.some(option => !isSelectableOption(option) && option.selected !== selectedOptions.has(option))) return false;
    for (let option of allOptions) option.selected = selectedOptions.has(option);
    return select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      select.isConnected
        && !select.disabled
        && !select.matches(":disabled")
        && select.checkValidity()
        && allOptions.every(option => option.isConnected
          && option.closest("select") === select
          && option.selected === selectedOptions.has(option)
          && (!selectedOptions.has(option) || isSelectableOption(option)))
        && select.options.length === allOptions.length
  }
  if (select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    !select.isConnected || select.disabled || select.matches(":disabled"))
    return false;
  let options = Array.from(select.options),
    matchedOption = (0, _choiceMatch.findExactChoice)(
      options.filter(option => !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled)),
      targetValue,
      option => option.textContent,
      option => option.value
    );
  return !!matchedOption
    && !!matchedOption.value
    && !!matchedOption
    && (select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(100),
      select.isConnected
        && !select.disabled
        && select.value === matchedOption.value
        && ("function" != typeof select.checkValidity || select.checkValidity()))
}
async function fillCheckboxField(rule, values) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length) return false;
  let checkedBoxes = [];
  for (let value of (checkboxes[0] && (checkboxes[0].scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100)),
    values)) {
    let isMatched = false;
    for (let checkbox of checkboxes) {
      if (!checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled")) continue;
      let label = checkbox.labels?.[0] || checkbox.closest("label");
      if (label) {
        let labelClone = label.cloneNode(true),
          nestedCheckbox = labelClone.querySelector('input[type="checkbox"]');
        nestedCheckbox && nestedCheckbox.remove();
        let labelText = labelClone.textContent?.trim() || "";
        if (isChoiceMatch(labelText, value)) {
          checkbox.checked || checkbox.click(),
            checkedBoxes.push(checkbox),
            isMatched = true;
          break
        }
      }
    }
    if (!isMatched) return false
  }
  return await (0, _delay.delay)(100),
    checkedBoxes.every(checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled") && checkbox.checked)
}
async function fillRadioGroupField(rule, values) {
  let targetValue = values?.[0];
  if (!targetValue) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent || !radioParent.isConnected) return false;
  radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let groupName = rule.$input?.name,
    radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'))
      .filter(radio => !groupName || radio.name === groupName),
    radioOptions = [];
  for (let radio of radios) {
    if (!radio.isConnected || radio.disabled || radio.matches(":disabled")) continue;
    let labelText = "",
      forLabel = radioParent.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) labelText = forLabel.textContent?.trim() || "";
    else {
      let wrappingLabel = radio.closest("label");
      if (wrappingLabel) {
        let labelClone = wrappingLabel.cloneNode(true),
          nestedRadio = labelClone.querySelector('input[type="radio"]');
        nestedRadio && nestedRadio.remove(),
          labelText = labelClone.textContent?.trim() || ""
      } else {
        let siblingLabel = radio.nextElementSibling;
        siblingLabel && "LABEL" === siblingLabel.tagName && (labelText = siblingLabel.textContent?.trim() || "")
      }
    }
    radioOptions.push({ radio: radio, label: labelText })
  }
  let matchedRadio = _choiceMatch.findExactChoice(
    radioOptions,
    targetValue,
    radioOption => radioOption.label,
    radioOption => radioOption.radio.value
  )?.radio;
  if (matchedRadio) {
    let forLabel = radioParent.querySelector(`label[for="${matchedRadio.id}"]`),
      clickableLabel = forLabel || matchedRadio.closest("label");
    !matchedRadio.checked
      && (matchedRadio.checked = true,
        matchedRadio.dispatchEvent(new Event("change", { bubbles: true })),
        matchedRadio.dispatchEvent(new Event("click", { bubbles: true })),
        matchedRadio.dispatchEvent(new Event("input", { bubbles: true })),
        clickableLabel && (clickableLabel.click(), await (0, _delay.delay)(50)))
  }
  return await (0, _delay.delay)(100),
    !!matchedRadio
      && matchedRadio.isConnected
      && !matchedRadio.disabled
      && !matchedRadio.matches(":disabled")
      && matchedRadio.checked
}
function isUploadFieldInteractive(fieldDom) {
  let fileInput = fieldDom.input,
    uploadButton = fieldDom.uploadButton;
  return isValidUploadFieldDom(fieldDom)
    && !!fileInput?.isConnected
    && !fileInput.disabled
    && !fileInput.matches(":disabled")
    && "true" !== fileInput.getAttribute("aria-disabled")
    && !!uploadButton?.isConnected
    && !uploadButton.disabled
    && !uploadButton.matches(":disabled")
    && "true" !== uploadButton.getAttribute("aria-disabled")
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeDom = getPersonioResumeUploadDom();
  if (!isUploadFieldInteractive(resumeDom)) return false;
  if (hasUploadedFile(resumeDom)) {
    let deleteButton = resumeDom.deleteButton;
    if (!deleteButton?.isConnected
      || deleteButton.disabled
      || deleteButton.matches(":disabled")
      || "true" === deleteButton.getAttribute("aria-disabled"))
      return false;
    deleteButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(
      () => !hasUploadedFile(getPersonioResumeUploadDom()),
      { timeout: 5e3, interval: 200 }
    );
    if (!isRemoved) return false
  }
  if (!isUploadFieldInteractive(resumeDom = getPersonioResumeUploadDom())) return false;
  let resumeBlob = await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    fileName = resumeBlob.files[0]?.name;
  if (!fileName || !isUploadFieldInteractive(resumeDom = getPersonioResumeUploadDom())) return false;
  await (0, _dom.uploadFiles)(
    resumeDom.input,
    resumeBlob,
    updateFieldRequiredStatus,
    () => {},
    "Resume/CV",
    isUploadFieldRequired(resumeDom)
  );
  let isUploaded = await (0, _observer.waitForCondition)(
    () => hasUploadedFile(getPersonioResumeUploadDom(), fileName),
    { timeout: 1e4, interval: 200 }
  );
  return !!isUploaded && (updateFilledProgress("Resume/CV"), true)
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress, required = true) {
  let coverLetterDom = getPersonioCoverLetterUploadDom();
  if (!isUploadFieldInteractive(coverLetterDom)) return isValidUploadFieldDom(coverLetterDom) && updateMissedProgress("Cover Letter"),
    false;
  if (updateFieldRequiredStatus({ label: "Cover Letter", required: required, type: "file" }),
    hasUploadedFile(coverLetterDom)) {
    if (!coverLetterDom.deleteButton?.isConnected
      || coverLetterDom.deleteButton.disabled
      || coverLetterDom.deleteButton.matches(":disabled"))
      return updateMissedProgress("Cover Letter"), false;
    coverLetterDom.deleteButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(
      () => !hasUploadedFile(getPersonioCoverLetterUploadDom()),
      { timeout: 5e3, interval: 200 }
    );
    if (!isRemoved) return updateMissedProgress("Cover Letter"), false;
    coverLetterDom = getPersonioCoverLetterUploadDom()
  }
  if (!isUploadFieldInteractive(coverLetterDom)) return updateMissedProgress("Cover Letter"), false;
  let coverLetterBlob = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo),
    fileName = coverLetterBlob.files[0]?.name;
  if (coverLetterDom = getPersonioCoverLetterUploadDom(),
    !fileName || !isUploadFieldInteractive(coverLetterDom)) return updateMissedProgress("Cover Letter"), false;
  coverLetterDom.input.files = coverLetterBlob.files,
    coverLetterDom.input.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let isUploaded = await (0, _observer.waitForCondition)(
    () => hasUploadedFile(getPersonioCoverLetterUploadDom(), fileName),
    { timeout: 1e4, interval: 200 }
  );
  if (!isUploaded) {
    let currentFileName = getUploadedFileName(getPersonioCoverLetterUploadDom());
    return console.warn(
      "Personio cover letter upload did not reach expected success state",
      { expectedFileName: fileName, currentFileName: currentFileName }
    ),
      updateMissedProgress("Cover Letter"),
      false
  }
  return updateFilledProgress("Cover Letter"), true
}
