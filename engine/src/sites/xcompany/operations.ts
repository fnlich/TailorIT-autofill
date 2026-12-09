import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { fillInputTextField, fillSelectField, fillCheckBoxesField, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { FORM_ROOT_SELECTOR, FIELD_INPUT_SELECTOR, CONSENT_PREFIX } from "../../constants/sites/xcompany";
function normalizeText(text) {
  return (text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isElementVisible(element) {
  if (!element || "hidden" in element && element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  const inlineStyle = normalizeText(element.getAttribute?.("style")).replace(/\s+/g, "");
  if (inlineStyle.includes("display:none") || inlineStyle.includes("visibility:hidden")) return false;
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    const computedStyle = window.getComputedStyle(element);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || "offsetParent" in element && element.offsetParent === null && computedStyle.position !== "fixed") return false;
  } else if ("offsetParent" in element && element.offsetParent === null) return false;
  return true;
}
function getQuestionContainer(input) {
  return input.closest('[class*="_question_"]') ?? input.parentElement ?? null;
}
function isCoverLetterFileInput(input) {
  const questionText = normalizeText(getQuestionContainer(input)?.textContent);
  const inputName = normalizeText(input.name);
  const inputId = normalizeText(input.id);
  const placeholder = normalizeText(input.getAttribute("placeholder"));
  return questionText.includes("cover letter") || inputName.includes("cover") || inputId.includes("cover") || placeholder.includes("cover letter");
}
function isInputVisible(input) {
  const questionContainer = getQuestionContainer(input);
  return isElementVisible(questionContainer) && isElementVisible(input);
}
export function getResumeInput() {
  const resumeInputs = Array.from(getXCompanyFormRoot()?.querySelectorAll('input[type="file"]#field-resume, input[type="file"][name="resume"]') ?? []);
  return resumeInputs.find(isInputVisible) ?? null;
}
export function getCoverLetterInput() {
  const fileInputs = Array.from(getXCompanyFormRoot()?.querySelectorAll('input[type="file"]') ?? []);
  return fileInputs.find(input => isInputVisible(input) && isCoverLetterFileInput(input)) ?? null;
}
export function getXCompanyFormRoot() {
  return document.querySelector(FORM_ROOT_SELECTOR) ?? document.querySelector("x-island form") ?? document.querySelector("form");
}
export async function waitForXCompanyFormReady() {
  await waitForCondition(() => {
    const formRoot = getXCompanyFormRoot();
    return !!formRoot?.querySelector(FIELD_INPUT_SELECTOR);
  }, {
    timeout: 3000,
    interval: 100
  });
}
export async function preFillForm() {
  await waitForXCompanyFormReady();
}
export async function fillTextField(rule, value) {
  if (!rule.$input) return false;
  const result = await fillInputTextField(rule.$input, Array.isArray(value) ? value[0] || "" : value);
  return result !== false;
}
async function fillSelectField2(rule, value) {
  return !!rule.$input && fillSelectField(rule.$input, Array.isArray(value) ? value : [value]);
}
export async function fillCheckboxField(rule, value) {
  return await fillCheckBoxesField(rule, value);
}
export async function fillRadioGroupField(rule, value) {
  const targetLabel = normalizeText(Array.isArray(value) ? value[0] : value);
  const radioInput = rule.$input;
  const radioParent = rule.$radioParent;
  if (!targetLabel || !(radioInput instanceof HTMLInputElement) || radioInput.type !== "radio" || !radioInput.isConnected || !radioParent?.contains(radioInput)) return false;
  const groupName = radioInput.name;
  const radioForm = radioInput.form;
  const groupRadios = Array.from(radioParent.querySelectorAll('input[type="radio"]')).filter(radio => (groupName ? radio.name === groupName : radio === radioInput) && radio.form === radioForm);
  const matchingRadios = groupRadios.filter(radio => normalizeText(radio.labels?.[0]?.textContent || radio.closest("label")?.textContent || radio.nextElementSibling?.textContent || radio.value) === targetLabel);
  if (matchingRadios.length !== 1) return false;
  const targetRadio = matchingRadios[0];
  const canSelectTarget = () => radioInput.isConnected && targetRadio.isConnected && radioParent.contains(radioInput) && radioParent.contains(targetRadio) && radioInput.name === groupName && radioInput.form === radioForm && targetRadio.name === groupName && targetRadio.form === radioForm && !targetRadio.matches(":disabled") && !targetRadio.readOnly && targetRadio.getAttribute("aria-disabled") !== "true";
  return !!canSelectTarget() && (targetRadio.checked || targetRadio.click(), await delay(100), !!(canSelectTarget() && targetRadio.checked && targetRadio.validity.valid && targetRadio.getAttribute("aria-invalid") !== "true"));
}
export function isResumeRequired() {
  const resumeInput = getResumeInput() as HTMLInputElement;
  if (!resumeInput) return false;
  if (resumeInput.required) return true;
  const hintText = getQuestionContainer(resumeInput)?.textContent || resumeInput.getAttribute("placeholder") || "";
  return /[*\uff0a]/.test(hintText); // \uff0a = full-width *
}
export function isCoverLetterRequired() {
  const coverLetterInput = getCoverLetterInput() as HTMLInputElement;
  if (!coverLetterInput) return false;
  if (coverLetterInput.required) return true;
  const hintText = getQuestionContainer(coverLetterInput)?.textContent || coverLetterInput.getAttribute("placeholder") || "";
  return /[*\uff0a]/.test(hintText); // \uff0a = full-width *
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = getResumeInput();
  if (resumeInput) await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", isResumeRequired());
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterInput = getCoverLetterInput();
  if (coverLetterInput) await uploadFiles(coverLetterInput, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter", isCoverLetterRequired());
}
export async function fillConsentCheckbox() {
  const consentLabels = Array.from(document.querySelectorAll("label")).filter(candidateLabel => normalizeText(candidateLabel.textContent).startsWith(CONSENT_PREFIX.toLowerCase()));
  for (const consentLabel of consentLabels) {
    const checkbox = (document.getElementById(consentLabel.htmlFor) || consentLabel.querySelector('input[type="checkbox"]')) as HTMLInputElement;
    if (checkbox && !checkbox.checked) {
      checkbox.click();
      await delay(50);
    }
  }
}
export async function fillAcknowledgeCheckbox() {
  const acknowledgeLabels = Array.from(document.querySelectorAll("label")).filter(candidateLabel => normalizeText(candidateLabel.textContent).includes("acknowledge"));
  for (const acknowledgeLabel of acknowledgeLabels) {
    let checkbox = null;
    if (acknowledgeLabel.htmlFor) checkbox = document.getElementById(acknowledgeLabel.htmlFor);
    if (!checkbox) checkbox = acknowledgeLabel.closest("fieldset.checkbox")?.querySelector('input[type="checkbox"]') ?? null;
    if (!checkbox) checkbox = acknowledgeLabel.querySelector('input[type="checkbox"]');
    if (!checkbox) checkbox = acknowledgeLabel.closest("div.checkbox__wrapper")?.querySelector('input[type="checkbox"]') ?? null;
    if (!checkbox) {
      const parentLabel = acknowledgeLabel.closest("label");
      if (parentLabel && parentLabel !== acknowledgeLabel) checkbox = parentLabel.querySelector('input[type="checkbox"]') ?? null;
    }
    if (checkbox && !checkbox.checked) {
      checkbox.click();
      await delay(100);
    }
  }
}
export async function fillNestedAcknowledgeCheckbox() {
  const acknowledgeLabels = Array.from(document.querySelectorAll("label")).filter(candidateLabel => {
    const labelText = normalizeText(candidateLabel.textContent);
    return labelText.includes("candidate ai responsible use policy") || labelText.includes("acknowledge");
  });
  for (const acknowledgeLabel of acknowledgeLabels) {
    const checkbox = (acknowledgeLabel.querySelector('input[type="checkbox"]') ?? null) as HTMLInputElement;
    if (checkbox && !checkbox.checked && normalizeText(acknowledgeLabel.textContent).includes("acknowledge")) {
      checkbox.click();
      await delay(100);
    }
  }
}
export { fillSelectField2 as fillSelectField };
