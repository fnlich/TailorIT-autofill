var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOktaCoverLetterUploadDom",
    () => getOktaCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "getOktaCoverLetterStatus", () => getOktaCoverLetterStatus),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "agreementCheckboxField", () => agreementCheckboxField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _observer = require("~contents/methods/observer"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase()
}
function getManagedFileDom(field) {
  if (!field)
    return {
      field: null,
      manager: null,
      input: null,
      hiddenFids: null,
      uploadButton: null,
      uploadedState: null,
      uploadedFileName: null,
      deleteButton: null,
      labelText: ""
    };
  let manager = field.querySelector(".js-form-managed-file"),
    fileInput = manager?.querySelector('input[type="file"]'),
    hiddenFids = manager?.querySelector('input[type="hidden"][name$="[fids]"], input[type="hidden"][data-drupal-selector$="-fids"]'),
    uploadButton = manager?.querySelector('input[type="submit"][name$="_upload_button"], input[type="submit"][data-drupal-selector$="-upload-button"]'),
    uploadedState = manager?.querySelector("span.file"),
    uploadedFileName = uploadedState?.querySelector("a"),
    deleteButton = manager?.querySelector('input[type="submit"][name$="_remove_button"], input[type="submit"][data-drupal-selector$="-remove-button"], button[name$="_remove_button"]');
  return {
    field: field,
    manager: manager,
    input: fileInput,
    hiddenFids: hiddenFids,
    uploadButton: uploadButton,
    uploadedState: uploadedState,
    uploadedFileName: uploadedFileName,
    deleteButton: deleteButton,
    labelText: field.querySelector("label")?.textContent?.trim().toLowerCase() || ""
  }
}
function isValidManagedFileDom(dom) {
  return !!dom.field
    && !!dom.manager
    && !!dom.hiddenFids
    && (!!dom.input || !!dom.uploadedState)
    && (!!dom.uploadButton || !!dom.deleteButton)
    && (dom.input?.type === "file" || !!dom.uploadedState)
}
function hasUploadedFile(dom) {
  return !!(dom.uploadedState && dom.uploadedFileName?.textContent?.trim() && dom.deleteButton)
}
function isUploadConfirmed(dom, expectedFileName) {
  let uploadedFileName = dom.uploadedFileName?.textContent?.trim() || "",
    { field: field, manager: manager, hiddenFids: hiddenFids } = dom,
    fileIds = hiddenFids?.value.trim().split(/\s+/) || [];
  if (!hasUploadedFile(dom)
    || !field?.isConnected
    || !manager?.isConnected
    || !hiddenFids?.isConnected
    || !field.contains(manager)
    || !manager.contains(hiddenFids)
    || !fileIds.length
    || !fileIds.every(fileId => /^[1-9]\d*$/.test(fileId)))
    return false;
  if (!expectedFileName) return true;
  let normalizedUploaded = normalizeText(uploadedFileName),
    normalizedExpected = normalizeText(expectedFileName);
  return !!(normalizedUploaded === normalizedExpected
    || normalizedUploaded.includes(normalizedExpected)
    || normalizedExpected.includes(normalizedUploaded))
}
function findManagedFileField(fileKind) {
  let selectors = "resume" === fileKind
    ? [
      ".js-form-type-managed-file.form-item-resume", ".js-form-item-resume",
      '[data-drupal-selector="edit-resume"]', 'input[type="hidden"][name="resume[fids]"]',
      'input[type="file"][name="files[resume]"]'
    ]
    : [
      ".js-form-type-managed-file.form-item-cover-letter", ".js-form-item-cover-letter",
      '[data-drupal-selector="edit-cover-letter"]', 'input[type="hidden"][name="cover_letter[fids]"]',
      'input[type="file"][name="files[cover_letter]"]'
    ];
  for (let selector of selectors) {
    let element = document.querySelector(selector),
      managedField = element?.closest(".js-form-type-managed-file");
    if (managedField) return managedField;
    if (element?.classList.contains("js-form-type-managed-file")) return element
  }
  return null
}
function getOktaResumeUploadDom() {
  return getManagedFileDom(findManagedFileField("resume"))
}
function getOktaCoverLetterUploadDom() {
  return getManagedFileDom(findManagedFileField("coverLetter"))
}
function findCoverLetterTextInput() {
  let containers = Array.from(document.querySelectorAll("fieldset, .js-form-item, .form-item"));
  for (let container of containers) {
    let containerText = container.textContent?.toLowerCase() || "";
    if (!containerText.includes("cover letter")) continue;
    let textInput = container.querySelector("textarea, input[type='text']");
    if (textInput) return textInput
  }
  return null
}
function getCoverLetterFormat() {
  let formatFieldset = document.querySelector('fieldset[data-drupal-selector="edit-cover-format"]'),
    checkedFormat = document.querySelector('input[name="cover_format"]:checked');
  if (!formatFieldset && !checkedFormat) return "";
  if (checkedFormat?.value === "upload_pdf") return "file";
  if (checkedFormat?.value === "paste") return "text";
  if (formatFieldset) {
    let uploadOption = formatFieldset.querySelector('input[name="cover_format"][value="upload_pdf"]'),
      pasteOption = formatFieldset.querySelector('input[name="cover_format"][value="paste"]');
    if (uploadOption) return "file";
    if (pasteOption) return "text"
  }
  return getOktaCoverLetterUploadDom().input ? "file" : findCoverLetterTextInput() ? "text" : ""
}
function getOktaCoverLetterStatus() {
  let coverLetterFormat = getCoverLetterFormat();
  return "text" === coverLetterFormat ? "optional" : "file" !== coverLetterFormat ? "" : "required"
}
function isCoverLetterUploadField() {
  let dom = getOktaCoverLetterUploadDom(),
    isCoverLetterField = dom.hiddenFids?.name === "cover_letter[fids]"
      && dom.labelText.includes("cover letter")
      && (dom.input?.name === "files[cover_letter]"
        || dom.input?.id === "edit-cover-letter-upload"
        || dom.uploadButton?.getAttribute("name") === "cover_letter_upload_button"
        || dom.deleteButton?.getAttribute("name") === "cover_letter_remove_button"
        || !!dom.uploadedState);
  return !!(isCoverLetterField && isValidManagedFileDom(dom))
}
function isResumeUploadField() {
  let dom = getOktaResumeUploadDom(),
    isResumeField = dom.hiddenFids?.name === "resume[fids]"
      && (dom.labelText.includes("resume") || dom.labelText.includes("cv"))
      && (dom.input?.name === "files[resume]"
        || dom.uploadButton?.getAttribute("name") === "resume_upload_button"
        || dom.deleteButton?.getAttribute("name") === "resume_remove_button"
        || !!dom.uploadedState);
  return !!(isResumeField && isValidManagedFileDom(dom))
}
async function setInputFiles(fileInput, dataTransfer) {
  fileInput.files = dataTransfer.files,
    fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }))
}
async function removeUploadedFile(dom, getDom) {
  return !hasUploadedFile(dom)
    || !dom.deleteButton
    || (dom.deleteButton.click(),
      await (0, _observer.waitForCondition)(
        () => {
          let currentDom = getDom();
          return !hasUploadedFile(currentDom) && !!currentDom.input
        },
        { timeout: 5e3, interval: 100, observeTarget: dom.field || document.body }
      ))
}
async function fillInputTextField(input, value) {
  if (!input || "string" != typeof value || !value.trim()) return false;
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  let probeInput = input.cloneNode(false);
  probeInput.value = value;
  let isLengthValid = () => (input.maxLength < 0 || value.length <= input.maxLength) && (input.minLength < 0 || value.length >= input.minLength);
  return !!(probeInput.value === value && probeInput.checkValidity() && isLengthValid())
    && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      !!isEditable()
        && await (0, _input.fillDefaultInputField)(input, value) !== false
        && isEditable()
        && input.value === value
        && input.checkValidity()
        && isLengthValid()
        && "true" !== input.getAttribute("aria-invalid"))
}
function isInteractive(element) {
  return element.isConnected && !element.matches(":disabled") && "true" !== element.getAttribute("aria-disabled")
}
function getChoiceLabel(input, container) {
  let labels = Array.from(input.labels || []).filter(label => !container || container.contains(label));
  return labels[0]?.textContent?.trim()
    || input.closest("label")?.textContent?.trim()
    || (input.nextElementSibling?.tagName === "LABEL" ? input.nextElementSibling.textContent?.trim() : "")
    || input.value
}
async function fillSelectField(rule, answers) {
  let select = rule.$input, answerText = answers?.[0]?.trim();
  if (!select || !answerText || select.multiple || !isInteractive(select)) return false;
  let matchingOptions = Array.from(select.options)
    .filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent || "", answerText)
      || (0, _choiceMatch.isExactChoiceMatch)(option.value, answerText));
  if (1 !== matchingOptions.length) return false;
  let targetOption = matchingOptions[0],
    isOptionSelectable = () => targetOption.isConnected
      && !targetOption.disabled
      && !targetOption.closest("optgroup")?.disabled
      && 1 === Array.from(select.options).filter(option => option.value === targetOption.value).length;
  return !!isOptionSelectable()
    && (select.value = targetOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(100),
      isInteractive(select)
        && isOptionSelectable()
        && targetOption.selected
        && select.value === targetOption.value
        && select.checkValidity())
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !answers?.length || checkboxes.some(checkbox => !isInteractive(checkbox))) return false;
  let targetCheckboxes = new Set;
  for (let answer of answers) {
    let matchingCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getChoiceLabel(checkbox), answer));
    if (1 !== matchingCheckboxes.length) return false;
    targetCheckboxes.add(matchingCheckboxes[0])
  }
  for (let checkbox of checkboxes) {
    if (!isInteractive(checkbox)) return false;
    checkbox.checked !== targetCheckboxes.has(checkbox) && checkbox.click()
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => isInteractive(checkbox) && checkbox.checked === targetCheckboxes.has(checkbox))
}
async function fillRadioGroupField(rule, answers) {
  let radioParent = rule.$radioParent, answer = answers?.[0];
  if (!radioParent?.isConnected || !answer?.trim()) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    targetRadio = (0, _choiceMatch.findExactChoice)(
      radios,
      answer,
      radio => getChoiceLabel(radio, radioParent),
      radio => radio.value
    );
  return !!(targetRadio && isInteractive(targetRadio))
    && (targetRadio.checked || targetRadio.click(),
      await (0, _delay.delay)(100),
      radioParent.isConnected
        && radioParent.contains(targetRadio)
        && isInteractive(targetRadio)
        && targetRadio.checked
        && radios.every(radio => radio === targetRadio || !radio.checked))
}
async function agreementCheckboxField() {
  let acknowledgeSpan = (0, _xpath.getFirstOrderedNodeSafe)(
    './/label/span[contains(text(),"I acknowledge")]',
    document.body
  );
  if (!acknowledgeSpan) return;
  let label = acknowledgeSpan.closest("label"),
    checkboxId = label?.getAttribute("for"),
    checkbox = document.getElementById(checkboxId);
  checkbox
    && !checkbox.checked
    && (checkbox.checked = true,
      checkbox.dispatchEvent(new Event("change", { bubbles: true })),
      checkbox.dispatchEvent(new Event("click", { bubbles: true })),
      checkbox.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(50))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeDom = getOktaResumeUploadDom();
  if (!isResumeUploadField() || !isValidManagedFileDom(resumeDom)) return false;
  let isCleared = await removeUploadedFile(resumeDom, getOktaResumeUploadDom);
  if (!isCleared) return false;
  resumeDom = getOktaResumeUploadDom();
  let fileInput = resumeDom.input;
  if (!fileInput) return false;
  let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  updateFieldRequiredStatus({ label: "Resume/CV", required: true, type: "file" }),
    await setInputFiles(fileInput, resumeDataTransfer);
  let isUploaded = await (0, _observer.waitForCondition)(
    () => isUploadConfirmed(getOktaResumeUploadDom()),
    { timeout: 1e4, interval: 100, observeTarget: resumeDom.field || document.body }
  );
  return !!isUploaded && (updateFilledProgress("Resume/CV"), true)
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterDom = getOktaCoverLetterUploadDom();
  if ("required" !== getOktaCoverLetterStatus() || !isCoverLetterUploadField() || !isValidManagedFileDom(coverLetterDom)) return false;
  let isCleared = await removeUploadedFile(coverLetterDom, getOktaCoverLetterUploadDom);
  return !!isCleared
    && !!(coverLetterDom = getOktaCoverLetterUploadDom()).input
    && (updateFieldRequiredStatus({ label: "Cover Letter", required: true, type: "file" }),
      await setInputFiles(
        coverLetterDom.input,
        await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter)
      ),
      (0, _observer.waitForCondition)(() => isUploadConfirmed(getOktaCoverLetterUploadDom()), {
          timeout: 1e4,
          interval: 100,
          observeTarget: coverLetterDom.field || document.body
        })
        .then(isUploaded => (isUploaded && updateFilledProgress("Cover Letter"), isUploaded)))
}
