import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { findExactChoice } from "../../fill/methods/choice-match";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
export { preFillForm } from "./pre-fill";
import { UPLOAD_START_TIMEOUT, RESUME_PARSE_TIMEOUT, FIELDS_SETTLE_DURATION, FIELDS_SETTLE_TIMEOUT } from "../../constants/sites/catsone";
export const findFileInput = () => {
  const fileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'));
  const resumeNamedInputs = fileInputs.filter(input => /(?:^|[\W_])(?:resume|cv)(?:$|[\W_])/i.test([input.name, input.id].join(" ")));
  if (resumeNamedInputs.length === 1) return resumeNamedInputs[0];
  if (resumeNamedInputs.length > 1) return null;
  const resumeLabeledInputs = fileInputs.filter(input => /\bresume\b|\bcv\b/i.test(input.labels?.[0]?.textContent || input.closest(".form-group")?.querySelector("label")?.textContent || ""));
  return resumeLabeledInputs.length === 1 ? resumeLabeledInputs[0] : fileInputs.length !== 1 || /cover[\s_-]*letter/i.test([fileInputs[0].name, fileInputs[0].id, fileInputs[0].labels?.[0]?.textContent].join(" ")) ? null : fileInputs[0];
};
const normalizeText = text => String(text ?? "").replace(/\s+/g, " ").trim();
const normalizeLowerText = text => normalizeText(text).toLowerCase();
function isCoverLetterLabel(labelText) {
  return normalizeText(labelText).toLowerCase() === "cover letter";
}
function getChoiceLabel(input) {
  const candidates = [input.nextElementSibling?.textContent, input.closest("label")?.textContent, typeof HTMLInputElement !== "undefined" && input instanceof HTMLInputElement && input.id ? document.querySelector(`label[for="${input.id}"]`)?.textContent : ""];
  for (const candidate of candidates) {
    const text = normalizeText(candidate).replace(/\s*\*\s*/g, "");
    if (text) return text;
  }
  return "";
}
function isCountryLabel(label) {
  const normalizedLabel = normalizeLowerText(label).replace(/[^a-z]+/g, " ").trim();
  return ["country", "country region", "country territory", "country of residence", "residence country"].includes(normalizedLabel);
}
function getCountryAliases(country) {
  const normalizedCountry = normalizeLowerText(country);
  const usAliases = ["us", "usa", "u.s.", "u.s.a.", "united states", "united states of america"];
  return usAliases.includes(normalizedCountry) ? usAliases : [normalizedCountry];
}
function isCountryOptionMatch(option, answer) {
  const aliases = getCountryAliases(answer);
  const optionTexts = [normalizeLowerText(option.textContent), normalizeLowerText(option.value)];
  return aliases.some(alias => optionTexts.includes(alias));
}
export function getCatsoneCoverLetterUploadDom() {
  const formGroups = Array.from(document.querySelectorAll(".form-group"));
  const coverLetterGroup = formGroups.find(group => {
    const label = group.querySelector("label");
    return isCoverLetterLabel(label?.textContent);
  }) || null;
  const fileInput = (coverLetterGroup?.querySelector('input[type="file"]') || null) as HTMLInputElement;
  return {
    group: coverLetterGroup,
    input: fileInput,
    required: !!(fileInput?.required || fileInput?.getAttribute("aria-required") === "true" || coverLetterGroup?.classList?.contains("required") || coverLetterGroup?.closest(".required, .mandatory, .must-fill"))
  };
}
export function getCatsoneCoverLetterStatus() {
  const {
    group,
    input,
    required
  } = getCatsoneCoverLetterUploadDom();
  return group && input ? required ? "required" : "optional" : "";
}
function isParserField(element) {
  const tagName = element.tagName.toLowerCase();
  const name = (element.getAttribute("name") || "").toLowerCase();
  if (name.includes("captcha")) return false;
  if (tagName === "textarea" || tagName === "select") return true;
  if (tagName !== "input") return false;
  const type = (element.getAttribute("type") || "text").toLowerCase();
  return ["text", "email", "tel", "search", "url", "number", "date"].includes(type);
}
function getParserFieldsSignature() {
  return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(isParserField).map(field => [field.tagName, field.id, field.getAttribute("name") || "", field.value || ""].join(":")).join("\n");
}
function getFormGroup(element) {
  return element.closest?.(".form-group") || null;
}
function getUploadSignature(fileInput) {
  const formGroup = getFormGroup(fileInput);
  const fileNameInput = formGroup?.querySelector('input[data-field="name"], input[id$="--name"]');
  const uploadComplete = formGroup?.querySelector(".file-upload-complete");
  return [fileInput.getAttribute("aria-busy") || "", fileNameInput?.value || "", normalizeText(uploadComplete?.textContent)].join("|");
}
function isUploadComplete(fileInput) {
  const formGroup = getFormGroup(fileInput);
  if (!formGroup || fileInput.getAttribute("aria-busy") === "true") return false;
  const fileNameInput = formGroup.querySelector('input[data-field="name"], input[id$="--name"]');
  return !!(fileNameInput?.value || formGroup.querySelector(".file-upload-complete"));
}
async function waitForParserFieldsToSettle(initialSignature) {
  let lastSignature = initialSignature;
  let lastChangeTime = Date.now();
  return await waitForCondition(() => {
    const currentSignature = getParserFieldsSignature();
    return currentSignature !== lastSignature ? (lastSignature = currentSignature, lastChangeTime = Date.now(), false) : Date.now() - lastChangeTime >= FIELDS_SETTLE_DURATION;
  }, {
    timeout: FIELDS_SETTLE_TIMEOUT,
    interval: 100,
    observeTarget: document.body
  });
}
async function waitForResumeUpload(fileInput, previousUploadSignature, previousFieldsSignature) {
  const observeTarget = getFormGroup(fileInput) || document.body;
  let hasSeenBusy = false;
  const hasStarted = await waitForCondition(() => fileInput.getAttribute("aria-busy") === "true" ? (hasSeenBusy = true, true) : getUploadSignature(fileInput) !== previousUploadSignature && isUploadComplete(fileInput), {
    timeout: UPLOAD_START_TIMEOUT,
    interval: 50,
    observeTarget
  });
  if (hasStarted) {
    if (hasSeenBusy) {
      const hasFinishedParsing = await waitForCondition(() => fileInput.getAttribute("aria-busy") !== "true", {
        timeout: RESUME_PARSE_TIMEOUT,
        interval: 100,
        observeTarget
      });
      if (!hasFinishedParsing) console.warn("[uploadResume] Timed out waiting for Catsone resume parsing completion");
    }
  } else console.warn("[uploadResume] Timed out waiting for Catsone resume upload to start");
  const hasSettled = await waitForParserFieldsToSettle(previousFieldsSignature);
  if (!hasSettled) console.warn("[uploadResume] Timed out waiting for Catsone parser fields to settle");
}
export const uploadResume = async (resumeInfo, updateFieldRequiredStatus, updateFilledProgress) => {
  const fileInput = findFileInput();
  if (fileInput) {
    const uploadSignature = getUploadSignature(fileInput);
    const fieldsSignature = getParserFieldsSignature();
    await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV").then(() => {});
    await waitForResumeUpload(fileInput, uploadSignature, fieldsSignature);
  } else console.warn(`[uploadResume] ⚠\ufe0f No resume input found`);
};
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const {
    input,
    required
  } = getCatsoneCoverLetterUploadDom();
  if (!input) return false;
  let isUploaded = false;
  await uploadFiles(input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, label => {
    updateFilledProgress(label);
    isUploaded = true;
  }, "Cover Letter", required);
  return isUploaded;
}
export async function removeResume() {
  const fileInput = findFileInput() as HTMLInputElement;
  if (fileInput && fileInput.value) {
    fileInput.value = "";
    fileInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
export const fillInputTextField = async (input, value) => {
  const isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && typeof value === "string" && value.trim()) && (input.focus(), !!isEditable() && (input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  })), await delay(50), !!isEditable() && (input.value = "", input.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(50), !!isEditable() && (input.value = value, input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(50), input.blur(), input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  })), await delay(50), !!(isEditable() && input.value === value && input.checkValidity())))));
};
export const fillDateField = async (input, value) => {
  if (!(input instanceof HTMLInputElement) || !input.isConnected || input.disabled || input.readOnly || input.matches(":disabled") || typeof value !== "string" || !value.trim()) return false;
  const dateValue = input.type === "date" ? toIsoDate(value) : value;
  const probeInput = input.cloneNode(false) as HTMLInputElement;
  probeInput.value = dateValue;
  return !!(probeInput.value === dateValue && probeInput.checkValidity()) && (await fillInputTextField(input, dateValue), input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.value === dateValue && input.checkValidity());
};
function toIsoDate(value) {
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) return formatIsoDate(isoMatch[1], isoMatch[2], isoMatch[3]) || trimmed;
  const usMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  return usMatch && formatIsoDate(usMatch[3], usMatch[1], usMatch[2]) || trimmed;
}
function formatIsoDate(year, month, day) {
  const yearNumber = Number(year);
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  if (!yearNumber || !monthNumber || !dayNumber) return "";
  const date = new Date(yearNumber, monthNumber - 1, dayNumber);
  return date.getFullYear() !== yearNumber || date.getMonth() !== monthNumber - 1 || date.getDate() !== dayNumber ? "" : `${String(yearNumber).padStart(4, "0")}-${String(monthNumber).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
}
function isEnabled(element) {
  return !!(element?.isConnected && !element.disabled && !element.matches(":disabled") && !element.closest('[aria-disabled="true"]'));
}
function findExactChoices(choices, answers, getLabel, getValue?) {
  if (!Array.isArray(answers) || !answers.length || answers.some(answer => typeof answer !== "string" || !answer.trim())) return null;
  const matches = [];
  for (const answer of answers) {
    const choice = findExactChoice(choices, answer, getLabel, getValue || (() => ""));
    if (!choice) return null;
    if (!matches.includes(choice)) matches.push(choice);
  }
  return matches;
}
export const fillRadioFiled = async (rule, answers) => {
  const radios = rule.$input;
  if (!Array.isArray(radios) || !radios.length) return false;
  const matches = findExactChoices(radios, answers, getChoiceLabel);
  if (!matches || matches.length !== 1) return false;
  const radio = matches[0];
  if (!isEnabled(radio)) return false;
  if (!radio.checked) {
    radio.focus();
    await delay(50);
    if (!isEnabled(radio)) return false;
    radio.click();
    await delay(50);
    radio.blur();
    await delay(50);
  }
  return isEnabled(radio) && radio.checked && radios.every(otherRadio => otherRadio === radio || !otherRadio.checked);
};
export const fillSelectField = async (rule, answers) => {
  const select = rule.$input;
  const isSelectEnabled = () => !!(select?.isConnected && !select.disabled && !select.matches(":disabled"));
  if (!Array.isArray(answers) || !answers.length || !isSelectEnabled()) return false;
  const options = Array.from(select.options).filter(option => !option.disabled && !option.closest("optgroup")?.disabled);
  const countryMatches = isCountryLabel(rule.label) ? options.filter(option => isCountryOptionMatch(option, answers[0])) : [];
  const targetOption = isCountryLabel(rule.label) ? countryMatches.length === 1 ? countryMatches[0] : undefined : findExactChoice(options, answers[0], option => option.textContent, option => option.value);
  return !!targetOption && (select.focus(), await delay(50), !(!isSelectEnabled() || !targetOption.isConnected || targetOption.disabled || targetOption.closest("optgroup")?.disabled) && (select.value = targetOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(100), select.blur(), isSelectEnabled() && targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled && targetOption.selected && select.value === targetOption.value));
};
export const fillCheckboxField = async (rule, answers) => {
  let targetCheckboxes;
  const checkboxes = rule.$checkboxs;
  if (!Array.isArray(checkboxes) || !checkboxes.length) return false;
  if (checkboxes.length === 1 && Array.isArray(answers) && answers.length && answers.every(answer => typeof answer === "string" && /^(yes|no|true|false)$/i.test(answer.trim()))) {
    const booleanAnswers = new Set(answers.map(answer => /^(yes|true)$/i.test(answer.trim())));
    if (booleanAnswers.size !== 1) return false;
    targetCheckboxes = booleanAnswers.has(true) ? checkboxes : [];
  } else targetCheckboxes = findExactChoices(checkboxes, answers, getChoiceLabel);
  if (!targetCheckboxes || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.checked !== targetCheckboxes.includes(checkbox) && !isEnabled(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== targetCheckboxes.includes(checkbox)) {
    checkbox.focus();
    await delay(50);
    if (!isEnabled(checkbox)) return false;
    checkbox.click();
    await delay(100);
    checkbox.blur();
    await delay(50);
  }
  return checkboxes.every(checkbox => checkbox.isConnected && checkbox.checked === targetCheckboxes.includes(checkbox)) && targetCheckboxes.every(isEnabled);
};
export const fillMultiSelectField = async (rule, answers) => {
  const select = rule.$input;
  if (!select?.multiple || !isEnabled(select)) return false;
  const options = Array.from(select.options);
  const targetOptions = findExactChoices(options, answers, option => option.textContent, option => option.value);
  const isOptionEnabled = option => option.isConnected && !option.disabled && !option.closest("optgroup")?.disabled;
  if (!targetOptions || targetOptions.some(option => !isOptionEnabled(option)) || options.some(option => option.selected !== targetOptions.includes(option) && !isOptionEnabled(option)) || (select.focus(), await delay(100), !isEnabled(select) || targetOptions.some(option => !isOptionEnabled(option)))) return false;
  for (const option of options) option.selected = targetOptions.includes(option);
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(100);
  select.blur();
  return isEnabled(select) && targetOptions.every(isOptionEnabled) && Array.from(select.options).every(option => option.selected === targetOptions.includes(option));
};
