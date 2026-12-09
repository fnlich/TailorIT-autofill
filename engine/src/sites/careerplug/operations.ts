import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import { COVER_LETTER_PATTERN, COVER_LETTER_FETCH_TIMEOUT_MS } from "../../constants/sites/careerplug";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function getSingleAnswer(answer) {
  return String(Array.isArray(answer) ? answer[0] ?? "" : answer ?? "").trim();
}
function getOptionText(option) {
  return normalizeText(option.textContent || option.label);
}
function getAttachmentIndex(inputName) {
  return inputName?.match(/\[has_attachments_attributes\]\[(\d+)\]\[/)?.[1] || "";
}
function getAttachmentName(attachmentIndex) {
  if (!attachmentIndex) return "";
  const nameInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="hidden"][name*="[has_attachments_attributes]"][name*="[name]"]'));
  return nameInputs.find(nameInput => getAttachmentIndex(nameInput.name) === attachmentIndex)?.value || "";
}
function isCoverLetterFileInput(fileInput) {
  const attachmentIndex = getAttachmentIndex(fileInput.name);
  const context = [fileInput.id, fileInput.name, getAttachmentName(attachmentIndex), fileInput.closest("fieldset")?.id, fileInput.closest(".form-group")?.textContent, fileInput.closest("fieldset")?.textContent].filter(Boolean).join(" ");
  return COVER_LETTER_PATTERN.test(context);
}
function isSmsConsentCheckbox(checkbox) {
  return /applicant_agrees_sms/i.test([checkbox.name, checkbox.id].join(" "));
}
function findCoverLetterFileInput() {
  const fileInputs = Array.from(document.querySelectorAll('fieldset#cover_letter input[type="file"], input[type="file"][name*="[attachment]"], input[type="file"][accept*=".pdf"]'));
  return fileInputs.find(isCoverLetterFileInput) || null;
}
function findCoverLetterTextarea() {
  return document.querySelector('textarea#app_applicant_attributes_cover_letter, textarea[name*="[cover_letter]"], textarea[name*="cover_letter"], fieldset#cover_letter textarea') || Array.from(document.querySelectorAll("textarea")).find(textarea => COVER_LETTER_PATTERN.test([textarea.id, textarea.name, textarea.placeholder, textarea.closest("fieldset")?.id, textarea.closest(".form-group")?.textContent].filter(Boolean).join(" "))) || null;
}
function isFieldRequired(field) {
  if (!field) return false;
  const context = normalizeText([field.getAttribute("aria-label"), field.closest(".required")?.textContent, field.closest(".form-group")?.textContent].filter(Boolean).join(" "));
  return field.hasAttribute("required") || /\brequired\b|\*/i.test(context);
}
async function withTimeout(promise, timeoutMs) {
  let timeoutId;
  const timeoutPromise = new Promise((_resolve, reject) => {
    timeoutId = setTimeout(() => reject(Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
function isExactMatch(optionText, answer) {
  return isExactChoiceMatch(optionText, answer);
}
function findSelectOption(select, answer) {
  const options = Array.from(select.options).filter(option => option.value);
  const matchedOption = findExactChoice(options, answer, getOptionText, option => option.value);
  return matchedOption ? {
    option: matchedOption,
    source: isExactMatch(getOptionText(matchedOption), answer) ? "text-exact" : "value-exact"
  } : null;
}
export async function fillInputTextField(input, answer, isPhoneFormat = false) {
  let text = normalizeText(answer);
  if (isPhoneFormat) {
    const phoneDigits = text.replace(/[().\s-]/g, "").match(/^(?:\+?1)?(\d{10})$/)?.[1];
    if (!phoneDigits) return false;
    text = `${phoneDigits.slice(0, 3)}-${phoneDigits.slice(3, 6)}-${phoneDigits.slice(6)}`;
  }
  const isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!text || !isEditable()) return false;
  if (input instanceof HTMLTextAreaElement && COVER_LETTER_PATTERN.test([input.id, input.name].join(" "))) {
    const pasteLink = document.querySelector<HTMLAnchorElement>('a[href="#cover_letter_input"], fieldset#cover_letter a.paste-link');
    if (pasteLink && pasteLink.getAttribute("aria-expanded") !== "true") {
      pasteLink.click();
      await delay(150);
    }
  }
  input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(80);
  await fillDefaultInputField(input, text);
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
  await delay(100);
  return !!(isEditable() && input.value === text && input.checkValidity());
}
export async function fillSelectField(rule, answer) {
  const select = rule.$input;
  const answerText = getSingleAnswer(answer);
  if (!select || !answerText) {
    console.warn("[CareerPlug] Select fill skipped", {
      hasAnswer: !!answerText,
      hasSelect: !!select,
      reason: "missing-select-or-answer"
    });
    return;
  }
  const match = findSelectOption(select, answerText);
  if (!match) {
    console.warn("[CareerPlug] Select fill skipped", {
      answerLength: answerText.length,
      optionCount: select.options.length,
      reason: "option-not-found"
    });
    return;
  }
  select.value = match.option.value;
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await delay(100);
  console.debug("[CareerPlug] Filled select rule", {
    committed: select.value === match.option.value,
    matchSource: match.source,
    matchedOptionIndex: Array.from(select.options).indexOf(match.option),
    optionCount: select.options.length
  });
}
export async function fillCheckboxField(rule, answer) {
  let targetCheckboxes;
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length && rule.$input) checkboxes.push(rule.$input);
  const answers = normalizeAnswers(answer);
  if (!checkboxes.length) return false;
  const isEditable = checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
  if (checkboxes.some(checkbox => !isEditable(checkbox))) return false;
  for (const smsCheckbox of checkboxes.filter(isSmsConsentCheckbox)) if (smsCheckbox.checked) {
    smsCheckbox.click();
    smsCheckbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
  }
  const choiceCheckboxes = checkboxes.filter(checkbox => !isSmsConsentCheckbox(checkbox));
  if (!choiceCheckboxes.length) return checkboxes.every(checkbox => isEditable(checkbox) && !checkbox.checked);
  if (!answers.length) return false;
  if (choiceCheckboxes.length === 1 && answers.length === 1 && ["yes", "true", "1", "agree", "agreed", "consent", "no", "false", "0", "disagree"].includes(answers[0].toLowerCase())) targetCheckboxes = new Set(isAffirmativeAnswer(answers[0]) ? choiceCheckboxes : []);else {
    const matchedCheckboxes = answers.map(answerText => findExactChoice(choiceCheckboxes, answerText, checkbox => getCheckboxLabel(checkbox, rule.options[checkboxes.indexOf(checkbox)] || checkbox.value), checkbox => checkbox.value));
    if (matchedCheckboxes.some(matched => !matched)) return false;
    targetCheckboxes = new Set(matchedCheckboxes);
  }
  for (const checkbox of checkboxes) if (checkbox.checked !== targetCheckboxes.has(checkbox)) {
    checkbox.click();
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
  }
  return checkboxes.every(checkbox => isEditable(checkbox) && checkbox.checked === targetCheckboxes.has(checkbox) && checkbox.checkValidity());
}
function normalizeAnswers(answer) {
  let answers = [answer];
  if (Array.isArray(answer)) answers = answer;
  return answers.map(item => String(item ?? "").trim()).filter(Boolean);
}
function getCheckboxLabel(checkbox, fallbackLabel) {
  let labelFor = null;
  if (checkbox.id) labelFor = document.querySelector(`label[for="${CSS.escape(checkbox.id)}"]`);
  const wrappingLabel = checkbox.closest("label");
  return normalizeText(labelFor?.textContent || wrappingLabel?.textContent || fallbackLabel || checkbox.value);
}
function isAffirmativeAnswer(answer) {
  return ["yes", "true", "1", "agree", "agreed", "consent"].includes(answer.toLowerCase());
}
export async function fillRadioGroupField(rule, answer) {
  const answerText = getSingleAnswer(answer);
  if (!answerText || !rule.$radioParent) return false;
  const radios = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]'));
  const matchedRadio = findExactChoice(radios, answerText, radio => {
    const radioIndex = radios.indexOf(radio);
    const labelFor = radio.id ? document.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null;
    const labelText = labelFor?.textContent || radio.closest("label")?.textContent || rule.options[radioIndex] || radio.value;
    return labelText;
  }, radio => radio.value);
  const isEditable = () => matchedRadio?.isConnected && !matchedRadio.disabled && !matchedRadio.matches(":disabled");
  return !!(matchedRadio && isEditable()) && (matchedRadio.checked ? matchedRadio.checkValidity() : (matchedRadio.click(), matchedRadio.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(100), !!(isEditable() && matchedRadio.checked && matchedRadio.checkValidity())));
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = document.querySelector('input[type="file"][name*="[attachment]"][id*="has_attachments"], input[type="file"][accept*=".pdf"]');
  if (resumeInput) await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", false);
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterInput = findCoverLetterFileInput();
  if (!coverLetterInput) return false;
  try {
    await uploadFiles(coverLetterInput, await withTimeout(fetchCoverLetterPdfAsBlob(coverLetter), COVER_LETTER_FETCH_TIMEOUT_MS), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter", isFieldRequired(coverLetterInput));
    return true;
  } catch (error) {
    console.warn("[CareerPlug] Cover letter upload skipped:", error);
    return false;
  }
}
export function getCareerPlugCoverLetterStatus() {
  const coverLetterField = findCoverLetterFileInput() || findCoverLetterTextarea();
  return coverLetterField ? isFieldRequired(coverLetterField) ? "required" : "optional" : "";
}
