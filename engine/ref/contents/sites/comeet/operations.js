var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getComeetCoverLetterUploadDom",
    () => getComeetCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "getComeetCoverLetterStatus", () => getComeetCoverLetterStatus),
  parcelHelpers.export(
    exports,
    "getComeetCoverLetterRequiredField",
    () => getComeetCoverLetterRequiredField
  ),
  parcelHelpers.export(exports, "checkCoverLetter", () => checkCoverLetter),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillPhoneCountryCode", () => fillPhoneCountryCode),
  parcelHelpers.export(exports, "fillTextareaField", () => fillTextareaField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "sanitizeElementIds", () => sanitizeElementIds),
  parcelHelpers.export(exports, "restoreElementIds", () => restoreElementIds);
var _choiceMatch = require("~contents/methods/choice-match"),
  _delay = require("~utils/delay"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _answer2 = require("./answer"),
  _phoneCountryCode = require("./phone-country-code");
function getFormGroupLabelText(formGroup) {
  return (0, _answer2.normalizeComeetLabelText)(formGroup?.querySelector("label.control-label.left")?.textContent)
}
function getFormGroupLabel(formGroup) {
  return formGroup?.querySelector("label.control-label.left") || null
}
function buildUploadDom(container) {
  if (!container)
    return {
      container: null,
      input: null,
      statusRoot: null,
      uploadedState: null,
      deleteButton: null
    };
  let fileInput = container.querySelector('input[type="file"]'),
    describedById = fileInput?.getAttribute("aria-describedby")?.trim(),
    statusRoot = describedById
      ? container.querySelector(`#${CSS.escape(describedById)}`)
      : container.querySelector('[id$="aria-desc"]'),
    uploadedState = statusRoot?.querySelector("span.secondary"),
    deleteButton = uploadedState?.querySelector("i.removeButton, .removeButton");
  return {
    container: container,
    input: fileInput,
    statusRoot: statusRoot,
    uploadedState: uploadedState,
    deleteButton: deleteButton
  }
}
function getComeetResumeUploadDom() {
  let formGroups = Array.from(document.querySelectorAll(".form-group")),
    resumeFormGroup = formGroups.find(formGroup => {
        let fileInput = formGroup.querySelector('input[type="file"]');
        if (!fileInput || "coverLetter" === fileInput.id || "coverLetter" === fileInput.name) return false;
        let labelText = getFormGroupLabelText(formGroup).toLowerCase();
        return labelText.includes("resume") || labelText.includes("cv")
      })
      || formGroups.find(formGroup => {
        let fileInput = formGroup.querySelector('input[type="file"]');
        return !!fileInput && "coverLetter" !== fileInput.id && "coverLetter" !== fileInput.name
      })
      || null;
  return buildUploadDom(resumeFormGroup)
}
function getComeetCoverLetterUploadDom() {
  let coverLetterFormGroup = document.querySelector(".form-group.field-cover-letter");
  return buildUploadDom(coverLetterFormGroup)
}
function isValidUploadDom(uploadDom) {
  return !!uploadDom.container
    && !!uploadDom.input
    && "file" === uploadDom.input.type
    && uploadDom.input.classList.contains("inputFiles")
    && !!uploadDom.statusRoot
    && uploadDom.input.getAttribute("aria-describedby") === uploadDom.statusRoot.id
}
function isComeetUploadFormSupported() {
  let resumeDom = getComeetResumeUploadDom(),
    coverLetterDom = getComeetCoverLetterUploadDom();
  return isValidUploadDom(resumeDom)
    && isValidUploadDom(coverLetterDom)
    && !!coverLetterDom.input?.id
    && !!coverLetterDom.input?.name
    && "coverLetter" === coverLetterDom.input.id
    && "coverLetter" === coverLetterDom.input.name
    && resumeDom.input?.hasAttribute("data-file") === true
    && coverLetterDom.input.hasAttribute("data-file")
}
function isCoverLetterRequired() {
  let{ container: container, input: input } = getComeetCoverLetterUploadDom();
  return (0, _answer2.isComeetRequiredField)(input, getFormGroupLabel(container))
}
function getUploadedFileName(uploadDom) {
  let fileName = Array
    .from(uploadDom.uploadedState?.childNodes || [])
    .filter(node => node.nodeType === Node.TEXT_NODE)
    .map(textNode => textNode.textContent || "")
    .join(" ")
    .replace(
      /\s+/g,
      " "
    )
    .trim();
  return fileName
}
function getComeetCoverLetterStatus() {
  return isComeetUploadFormSupported() ? isCoverLetterRequired() ? "required" : "optional" : ""
}
function getComeetCoverLetterRequiredField() {
  let status = getComeetCoverLetterStatus();
  return status ? { label: "Cover Letter", required: "required" === status, type: "file" } : null
}
function checkCoverLetter() {
  (0, _dom.postCoverLetterStatus)(getComeetCoverLetterStatus())
}
async function fillInputTextField(input, value, phoneCountryCode, _label) {
  if (!input || "string" != typeof value || !value.trim()) return false;
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly;
  if (!isEditable()) return false;
  let isPhoneInput = "tel" === input.type
      || input.classList.contains("iti__tel-input")
      || input.id?.toLowerCase().includes("phone")
      || input.id?.toLowerCase().includes("tel"),
    fillValue = isPhoneInput ? (0, _phoneCountryCode.formatComeetPhoneValue)(value, phoneCountryCode) : value,
    probeInput = input.cloneNode();
  if (probeInput.value = fillValue,
    probeInput.value !== fillValue
      || !probeInput.checkValidity()
      || (input.focus(), await (0, _delay.delay)(100), !isEditable())
      || (input.value = "",
        input.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(100),
        !isEditable()))
    return false;
  input.value = fillValue,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur(),
    await (0, _delay.delay)(100);
  let normalizePhone = phone => phone.replace(/[\s().-]/g, "").replace(/^\+/, ""),
    expectedDigits = isPhoneInput ? normalizePhone(fillValue) : "",
    isValueApplied = isPhoneInput
      ? /^\d+$/.test(expectedDigits) && normalizePhone(input.value) === expectedDigits
      : input.value === fillValue;
  return isEditable() && isValueApplied && input.checkValidity()
}
async function fillPhoneCountryCode(phoneInput, countryCode) {
  try {
    if (!countryCode) return;
    let itiContainer = phoneInput.closest(".iti");
    if (!itiContainer) return;
    let selectedCountryButton = itiContainer.querySelector("button.iti__selected-country");
    if (!selectedCountryButton) return;
    let simulateClick = target => {
      target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
        target.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
        target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
    };
    selectedCountryButton.focus(),
      await (0, _delay.delay)(50),
      simulateClick(selectedCountryButton),
      await (0, _delay.delay)(300);
    let dropdownContent = itiContainer.querySelector(".iti__dropdown-content"),
      attempts = 0;
    for (; (!dropdownContent || dropdownContent.classList.contains("iti__hide")) && attempts < 15;)
      await (0, _delay.delay)(100),
        dropdownContent = itiContainer.querySelector(".iti__dropdown-content"),
        attempts++;
    if ((!dropdownContent || dropdownContent.classList.contains("iti__hide"))
      && (simulateClick(selectedCountryButton),
        await (0, _delay.delay)(500),
        dropdownContent = itiContainer.querySelector(".iti__dropdown-content")),
      !dropdownContent || dropdownContent.classList.contains("iti__hide"))
      return;
    let countryList = dropdownContent.querySelector("ul.iti__country-list");
    if (!countryList) {
      simulateClick(selectedCountryButton);
      return
    }
    let countryEntries = Array.from(countryList.querySelectorAll("li.iti__country"))
        .map(countryItem => ({
          element: countryItem,
          option: (0, _phoneCountryCode.parseComeetPhoneCountryOption)(countryItem)
        })),
      matchedOption = (0, _phoneCountryCode.findComeetPhoneCountryOption)(
        countryCode,
        countryEntries.map(({ option: option }) => option)
      ),
      matchedElement = countryEntries.find(({ option: option }) => option === matchedOption)?.element;
    if (!matchedOption || !matchedElement) {
      simulateClick(selectedCountryButton);
      return
    }
    let currentTitle = selectedCountryButton.getAttribute("title") || "";
    if (currentTitle.includes(matchedOption.countryName)) {
      simulateClick(selectedCountryButton);
      return
    }
    matchedElement.scrollIntoView({ block: "center" }),
      await (0, _delay.delay)(150),
      matchedElement.focus(),
      simulateClick(matchedElement),
      await (0, _delay.delay)(300),
      await (0, _delay.delay)(100);
    let updatedTitle = selectedCountryButton.getAttribute("title") || "";
    updatedTitle.includes(matchedOption.countryName)
      || (matchedElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true })),
        await (0, _delay.delay)(200))
  } catch (error) {}
}
async function fillTextareaField(textarea, _value) {
  textarea.focus(),
    await (0, _delay.delay)(100),
    textarea.value = "",
    textarea.dispatchEvent(new Event("input", { bubbles: true })),
    textarea.dispatchEvent(new Event("change", { bubbles: true })),
    textarea.blur(),
    await (0, _delay.delay)(100)
}
async function fillSelectField(rule, answer) {
  let input = rule.$input,
    value = Array.isArray(answer) ? 1 === answer.length ? answer[0] : null : answer,
    isEnabled = element => !!element?.isConnected
      && !element.matches(":disabled")
      && !element.hasAttribute("disabled")
      && "true" !== element.getAttribute("aria-disabled");
  if (!isEnabled(input) || "string" != typeof value || !value.trim()) return false;
  if (input instanceof HTMLSelectElement) {
    if (input.multiple) return false;
    let options = Array.from(input.options),
      matchedOptions = options.filter(option => (option.textContent?.trim() || option.value) === value);
    if (matchedOptions.length || (matchedOptions = options.filter(option => option.value === value)),
      1 !== matchedOptions.length) return false;
    let targetOption = matchedOptions[0],
      isTargetSelectable = () => isEnabled(input)
        && targetOption.closest("select") === input
        && !targetOption.disabled
        && !(targetOption.parentElement instanceof HTMLOptGroupElement && targetOption.parentElement.disabled);
    return !!isTargetSelectable()
      && 1 === options.filter(option => option.value === targetOption.value).length
      && (input.selectedIndex = options.indexOf(targetOption),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        isTargetSelectable()
          && targetOption.selected
          && input.value === targetOption.value
          && input.validity.valid
          && "true" !== input.getAttribute("aria-invalid"))
  }
  if (!input.classList.contains("dropdown-toggle")) return false;
  let dropdown = input.closest("div.dropdown");
  if (!dropdown || (input.click(), await (0, _delay.delay)(300), !isEnabled(input))) return false;
  let menuItems = Array.from(dropdown.querySelectorAll("ul.dropdown-menu li")),
    matchedItems = menuItems.filter(item => item.querySelector(".option-title")?.textContent?.trim() === value),
    targetItem = 1 === matchedItems.length ? matchedItems[0] : null,
    targetLink = targetItem?.querySelector("a");
  if (!targetItem
    || !targetLink
    || !isEnabled(targetItem)
    || !isEnabled(targetLink)
    || targetItem.classList.contains("disabled")) return input.click(), false;
  targetLink.click(), await (0, _delay.delay)(200);
  let selectedText = input.querySelector(".option-title")?.textContent?.trim() || input.textContent?.trim();
  return isEnabled(input)
    && isEnabled(targetItem)
    && isEnabled(targetLink)
    && selectedText === value
    && "true" !== input.getAttribute("aria-invalid")
}
async function fillCheckboxField(rule, answer) {
  let targetCheckboxes;
  let input = rule.$input;
  if (!(input instanceof HTMLInputElement) || "checkbox" !== input.type) return false;
  let isEditable = element => element.isConnected
      && !element.matches(":disabled")
      && !element.readOnly
      && "true" !== element.getAttribute("aria-disabled"),
    values = Array.isArray(answer) ? answer : [answer];
  if (!values.length || values.some(value => null == value || !String(value).trim())) return false;
  let checkboxes = [input];
  if (rule.options?.length) {
    let fieldset = input.closest("fieldset");
    if (!fieldset) return false;
    for (let answerValue of (checkboxes = Array.from(fieldset.querySelectorAll('input[type="checkbox"]'))
      .filter(candidate => candidate.form === input.form),
      targetCheckboxes = [],
      values)) {
      let optionText = String(answerValue).trim(),
        matches = checkboxes.filter(candidate => {
          let label = candidate.labels?.[0] || candidate.closest("label");
          return (label?.querySelector(".option-title")?.textContent?.trim() || label?.textContent?.trim()) === optionText
        });
      if (matches.length || (matches = checkboxes.filter(candidate => candidate.value === optionText)),
        1 !== matches.length) return false;
      targetCheckboxes.includes(matches[0]) || targetCheckboxes.push(matches[0])
    }
  } else {
    if (1 !== values.length) return false;
    let normalizedValue = String(values[0]).trim().toLowerCase();
    if (!["yes", "no", "true", "false"].includes(normalizedValue)) return false;
    targetCheckboxes = ["yes", "true"].includes(normalizedValue) ? [input] : []
  }
  if (!checkboxes.length || checkboxes.some(item => !isEditable(item))) return false;
  for (let checkbox of checkboxes) {
    if (!checkboxes.every(isEditable)) return false;
    checkbox.checked !== targetCheckboxes.includes(checkbox) && checkbox.click()
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(item => isEditable(item)
      && item.checked === targetCheckboxes.includes(item)
      && item.validity.valid
      && "true" !== item.getAttribute("aria-invalid"))
}
async function fillRadioGroupFiled(rule, answer) {
  let input = rule.$input,
    value = Array.isArray(answer) ? answer[0] : answer;
  if (!input?.isConnected || "string" != typeof value || !value.trim()) return false;
  let groupName = input.getAttribute("name") || "",
    scope = input.form || input.closest("fieldset, .form-group") || input.parentElement;
  if (!scope) return false;
  let radios = (input.form
      ? Array.from(input.form.elements)
        .filter(element => element instanceof HTMLInputElement && "radio" === element.type)
      : Array.from(scope.querySelectorAll('input[type="radio"]'))).filter(radio => (radio.getAttribute("name") || "") === groupName),
    getRadioLabel = radio => {
      let label = radio.labels?.[0] || radio.closest("label"),
        labelText = label?.querySelector(".option-title")?.textContent?.trim() || label?.textContent?.trim() || "";
      return labelText || ("on" !== radio.value && "[object Object]" !== radio.value ? radio.value : "")
    },
    matchedRadio = (0, _choiceMatch.findExactChoice)(radios, value, getRadioLabel),
    isMatchedRadioEnabled = () => matchedRadio?.isConnected && !matchedRadio.matches(":disabled");
  return !!(matchedRadio && isMatchedRadioEnabled())
    && (matchedRadio.checked || matchedRadio.click(),
      await (0, _delay.delay)(100),
      !!(isMatchedRadioEnabled() && matchedRadio.checked))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = getComeetResumeUploadDom().input;
  if (!fileInput) return;
  let pdfBlob = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  await (0, _dom.uploadFiles)(
    fileInput,
    pdfBlob,
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV"
  ),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let uploadDom = getComeetResumeUploadDom();
        return uploadDom.uploadedState && uploadDom.deleteButton ? uploadDom.uploadedState : null
      },
      () => false,
      100
    )
}
async function removeResume() {
  let{ deleteButton: deleteButton, uploadedState: uploadedState } = getComeetResumeUploadDom();
  deleteButton
    && getUploadedFileName({ uploadedState: uploadedState })
    && (deleteButton.click(), await (0, _delay.delay)(500))
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  if (!isComeetUploadFormSupported()) return false;
  let uploadDom = getComeetCoverLetterUploadDom(),
    existingFileName = getUploadedFileName(uploadDom);
  if (existingFileName) {
    if (!uploadDom.deleteButton) return false;
    uploadDom.deleteButton.click();
    let isRemoved = await (0, _observer.waitForCondition)(() => {
      let currentDom = getComeetCoverLetterUploadDom();
      return !getUploadedFileName(currentDom) && !currentDom.deleteButton
    }, {
      timeout: 5e3,
      interval: 100,
      observeTarget: uploadDom.container || document.body
    });
    if (!isRemoved) return false;
    uploadDom = getComeetCoverLetterUploadDom()
  }
  if (!uploadDom.input) return false;
  await (0, _dom.uploadFiles)(
    uploadDom.input,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Cover Letter"
  );
  let expectedFileName = `${coverLetter.coverLetterName}.pdf`.toLowerCase();
  return await (0, _observer.waitForCondition)(
    () => {
      let currentDom = getComeetCoverLetterUploadDom(),
        uploadedFileName = getUploadedFileName(currentDom).toLowerCase();
      return !!currentDom.uploadedState
        && !!currentDom.deleteButton
        && !!uploadedFileName
        && uploadedFileName.includes(expectedFileName)
    },
    {
      timeout: 5e3,
      interval: 100,
      observeTarget: uploadDom.container || document.body
    }
  )
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
function sanitizeElementIds() {
  let originalIds = new Map,
    elementsWithId = document.querySelectorAll("input[id], select[id], textarea[id], label[id], legend[id], fieldset[id]");
  for (let node of elementsWithId) {
    let element = node, originalId = element.id;
    if (!originalId) continue;
    let hasSpecialChars = /["[\]':\n\r\t]/.test(originalId),
      hasLineBreak = originalId.includes("\n") || originalId.includes("\r"),
      isLongWithWhitespace = /\s/.test(originalId) && originalId.length > 50;
    if (hasSpecialChars || hasLineBreak || isLongWithWhitespace) {
      originalIds.set(element, originalId);
      try {
        let sanitizedId = `__sanitized_${Date.now()}_${btoa(encodeURIComponent(originalId.substring(0, 100)))}`;
        element.id = sanitizedId
      } catch (error) {
        element.id = `__sanitized_${Date.now()}_${Math.random().toString(36).substring(2)}`
      }
    }
  }
  return originalIds
}
function restoreElementIds(originalIds) {
  for (let[element, originalId]of originalIds) element.id = originalId
}
