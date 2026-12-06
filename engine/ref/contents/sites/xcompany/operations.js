var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getResumeInput", () => getResumeInput),
  parcelHelpers.export(exports, "getCoverLetterInput", () => getCoverLetterInput),
  parcelHelpers.export(exports, "getXCompanyFormRoot", () => getXCompanyFormRoot),
  parcelHelpers.export(exports, "waitForXCompanyFormReady", () => waitForXCompanyFormReady),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillTextField", () => fillTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField2),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "isResumeRequired", () => isResumeRequired),
  parcelHelpers.export(exports, "isCoverLetterRequired", () => isCoverLetterRequired),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "fillConsentCheckbox", () => fillConsentCheckbox),
  parcelHelpers.export(exports, "fillAcknowledgeCheckbox", () => fillAcknowledgeCheckbox),
  parcelHelpers.export(
    exports,
    "fillNestedAcknowledgeCheckbox",
    () => fillNestedAcknowledgeCheckbox
  );
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay");
let FORM_ROOT_SELECTOR = "#main x-island form",
  QUESTION_SELECTOR = '[class*="_question_"]',
  FIELD_INPUT_SELECTOR = `${QUESTION_SELECTOR} input:not([type="hidden"]):not([disabled]), ${QUESTION_SELECTOR} textarea:not([disabled]), ${QUESTION_SELECTOR} select:not([disabled]), ${QUESTION_SELECTOR} input[type="file"]:not([disabled])`;
function normalizeText(text) {
  return (text ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isElementVisible(element) {
  if (!element || "hidden" in element && element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  let inlineStyle = normalizeText(element.getAttribute?.("style")).replace(/\s+/g, "");
  if (inlineStyle.includes("display:none") || inlineStyle.includes("visibility:hidden")) return false;
  if ("undefined" != typeof window && "function" == typeof window.getComputedStyle) {
    let computedStyle = window.getComputedStyle(element);
    if ("none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "offsetParent" in element && null === element.offsetParent && "fixed" !== computedStyle.position)
      return false
  } else if ("offsetParent" in element && null === element.offsetParent) return false;
  return true
}
function getQuestionContainer(input) {
  return input.closest('[class*="_question_"]') ?? input.parentElement ?? null
}
function isCoverLetterFileInput(input) {
  let questionText = normalizeText(getQuestionContainer(input)?.textContent),
    inputName = normalizeText(input.name),
    inputId = normalizeText(input.id),
    placeholder = normalizeText(input.getAttribute("placeholder"));
  return questionText.includes("cover letter")
    || inputName.includes("cover")
    || inputId.includes("cover")
    || placeholder.includes("cover letter")
}
function isInputVisible(input) {
  let questionContainer = getQuestionContainer(input);
  return isElementVisible(questionContainer) && isElementVisible(input)
}
function getResumeInput() {
  let resumeInputs = Array.from(getXCompanyFormRoot()
      ?.querySelectorAll('input[type="file"]#field-resume, input[type="file"][name="resume"]')
    ?? []);
  return resumeInputs.find(isInputVisible) ?? null
}
function getCoverLetterInput() {
  let fileInputs = Array.from(getXCompanyFormRoot()?.querySelectorAll('input[type="file"]') ?? []);
  return fileInputs.find(input => isInputVisible(input) && isCoverLetterFileInput(input)) ?? null
}
function getXCompanyFormRoot() {
  return document.querySelector(FORM_ROOT_SELECTOR)
    ?? document.querySelector("x-island form")
    ?? document.querySelector("form")
}
async function waitForXCompanyFormReady() {
  await (0, _observer.waitForCondition)(
    () => {
      let formRoot = getXCompanyFormRoot();
      return !!formRoot?.querySelector(FIELD_INPUT_SELECTOR)
    },
    { timeout: 3e3, interval: 100 }
  )
}
async function preFillForm() {
  await waitForXCompanyFormReady()
}
async function fillTextField(rule, value) {
  if (!rule.$input) return false;
  let result = await (0, _dom.fillInputTextField)(rule.$input, Array.isArray(value) ? value[0] || "" : value);
  return false !== result
}
async function fillSelectField2(rule, value) {
  return !!rule.$input && (0, _dom.fillSelectField)(rule.$input, Array.isArray(value) ? value : [value])
}
async function fillCheckboxField(rule, value) {
  return await (0, _dom.fillCheckBoxesField)(rule, value)
}
async function fillRadioGroupField(rule, value) {
  let targetLabel = normalizeText(Array.isArray(value) ? value[0] : value),
    radioInput = rule.$input,
    radioParent = rule.$radioParent;
  if (!targetLabel
    || !(radioInput instanceof HTMLInputElement)
    || "radio" !== radioInput.type
    || !radioInput.isConnected
    || !radioParent?.contains(radioInput))
    return false;
  let groupName = radioInput.name,
    radioForm = radioInput.form,
    groupRadios = Array.from(radioParent.querySelectorAll('input[type="radio"]'))
      .filter(radio => (groupName ? radio.name === groupName : radio === radioInput) && radio.form === radioForm),
    matchingRadios = groupRadios.filter(radio => normalizeText(radio.labels?.[0]?.textContent
      || radio.closest("label")?.textContent
      || radio.nextElementSibling?.textContent
      || radio.value) === targetLabel);
  if (1 !== matchingRadios.length) return false;
  let targetRadio = matchingRadios[0],
    canSelectTarget = () => radioInput.isConnected
      && targetRadio.isConnected
      && radioParent.contains(radioInput)
      && radioParent.contains(targetRadio)
      && radioInput.name === groupName
      && radioInput.form === radioForm
      && targetRadio.name === groupName
      && targetRadio.form === radioForm
      && !targetRadio.matches(":disabled")
      && !targetRadio.readOnly
      && "true" !== targetRadio.getAttribute("aria-disabled");
  return !!canSelectTarget()
    && (targetRadio.checked || targetRadio.click(),
      await (0, _delay.delay)(100),
      !!(canSelectTarget()
        && targetRadio.checked
        && targetRadio.validity.valid
        && "true" !== targetRadio.getAttribute("aria-invalid")))
}
function isResumeRequired() {
  let resumeInput = getResumeInput();
  if (!resumeInput) return false;
  if (resumeInput.required) return true;
  let hintText = getQuestionContainer(resumeInput)?.textContent || resumeInput.getAttribute("placeholder") || "";
  return /[*\uff0a]/.test(hintText)  // \uff0a = full-width *
}
function isCoverLetterRequired() {
  let coverLetterInput = getCoverLetterInput();
  if (!coverLetterInput) return false;
  if (coverLetterInput.required) return true;
  let hintText = getQuestionContainer(coverLetterInput)?.textContent || coverLetterInput.getAttribute("placeholder") || "";
  return /[*\uff0a]/.test(hintText)  // \uff0a = full-width *
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = getResumeInput();
  resumeInput
    && await (0, _dom.uploadFiles)(
      resumeInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      isResumeRequired()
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
      isCoverLetterRequired()
    )
}
async function fillConsentCheckbox() {
  let consentPrefix = "By checking this box",
    consentLabels = Array.from(document.querySelectorAll("label"))
      .filter(candidateLabel => normalizeText(candidateLabel.textContent).startsWith(consentPrefix.toLowerCase()));
  for (let consentLabel of consentLabels) {
    let checkbox = document.getElementById(consentLabel.htmlFor) || consentLabel.querySelector('input[type="checkbox"]');
    checkbox && !checkbox.checked && (checkbox.click(), await (0, _delay.delay)(50))
  }
}
async function fillAcknowledgeCheckbox() {
  let acknowledgeLabels = Array.from(document.querySelectorAll("label"))
    .filter(candidateLabel => normalizeText(candidateLabel.textContent).includes("acknowledge"));
  for (let acknowledgeLabel of acknowledgeLabels) {
    let checkbox = null;
    if (acknowledgeLabel.htmlFor && (checkbox = document.getElementById(acknowledgeLabel.htmlFor)),
      checkbox
        || (checkbox = acknowledgeLabel.closest("fieldset.checkbox")?.querySelector('input[type="checkbox"]') ?? null),
      checkbox || (checkbox = acknowledgeLabel.querySelector('input[type="checkbox"]')),
      checkbox
        || (checkbox = acknowledgeLabel.closest("div.checkbox__wrapper")?.querySelector('input[type="checkbox"]') ?? null),
      !checkbox) {
      let parentLabel = acknowledgeLabel.closest("label");
      parentLabel
        && parentLabel !== acknowledgeLabel
        && (checkbox = parentLabel.querySelector('input[type="checkbox"]') ?? null)
    }
    checkbox && !checkbox.checked && (checkbox.click(), await (0, _delay.delay)(100))
  }
}
async function fillNestedAcknowledgeCheckbox() {
  let acknowledgeLabels = Array.from(document.querySelectorAll("label"))
    .filter(candidateLabel => {
      let labelText = normalizeText(candidateLabel.textContent);
      return labelText.includes("candidate ai responsible use policy") || labelText.includes("acknowledge")
    });
  for (let acknowledgeLabel of acknowledgeLabels) {
    let checkbox = acknowledgeLabel.querySelector('input[type="checkbox"]') ?? null;
    checkbox
      && !checkbox.checked
      && normalizeText(acknowledgeLabel.textContent).includes("acknowledge")
      && (checkbox.click(), await (0, _delay.delay)(100))
  }
}
