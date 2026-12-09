import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import { findYCombinatorPhoneCountryOptionLabel, getYCombinatorPhoneCountrySearchTerms, resolveYCombinatorPhoneCountryCodeValue, resolveYCombinatorPhoneValue } from "./phone-value";
function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
function normalizeDialCodeText(text) {
  return normalizeWhitespace(text).replace(/\((\+\d+)\)/g, "$1");
}
function getPhoneOptionLabel(optionEl) {
  return normalizeDialCodeText(optionEl.getAttribute("aria-label") || optionEl.getAttribute("title") || optionEl.textContent);
}
function getVisiblePhoneCountryOptions() {
  return Array.from(document.querySelectorAll('[role="option"], [cmdk-item], [data-value], [class*="option"], li, button')).filter(candidate => {
    const label = getPhoneOptionLabel(candidate);
    if (!label || !/\+\d{1,4}\b/.test(label)) return false;
    const rect = candidate.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}
async function waitForPhoneCountryOption(countryCode) {
  const startTime = Date.now();
  while (Date.now() - startTime < 1500) {
    const options = getVisiblePhoneCountryOptions();
    if (options.length) {
      const optionLabels = options.map(getPhoneOptionLabel);
      const matchedLabel = findYCombinatorPhoneCountryOptionLabel(countryCode, optionLabels);
      if (matchedLabel) {
        const matchedIndex = optionLabels.indexOf(matchedLabel);
        if (matchedIndex >= 0) return options[matchedIndex];
      }
    }
    await delay(100);
  }
  return null;
}
async function typeIntoSearchInput(input, text) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  const setInputValue = value => {
    if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  };
  setInputValue("");
  await delay(50);
  let typedText = "";
  for (const char of text) {
    setInputValue(typedText += char);
    await delay(30);
  }
  await delay(150);
}
async function selectPhoneCountryCode(input, countryCode) {
  for (const searchTerm of (input.focus(), input.dispatchEvent(new MouseEvent("pointerdown", {
    bubbles: true
  })), input.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  })), input.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  })), input.click(), getYCombinatorPhoneCountrySearchTerms(countryCode))) {
    await typeIntoSearchInput(input, searchTerm);
    const option = (await waitForPhoneCountryOption(countryCode)) as HTMLOptionElement;
    if (option) {
      option.scrollIntoView({
        behavior: "auto",
        block: "nearest"
      });
      option.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true
      }));
      option.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true
      }));
      option.click();
      input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(150);
      return;
    }
  }
  await typeIntoSearchInput(input, "");
  input.blur();
}
async function fillLocationAutocomplete(input, value) {
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  input.focus();
  const valueDescriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
  const nativeValueSetter = valueDescriptor?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  try {
    const inputEvent = new window.InputEvent("input", {
      bubbles: true,
      cancelable: true,
      inputType: "insertText",
      data: value
    });
    input.dispatchEvent(inputEvent);
  } catch {
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
  const suggestion = await new Promise(resolve => {
    const startTime = Date.now();
    const pollTimer = window.setInterval(() => {
      const firstOption = document.querySelector('#PlacesAutocomplete__autocomplete-container [role="option"]');
      if (firstOption) {
        window.clearInterval(pollTimer);
        resolve(firstOption);
      } else if (Date.now() - startTime > 5000) {
        window.clearInterval(pollTimer);
        resolve(null);
      }
    }, 100);
  });
  if (!suggestion || !isEditable() || !suggestion.isConnected || suggestion.getAttribute("aria-disabled") === "true") return false;
  const suggestionDescription = suggestion.getAttribute("data-description") || suggestion.getAttribute("aria-label");
  const suggestionClone = suggestion.cloneNode(true);
  suggestionClone.querySelectorAll('[aria-hidden="true"]').forEach(hiddenNode => hiddenNode.remove());
  const normalizeForCompare = text => normalizeWhitespace(text).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const expectedValue = normalizeForCompare(suggestionDescription || suggestionClone.textContent);
  return !!expectedValue && (suggestion.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  })), suggestion.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  })), suggestion.click(), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.blur(), await delay(100), isEditable() && input.validity.valid && input.getAttribute("aria-invalid") !== "true" && normalizeForCompare(input.value) === expectedValue);
}
export async function fillInputTextField(rule, answer, phoneCountryCodeAnswer?) {
  const input = rule.$input;
  if (!input || typeof answer !== "string" || answer.trim() === "") return false;
  input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const isPhoneCountryCodeField = rule.label.toLowerCase().replace(/[^a-z]/g, "").includes("phonecountrycode");
  if (isPhoneCountryCodeField) {
    if (input instanceof HTMLInputElement) {
      await selectPhoneCountryCode(input, answer);
      return;
    }
    answer = resolveYCombinatorPhoneCountryCodeValue(answer, rule.options);
  } else if (rule.label.toLowerCase().includes("phone")) answer = resolveYCombinatorPhoneValue(answer, phoneCountryCodeAnswer);
  const labelLower = (rule.label || "").toLowerCase();
  if (labelLower.includes("location") && input instanceof HTMLInputElement) return fillLocationAutocomplete(input, answer);
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  const probeInput = input.cloneNode();
  probeInput.value = answer;
  return probeInput.value === answer && !!probeInput.validity.valid && (await fillDefaultInputField(input, answer), await delay(100), isEditable() && input.value === answer && input.validity.valid && input.getAttribute("aria-invalid") !== "true");
}
export async function fillSelectField(rule, answers) {
  if (!answers || answers.length === 0) return false;
  const answer = answers[0];
  const input = rule.$input;
  if (!input) return false;
  const isNativeSelect = typeof HTMLSelectElement !== "undefined" && input instanceof HTMLSelectElement;
  if (!isNativeSelect) return fillInputTextField(rule, answer);
  input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const isEditable = () => input.isConnected && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable() || input.multiple || !normalizeWhitespace(answer)) return false;
  const options = Array.from(input.options);
  const matchedOptions = options.filter(option => option.textContent.trim().toLowerCase() === answer.toLowerCase() || option.value.toLowerCase() === answer.toLowerCase());
  if (matchedOptions.length !== 1) return false;
  const targetOption = matchedOptions[0];
  const isTargetOptionSelectable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled && Array.from(input.options).filter(option => option.value === targetOption.value).length === 1;
  return !!isTargetOptionSelectable() && (targetOption && (input.value = targetOption.value, input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.blur(), await delay(100)), isEditable() && isTargetOptionSelectable() && targetOption.selected && input.value === targetOption.value && input.validity.valid);
}
export async function fillCheckboxField(rule, answers) {
  const checkboxes = rule.$checkboxs || [];
  if (!Array.isArray(answers) || !answers.length || !checkboxes.length) return false;
  const getCheckboxLabel = checkbox => {
    const labelClone = checkbox.closest("label")?.cloneNode(true);
    labelClone?.querySelector('input[type="checkbox"]')?.remove();
    return labelClone?.textContent?.trim() || "";
  };
  const isEditable = checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.getAttribute("aria-disabled") !== "true";
  const selectedCheckboxes = [];
  for (const answer of answers) {
    if (typeof answer !== "string" || !answer.trim()) return false;
    const matchedCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getCheckboxLabel(checkbox), answer));
    if (matchedCheckboxes.length !== 1 || !isEditable(matchedCheckboxes[0])) return false;
    selectedCheckboxes.push(matchedCheckboxes[0]);
  }
  const selectedSet = new Set(selectedCheckboxes);
  if (checkboxes.some(checkbox => checkbox.checked !== selectedSet.has(checkbox) && !isEditable(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== selectedSet.has(checkbox)) {
    if (!isEditable(checkbox)) return false;
    checkbox.click();
    await delay(100);
  }
  return checkboxes.every(checkbox => checkbox.isConnected && checkbox.checked === selectedSet.has(checkbox) && (!selectedSet.has(checkbox) || isEditable(checkbox)) && checkbox.checkValidity() && checkbox.getAttribute("aria-invalid") !== "true");
}
export async function fillRadioGroupField(rule, answers) {
  const uniqueAnswers = [...new Set((answers || []).map(answer => typeof answer === "string" ? answer.trim() : "").filter(Boolean))];
  const radioParent = rule.$radioParent;
  if (uniqueAnswers.length !== 1 || !radioParent) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchedRadios = radios.filter(radio => isExactChoiceMatch(radio.labels?.[0]?.textContent || radio.closest("label")?.textContent || radio.nextElementSibling?.textContent, uniqueAnswers[0]));
  if (matchedRadios.length !== 1) return false;
  const targetRadio = matchedRadios[0];
  const isEditable = () => targetRadio.isConnected && !targetRadio.matches(":disabled") && targetRadio.getAttribute("aria-disabled") !== "true";
  return !!isEditable() && (targetRadio.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !!isEditable() && (targetRadio.checked || (targetRadio.click(), targetRadio.dispatchEvent(new Event("input", {
    bubbles: true
  })), targetRadio.dispatchEvent(new Event("change", {
    bubbles: true
  }))), await delay(100), isEditable() && targetRadio.checked && targetRadio.checkValidity() && targetRadio.getAttribute("aria-invalid") !== "true" && radios.every(radio => radio === targetRadio || !radio.checked)));
}
export function getYCombinatorResumeUploadState() {
  for (const fileInput of Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'))) {
    const labelText = Array.from(fileInput.labels || []).map(label => label.textContent || "").join(" ");
    const hintText = fileInput.closest('div[class^="mb-"], div[class^="my-"]')?.querySelector("p.text-sm")?.textContent || "";
    const labelledByText = (fileInput.getAttribute("aria-labelledby") || "").split(/\s+/).map(labelId => document.getElementById(labelId)?.textContent || "").join(" ");
    const descriptorText = [fileInput.id, fileInput.name, fileInput.getAttribute("aria-label"), labelText, hintText, labelledByText].filter(Boolean).join(" ").replace(/[_-]+/g, " ");
    if (/resume|r\u00e9sum\u00e9|\bcv\b|curriculum\s+vitae/i.test(descriptorText)) return {
      input: fileInput,
      required: fileInput.required || fileInput.getAttribute("aria-required") === "true" || [labelText, hintText, labelledByText].some(text => text.includes("*"))
    };
  }
  return null;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadState = getYCombinatorResumeUploadState();
  if (uploadState) await uploadFiles(uploadState.input, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", uploadState.required);
}
