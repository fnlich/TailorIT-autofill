var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "getResumeInput", () => getResumeInput),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm);
var _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _date = require("./date"),
  _matching = require("./matching");
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}
function normalizeLowerText(value) {
  return normalizeText(value).toLowerCase()
}
function getFirstValue(value) {
  return Array.isArray(value) ? value[0] : value
}
function setNativeInputValue(input, value) {
  let elementPrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
    nativeValueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", { bubbles: true })),
    element.dispatchEvent(new Event("change", { bubbles: true }))
}
function simulatePointerClick(element) {
  let PointerEventCtor = "function" == typeof PointerEvent ? PointerEvent : MouseEvent;
  element.dispatchEvent(new PointerEventCtor("pointerdown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new PointerEventCtor("pointerup", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
function isElementVisible(element) {
  if (!element) return false;
  let htmlElement = element;
  if (htmlElement.hidden || "true" === element.getAttribute("aria-hidden")) return false;
  let computedStyle = window.getComputedStyle(element);
  if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
  let rect = htmlElement.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0
}
function isDatePickerCombobox(element) {
  return element instanceof HTMLInputElement
    && "combobox" === element.getAttribute("role")
    && "grid" === element.getAttribute("aria-haspopup")
    && /date\s*\(mm\/(?:dd\/)?yyyy\)/i.test(element.getAttribute("aria-label") ?? "")
}
function isFullDateInput(input) {
  let contextText = normalizeText([input.getAttribute("aria-label"), input.closest("label, div, fieldset")?.textContent].join(" "));
  return /date\s*\(mm\/dd\/yyyy\)/i.test(contextText)
}
function findCalendarPickerButton(input) {
  let ancestor = input.parentElement, depth = 0;
  for (; ancestor && depth < 6;) {
    let pickerButton = ancestor.querySelector('button[aria-label*="calendar picker" i]');
    if (pickerButton && isElementVisible(pickerButton)) return pickerButton;
    ancestor = ancestor.parentElement, depth += 1
  }
  return null
}
function getOpenCalendar() {
  return Array.from(document.querySelectorAll('[role="application"]')).find(isElementVisible) ?? null
}
function getCalendarMonthYear(calendar) {
  let headerText = Array
    .from(calendar.querySelectorAll("span, div"))
    .map(node => normalizeText(node.textContent))
    .find(text => RegExp(`^(${(0, _date.WALMART_MONTH_NAMES).join("|")})\\s+\\d{4}$`, "i").test(text));
  if (!headerText) return null;
  let[monthName, yearText] = headerText.split(/\s+/),
    monthIndex = (0, _date.WALMART_MONTH_NAMES).findIndex(candidateMonth => candidateMonth.toLowerCase() === monthName.toLowerCase()),
    year = Number(yearText);
  return monthIndex < 0 || !Number.isFinite(year) ? null : { month: monthIndex + 1, year: year }
}
function getMonthOffset(fromMonthYear, toMonthYear) {
  return (toMonthYear.year - fromMonthYear.year) * 12 + (toMonthYear.month - fromMonthYear.month)
}
async function fillDatePickerInput(input, value) {
  let pickerTarget = (0, _date.getWalmartMonthYearPickerTarget)(value);
  if (!pickerTarget) return false;
  let expectedDisplayValue = isFullDateInput(input) ? pickerTarget.fullDateDisplayValue : pickerTarget.displayValue,
    targetDay = isFullDateInput(input) ? pickerTarget.day : 1;
  if (normalizeText(input.value) === expectedDisplayValue) return true;
  input.scrollIntoView({ block: "center", inline: "nearest" }),
    input.focus(),
    await (0, _delay.delay)(50);
  let calendarButton = findCalendarPickerButton(input);
  if (!calendarButton) return false;
  "true" !== input.getAttribute("aria-expanded")
    && (simulatePointerClick(calendarButton),
      await (0, _delay.delay)(150));
  let calendar = getOpenCalendar(),
    currentMonthYear = calendar ? getCalendarMonthYear(calendar) : null;
  if (!calendar || !currentMonthYear) return false;
  let monthOffset = getMonthOffset(currentMonthYear, pickerTarget);
  if (Math.abs(monthOffset) > 360) return false;
  let navigationLabel = monthOffset > 0 ? "Next month" : "Previous month";
  for (let i = 0; i < Math.abs(monthOffset); i += 1) {
    let navigationButton = calendar.querySelector(`button[aria-label="${navigationLabel}"]`);
    if (!navigationButton
      || (simulatePointerClick(navigationButton),
        await (0, _delay.delay)(35),
        currentMonthYear = (calendar = getOpenCalendar()) ? getCalendarMonthYear(calendar) : null,
        !calendar || !currentMonthYear)) return false
  }
  let dayAriaLabel = (0, _date.getWalmartCalendarDayAriaLabel)(pickerTarget.month, pickerTarget.year, targetDay),
    dayButton = calendar.querySelector(`button[aria-label="${dayAriaLabel}"], button[aria-label$="${dayAriaLabel}"]`);
  return !!dayButton
    && (simulatePointerClick(dayButton),
      await (0, _delay.delay)(150),
      input.blur(),
      await (0, _delay.delay)(50),
      normalizeText(input.value) === expectedDisplayValue)
}
function getChoiceLabel(input) {
  return normalizeText(input.closest("label")?.textContent)
    || normalizeText(input.nextElementSibling?.textContent)
    || normalizeText(input.value)
    || normalizeText(input.id)
}
function isAffirmativeAnswer(value) {
  let normalizedValue = normalizeLowerText(getFirstValue(value));
  return true === getFirstValue(value)
    || "true" === normalizedValue
    || "yes" === normalizedValue
    || "y" === normalizedValue
    || "1" === normalizedValue
    || "agree" === normalizedValue
    || normalizedValue.includes("accept")
}
function normalizeAnswerList(value) {
  return (Array.isArray(value) ? value : [value]).map(normalizeLowerText).filter(Boolean)
}
function shouldCheckSingleCheckbox(rule, checkbox, value) {
  if (isAffirmativeAnswer(value)) return true;
  let optionLabel = getChoiceLabel(checkbox) || rule.label,
    answers = normalizeAnswerList(value);
  return answers.some(answer => (0, _matching.matchesWalmartOption)(optionLabel, answer))
}
function isCheckboxChecked(checkbox) {
  let ariaChecked = checkbox.getAttribute("aria-checked") || checkbox.closest('[role="checkbox"]')?.getAttribute("aria-checked");
  return checkbox.checked || "true" === ariaChecked
}
function getCheckboxClickTargets(checkbox) {
  let candidates = [checkbox.closest("label"), checkbox.closest('[role="checkbox"]'), checkbox.parentElement, checkbox],
    seenTargets = new Set;
  return candidates.filter(candidate => !(!candidate || seenTargets.has(candidate)) && (seenTargets.add(candidate), true))
}
async function setCheckboxState(checkbox, shouldCheck) {
  if (isCheckboxChecked(checkbox) === shouldCheck) return true;
  for (let clickTarget of getCheckboxClickTargets(checkbox))
    if (simulatePointerClick(clickTarget),
      await (0, _delay.delay)(120),
      isCheckboxChecked(checkbox) === shouldCheck) return true;
  return false
}
async function fillInputTextField(input, value) {
  let text = normalizeText(getFirstValue(value));
  if (!input?.isConnected || input.matches(":disabled") || !text) return false;
  if (isDatePickerCombobox(input)) return await fillDatePickerInput(input, text);
  if (input.readOnly) return false;
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly,
    probeInput = input.cloneNode(false);
  return probeInput.value = text,
    !!(probeInput.value === text && probeInput.checkValidity())
      && (input.focus(),
        await (0, _delay.delay)(100),
        !!isEditable()
          && (setNativeInputValue(input, ""),
            input.dispatchEvent(new Event("input", { bubbles: true })),
            await (0, _delay.delay)(100),
            !!isEditable()
              && (setNativeInputValue(input, text),
                dispatchInputAndChange(input),
                input.blur(),
                await (0, _delay.delay)(100),
                isEditable() && input.value === text && input.checkValidity())))
}
async function fillSelectField(rule, value) {
  let input = rule.$input,
    answer = normalizeText(getFirstValue(value));
  if (!input || !answer) return false;
  if ("SELECT" === input.tagName) {
    let select = input,
      isSelectUsable = () => select.isConnected && !select.matches(":disabled");
    if (!isSelectUsable()) return false;
    let matchingOptions = Array.from(select.options)
      .filter(candidateOption => {
        let optionText = normalizeText(candidateOption.textContent || candidateOption.value);
        return (0, _matching.matchesWalmartOption)(optionText, answer) || candidateOption.value === answer
      });
    if (1 !== matchingOptions.length) return false;
    let targetOption = matchingOptions[0],
      isOptionUsable = () => targetOption.isConnected
        && !targetOption.disabled
        && !targetOption.closest("optgroup")?.disabled
        && 1 === Array.from(select.options).filter(sameValueOption => sameValueOption.value === targetOption.value).length;
    return !!isOptionUsable()
      && (select.value = targetOption.value,
        targetOption.selected = true,
        select.dispatchEvent(new Event("change", { bubbles: true })),
        select.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(100),
        isSelectUsable()
          && isOptionUsable()
          && targetOption.selected
          && select.value === targetOption.value
          && select.checkValidity())
  }
  input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    input.click(),
    await (0, _delay.delay)(200);
  let matchedOption = Array.from(document.querySelectorAll('[role="option"], [data-testid*="option" i], li, option'))
    .find(optionNode => (0, _matching.matchesWalmartOption)(optionNode.textContent ?? "", answer));
  matchedOption && (matchedOption.click(), await (0, _delay.delay)(100))
}
async function fillCheckboxField(rule, value) {
  let checkboxes = Array.from(rule.$checkboxs ?? []);
  if (checkboxes.length <= 1) {
    let checkbox = checkboxes[0] ?? rule.$input;
    if (!checkbox) return;
    let shouldCheck = shouldCheckSingleCheckbox(rule, checkbox, value),
      isSet = await setCheckboxState(checkbox, shouldCheck);
    if (!isSet) throw new _filler.ValueError(`Failed to set checkbox ${rule.label}`);
    return
  }
  let answers = normalizeAnswerList(value);
  for (let optionCheckbox of checkboxes) {
    let optionLabel = getChoiceLabel(optionCheckbox),
      shouldCheckOption = answers.some(answer => (0, _matching.matchesWalmartOption)(optionLabel, answer)),
      isOptionSet = await setCheckboxState(optionCheckbox, shouldCheckOption);
    if (!isOptionSet) throw new _filler.ValueError(`Failed to set checkbox option ${optionLabel}`)
  }
}
async function fillRadioGroupFiled(rule, value) {
  let answer = normalizeText(getFirstValue(value)),
    radioParent = rule.$radioParent;
  if (!answer || !radioParent?.isConnected) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchingRadios = radios.filter(radio => radio.value === answer || radio.id === answer || (0, _matching.matchesWalmartOption)(getChoiceLabel(radio), answer));
  if (1 !== matchingRadios.length) return false;
  let targetRadio = matchingRadios[0],
    isRadioUsable = () => targetRadio.isConnected && !targetRadio.matches(":disabled") && radioParent.contains(targetRadio);
  return !!isRadioUsable()
    && (targetRadio.checked || targetRadio.click(),
      await (0, _delay.delay)(100),
      radioParent.isConnected && isRadioUsable() && targetRadio.checked)
}
function getResumeInput() {
  let fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  return fileInputs.find(fileInput => {
      let inputHints = normalizeLowerText([
        fileInput.name,
        fileInput.id,
        fileInput.getAttribute("aria-label"),
        fileInput.getAttribute("accept"),
        fileInput.closest("label, div, fieldset")?.textContent
      ].join(" "));
      return !inputHints.includes("cover letter")
        && (inputHints.includes("resume") || inputHints.includes("cv") || inputHints.includes(".pdf"))
    })
    ?? null
}
async function uploadResume(resumeUrl, updateProgress, updateFilledProgress) {
  let resumeInput = getResumeInput();
  if (!resumeInput) {
    console.warn("[walmart] No resume input found");
    return
  }
  await (0, _dom.uploadFiles)(
    resumeInput,
    await (0, _answer.fetchPdfAsBlob)(resumeUrl),
    updateProgress,
    updateFilledProgress,
    "Resume/CV"
  ),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => document.querySelector('[class*="upload-complete" i], [data-testid*="upload-complete" i], [class*="uploaded" i], [data-testid*="uploaded" i]'),
      () => false,
      100
    )
}
async function removeResume() {
  let removeButton = Array.from(document.querySelectorAll("button"))
    .find(button => {
      let buttonText = normalizeLowerText(`${button.getAttribute("aria-label") ?? ""} ${button.textContent ?? ""}`);
      return buttonText.includes("delete") || buttonText.includes("remove")
    });
  if (!removeButton) return;
  removeButton.click(), await (0, _delay.delay)(500);
  let confirmButton = Array.from(document.querySelectorAll("button"))
    .find(button => {
      let buttonText = normalizeLowerText(button.textContent);
      return "confirm" === buttonText || "yes" === buttonText || buttonText.includes("remove")
    });
  confirmButton && (confirmButton.click(), await (0, _delay.delay)(500))
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
