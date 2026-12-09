import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { findPhoneCountryOptionElement } from "../../core/phone-country-code/index";
import { getFirstOrderedNode } from "../../core/xpath";
import dayjs from "dayjs";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { resolveAmazonPhoneCountrySource, resolveAmazonPhoneValue } from "./phone-value";
export { isMainAmazonCountrySelect, prefillAmazonCountry } from "./country";
function normalizeAnswerList(answer) {
  const answers = Array.isArray(answer) ? answer : [answer];
  return answers.map(item => String(item ?? "").trim()).filter(text => text.length > 0);
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
function setNativeValue(element, value) {
  const prototype = Object.getPrototypeOf(element);
  const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  if (valueDescriptor?.set) valueDescriptor.set.call(element, value);else element.value = value;
}
function getPageJQuery() {
  if (typeof window === "undefined") return null;
  const pageWindow = window;
  return pageWindow.jQuery || pageWindow.$;
}
function dispatchKeyboardEvent(element, eventType) {
  element.dispatchEvent(new KeyboardEvent(eventType, {
    bubbles: true,
    cancelable: true,
    key: "a",
    keyCode: 65,
    which: 65
  }));
}
function simulateMouseClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.click();
}
function isSelect2Select(select) {
  return select.classList.contains("select2-hidden-accessible") || !!getSelect2Container(select);
}
function getSelect2Container(select) {
  const nextSibling = select.nextElementSibling;
  return nextSibling?.classList.contains("select2") ? nextSibling : select.parentElement?.querySelector(".select2") || null;
}
function getSelect2Selection(select) {
  const select2Container = getSelect2Container(select);
  return select2Container ? select2Container.querySelector(".select2-selection") || select2Container : null;
}
function getSelect2SearchField() {
  return document.querySelector(".select2-container--open .select2-search__field, .select2-dropdown .select2-search__field");
}
async function waitForSelect2SearchField() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const searchField = getSelect2SearchField();
    if (searchField) return searchField;
    await delay(100);
  }
  return null;
}
function getSelect2ResultOptions() {
  return Array.from(document.querySelectorAll(".select2-container--open .select2-results__option, .select2-dropdown .select2-results__option")).filter(resultOption => {
    const classList = resultOption.classList;
    const optionText = resultOption.textContent?.trim() || "";
    return optionText.length > 0 && resultOption.getAttribute("aria-disabled") !== "true" && !classList.contains("loading-results") && !classList.contains("select2-results__message");
  });
}
function findSelect2ResultOption(answerText) {
  return findExactChoice(getSelect2ResultOptions(), answerText, resultOption => resultOption.textContent) || null;
}
async function waitForSelect2ResultOption(answerText) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const resultOption = findSelect2ResultOption(answerText);
    if (resultOption) return resultOption;
    await delay(150);
  }
  return null;
}
function typeIntoSelect2Search(searchField, searchText) {
  setNativeValue(searchField, searchText);
  const jQuery = getPageJQuery();
  if (typeof jQuery === "function") try {
    jQuery(searchField).val(searchText).trigger("input").trigger("keyup");
    return;
  } catch {}
  if (typeof InputEvent !== "undefined") searchField.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    inputType: "insertText",
    data: searchText
  }));else dispatchInputAndChange(searchField);
  dispatchKeyboardEvent(searchField, "keydown");
  dispatchKeyboardEvent(searchField, "keyup");
}
function dispatchEscapeKey(target) {
  target.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Escape",
    keyCode: 27
  }));
}
function blurElement(element) {
  if (element) {
    element.blur?.();
    element.dispatchEvent(new FocusEvent("focusout", {
      bubbles: true
    }));
  }
}
export function clickAmazonBlankAreaToCloseDropdowns() {
  const activeElement = document.activeElement;
  blurElement(activeElement);
  const blankArea = (document.querySelector(".application-content .question-form.active, .question-form.active, .application-content") || document.body) as HTMLElement;
  if (blankArea) {
    blankArea.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    blankArea.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    blankArea.click();
  }
}
async function closeSelect2Dropdown(select, searchField, selection) {
  const jQuery = getPageJQuery();
  if (typeof jQuery === "function") try {
    jQuery(select).select2("close");
  } catch {}
  if (searchField) dispatchEscapeKey(searchField);
  if (selection) dispatchEscapeKey(selection);
  dispatchEscapeKey(document);
  blurElement(searchField);
  blurElement(selection);
  blurElement(select);
  document.body?.click();
  await delay(50);
}
function getSelect2DisplayedText(select) {
  const select2Container = getSelect2Container(select);
  const renderedSelection = select2Container?.querySelector(".select2-selection__rendered");
  return renderedSelection?.getAttribute("title") || renderedSelection?.textContent?.trim() || select.selectedOptions?.[0]?.textContent?.trim() || "";
}
async function fillSelect2Field(select, answerText) {
  const selection = getSelect2Selection(select);
  if (!selection || !isElementEnabled(select) || select.multiple) return false;
  simulateMouseClick(selection);
  await delay(200);
  const searchField = (await waitForSelect2SearchField()) as HTMLElement;
  if (searchField) {
    searchField.focus();
    searchField.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    typeIntoSelect2Search(searchField, answerText);
  }
  const resultOption = await waitForSelect2ResultOption(answerText);
  if (!resultOption) {
    await closeSelect2Dropdown(select, searchField, selection);
    return false;
  }
  simulateMouseClick(resultOption);
  await delay(300);
  dispatchInputAndChange(select);
  await closeSelect2Dropdown(select, searchField, selection);
  const displayedText = getSelect2DisplayedText(select);
  const selectedOptions = Array.from(select.options).filter(option => option.selected);
  const selectedOption = selectedOptions.length === 1 ? selectedOptions[0] : undefined;
  return !!selectedOption && isExactChoiceMatch(selectedOption.textContent, answerText) && isElementEnabled(select) && !selectedOption.disabled && !selectedOption.closest("optgroup")?.disabled && !!selectedOption.value && selectedOption.selected && select.value === selectedOption.value && select.checkValidity() && select.getAttribute("aria-invalid") !== "true" && isExactChoiceMatch(displayedText, answerText);
}
function isValidDateString(dateString) {
  const isoMatch = dateString.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
  if (!isoMatch) return dayjs(dateString).isValid();
  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const utcDate = new Date(0);
  utcDate.setUTCFullYear(year, month - 1, day);
  return utcDate.getUTCFullYear() === year && utcDate.getUTCMonth() === month - 1 && utcDate.getUTCDate() === day && dayjs(dateString).isValid();
}
export async function fillInputTextField(rule, answer, countryCodeSource) {
  const input = rule.$input;
  const label = rule.label;
  if (!input) {
    console.error("[fillInputTextField] element is null");
    return;
  }
  if (label.includes("Email") && input.value) return;
  const isPhoneField = label.toLowerCase().includes("phone") || label.toLowerCase().includes("mobile");
  if (isPhoneField) {
    if (!isElementEnabled(input) || input.readOnly || typeof answer !== "string" || !answer.trim()) return false;
    const selectedFlag = input.previousElementSibling?.querySelector('div[class="iti__selected-flag"]');
    const countryList = input.previousElementSibling?.querySelector("ul");
    const phoneCountrySource = resolveAmazonPhoneCountrySource(answer, countryCodeSource);
    if (countryList && selectedFlag) {
      selectedFlag.click();
      await delay(200);
      const countryOption = findPhoneCountryOptionElement(phoneCountrySource, Array.from(countryList.querySelectorAll("li")), {
        debugLabel: label
      });
      if (countryOption) {
        countryOption.click();
        await delay(200);
      }
    }
    answer = resolveAmazonPhoneValue(answer, phoneCountrySource);
    input.focus();
    if (!isElementEnabled(input) || input.readOnly) return false;
    input.value = answer;
    const prototype = Object.getPrototypeOf(input);
    const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
    if (valueDescriptor?.set) valueDescriptor.set.call(input, answer);
    input.dispatchEvent(new Event("input", {
      bubbles: true,
      cancelable: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: true
    }));
    input.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      keyCode: 13
    }));
    input.dispatchEvent(new KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      keyCode: 13
    }));
    input.blur();
    await delay(100);
    const expectedDigits = answer.replace(/\D/g, "");
    return isElementEnabled(input) && !input.readOnly && !!expectedDigits && input.value.replace(/\D/g, "") === expectedDigits && input.checkValidity() && input.getAttribute("aria-invalid") !== "true";
  }
  if (!isElementEnabled(input) || input.readOnly || typeof answer !== "string" || !answer.trim()) return false;
  let formattedValue = answer;
  if (input.placeholder && input.placeholder.includes("YYYY")) {
    if (label.includes("Today") || answer.toLowerCase().includes("immediately")) formattedValue = dayjs().format(input.placeholder);else {
      if (!isValidDateString(answer)) return false;
      formattedValue = dayjs(answer).format(input.placeholder);
    }
  }
  const probeInput = input.cloneNode();
  probeInput.value = formattedValue;
  if (probeInput.value !== formattedValue || !probeInput.checkValidity()) return false;
  await fillDefaultInputField(input, formattedValue);
  const activeDayCell = getFirstOrderedNode("//td[@class='active day']");
  if (activeDayCell) activeDayCell.dispatchEvent(new Event("click", {
    bubbles: true
  }));
  const focusedMonthCell = getFirstOrderedNode("//td[@class='month focused']");
  if (focusedMonthCell) focusedMonthCell.dispatchEvent(new Event("click", {
    bubbles: true
  }));
  await delay(100);
  return isElementEnabled(input) && !input.readOnly && input.value === formattedValue && input.checkValidity();
}
export async function fillDefaultInputField(element, value) {
  if (!element) {
    console.error("element is null");
    return;
  }
  element.focus();
  element.value = value;
  const prototype = Object.getPrototypeOf(element);
  const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  if (valueDescriptor?.set) valueDescriptor.set.call(element, value);
  element.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    keyCode: 13
  }));
  element.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    keyCode: 13
  }));
  element.blur();
}
function isElementEnabled(element) {
  return element.isConnected && !element.matches(":disabled") && element.getAttribute("aria-disabled") !== "true";
}
export async function fillSelectField(rule, answer) {
  const select = rule.$input;
  const answers = normalizeAnswerList(answer);
  if (!select || !answers.length) return false;
  if (isSelect2Select(select)) {
    const isFilled = await fillSelect2Field(select, answers[0]);
    return !!isFilled && undefined;
  }
  if (!isElementEnabled(select) || select.multiple) return false;
  const matchedOptions = Array.from(select.options).filter(option => option.value && answers.some(answerText => isMatched(answerText, option.text)));
  if (matchedOptions.length !== 1) return false;
  const matchedOption = matchedOptions[0];
  const isOptionSelectable = () => matchedOption.isConnected && !matchedOption.disabled && !matchedOption.closest("optgroup")?.disabled && Array.from(select.options).filter(candidateOption => candidateOption.value === matchedOption.value).length === 1;
  return !!isOptionSelectable() && (select.focus(), select.value = matchedOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), select.blur(), await delay(100), isElementEnabled(select) && isOptionSelectable() && matchedOption.selected && select.value === matchedOption.value && select.checkValidity());
}
export function isMatched(answerText, optionText) {
  if (!answerText || !optionText || typeof answerText !== "string" || typeof optionText !== "string") return false;
  const normalizedAnswer = answerText.replace(/[^a-zA-Z0-9\s]/g, "")?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim();
  const normalizedOption = optionText.replace(/[^a-zA-Z0-9\s]/g, "")?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim();
  return !!normalizedAnswer && !!normalizedOption && normalizedAnswer === normalizedOption;
}
function getCheckboxLabelText(checkbox) {
  const labelText = Array.from(checkbox.labels || [])[0]?.textContent;
  const parentText = checkbox.parentElement?.innerText || checkbox.parentElement?.parentElement?.innerText;
  const precedingLabelText = labelText || parentText ? "" : (getFirstOrderedNode("./preceding::label[1]", checkbox) as HTMLLabelElement)?.innerText;
  return (labelText || parentText || precedingLabelText || "").replace(/\*/g, "").trim();
}
export async function fillRadioCheckField(rule, answer) {
  const checkboxes = rule.$checkboxs || [];
  const answers = normalizeAnswerList(answer);
  if (!checkboxes.length || !answers.length) return false;
  const matchedCheckboxes = checkboxes.filter(checkbox => answers.some(answerText => isExactChoiceMatch(getCheckboxLabelText(checkbox), answerText)));
  if (matchedCheckboxes.length !== 1) return false;
  const targetCheckbox = matchedCheckboxes[0];
  return !!isElementEnabled(targetCheckbox) && (targetCheckbox.type === "radio" ? targetCheckbox.checked || targetCheckbox.click() : await fillCheckbox(targetCheckbox, true), await delay(100), isElementEnabled(targetCheckbox) && targetCheckbox.checked && (targetCheckbox.type !== "radio" || checkboxes.every(otherCheckbox => otherCheckbox === targetCheckbox || !otherCheckbox.checked)));
}
export async function fillCheckbox(checkbox, shouldDispatchClick = true) {
  if (checkbox.checked) return;
  checkbox.focus();
  checkbox.dispatchEvent(new Event("focus", {
    bubbles: true,
    cancelable: false
  }));
  checkbox.checked = true;
  if (shouldDispatchClick) checkbox.dispatchEvent(new Event("click", {
    bubbles: true,
    cancelable: false
  }));
  checkbox.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const checkboxWrapper = getFirstOrderedNode('./ancestor::div[@role="checkbox"]', checkbox);
  if (checkboxWrapper) checkboxWrapper.dispatchEvent(new Event("click", {
    bubbles: true,
    cancelable: false
  }));
  checkbox.blur();
  checkbox.dispatchEvent(new Event("blur", {
    bubbles: true,
    cancelable: false
  }));
}
function isElementVisible(element) {
  const view = element.ownerDocument.defaultView;
  if (!view || !element.isConnected || element.getClientRects().length === 0) return false;
  let current = element;
  while (current) {
    if (current.hidden || current.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = view.getComputedStyle(current);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse") return false;
    current = current.parentElement || current.getRootNode().host || null;
  }
  return true;
}
function isResumeUploadComplete(formSection, fileInput, fileName, previousIndicators) {
  return !(!formSection.isConnected || !fileInput.isConnected || fileInput.matches(":disabled")) && fileInput.files?.[0]?.name === fileName && Array.from(formSection.querySelectorAll(".upload-complete, [class*='success']")).some(indicator => (!previousIndicators.has(indicator) || previousIndicators.get(indicator) !== `${indicator.getAttribute("data-filename") || ""}:${indicator.textContent || ""}`) && isElementVisible(indicator) && (indicator.getAttribute("data-filename") === fileName || (indicator.textContent || "").trim() === fileName || Array.from(indicator.querySelectorAll("*")).some(descendant => descendant.textContent?.trim() === fileName)));
}
export async function uploadResume(resumeUrl, onFieldFound, onFieldFilled) {
  const formTitle = getFirstOrderedNode("//h2[@class='form-title']");
  const formSection = formTitle?.parentElement?.parentElement;
  if (!formTitle || formTitle.textContent !== "Upload your resume" || !formSection?.classList.contains("active")) return false;
  onFieldFound({
    label: "Resume/CV",
    required: false
  });
  const replaceButton = formSection.querySelector<HTMLButtonElement>("button.replace-button");
  if (replaceButton) {
    replaceButton.click();
    await delay(1000);
  }
  const fileInput = formSection.querySelector<HTMLInputElement>('input[type="file"][id="resume_file_input"]');
  if (!fileInput || !fileInput.isConnected || fileInput.matches(":disabled")) return false;
  try {
    const dataTransfer = await fetchPdfAsBlob(resumeUrl);
    const resumeFile = dataTransfer.files[0];
    if (!resumeFile || !resumeFile.size || !fileInput.isConnected || fileInput.matches(":disabled")) return false;
    const previousIndicators = new Map(Array.from(formSection.querySelectorAll(".upload-complete, [class*='success']")).map(indicator => [indicator, `${indicator.getAttribute("data-filename") || ""}:${indicator.textContent || ""}`]));
    fileInput.files = dataTransfer.files;
    fileInput.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
    const isUploaded = await getTargetOrTimeout(() => isResumeUploadComplete(formSection, fileInput, resumeFile.name, previousIndicators), () => false, 100);
    if (!isUploaded || (await delay(200), !isResumeUploadComplete(formSection, fileInput, resumeFile.name, previousIndicators))) return false;
    onFieldFilled("Resume/CV");
    return true;
  } catch {
    console.warn("[Amazon][Resume] upload could not be verified");
    return false;
  }
}
export function submitHandler(_event) {}
