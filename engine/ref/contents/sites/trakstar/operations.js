var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioField", () => fillRadioField),
  parcelHelpers.export(exports, "getResumeInput", () => getResumeInput),
  parcelHelpers.export(exports, "hasAttachedTrakstarResume", () => hasAttachedTrakstarResume),
  parcelHelpers.export(exports, "getCoverLetterInput", () => getCoverLetterInput),
  parcelHelpers.export(exports, "getCoverLetterStatus", () => getCoverLetterStatus),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _filler = require("~contents/shared/filler"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay");
let normalizeText = text => text?.replace(/\s+/g, " ").trim() || "",
  normalizeKey = text => normalizeText(text).toLowerCase(),
  escapeAttributeValue = value => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
async function fillInputTextField(input, value) {
  let isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && "string" == typeof value && value.trim())
    && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(50),
      !!isEditable()
        && (await (0, _input.fillDefaultInputField)(input, value),
          await (0, _delay.delay)(100),
          !!(isEditable() && input.value === value && input.checkValidity())))
}
async function fillSelectField(rule, answers) {
  let select = rule.$input,
    normalizedAnswers = [...new Set((answers || []).map(normalizeKey).filter(Boolean))];
  if (1 !== normalizedAnswers.length) return false;
  let answer = normalizedAnswers[0],
    isSelectEnabled = () => select?.isConnected && !select.disabled && !select.matches(":disabled");
  if (!isSelectEnabled() || !answer) return false;
  let targetText = normalizeKey(answer),
    matchingOptions = Array.from(select.options)
      .filter(option => normalizeKey(option.textContent) === targetText || normalizeKey(option.value) === targetText);
  if (1 !== matchingOptions.length) return false;
  let targetOption = matchingOptions[0],
    isOptionEnabled = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionEnabled()
    && (select.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(50),
      !!(isSelectEnabled() && isOptionEnabled())
        && (select.focus(),
          select.value = targetOption.value,
          select.dispatchEvent(new Event("input", { bubbles: true })),
          select.dispatchEvent(new Event("change", { bubbles: true })),
          select.blur(),
          await (0, _delay.delay)(100),
          !!(isSelectEnabled() && isOptionEnabled() && select.selectedOptions[0] === targetOption && select.checkValidity())))
}
async function fillCheckboxField(rule, answers) {
  let normalizedAnswers = (answers || []).map(normalizeKey).filter(Boolean),
    checkboxes = Array.from(rule.$checkboxs || []);
  if (!normalizedAnswers.length || !checkboxes.length) return false;
  let checkboxesToCheck = new Set;
  for (let answer of normalizedAnswers) {
    let matchingCheckboxes = checkboxes.filter(checkbox => normalizeKey(checkbox.labels?.[0]?.textContent || checkbox.closest("label")?.textContent || checkbox.value) === answer);
    if (1 !== matchingCheckboxes.length) return false;
    checkboxesToCheck.add(matchingCheckboxes[0])
  }
  let isCheckboxEnabled = checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
  if (checkboxes.some(checkbox => !isCheckboxEnabled(checkbox))) return false;
  for (let checkbox of checkboxes)
    checkbox.checked !== checkboxesToCheck.has(checkbox) && (checkbox.click(), await (0, _delay.delay)(50));
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => isCheckboxEnabled(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity())
}
async function fillRadioField(rule, answers) {
  let normalizedAnswers = [...new Set((answers || []).map(normalizeKey).filter(Boolean))];
  if (1 !== normalizedAnswers.length) return false;
  let answer = normalizedAnswers[0], radios = rule.$input;
  if (!answer || !radios?.length) return false;
  let matchingRadios = radios.filter(radio => {
    let radioLabel = radio.labels?.[0]?.textContent || radio.closest("label")?.textContent;
    return normalizeKey(radioLabel) === answer || normalizeKey(radio.value) === answer
  });
  if (1 !== matchingRadios.length) return false;
  let targetRadio = matchingRadios[0],
    isRadioEnabled = () => targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled");
  return !!isRadioEnabled()
    && (targetRadio.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(50),
      !!isRadioEnabled()
        && (targetRadio.checked
          || (targetRadio.click(),
            targetRadio.dispatchEvent(new Event("input", { bubbles: true })),
            targetRadio.dispatchEvent(new Event("change", { bubbles: true }))),
          await (0, _delay.delay)(100),
          !!(isRadioEnabled()
            && targetRadio.checked
            && targetRadio.checkValidity()
            && radios.every(radio => radio === targetRadio || !radio.checked))))
}
let getApplicationForm = () => document.querySelector("form#job_application_form") || document,
  findFileInput = (fieldNames, labelPattern) => {
    let formRoot = getApplicationForm(),
      fileInputs = Array.from(formRoot.querySelectorAll('input[type="file"]'));
    for (let fileInput of fileInputs) {
      let inputId = fileInput.id.toLowerCase(),
        inputName = fileInput.name.toLowerCase();
      if (fieldNames.some(fieldName => fieldName === inputName || `id_${fieldName}` === inputId)) return fileInput
    }
    return labelPattern
        && fileInputs.find(candidateInput => {
          let label = document.querySelector(`label[for="${escapeAttributeValue(candidateInput.id)}"]`);
          return labelPattern.test(label?.textContent || "")
        })
      || null
  },
  getResumeInput = () => findFileInput(["resume"], /\bresume\b/i);
function hasAttachedTrakstarResume(resumeInput = getResumeInput()) {
  let form = resumeInput?.form;
  if (!resumeInput?.isConnected
    || resumeInput.disabled
    || resumeInput.matches(":disabled")
    || "true" === resumeInput.getAttribute("aria-invalid")
    || !resumeInput.checkValidity()
    || !form
    || "job_application_form" !== form.id
    || "post" !== form.method
    || "multipart/form-data" !== form.enctype
    || !resumeInput.name
    || resumeInput.closest('[aria-busy="true"]')
    || resumeInput.parentElement?.querySelector('[aria-busy="true"], [role="progressbar"], [role="alert"], .errorlist'))
    return false;
  let files = Array.from(resumeInput.files || []);
  if (!files.length || files.some(file => !file.name || !file.size)) return false;
  let submittedFiles = new FormData(form).getAll(resumeInput.name);
  return submittedFiles.length === files.length
    && submittedFiles.every((submittedFile, index) => submittedFile instanceof File
      && submittedFile.name === files[index].name
      && submittedFile.size === files[index].size
      && submittedFile.type === files[index].type
      && submittedFile.lastModified === files[index].lastModified)
}
let getCoverLetterInput = () => findFileInput(["cover_letter"], /cover\s+letter/i);
function getCoverLetterStatus() {
  let coverLetterInput = getCoverLetterInput();
  return coverLetterInput ? coverLetterInput.required ? "required" : "optional" : ""
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = getResumeInput();
  if (!resumeInput) throw new _filler.FillError("(Resume) Could not find upload input");
  await (0, _dom.uploadFiles)(
    resumeInput,
    await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV",
    resumeInput.required
  )
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterInput = getCoverLetterInput();
  coverLetterInput
    && await (0, _dom.uploadFiles)(
      coverLetterInput,
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Cover Letter",
      coverLetterInput.required
    )
}
