import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { selectRecruiteePhoneCountryViaFiber, getRecruiteePhoneCountriesViaFiber } from "./fiber";
import { getRecruiteeDialCode, normalizeRecruiteePhoneText, resolveRecruiteePhoneCountryCode, findRecruiteePhoneCountryOption, formatRecruiteePhoneValue } from "./phone-country-code";
import { COVER_LETTER_INPUT_SELECTOR } from "../../constants/sites/recruitee";
export function getCoverLetterInput() {
  return document.querySelector(COVER_LETTER_INPUT_SELECTOR);
}
export function getCoverLetterUploadDom() {
  const coverLetterInput = getCoverLetterInput();
  const switchButton = document.querySelector('button[data-cy="cover-letter-switch-button"]');
  const section = coverLetterInput?.closest("section") || switchButton?.closest("section");
  const uploadedValue = section?.querySelector("div[title]");
  const deleteButton = section?.querySelector('button[aria-label="Remove"]');
  return {
    section,
    input: coverLetterInput,
    switchButton,
    uploadedValue,
    deleteButton
  };
}
export function hasCoverLetterSlot() {
  const {
    section,
    input,
    switchButton
  } = getCoverLetterUploadDom();
  return !!section && !!input && !!switchButton;
}
export function isCoverLetterRequired() {
  const {
    section,
    input
  } = getCoverLetterUploadDom();
  return !!((input as HTMLInputElement)?.required || input?.getAttribute("aria-required") === "true" || section?.querySelector('label span[title="This field is required and can not be left empty."], legend span[title="This field is required and can not be left empty."]'));
}
export async function fillInputTextField(input, value) {
  const isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && typeof value === "string" && value.trim()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), checkpoint(), !!isEditable() && (await fillDefaultInputField(input, value), await delay(100), !!(isEditable() && isValueApplied(input, value) && input.checkValidity())));
}
function isValueApplied(input, expectedValue) {
  const stripPhoneFormatting = text => text.replace(/[\s().-]/g, "");
  return input.value === expectedValue || input instanceof HTMLInputElement && input.type === "tel" && /^\+?[\d\s().-]+$/.test(expectedValue) && /^\+?[\d\s().-]+$/.test(input.value) && stripPhoneFormatting(input.value) === stripPhoneFormatting(expectedValue);
}
function isPhoneInputSettled(input, expectedValue) {
  return !!(input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.getAttribute?.("aria-disabled") !== "true" && !input.closest?.('[aria-disabled="true"], [inert]') && input.getAttribute?.("aria-invalid") !== "true" && isValueApplied(input, expectedValue) && input.checkValidity());
}
export async function fillSelectField(rule, answers) {
  if (!Array.isArray(answers) || answers.length !== 1 || typeof answers[0] !== "string" || !answers[0].trim()) return false;
  const targetValue = answers[0].trim();
  rule.label;
  const selectElement = rule.$input;
  if (!selectElement) return;
  selectElement.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const options = Array.from(selectElement.options);
  const matchedOptions = options.filter(option => option.textContent.trim().toLowerCase() === targetValue.toLowerCase() || option.value.toLowerCase() === targetValue.toLowerCase());
  if (matchedOptions.length !== 1) return false;
  const matchedOption = matchedOptions[0];
  if (matchedOption) {
    selectElement.value = matchedOption.value;
    selectElement.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    selectElement.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
}
function getFallbackDialCode(countryAnswer) {
  const dialCode = getRecruiteeDialCode(countryAnswer);
  if (!dialCode) return "";
  const countryName = normalizeRecruiteePhoneText(countryAnswer.replace(/\+\s*\d{1,4}(?!\d)/, ""));
  return countryName ? dialCode : "";
}
export async function fillRecruiteePhoneCountryField(rule, answer) {
  checkpoint();
  const phoneState = rule.__recruiteePhoneState;
  if (rule.__recruiteePhoneField !== "country" || !phoneState) return false;
  phoneState.dialCode = undefined;
  phoneState.targetIso2 = undefined;
  phoneState.explicitCountryAttempted = false;
  phoneState.explicitCountryResolved = false;
  const countryCodeAnswer = resolveRecruiteePhoneCountryCode(answer);
  if (!countryCodeAnswer) return false;
  phoneState.explicitCountryAttempted = true;
  const countryOptions = rule.__recruiteePhoneCountries || [];
  if (countryOptions.length > 0) {
    const matchedCountry = findRecruiteePhoneCountryOption(countryCodeAnswer, countryOptions);
    if (!matchedCountry) return false;
    const countryButton = getLiveElementById(rule.$input);
    if (!countryButton) return false;
    try {
      const selectResult = await selectRecruiteePhoneCountryViaFiber(countryButton, matchedCountry.iso2);
      checkpoint();
      if (!selectResult.success) return false;
    } catch (error) {
      if (error instanceof CancelledError || error instanceof SkippedError) throw error;
      return false;
    }
    const dialCode = getRecruiteeDialCode(matchedCountry.dialCode);
    return !!dialCode && (phoneState.dialCode = dialCode, phoneState.targetIso2 = matchedCountry.iso2.toUpperCase(), phoneState.explicitCountryResolved = true, true);
  }
  const fallbackDialCode = getFallbackDialCode(countryCodeAnswer);
  return !!fallbackDialCode && (phoneState.dialCode = fallbackDialCode, phoneState.explicitCountryResolved = true, true);
}
export async function fillRecruiteePhoneNumberField(rule, phoneNumber) {
  checkpoint();
  const phoneState = rule.__recruiteePhoneState;
  if (rule.__recruiteePhoneField !== "number" || !phoneState || !phoneNumber?.trim()) return false;
  const ruleInput = rule.$input;
  const phoneInput = getPhoneInput(ruleInput);
  if (!phoneInput || phoneState.explicitCountryAttempted && !phoneState.explicitCountryResolved) return false;
  let dialCode = phoneState.dialCode || "";
  if (!dialCode) {
    dialCode = await readCurrentDialCode(phoneInput);
    checkpoint();
    if (dialCode) phoneState.dialCode = dialCode;
  }
  if (dialCode && hasConflictingCountryPrefix(phoneNumber, dialCode)) return !phoneState.explicitCountryResolved && fillInputTextField(phoneInput, `+${phoneNumber.replace(/\D/g, "")}`);
  const formattedPhone = dialCode ? formatRecruiteePhoneValue(phoneNumber, dialCode) : phoneNumber;
  if (!(await fillInputTextField(phoneInput, formattedPhone))) return false;
  checkpoint();
  if (!phoneState.targetIso2) return true;
  try {
    const livePhoneInput = getPhoneInput(ruleInput);
    if (!livePhoneInput?.id) return false;
    const countryButton = document.querySelector(`#${escapeCssIdentifier(`country-select-${livePhoneInput.id}`)}`);
    if (!countryButton) return false;
    const readResult = await getRecruiteePhoneCountriesViaFiber(countryButton);
    checkpoint();
    if (!readResult.success || !readResult.currentIso2) return false;
    if (readResult.currentIso2.toUpperCase() !== phoneState.targetIso2) {
      const currentPhoneInput = getPhoneInput(ruleInput);
      if (!isPhoneInputSettled(currentPhoneInput, formattedPhone)) return false;
      const selectResult = await selectRecruiteePhoneCountryViaFiber(countryButton, phoneState.targetIso2);
      checkpoint();
      if (!selectResult.success || selectResult.currentIso2?.toUpperCase() !== phoneState.targetIso2) return false;
    }
    const finalPhoneInput = getPhoneInput(ruleInput);
    return isPhoneInputSettled(finalPhoneInput, formattedPhone);
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    return false;
  }
}
function getLiveElementById(element) {
  if (!element?.id) return null;
  const liveElement = document.querySelector(`#${escapeCssIdentifier(element.id)}`);
  return liveElement?.id === element.id ? liveElement : null;
}
function hasConflictingCountryPrefix(phoneNumber, dialCode) {
  const explicitPrefix = phoneNumber.trim().match(/^\+\s*(\d+)/)?.[1];
  return !!(explicitPrefix && !explicitPrefix.startsWith(dialCode));
}
function getPhoneInput(input) {
  if (input.id) {
    const liveInput = document.querySelector<HTMLInputElement>(`#${escapeCssIdentifier(input.id)}`);
    if (liveInput?.type === "tel" && liveInput.name === "candidate.phone") return liveInput;
  }
  return document.querySelector('input[type="tel"][name="candidate.phone"]');
}
async function readCurrentDialCode(phoneInput) {
  if (!phoneInput.id) return "";
  const countryButton = document.querySelector(`#${escapeCssIdentifier(`country-select-${phoneInput.id}`)}`);
  if (!countryButton) return "";
  try {
    const readResult = await getRecruiteePhoneCountriesViaFiber(countryButton);
    if (!readResult.success || !readResult.currentIso2 || !readResult.options) return "";
    const currentCountry = readResult.options.find(option => option.iso2.toUpperCase() === readResult.currentIso2.toUpperCase());
    return currentCountry ? getRecruiteeDialCode(currentCountry.dialCode) : "";
  } catch {
    return "";
  }
}
function escapeCssIdentifier(value) {
  return typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(value) : value.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1");
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = Array.from(rule.$checkboxs || []);
  const isCheckboxEnabled = checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
  if (!checkboxes.length || !answers?.length) return false;
  const targetCheckboxes = new Set();
  for (const answer of answers) {
    const matchedCheckboxes = checkboxes.filter(checkbox => {
      const labelElement = checkbox.labels?.[0] || checkbox.closest("label");
      const labelText = labelElement?.querySelector("span:last-child")?.textContent || labelElement?.textContent || "";
      return isExactChoiceMatch(labelText.trim(), answer);
    });
    if (matchedCheckboxes.length !== 1 || !isCheckboxEnabled(matchedCheckboxes[0])) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  if (checkboxes.some(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox) && !isCheckboxEnabled(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== targetCheckboxes.has(checkbox)) {
    checkbox.click();
    await delay(50);
  }
  await delay(100);
  return checkboxes.every(checkbox => checkbox.isConnected && checkbox.checked === targetCheckboxes.has(checkbox) && (!targetCheckboxes.has(checkbox) || isCheckboxEnabled(checkbox)));
}
export async function fillRadioGroupField(rule, answers) {
  rule.label;
  const targetAnswer = answers?.[0];
  if (!targetAnswer) return;
  const radioParent = rule.$radioParent;
  if (!radioParent) return;
  radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  let selectedRadio = null;
  for (const radio of radios) {
    if (radio.disabled) continue;
    let labelText = "";
    const forLabel = radioParent.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) labelText = forLabel.textContent?.trim() || "";else {
      const wrappingLabel = radio.closest("label");
      if (wrappingLabel) {
        const labelClone = wrappingLabel.cloneNode(true);
        const clonedRadio = labelClone.querySelector('input[type="radio"]');
        if (clonedRadio) clonedRadio.remove();
        labelText = labelClone.textContent?.trim() || "";
      } else {
        const nextSibling = radio.nextElementSibling;
        if (nextSibling && nextSibling.tagName === "LABEL") labelText = nextSibling.textContent?.trim() || "";
      }
    }
    if (labelText.toLowerCase().trim() === targetAnswer.toLowerCase().trim()) {
      selectedRadio = radio;
      break;
    }
  }
  if (selectedRadio) {
    const selectedLabel = radioParent.querySelector(`label[for="${selectedRadio.id}"]`);
    const clickTarget = selectedLabel || selectedRadio.closest("label");
    if (!selectedRadio.checked) {
      selectedRadio.checked = true;
      selectedRadio.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      selectedRadio.dispatchEvent(new Event("click", {
        bubbles: true
      }));
      selectedRadio.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      if (clickTarget) {
        clickTarget.click();
        await delay(50);
      }
    }
  }
}
export async function agreementCheckboxField() {
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"][@id="candidateTextingConsent"] | .//section[@data-cy="segment-legal-agreements"]//input[@type="checkbox"]', document.body);
  if (checkboxes.length) for (const checkbox of checkboxes) if (!checkbox.checked) {
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    checkbox.dispatchEvent(new Event("click", {
      bubbles: true
    }));
    checkbox.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(50);
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const cvLabel = getFirstOrderedNodeSafe('.//label[contains(@for, "input-candidate.cv")]', document.body) as HTMLLabelElement;
  const section = cvLabel?.closest("section");
  const fileInput = getFirstOrderedNodeSafe('.//input[@type="file"]', section);
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadDom = getCoverLetterUploadDom();
  if (!uploadDom.section || !uploadDom.input) return false;
  const existingFileName = uploadDom.uploadedValue?.getAttribute("title")?.trim() || uploadDom.uploadedValue?.textContent?.trim() || "";
  if (existingFileName && uploadDom.deleteButton) {
    (uploadDom.deleteButton as HTMLButtonElement).click();
    await delay(300);
  }
  const coverLetterInput = getCoverLetterInput();
  if (!coverLetterInput) return false;
  await uploadFiles(coverLetterInput, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter", isCoverLetterRequired());
  await delay(300);
  const uploadedFileName = getCoverLetterUploadDom().uploadedValue?.getAttribute("title")?.trim() || getCoverLetterUploadDom().uploadedValue?.textContent?.trim() || "";
  return uploadedFileName.length > 0 && uploadedFileName.toLowerCase().includes(coverLetter.coverLetterName.toLowerCase());
}
