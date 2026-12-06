var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getHrmdirectResumeUploadDom",
    () => getHrmdirectResumeUploadDom
  ),
  parcelHelpers.export(exports, "hasHrmdirectUploadedResume", () => hasHrmdirectUploadedResume),
  parcelHelpers.export(
    exports,
    "getHrmdirectCoverLetterUploadDom",
    () => getHrmdirectCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "isHrmdirectUploadRequired", () => isHrmdirectUploadRequired),
  parcelHelpers.export(
    exports,
    "getHrmdirectCoverLetterStatus",
    () => getHrmdirectCoverLetterStatus
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(
    exports,
    "reinitializeEducationAndEmployment",
    () => reinitializeEducationAndEmployment
  ),
  parcelHelpers.export(exports, "countEduOrExpSections", () => countEduOrExpSections),
  parcelHelpers.export(exports, "deleteEduOrExpSections", () => deleteEduOrExpSections),
  parcelHelpers.export(exports, "addEduOrExpSection", () => addEduOrExpSection),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm);
var _referenceFields = require("./reference-fields"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _xpath = require("~core/xpath"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer");
function normalizeText(text) {
  return (text || "").trim().replace(/\s+/g, " ").toLowerCase()
}
function buildUploadDom(field) {
  if (!field)
    return {
      field: null,
      labelText: "",
      input: null,
      uploadedList: null,
      uploadedRow: null,
      uploadedFileName: null,
      deleteButton: null
    };
  let uploadedList = field.querySelector("tbody.file-list.single-file-list"),
    uploadedRow = uploadedList?.querySelector("tr.file-row"),
    uploadedFileName = uploadedRow?.querySelector(".file-name"),
    deleteButton = uploadedRow?.querySelector(".remove-button");
  return {
    field: field,
    labelText: normalizeText(field.querySelector(".control-label.field-title")?.textContent),
    input: field.querySelector('input[type="file"].file-upload'),
    uploadedList: uploadedList,
    uploadedRow: uploadedRow,
    uploadedFileName: uploadedFileName,
    deleteButton: deleteButton
  }
}
function isElementVisible(element) {
  if (element.closest(".hidden, [hidden], [aria-hidden='true'], .tab-pane:not(.active), .collapse:not(.in), .panel-collapse:not(.in)"))
    return false;
  let style = window.getComputedStyle(element);
  return "none" !== style.display
    && "hidden" !== style.visibility
    && 0 !== Number(style.opacity || "1")
    && ("function" == typeof element.checkVisibility
      ? element.checkVisibility()
      : !!element.offsetParent || "fixed" === style.position)
}
function getVisibleUploadFields() {
  return Array.from(document.querySelectorAll("div.form-field.qa-resume-upload"))
    .filter(field => isElementVisible(field))
}
function findUploadDom(predicate) {
  for (let field of getVisibleUploadFields()) {
    let uploadDom = buildUploadDom(field);
    if (predicate(uploadDom)) return uploadDom
  }
  return buildUploadDom(null)
}
function isResumeUploadDom(uploadDom) {
  return !uploadDom.field?.classList.contains("coverletter")
    && (uploadDom.labelText.includes("resume") || uploadDom.labelText.includes("cv"))
}
function isCoverLetterUploadDom(uploadDom) {
  return !!uploadDom.field?.classList.contains("coverletter") || uploadDom.labelText.includes("cover letter")
}
function isSupportedUploadDom(uploadDom) {
  return !!uploadDom.field && !!uploadDom.input && "file" === uploadDom.input.type && !!uploadDom.uploadedList
}
function hasUploadedFile(uploadDom, expectedFileName) {
  let uploadedName = uploadDom.uploadedFileName?.textContent?.trim() || "";
  return !!uploadDom.uploadedRow
    && !!uploadedName
    && (!expectedFileName || normalizeText(uploadedName) === normalizeText(expectedFileName))
}
function haveSameUploadStructure(resumeDom, coverLetterDom) {
  if (!isSupportedUploadDom(resumeDom) || !isSupportedUploadDom(coverLetterDom)) return false;
  let getStructureSignature = uploadDom => [
    uploadDom.input?.className || "",
    uploadDom.uploadedList?.className || "",
    !!uploadDom.field?.querySelector("table.table.table-condensed.table-hover"),
    !!uploadDom.field?.querySelector(".fileupload-buttonbar"),
    !!uploadDom.field?.querySelector(".fileinput-button")
  ].join("|");
  return getStructureSignature(resumeDom) === getStructureSignature(coverLetterDom)
}
function getHrmdirectResumeUploadDom() {
  return findUploadDom(isResumeUploadDom)
}
function hasHrmdirectUploadedResume() {
  return hasUploadedFile(getHrmdirectResumeUploadDom())
}
function getHrmdirectCoverLetterUploadDom() {
  return findUploadDom(isCoverLetterUploadDom)
}
function isHrmdirectUploadRequired(uploadDom) {
  let{ field: field, input: input } = uploadDom;
  return !!field
    && !!(input?.required
      || input?.getAttribute("aria-required") === "true"
      || input?.getAttribute("tooltiptext") === "This field is required."
      || "true" === field.getAttribute("aria-required")
      || field.classList.contains("required")
      || field.querySelector(".control-label.field-title")?.textContent?.includes("*"))
}
function getHrmdirectCoverLetterStatus() {
  let resumeDom = getHrmdirectResumeUploadDom(),
    coverLetterDom = getHrmdirectCoverLetterUploadDom();
  return isSupportedUploadDom(resumeDom)
    && isSupportedUploadDom(coverLetterDom)
    && haveSameUploadStructure(resumeDom, coverLetterDom)
    ? isHrmdirectUploadRequired(coverLetterDom) ? "required" : "optional"
    : ""
}
async function setInputFiles(input, dataTransfer) {
  input.files = dataTransfer.files,
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }))
}
async function removeUploadedFile(uploadDom) {
  hasUploadedFile(uploadDom)
    && uploadDom.deleteButton
    && (uploadDom.deleteButton.click(),
      await (0, _observer.waitForCondition)(
        () => {
          let currentDom = isCoverLetterUploadDom(uploadDom) ? getHrmdirectCoverLetterUploadDom() : getHrmdirectResumeUploadDom();
          return !currentDom.uploadedRow
        },
        { timeout: 5e3, interval: 100, observeTarget: uploadDom.field || document.body }
      ))
}
function normalizeLabel(text) {
  return String(text ?? "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getFormFieldLabel(field) {
  return normalizeLabel(field.querySelector(".control-label.field-title, label.control-label, label")?.textContent)
}
function resolveTextInput(rule) {
  let input = rule?.$input;
  if (input?.isConnected) return input;
  let form = document.querySelector("form.section-form");
  if (!form) return null;
  let label = normalizeLabel(rule.label),
    candidates = Array
      .from(form.querySelectorAll(".form-field"))
      .filter(field => getFormFieldLabel(field) === label)
      .map(field => field.querySelector("input[type='text'], input[type='email'], input[type='tel'], input[type='number'], input:not([type]), textarea"))
      .filter(input => !!input?.isConnected);
  return 1 === candidates.length ? candidates[0] : null
}
async function fillInputTextField(rule, value) {
  if (rule.label.toLowerCase().includes("position applying for")) {
    let positionNode = (0, _xpath.getFirstOrderedNodeSafe)('//*[@id="main-app-row"]/div/div[1]/div[2]/p');
    value = positionNode.textContent?.trim() || value
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    let input = resolveTextInput(rule);
    if (!input || input.readOnly || input.disabled || input.matches?.(":disabled"))
      return console.warn("[HRMDirect Text] current input not found", { label: rule?.label }),
        false;
    if ("function" == typeof input.cloneNode) {
      let probeInput = input.cloneNode(true);
      if (probeInput.value = value,
        !probeInput.checkValidity() || probeInput.value !== value) return false
    }
    if (input.focus(),
      await (0, _delay.delay)(100),
      !input.isConnected
        || input.readOnly
        || input.disabled
        || input.matches?.(":disabled")
        || (input.value = "",
          input.dispatchEvent(new Event("input", { bubbles: true })),
          await (0, _delay.delay)(100),
          !(input = resolveTextInput(rule)) || input.readOnly || input.disabled || input.matches?.(":disabled")))
      return false;
    input.value = value,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur(),
      await (0, _delay.delay)(100);
    let readbackInput = resolveTextInput(rule);
    if (readbackInput?.value === value
      && !readbackInput.readOnly
      && !readbackInput.disabled
      && !readbackInput.matches?.(":disabled")
      && ("function" != typeof readbackInput.checkValidity || readbackInput.checkValidity())
      && readbackInput.getAttribute?.("aria-invalid") !== "true")
      return true
  }
  return console.warn("[HRMDirect Text] commit readback failed", { label: rule.label }),
    false
}
function isEditable(element) {
  return element.isConnected && !element.matches(":disabled") && !element.readOnly
}
async function fillDateField(input, value) {
  let dateValue = Array.isArray(value) ? 1 === value.length ? value[0] : null : value;
  if (!(input instanceof HTMLInputElement) || !input.isConnected || "string" != typeof dateValue || !dateValue.trim())
    return false;
  if ("current" === dateValue.trim().toLowerCase()) {
    let nextContainer = input.parentElement?.nextElementSibling,
      currentCheckbox = nextContainer?.querySelector('input[type="checkbox"]');
    return !!(currentCheckbox && isEditable(currentCheckbox))
      && (currentCheckbox.checked
        || (currentCheckbox.click(),
          currentCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
          currentCheckbox.dispatchEvent(new Event("input", { bubbles: true }))),
        await (0, _delay.delay)(100),
        isEditable(currentCheckbox) && currentCheckbox.checked)
  }
  if (!isEditable(input)) return false;
  let formattedDate = (0, _answer2.formatDate)(dateValue),
    dateMatch = formattedDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!dateMatch) return false;
  let[, month, day, year] = dateMatch, utcDate = new Date(0);
  if (utcDate.setUTCFullYear(Number(year), Number(month) - 1, Number(day)),
    utcDate.getUTCFullYear() !== Number(year)
      || utcDate.getUTCMonth() !== Number(month) - 1
      || utcDate.getUTCDate() !== Number(day))
    return false;
  let inputValue = "date" === input.type ? `${year}-${month}-${day}` : formattedDate,
    probeInput = input.cloneNode(false);
  return probeInput.value = inputValue,
    !!(probeInput.value === inputValue && probeInput.checkValidity())
      && (input.focus(),
        !!isEditable(input)
          && (input.value = inputValue,
            input.dispatchEvent(new Event("input", { bubbles: true })),
            input.dispatchEvent(new Event("change", { bubbles: true })),
            input.blur(),
            await (0, _delay.delay)(100),
            isEditable(input) && input.value === inputValue && input.checkValidity()))
}
function normalizeOptionText(value) {
  return value ? value.toString().toLowerCase().replace(/[^a-z0-9]/g, "") : ""
}
async function fillSelectField(rule, value) {
  let select = rule.$input,
    isSelectUsable = () => select?.isConnected
      && "SELECT" === select.tagName
      && !select.multiple
      && !select.matches(":disabled")
      && !select.closest('[aria-disabled="true"]');
  if (!isSelectUsable()) return false;
  let answerValue = Array.isArray(value) ? 1 === value.length ? value[0] : null : value;
  if (null == answerValue || !String(answerValue).trim()) return false;
  let options = Array.from(select.options),
    textMatches = options.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent?.trim(), String(answerValue))),
    matches = textMatches.length
      ? textMatches
      : options.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.value, String(answerValue)));
  if (1 !== matches.length) return false;
  let targetOption = matches[0],
    isOptionUsable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionUsable()
    && (select.selectedIndex = Array.from(select.options).indexOf(targetOption),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      isSelectUsable()
        && isOptionUsable()
        && select.value === targetOption.value
        && select.options[select.selectedIndex] === targetOption
        && select.checkValidity()
        && "true" !== select.getAttribute("aria-invalid"))
}
async function fillRadioGroupFiled(rule, value) {
  let answerValue = Array.isArray(value) ? 1 === value.length ? value[0] : null : value;
  if (null == answerValue || !String(answerValue).trim()) return false;
  let radioInput = rule.$input;
  if (!radioInput) return console.warn("fillRadioGroupFiled: Radio group input element missing"),
    false;
  let container = radioInput.closest(".form-group.radio-group, .form-field") || radioInput.closest("form") || document.body,
    groupName = radioInput.name,
    allRadios = Array.from(container.querySelectorAll('input[type="radio"]')),
    radios = groupName ? allRadios.filter(radio => radio.name === groupName) : allRadios;
  if (0 === radios.length)
    return console.warn("fillRadioGroupFiled: No radios found for group:", groupName),
      false;
  let getRadioLabel = radio => {
    let labelText = "", parentLabel = radio.closest("label");
    if (parentLabel && (labelText = parentLabel.textContent?.trim() || ""),
      !labelText && radio.id) {
      let forLabel = container.querySelector(`label[for="${radio.id}"]`);
      forLabel && (labelText = forLabel.textContent?.trim() || "")
    }
    return labelText || radio.parentElement?.tagName !== "LABEL" || (labelText = radio.parentElement.textContent?.trim() || ""),
      labelText || (labelText = radio.nextElementSibling?.textContent?.trim() || ""),
      labelText || (labelText = radio.parentElement?.nextElementSibling?.textContent?.trim() || ""),
      labelText || ""
  };
  normalizeOptionText(answerValue);
  let matchers = [
      (label, _value) => (0, _choiceMatch.isExactChoiceMatch)(
        label,
        "boolean" == typeof answerValue ? String(answerValue) : answerValue
      ),
      (_label, value) => (0, _choiceMatch.isExactChoiceMatch)(
        value,
        "boolean" == typeof answerValue ? String(answerValue) : answerValue
      )
    ],
    isRadioUsable = radio => radio.isConnected
      && radio.form === radioInput.form
      && !radio.matches(":disabled")
      && !radio.readOnly
      && "true" !== radio.getAttribute("aria-disabled");
  for (let matcher of matchers) {
    let matchedRadios = radios.filter(radio => matcher(getRadioLabel(radio), radio.value));
    if (!matchedRadios.length) continue;
    if (1 !== matchedRadios.length || !isRadioUsable(matchedRadios[0])) return false;
    let targetRadio = matchedRadios[0];
    if (!targetRadio.checked) {
      let labelButton = targetRadio.closest("label.btn"),
        buttonGroup = labelButton?.closest('.btn-group[data-toggle="buttons"]'),
        isContactPreferenceToggle = targetRadio.classList.contains("sr-only")
          && !!buttonGroup?.closest(".contact-preferences .form-group.radio-group"),
        wasActive = labelButton?.classList.contains("active");
      if (targetRadio.click(),
        !targetRadio.checked
          && isRadioUsable(targetRadio)
          && isContactPreferenceToggle
          && !wasActive
          && labelButton?.classList.contains("active")
          && (targetRadio.checked = true,
            targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
            targetRadio.dispatchEvent(new Event("change", { bubbles: true }))),
        await (0, _delay.delay)(100),
        !isRadioUsable(targetRadio) || !targetRadio.checked)
        return false;
      targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
        targetRadio.dispatchEvent(new Event("change", { bubbles: true }))
    }
    return await (0, _delay.delay)(100),
      isRadioUsable(targetRadio)
        && targetRadio.checked
        && targetRadio.validity.valid
        && "true" !== targetRadio.getAttribute("aria-invalid")
        && radios.every(radio => radio === targetRadio || !radio.checked)
  }
  let availableOptions = radios.map(radio => {
      let labelText = getRadioLabel(radio);
      return`"${labelText || radio.value}"`
    })
    .join(", ");
  return console.warn(`fillRadioGroupFiled: No matching radio option found for value "${answerValue}". Total radios in group: ${radios.length}. Available options: ${availableOptions}`),
    false
}
async function fillCheckboxField(rule, value) {
  let checkboxInput = rule.$input,
    checkboxes = rule.$checkboxs?.length ? rule.$checkboxs : [];
  if (!checkboxes.length && checkboxInput) {
    if (checkboxInput.name && checkboxInput.form)
      checkboxes = Array.from(checkboxInput.form.elements)
        .filter(element => element instanceof HTMLInputElement && "checkbox" === element.type && element.name === checkboxInput.name);
    else {
      let formField = checkboxInput.closest(".form-field");
      checkboxes = formField
        ? Array.from(formField.querySelectorAll('input[type="checkbox"]'))
          .filter(checkbox => checkbox.form === checkboxInput.form && (!checkboxInput.name || checkbox.name === checkboxInput.name))
        : [checkboxInput]
    }
  }
  if (!checkboxes.length || checkboxes.some(checkbox => !isEditable(checkbox))) return false;
  let getCheckboxLabel = checkbox => (checkbox.id ? checkbox.labels?.[0]?.textContent?.trim() : "")
      || checkbox.closest("label")?.textContent?.trim()
      || checkbox.value,
    values = Array.isArray(value) ? value : [value];
  if (!values.length) return false;
  let checkboxesToCheck = new Set;
  if (1 === checkboxes.length && 1 === values.length && /^(yes|true|1|no|false|0)$/i.test(String(values[0]).trim()))
    /^(yes|true|1)$/i.test(String(values[0]).trim()) && checkboxesToCheck.add(checkboxes[0]);
  else
    for (let targetValue of values) {
      if ("string" != typeof targetValue || !targetValue.trim()) return false;
      let matched = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabel(checkbox), targetValue));
      if (1 !== matched.length) return false;
      checkboxesToCheck.add(matched[0])
    }
  for (let checkbox of checkboxes) {
    if (!isEditable(checkbox)) return false;
    checkbox.checked !== checkboxesToCheck.has(checkbox) && checkbox.click()
  }
  return await (0, _delay.delay)(150),
    checkboxes.every(checkbox => isEditable(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadDom = getHrmdirectResumeUploadDom();
  if (!isSupportedUploadDom(uploadDom) || !uploadDom.input) {
    console.warn("No resume field found");
    return
  }
  await removeUploadedFile(uploadDom),
    updateFieldRequiredStatus({ label: "Resume/CV", required: isHrmdirectUploadRequired(uploadDom) });
  let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    fileName = dataTransfer.files?.[0]?.name || "";
  await setInputFiles(uploadDom.input, dataTransfer);
  let uploaded = await (0, _observer.waitForCondition)(
    () => {
      let currentDom = getHrmdirectResumeUploadDom();
      return hasUploadedFile(currentDom, fileName)
    },
    { timeout: 1e4, interval: 100, observeTarget: uploadDom.field || document.body }
  );
  uploaded && updateFilledProgress("Resume/CV")
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadDom = getHrmdirectCoverLetterUploadDom();
  if (!getHrmdirectCoverLetterStatus() || !isSupportedUploadDom(uploadDom) || !uploadDom.input) return false;
  await removeUploadedFile(uploadDom),
    updateFieldRequiredStatus({
      label: "Cover Letter",
      required: isHrmdirectUploadRequired(uploadDom),
      type: "file"
    });
  let fileName = `${coverLetter.coverLetterName}.pdf`;
  return await setInputFiles(uploadDom.input, await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter)),
    await (0, _observer.waitForCondition)(
        () => {
          let currentDom = getHrmdirectCoverLetterUploadDom();
          return hasUploadedFile(currentDom, fileName)
        },
        { timeout: 1e4, interval: 100, observeTarget: uploadDom.field || document.body }
      )
      .then(uploaded => (uploaded && updateFilledProgress("Cover Letter"), uploaded))
}
async function removeResume() {
  let removeLink = document.querySelector('a[data-localized-key="forms.application.file-remove"]');
  removeLink && (removeLink.click(), await (0, _delay.delay)(500))
}
async function reinitializeEducationAndEmployment() {
  let sectionContainers = (0, _xpath.getOrderedNodesSafe)('.//a[@class="btn btn-block-xs btn-default add-row-button" and ancestor::div[@class="section-container"]]/ancestor::div[@class="section-container"]');
  if (0 !== sectionContainers.length) for (let sectionContainer of sectionContainers)
    (0, _referenceFields.isHrmdirectReferenceSection)(sectionContainer)
      || await deleteEduOrExpSections(sectionContainer)
}
function countEduOrExpSections(container) {
  return (0, _xpath.getOrderedNodesSafe)('.//div[@class="section-repeatable"]', container).length
}
async function deleteEduOrExpSections(container) {
  let removeButtons = (0, _xpath.getOrderedNodesSafe)(
    './/a[@class="btn btn-xs btn-default hidden-print remove-row-button"]',
    container
  );
  if (1 !== removeButtons.length)
    for (let removeButton of removeButtons) {
      removeButton.click(), await (0, _delay.delay)(500);
      let confirmButton = (0, _xpath.getFirstOrderedNodeSafe)("//button[@data-bb-handler='confirm' and text()='Remove']");
      if (!confirmButton) return;
      confirmButton.click(), await (0, _delay.delay)(200)
    }
}
async function addEduOrExpSection(container) {
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)(
    './/a[@class="btn btn-block-xs btn-default add-row-button"]',
    container
  );
  if (!addButton) {
    console.warn("[addEduOrExpSection] Add button not found");
    return
  }
  let previousCount = countEduOrExpSections(container);
  addButton.click(), await (0, _delay.delay)(200);
  let currentCount = countEduOrExpSections(container),
    retries = 0,
    maxRetries = 30;
  for (; currentCount === previousCount && retries < maxRetries;)
    await (0, _delay.delay)(100),
      currentCount = countEduOrExpSections(container),
      retries++;
  currentCount <= previousCount
    && console.warn(`[addEduOrExpSection] ✗ Failed to add section. Count remained: ${currentCount}`),
    await (0, _delay.delay)(300)
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
