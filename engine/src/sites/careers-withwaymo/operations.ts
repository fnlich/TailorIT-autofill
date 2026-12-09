import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { isMatched, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { triggerEvents, fillInputTextField, uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import { getChoiceText } from "./answer";
import { getFormContainer, getCoverLetterInput } from "./rules";
import { DROPDOWN_CONTENT_SELECTOR } from "../../constants/sites/careers-withwaymo";
function normalizeAnswerValues(value) {
  if (Array.isArray(value)) return value.map(item => String(item ?? "").trim()).filter(itemText => itemText !== "");
  const text = String(value ?? "").trim();
  return text ? [text] : [];
}
function isBooleanChoiceMatch(choiceText, answers) {
  if (!answers.length) return false;
  const normalizedChoice = choiceText.toLowerCase();
  const firstAnswer = answers[0].toLowerCase();
  return firstAnswer === "true" && normalizedChoice === "yes" || firstAnswer === "false" && normalizedChoice === "no";
}
function isPhoneInput(input, label) {
  if (!(input instanceof HTMLInputElement)) return false;
  const descriptor = [label, input.type, input.id, input.name, input.autocomplete, input.placeholder, input.className].join(" ").toLowerCase();
  return input.type === "tel" || input.classList.contains("iti__tel-input") || /\b(phone|mobile|tel)\b/.test(descriptor);
}
function normalizeCountryCode(country) {
  const normalizedCountry = String(country ?? "").trim().toLowerCase();
  return normalizedCountry === "ca" || normalizedCountry.includes("canada") ? "ca" : normalizedCountry === "us" || normalizedCountry === "usa" || normalizedCountry.includes("united states") ? "us" : "";
}
function resolveItiCountryCode(phoneAreaCode, country) {
  const compactAreaCode = phoneAreaCode.replace(/\s+/g, "");
  return compactAreaCode === "+1" ? normalizeCountryCode(country) === "ca" ? "ca" : "us" : "";
}
function setNativeInputValue(input, value) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) {
    nativeValueSetter.call(input, value);
    return;
  }
  input.value = value;
}
function simulateClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
}
async function selectPhoneCountry(phoneInput, phoneAreaCode, country) {
  const countryCode = resolveItiCountryCode(phoneAreaCode, country);
  if (!countryCode) return;
  const itiContainer = phoneInput.closest(".iti");
  if (!(itiContainer instanceof HTMLElement)) return;
  const selectedCountryButton = itiContainer.querySelector<HTMLButtonElement>("button.iti__selected-country");
  if (!selectedCountryButton) return;
  selectedCountryButton.focus();
  await delay(50);
  simulateClick(selectedCountryButton);
  await delay(300);
  const countryItem = itiContainer.querySelector(`li.iti__country[data-country-code="${countryCode}"]`);
  if (countryItem) {
    countryItem.scrollIntoView({
      block: "center"
    });
    await delay(100);
    simulateClick(countryItem);
    await delay(200);
  }
}
async function fillPhoneInput(phoneInput, phoneNumber, phoneAreaCode, country) {
  return !!(isInputEditable(phoneInput) && typeof phoneNumber === "string" && phoneNumber.trim()) && (phoneInput.focus(), await delay(100), !!isInputEditable(phoneInput) && (setNativeInputValue(phoneInput, ""), triggerEvents(phoneInput, ["input"]), await delay(100), !!isInputEditable(phoneInput) && (setNativeInputValue(phoneInput, phoneNumber), triggerEvents(phoneInput, ["input"]), await delay(200), phoneAreaCode && (await selectPhoneCountry(phoneInput, phoneAreaCode, country)), phoneInput.blur(), await delay(100), isInputEditable(phoneInput) && phoneInput.value === phoneNumber && phoneInput.checkValidity() && phoneInput.getAttribute("aria-invalid") !== "true")));
}
function isInputEditable(input) {
  return input.isConnected && !input.readOnly && !input.matches(":disabled") && !input.closest('[aria-disabled="true"], [inert]');
}
async function fillInputTextField2(input, value, phoneAreaCode, country, label) {
  if (!input || !isInputEditable(input) || typeof value !== "string" || !value.trim()) return false;
  if (isPhoneInput(input, label)) return await fillPhoneInput(input, value, phoneAreaCode, country);
  const fillResult = await fillInputTextField(input, value);
  return fillResult !== false && (await delay(100), isInputEditable(input) && input.value === value && input.checkValidity() && input.getAttribute("aria-invalid") !== "true");
}
function getSelectizeControl(select) {
  if (!select.classList.contains("selectized")) return null;
  const nextSibling = select.nextElementSibling;
  if (nextSibling instanceof HTMLElement && nextSibling.classList.contains("selectize-control")) return nextSibling;
  const parent = select.parentElement;
  const selectizeControl = parent?.querySelector(":scope > .selectize-control");
  return selectizeControl ?? null;
}
function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}
function getSelectizeInstance(select, selectizeControl) {
  const selectInstance = select.selectize;
  if (selectInstance) return selectInstance;
  const controlInstance = selectizeControl.selectize;
  return controlInstance || null;
}
function findUniqueMatchingOption(optionElements, answers) {
  const selectableOptions = optionElements.filter(optionElement => {
    if (optionElement.classList.contains("create") || optionElement.classList.contains("optgroup-header")) return false;
    const dataValue = optionElement.getAttribute("data-value");
    return dataValue != null && dataValue !== "";
  });
  if (!selectableOptions.length) return null;
  const normalizedAnswers = answers.map(answer => normalizeText(answer)).filter(Boolean);
  const matchedOptions = selectableOptions.filter(candidate => normalizedAnswers.includes(normalizeText(candidate.textContent || "")));
  return matchedOptions.length === 1 ? matchedOptions[0] : null;
}
async function waitForSelectizeOptions(select, selectizeControl, timeoutMs, intervalMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const dropdownContent = selectizeControl.querySelector(DROPDOWN_CONTENT_SELECTOR) || selectizeControl.parentElement?.querySelector(DROPDOWN_CONTENT_SELECTOR) || select.parentElement?.querySelector(DROPDOWN_CONTENT_SELECTOR) || Array.from(document.querySelectorAll<HTMLElement>(DROPDOWN_CONTENT_SELECTOR)).find(candidateDropdown => candidateDropdown.offsetParent !== null) || null;
    if (dropdownContent) {
      const optionElements = Array.from(dropdownContent.querySelectorAll(".option[data-selectable][data-value]")).filter(optionElement => {
        if (optionElement.classList.contains("optgroup-header")) return false;
        const dataValue = optionElement.getAttribute("data-value");
        return dataValue != null && dataValue !== "";
      });
      if (optionElements.length > 0) return optionElements;
    }
    await delay(intervalMs);
  }
  return null;
}
async function fillSelectizeField(select, selectizeControl, answers) {
  const searchInput = selectizeControl.querySelector(".selectize-input input");
  const isSelectUsable = () => select.isConnected && !select.matches(":disabled") && !select.multiple && searchInput?.isConnected && !searchInput.matches(":disabled");
  if (!searchInput || !isSelectUsable()) return false;
  for (const answer of answers) {
    const searchText = answer.trim();
    if (!searchText) continue;
    searchInput.focus();
    searchInput.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    await delay(50);
    setNativeInputValue(searchInput, "");
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(30);
    setNativeInputValue(searchInput, searchText);
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      key: searchText.slice(-1) || "a"
    }));
    const optionElements = await waitForSelectizeOptions(select, selectizeControl, 3000, 100);
    if (!optionElements || optionElements.length === 0) continue;
    const matchedOption = findUniqueMatchingOption(optionElements, [answer]);
    if (!matchedOption || matchedOption.getAttribute("aria-disabled") === "true" || matchedOption.matches(":disabled")) continue;
    const optionValue = matchedOption.getAttribute("data-value")?.trim() || "";
    const isOptionUsable = () => matchedOption.isConnected && matchedOption.getAttribute("aria-disabled") !== "true" && !matchedOption.matches(":disabled") && !matchedOption.closest('[aria-disabled="true"], [inert]');
    if (!optionValue || !isSelectUsable() || !isOptionUsable()) return false;
    const selectize = getSelectizeInstance(select, selectizeControl);
    if (selectize && optionValue) {
      if (!isSelectUsable() || !isOptionUsable()) return false;
      if (typeof selectize.setValue === "function") selectize.setValue(optionValue);else if (typeof selectize.addItem === "function") selectize.addItem(optionValue);
      for (let setValueAttempt = 0; setValueAttempt < 10; setValueAttempt++) {
        await delay(100);
        if (isSelectUsable() && select.value === optionValue && select.selectedOptions.length === 1 && select.checkValidity()) {
          selectize.close?.();
          searchInput.blur();
          return true;
        }
        await delay(100);
      }
    }
    if (!isSelectUsable() || !isOptionUsable()) return false;
    matchedOption.scrollIntoView({
      block: "center"
    });
    matchedOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      button: 0
    }));
    matchedOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true,
      button: 0
    }));
    matchedOption.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0
    }));
    await delay(100);
    for (let clickAttempt = 0; clickAttempt < 10; clickAttempt++) {
      if (isSelectUsable() && select.value === optionValue && select.selectedOptions.length === 1 && select.checkValidity()) {
        searchInput.blur();
        return true;
      }
      await delay(100);
    }
  }
  searchInput.blur();
  return false;
}
export async function fillSelectField(rule, value) {
  const answers = normalizeAnswerValues(value);
  const select = rule.$input;
  if (!(select instanceof HTMLSelectElement) || answers.length === 0) return false;
  const selectizeControl = getSelectizeControl(select);
  if (selectizeControl) return await fillSelectizeField(select, selectizeControl, answers);
  const uniqueAnswers = [...new Set(answers)];
  const isSelectUsable = () => select.isConnected && !select.matches(":disabled") && !select.multiple;
  if (uniqueAnswers.length !== 1 || !isSelectUsable()) return false;
  const matchedOptions = Array.from(select.options).filter(option => isMatched((option.textContent || option.value || "").trim(), uniqueAnswers[0]) || isMatched(option.value, uniqueAnswers[0]));
  if (matchedOptions.length !== 1) return false;
  const targetOption = matchedOptions[0];
  const isOptionUsable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionUsable() && (select.selectedIndex = Array.from(select.options).indexOf(targetOption), triggerEvents(select, ["focus", "input", "change", "blur"]), await delay(100), isSelectUsable() && isOptionUsable() && select.selectedOptions[0] === targetOption && select.checkValidity());
}
export async function fillCheckboxField(rule, value) {
  const answers = normalizeAnswerValues(value);
  if (!answers.length) return false;
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length) return false;
  const formContainer = getFormContainer();
  const targetCheckboxes = new Set();
  for (const answer of answers) {
    const matchedCheckboxes = checkboxes.filter(checkbox => {
      const choiceText = getChoiceText(checkbox, formContainer ?? document);
      return isMatched(choiceText, answer) || isBooleanChoiceMatch(choiceText, [answer]);
    });
    if (matchedCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  const isCheckboxUsable = checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.getAttribute("aria-disabled") !== "true";
  if (checkboxes.some(checkbox => !checkbox.isConnected || (checkbox.checked !== targetCheckboxes.has(checkbox) || targetCheckboxes.has(checkbox)) && !isCheckboxUsable(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== targetCheckboxes.has(checkbox)) {
    if (!isCheckboxUsable(checkbox)) return false;
    checkbox.click();
    await delay(100);
  }
  await delay(100);
  return checkboxes.every(checkbox => checkbox.isConnected && (!targetCheckboxes.has(checkbox) || isCheckboxUsable(checkbox)) && checkbox.checked === targetCheckboxes.has(checkbox) && checkbox.checkValidity());
}
export async function fillRadioGroupFiled(rule, value) {
  const answers = [...new Set(normalizeAnswerValues(value))];
  if (answers.length !== 1 || !rule.$radioParent) return false;
  const radioParent = rule.$radioParent;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const formContainer = getFormContainer();
  const matchedRadios = radios.filter(radio => {
    const choiceText = getChoiceText(radio, formContainer ?? document);
    return isMatched(choiceText, answers[0]) || isBooleanChoiceMatch(choiceText, answers);
  });
  if (matchedRadios.length !== 1) return false;
  const targetRadio = matchedRadios[0];
  const originalForm = targetRadio.form;
  const originalName = targetRadio.name;
  const isRadioUsable = () => targetRadio.isConnected && !targetRadio.matches(":disabled") && targetRadio.getAttribute("aria-disabled") !== "true" && !targetRadio.closest("[inert]") && radioParent.contains(targetRadio) && targetRadio.form === originalForm && targetRadio.name === originalName;
  return !!isRadioUsable() && (await fillCheckbox(targetRadio, true), await delay(100), isRadioUsable() && targetRadio.checked && targetRadio.checkValidity() && targetRadio.getAttribute("aria-invalid") !== "true" && radios.filter(radio => radio.checked).length === 1);
}
export async function removeResume() {
  const formContainer = getFormContainer();
  const fileInput = (formContainer?.querySelector('input[type="file"]') ?? null) as HTMLInputElement;
  return !!fileInput && (fileInput.value = "", triggerEvents(fileInput, ["input", "change", "blur"]), true);
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const formContainer = getFormContainer();
  const resumeInput = formContainer?.querySelector('input[type="file"]') ?? null;
  if (!resumeInput) return false;
  try {
    const resumeBlob = await fetchPdfAsBlob(resumeInfo);
    await uploadFiles(resumeInput, resumeBlob, updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", true);
    await delay(300);
    return true;
  } catch (error) {
    return false;
  }
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterInput = getCoverLetterInput();
  if (!coverLetterInput) return false;
  try {
    const coverLetterBlob = await fetchCoverLetterPdfAsBlob(coverLetter);
    await uploadFiles(coverLetterInput, coverLetterBlob, updateFieldRequiredStatus, updateFilledProgress, "Cover Letter");
    await delay(300);
    return true;
  } catch (error) {
    return false;
  }
}
export async function removeExtraEducationSections() {
  const formContainer = getFormContainer();
  const educationSection = formContainer?.querySelector(".education-section");
  if (!(educationSection instanceof HTMLElement)) return;
  let remainingAttempts = 20;
  while (remainingAttempts-- > 0) {
    const removeButton = educationSection.querySelector<HTMLButtonElement>('button.education-question-remove-education[data-action="call-to-action--greenhouse--education#removeEducation"]');
    if (!removeButton) break;
    removeButton.click();
    await delay(200);
  }
}
export async function preFillForm() {
  let formContainer = getFormContainer();
  if (!formContainer) {
    const applyLink = document.querySelector<HTMLAnchorElement>('a.button.button4[href="#apply"]');
    if (!applyLink) return;
    applyLink.click();
    for (let attempt = 0; attempt < 30 && (await delay(100), !(formContainer = getFormContainer())); attempt++);
  }
  if (formContainer) {
    formContainer.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
    await removeExtraEducationSections();
  }
}
export async function addEducationSection(sectionCount) {
  if (sectionCount <= 0) return;
  const formContainer = getFormContainer();
  const educationContainer = formContainer?.querySelector(".greenhouse-education");
  if (!(educationContainer instanceof HTMLElement)) return;
  const getGroupCount = () => educationContainer.querySelectorAll(".education-question-group").length;
  const missingCount = sectionCount - getGroupCount();
  if (missingCount <= 0) return;
  const addButton = educationContainer.querySelector<HTMLButtonElement>('button[data-action*="call-to-action--greenhouse--education#addEducation"]');
  if (addButton) for (let i = 0; i < missingCount; i++) {
    addButton.click();
    await delay(300);
  }
}
export async function addEmploymentSection(_sectionCount) {}
export { fillInputTextField2 as fillInputTextField };
