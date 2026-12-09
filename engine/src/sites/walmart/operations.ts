import { ValueError } from "../../fill/shared/filler";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { WALMART_MONTH_NAMES, getWalmartMonthYearPickerTarget, getWalmartCalendarDayAriaLabel } from "./date";
import { matchesWalmartOption } from "./matching";
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
function normalizeLowerText(value) {
  return normalizeText(value).toLowerCase();
}
function getFirstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}
function setNativeInputValue(input, value) {
  const elementPrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function simulatePointerClick(element) {
  const PointerEventCtor = typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
  element.dispatchEvent(new PointerEventCtor("pointerdown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new PointerEventCtor("pointerup", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.click();
}
function isElementVisible(element) {
  if (!element) return false;
  const htmlElement = element;
  if (htmlElement.hidden || element.getAttribute("aria-hidden") === "true") return false;
  const computedStyle = window.getComputedStyle(element);
  if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
  const rect = htmlElement.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}
function isDatePickerCombobox(element) {
  return element instanceof HTMLInputElement && element.getAttribute("role") === "combobox" && element.getAttribute("aria-haspopup") === "grid" && /date\s*\(mm\/(?:dd\/)?yyyy\)/i.test(element.getAttribute("aria-label") ?? "");
}
function isFullDateInput(input) {
  const contextText = normalizeText([input.getAttribute("aria-label"), input.closest("label, div, fieldset")?.textContent].join(" "));
  return /date\s*\(mm\/dd\/yyyy\)/i.test(contextText);
}
function findCalendarPickerButton(input) {
  let ancestor = input.parentElement;
  let depth = 0;
  while (ancestor && depth < 6) {
    const pickerButton = ancestor.querySelector('button[aria-label*="calendar picker" i]');
    if (pickerButton && isElementVisible(pickerButton)) return pickerButton;
    ancestor = ancestor.parentElement;
    depth += 1;
  }
  return null;
}
function getOpenCalendar() {
  return Array.from(document.querySelectorAll('[role="application"]')).find(isElementVisible) ?? null;
}
function getCalendarMonthYear(calendar) {
  const headerText = Array.from(calendar.querySelectorAll("span, div")).map(node => normalizeText(node.textContent)).find(text => RegExp(`^(${WALMART_MONTH_NAMES.join("|")})\\s+\\d{4}$`, "i").test(text));
  if (!headerText) return null;
  const [monthName, yearText] = headerText.split(/\s+/);
  const monthIndex = WALMART_MONTH_NAMES.findIndex(candidateMonth => candidateMonth.toLowerCase() === monthName.toLowerCase());
  const year = Number(yearText);
  return monthIndex < 0 || !Number.isFinite(year) ? null : {
    month: monthIndex + 1,
    year
  };
}
function getMonthOffset(fromMonthYear, toMonthYear) {
  return (toMonthYear.year - fromMonthYear.year) * 12 + (toMonthYear.month - fromMonthYear.month);
}
async function fillDatePickerInput(input, value) {
  const pickerTarget = getWalmartMonthYearPickerTarget(value);
  if (!pickerTarget) return false;
  const expectedDisplayValue = isFullDateInput(input) ? pickerTarget.fullDateDisplayValue : pickerTarget.displayValue;
  const targetDay = isFullDateInput(input) ? pickerTarget.day : 1;
  if (normalizeText(input.value) === expectedDisplayValue) return true;
  input.scrollIntoView({
    block: "center",
    inline: "nearest"
  });
  input.focus();
  await delay(50);
  const calendarButton = findCalendarPickerButton(input);
  if (!calendarButton) return false;
  if (input.getAttribute("aria-expanded") !== "true") {
    simulatePointerClick(calendarButton);
    await delay(150);
  }
  let calendar = getOpenCalendar();
  let currentMonthYear = calendar ? getCalendarMonthYear(calendar) : null;
  if (!calendar || !currentMonthYear) return false;
  const monthOffset = getMonthOffset(currentMonthYear, pickerTarget);
  if (Math.abs(monthOffset) > 360) return false;
  const navigationLabel = monthOffset > 0 ? "Next month" : "Previous month";
  for (let i = 0; i < Math.abs(monthOffset); i += 1) {
    const navigationButton = calendar.querySelector(`button[aria-label="${navigationLabel}"]`);
    if (!navigationButton || (simulatePointerClick(navigationButton), await delay(35), currentMonthYear = (calendar = getOpenCalendar()) ? getCalendarMonthYear(calendar) : null, !calendar || !currentMonthYear)) return false;
  }
  const dayAriaLabel = getWalmartCalendarDayAriaLabel(pickerTarget.month, pickerTarget.year, targetDay);
  const dayButton = calendar.querySelector(`button[aria-label="${dayAriaLabel}"], button[aria-label$="${dayAriaLabel}"]`);
  return !!dayButton && (simulatePointerClick(dayButton), await delay(150), input.blur(), await delay(50), normalizeText(input.value) === expectedDisplayValue);
}
function getChoiceLabel(input) {
  return normalizeText(input.closest("label")?.textContent) || normalizeText(input.nextElementSibling?.textContent) || normalizeText(input.value) || normalizeText(input.id);
}
function isAffirmativeAnswer(value) {
  const normalizedValue = normalizeLowerText(getFirstValue(value));
  return getFirstValue(value) === true || normalizedValue === "true" || normalizedValue === "yes" || normalizedValue === "y" || normalizedValue === "1" || normalizedValue === "agree" || normalizedValue.includes("accept");
}
function normalizeAnswerList(value) {
  return (Array.isArray(value) ? value : [value]).map(normalizeLowerText).filter(Boolean);
}
function shouldCheckSingleCheckbox(rule, checkbox, value) {
  if (isAffirmativeAnswer(value)) return true;
  const optionLabel = getChoiceLabel(checkbox) || rule.label;
  const answers = normalizeAnswerList(value);
  return answers.some(answer => matchesWalmartOption(optionLabel, answer));
}
function isCheckboxChecked(checkbox) {
  const ariaChecked = checkbox.getAttribute("aria-checked") || checkbox.closest('[role="checkbox"]')?.getAttribute("aria-checked");
  return checkbox.checked || ariaChecked === "true";
}
function getCheckboxClickTargets(checkbox) {
  const candidates = [checkbox.closest("label"), checkbox.closest('[role="checkbox"]'), checkbox.parentElement, checkbox];
  const seenTargets = new Set();
  return candidates.filter(candidate => !(!candidate || seenTargets.has(candidate)) && (seenTargets.add(candidate), true));
}
async function setCheckboxState(checkbox, shouldCheck) {
  if (isCheckboxChecked(checkbox) === shouldCheck) return true;
  for (const clickTarget of getCheckboxClickTargets(checkbox)) {
    simulatePointerClick(clickTarget);
    await delay(120);
    if (isCheckboxChecked(checkbox) === shouldCheck) return true;
  }
  return false;
}
export async function fillInputTextField(input, value) {
  const text = normalizeText(getFirstValue(value));
  if (!input?.isConnected || input.matches(":disabled") || !text) return false;
  if (isDatePickerCombobox(input)) return await fillDatePickerInput(input, text);
  if (input.readOnly) return false;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly;
  const probeInput = input.cloneNode(false);
  probeInput.value = text;
  return !!(probeInput.value === text && probeInput.checkValidity()) && (input.focus(), await delay(100), !!isEditable() && (setNativeInputValue(input, ""), input.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), !!isEditable() && (setNativeInputValue(input, text), dispatchInputAndChange(input), input.blur(), await delay(100), isEditable() && input.value === text && input.checkValidity())));
}
export async function fillSelectField(rule, value) {
  const input = rule.$input;
  const answer = normalizeText(getFirstValue(value));
  if (!input || !answer) return false;
  if (input.tagName === "SELECT") {
    const select = input;
    const isSelectUsable = () => select.isConnected && !select.matches(":disabled");
    if (!isSelectUsable()) return false;
    const matchingOptions = Array.from(select.options).filter(candidateOption => {
      const optionText = normalizeText(candidateOption.textContent || candidateOption.value);
      return matchesWalmartOption(optionText, answer) || candidateOption.value === answer;
    });
    if (matchingOptions.length !== 1) return false;
    const targetOption = matchingOptions[0];
    const isOptionUsable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled && Array.from(select.options).filter(sameValueOption => sameValueOption.value === targetOption.value).length === 1;
    return !!isOptionUsable() && (select.value = targetOption.value, targetOption.selected = true, select.dispatchEvent(new Event("change", {
      bubbles: true
    })), select.dispatchEvent(new Event("input", {
      bubbles: true
    })), await delay(100), isSelectUsable() && isOptionUsable() && targetOption.selected && select.value === targetOption.value && select.checkValidity());
  }
  input.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  input.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  input.click();
  await delay(200);
  const matchedOption = Array.from(document.querySelectorAll<HTMLLIElement | HTMLOptionElement>('[role="option"], [data-testid*="option" i], li, option')).find(optionNode => matchesWalmartOption(optionNode.textContent ?? "", answer));
  if (matchedOption) {
    matchedOption.click();
    await delay(100);
  }
}
export async function fillCheckboxField(rule, value) {
  const checkboxes = Array.from(rule.$checkboxs ?? []);
  if (checkboxes.length <= 1) {
    const checkbox = checkboxes[0] ?? rule.$input;
    if (!checkbox) return;
    const shouldCheck = shouldCheckSingleCheckbox(rule, checkbox, value);
    const isSet = await setCheckboxState(checkbox, shouldCheck);
    if (!isSet) throw new ValueError(`Failed to set checkbox ${rule.label}`);
    return;
  }
  const answers = normalizeAnswerList(value);
  for (const optionCheckbox of checkboxes) {
    const optionLabel = getChoiceLabel(optionCheckbox);
    const shouldCheckOption = answers.some(answer => matchesWalmartOption(optionLabel, answer));
    const isOptionSet = await setCheckboxState(optionCheckbox, shouldCheckOption);
    if (!isOptionSet) throw new ValueError(`Failed to set checkbox option ${optionLabel}`);
  }
}
export async function fillRadioGroupFiled(rule, value) {
  const answer = normalizeText(getFirstValue(value));
  const radioParent = rule.$radioParent;
  if (!answer || !radioParent?.isConnected) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchingRadios = radios.filter(radio => radio.value === answer || radio.id === answer || matchesWalmartOption(getChoiceLabel(radio), answer));
  if (matchingRadios.length !== 1) return false;
  const targetRadio = matchingRadios[0];
  const isRadioUsable = () => targetRadio.isConnected && !targetRadio.matches(":disabled") && radioParent.contains(targetRadio);
  return !!isRadioUsable() && (targetRadio.checked || targetRadio.click(), await delay(100), radioParent.isConnected && isRadioUsable() && targetRadio.checked);
}
export function getResumeInput() {
  const fileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'));
  return fileInputs.find(fileInput => {
    const inputHints = normalizeLowerText([fileInput.name, fileInput.id, fileInput.getAttribute("aria-label"), fileInput.getAttribute("accept"), fileInput.closest("label, div, fieldset")?.textContent].join(" "));
    return !inputHints.includes("cover letter") && (inputHints.includes("resume") || inputHints.includes("cv") || inputHints.includes(".pdf"));
  }) ?? null;
}
export async function uploadResume(resumeUrl, updateProgress, updateFilledProgress) {
  const resumeInput = getResumeInput();
  if (!resumeInput) {
    console.warn("[walmart] No resume input found");
    return;
  }
  await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeUrl), updateProgress, updateFilledProgress, "Resume/CV");
  await getTargetOrTimeout(() => document.querySelector('[class*="upload-complete" i], [data-testid*="upload-complete" i], [class*="uploaded" i], [data-testid*="uploaded" i]'), () => false, 100);
}
export async function removeResume() {
  const removeButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = normalizeLowerText(`${button.getAttribute("aria-label") ?? ""} ${button.textContent ?? ""}`);
    return buttonText.includes("delete") || buttonText.includes("remove");
  });
  if (!removeButton) return;
  removeButton.click();
  await delay(500);
  const confirmButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = normalizeLowerText(button.textContent);
    return buttonText === "confirm" || buttonText === "yes" || buttonText.includes("remove");
  });
  if (confirmButton) {
    confirmButton.click();
    await delay(500);
  }
}
export async function preFillForm() {
  await delay(500);
}
