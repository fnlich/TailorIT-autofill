var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSalaryAmountField", () => fillSalaryAmountField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "getTrinethireCoverLetterStatus",
    () => getTrinethireCoverLetterStatus
  ),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay"),
  _choiceMatch = require("../../methods/choice-match");
function isInputEditable(input) {
  return input.isConnected && !input.disabled && !input.matches(":disabled") && !input.readOnly
}
async function fillInputTextField(input, value) {
  return !!(input && isInputEditable(input) && "string" == typeof value && value.trim())
    && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      !!isInputEditable(input)
        && (await (0, _input.fillDefaultInputField)(input, value),
          await (0, _delay.delay)(100),
          isInputEditable(input) && input.value === value && input.checkValidity()))
}
async function fillSalaryAmountField(rule, amount) {
  if ("number" != typeof amount && "string" != typeof amount) return false;
  let amountText = String(amount).trim(),
    amountNumber = Number(amountText),
    input = rule.$input;
  if (!input || !isInputEditable(input)) return false;
  let isPerHour = input.closest(".form-group")?.querySelector('input[type="checkbox"][name="applicant[is_per_hour]"]')?.checked === true,
    isValidFormat = isPerHour ? /^\d+(?:\.\d{1,2})?$/.test(amountText) : /^\d+(?:\.0+)?$/.test(amountText);
  if (!isValidFormat || !Number.isFinite(amountNumber) || amountNumber > 999999999) return false;
  let normalizedAmount = String(amountNumber);
  if (input.maxLength >= 0 && normalizedAmount.length > input.maxLength) return false;
  await (0, _input.fillDefaultInputField)(input, normalizedAmount),
    await (0, _delay.delay)(100);
  let filledValue = input.value.replace(/^\$\s*/, "").replace(/,/g, "").trim();
  return isInputEditable(input)
    && input.checkValidity()
    && /^\d+(?:\.\d+)?$/.test(filledValue)
    && Number(filledValue) === amountNumber
}
async function fillSelectField(rule, values) {
  if (!values || 1 !== values.length) return false;
  let select = rule.$input,
    isSelectUsable = () => select?.isConnected && !select.disabled && !select.matches(":disabled") && !select.multiple;
  if (!isSelectUsable()) return false;
  let matchedOption = (0, _choiceMatch.findExactChoice)(
    Array.from(select.options),
    values[0],
    option => option.textContent,
    option => option.value
  );
  if (!matchedOption
    || matchedOption.disabled
    || matchedOption.closest("optgroup")?.disabled
    || (select.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(200),
      !isSelectUsable()))
    return false;
  let chosenContainer = document.getElementById(select.id + "_chosen"),
    chosenToggle = chosenContainer?.querySelector(".chosen-single"),
    chosenSearchInput = chosenContainer?.querySelector(".chosen-search input");
  if (!chosenContainer || !chosenToggle || !chosenSearchInput) return false;
  chosenContainer.classList.contains("chosen-with-drop") || chosenToggle.click(),
    await (0, _delay.delay)(100),
    chosenSearchInput.focus(),
    chosenSearchInput.value = matchedOption.textContent?.trim() || matchedOption.value,
    chosenSearchInput.dispatchEvent(new Event("input", { bubbles: true })),
    chosenSearchInput.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })),
    await (0, _delay.delay)(150);
  let chosenResult = (0, _choiceMatch.findExactChoice)(
    Array.from(chosenContainer.querySelectorAll(".chosen-results li.active-result")),
    matchedOption.textContent,
    resultItem => resultItem.textContent
  );
  return chosenResult
    ? (chosenResult.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      chosenResult.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      chosenResult.click(),
      await (0, _delay.delay)(100),
      isSelectUsable()
        && !matchedOption.disabled
        && !matchedOption.closest("optgroup")?.disabled
        && select.checkValidity()
        && select.selectedOptions[0] === matchedOption)
    : (chosenContainer.classList.contains("chosen-with-drop") && chosenToggle.click(),
      false)
}
async function fillCheckboxField(rule, values) {
  let input = rule.$input;
  if (input?.name === "applicant[is_per_hour]") {
    if (!Array.isArray(values) || 1 !== values.length) return false;
    let answer = String(values?.[0] ?? "").trim().toLowerCase();
    if (!["yes", "true", "per hour", "no", "false"].includes(answer) || !isInputEditable(input)) return false;
    let shouldCheck = ["yes", "true", "per hour"].includes(answer);
    return input.checked !== shouldCheck && input.click(),
      await (0, _delay.delay)(100),
      isInputEditable(input) && input.checkValidity() && input.checked === shouldCheck
  }
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !Array.isArray(values) || !values.length) return false;
  let isUsableCheckbox = checkbox => "checkbox" === checkbox.type && isInputEditable(checkbox);
  if (!checkboxes.every(isUsableCheckbox)) return false;
  let getCheckboxLabel = checkbox => {
      let labelClone = checkbox.closest("label")?.cloneNode(true);
      return labelClone?.querySelectorAll("input").forEach(nestedInput => nestedInput.remove()),
        labelClone?.textContent?.trim() || ""
    },
    checkboxesToCheck = new Set;
  for (let value of values) {
    if ("string" != typeof value || !value.trim()) return false;
    let matchingCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabel(checkbox), value));
    if (1 !== matchingCheckboxes.length || checkboxesToCheck.has(matchingCheckboxes[0])) return false;
    checkboxesToCheck.add(matchingCheckboxes[0])
  }
  for (let checkbox of (checkboxes[0].scrollIntoView({ behavior: "smooth", block: "center" }),
    checkboxes)) {
    if (!isUsableCheckbox(checkbox)) return false;
    checkbox.checked !== checkboxesToCheck.has(checkbox) && checkbox.click()
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => isUsableCheckbox(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity())
}
async function fillRadioGroupField(rule, values) {
  let answer = values?.[0], radioParent = rule.$radioParent;
  if ("string" != typeof answer
    || !answer.trim()
    || !radioParent?.isConnected
    || (radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      !radioParent.isConnected))
    return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchingRadios = radios.filter(radio => (0, _choiceMatch.isExactChoiceMatch)(getRadioLabelText(radio), answer));
  if (1 !== matchingRadios.length) return false;
  let targetRadio = matchingRadios[0],
    isRadioUsable = () => radioParent.isConnected && targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled");
  return !!isRadioUsable()
    && (targetRadio.checked || targetRadio.click(),
      await (0, _delay.delay)(100),
      isRadioUsable() && targetRadio.checked)
}
function getRadioLabelText(radio) {
  let dataLabel = radio.getAttribute("data-label")?.trim();
  if (dataLabel) return dataLabel;
  let label = radio.closest("label"),
    radioText = label?.querySelector("span.radio-text");
  if (radioText) return radioText.textContent?.trim() || "";
  if (label) {
    let labelClone = label.cloneNode(true),
      radioInput = labelClone.querySelector('input[type="radio"]');
    return radioInput && radioInput.remove(),
      labelClone.textContent?.trim() || ""
  }
  return radio.value || ""
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = getResumeFileInput();
  resumeInput
    && await (0, _dom.uploadFiles)(
      resumeInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    )
}
function getResumeFileInput() {
  return document.querySelector('input[type="file"]#applicant_resumes_resume[name="applicant_resumes[resume]"]') ?? null
}
function isResumeUploaded() {
  return !!(document.querySelector("#resume_field")
    && document.querySelector("#resume_file_name")
    && document.querySelector("#resume_file_size"))
}
function normalizeLabelText(text) {
  return String(text ?? "").replace(/\s+/g, " ").replace(/\s*-\s*or:\s*$/i, "").trim().toLowerCase()
}
function getFormGroups() {
  return Array.from(document.querySelectorAll(".form-group"))
}
function findDeleteButton(section, fallbackSelector) {
  return section.querySelector(".size button")
    ?? section.querySelector('button[class*="remove"]')
    ?? section.querySelector(".remove")
    ?? (fallbackSelector ? section.querySelector(fallbackSelector) : null)
}
function getCoverLetterTarget() {
  let section = getFormGroups()
    .find(formGroup => {
      let label = formGroup.querySelector("label"),
        labelText = normalizeLabelText(label?.textContent),
        fileInput = formGroup.querySelector('input[type="file"]');
      return !!fileInput && labelText.includes("attach your cover letter")
    });
  return section
    ? {
      section: section,
      input: section.querySelector('input[type="file"]'),
      required: true,
      uploadedName: section.querySelector(".name"),
      uploadedMeta: section.querySelector(".size"),
      deleteButton: findDeleteButton(section),
      loader: section.querySelector("#loader"),
      requiresDeleteButtonForSuccess: true
    }
    : null
}
function getAttachmentIndex(fileInput) {
  return fileInput?.id.match(/attach_other_files_attach_another_file_(\d+)/i)?.[1] ?? null
}
function getAttachAnotherFileTarget() {
  let section = getFormGroups()
    .find(formGroup => {
      let label = formGroup.querySelector("label"),
        labelText = normalizeLabelText(label?.textContent),
        fileInput = formGroup.querySelector('input[type="file"].attach-another-files-attach-another-file');
      return !!fileInput && /^attach another file\s*\*?$/.test(labelText)
    });
  if (!section) return null;
  let fileInput = section.querySelector('input[type="file"].attach-another-files-attach-another-file'),
    labelText = normalizeLabelText(section.querySelector("label")?.textContent),
    attachmentIndex = getAttachmentIndex(fileInput);
  return {
    section: section,
    input: fileInput,
    required: /\*$/.test(labelText),
    uploadedName: section.querySelector(".name")
      ?? (attachmentIndex ? section.querySelector(`#attach_another_file_file_name_${attachmentIndex}`) : null),
    uploadedMeta: section.querySelector(".size")
      ?? (attachmentIndex ? section.querySelector(`#attach_another_file_file_size_${attachmentIndex}`) : null),
    deleteButton: findDeleteButton(
      section,
      attachmentIndex ? `#remove_attach_another_file_${attachmentIndex}` : null
    ),
    loader: section.querySelector("#loader"),
    requiresDeleteButtonForSuccess: true
  }
}
function getEmptyUploadTarget() {
  return {
    section: null,
    input: null,
    required: false,
    uploadedName: null,
    uploadedMeta: null,
    deleteButton: null,
    loader: null,
    requiresDeleteButtonForSuccess: false
  }
}
function resolveCoverLetterTarget() {
  return getCoverLetterTarget() ?? getAttachAnotherFileTarget() ?? getEmptyUploadTarget()
}
function isElementVisible(element) {
  if (!element) return false;
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
}
function hasCoverLetterField() {
  let{ input: input, uploadedName: uploadedName, uploadedMeta: uploadedMeta } = resolveCoverLetterTarget();
  return !!(isResumeUploaded() && input && uploadedName && uploadedMeta)
}
function isCoverLetterUploaded(expectedFileName) {
  let target = resolveCoverLetterTarget(),
    uploadedName = target.uploadedName?.textContent?.trim() || "",
    hasExpectedName = expectedFileName ? uploadedName.includes(expectedFileName) : uploadedName.length > 0;
  return !!(hasCoverLetterField()
    && !isElementVisible(target.loader)
    && hasExpectedName
    && (!target.requiresDeleteButtonForSuccess || target.deleteButton))
}
function getTrinethireCoverLetterStatus() {
  return hasCoverLetterField() ? resolveCoverLetterTarget().required ? "required" : "optional" : ""
}
async function removeExistingCoverLetter() {
  let target = resolveCoverLetterTarget(),
    uploadedName = target.uploadedName?.textContent?.trim() || "";
  return !uploadedName
    || !!target.deleteButton
      && (target.deleteButton.click(),
        await (0, _observer.waitForCondition)(
          () => {
            let currentTarget = resolveCoverLetterTarget(),
              currentName = currentTarget.uploadedName?.textContent?.trim() || "";
            return !currentName && !currentTarget.deleteButton && !isElementVisible(currentTarget.loader)
          },
          { timeout: 8e3, interval: 100, observeTarget: document.body }
        ))
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterStatus = getTrinethireCoverLetterStatus();
  if (!coverLetterStatus) return false;
  let isRemoved = await removeExistingCoverLetter();
  if (!isRemoved) return console.warn("[trinethire] failed to remove existing cover letter"),
    false;
  let target = resolveCoverLetterTarget();
  if (!target.input) return false;
  target.input.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo);
  if (!target.input.files) return false;
  target.input.files = dataTransfer.files,
    (0, _dom.triggerEvents)(target.input, ["change"]);
  let fileName = `${coverLetterInfo.coverLetterName}.pdf`,
    isUploaded = await (0, _observer.waitForCondition)(
      () => isCoverLetterUploaded(fileName),
      { timeout: 1e4, interval: 100, observeTarget: document.body }
    );
  return !!isUploaded
    && (updateFieldRequiredStatus({
      label: "Cover Letter",
      required: "required" === coverLetterStatus,
      type: "file"
    }),
      updateFilledProgress("Cover Letter"),
      isUploaded)
}
