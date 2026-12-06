var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isMainAmazonCountrySelect",
    () => _country.isMainAmazonCountrySelect
  ),
  parcelHelpers.export(exports, "prefillAmazonCountry", () => _country.prefillAmazonCountry),
  parcelHelpers.export(
    exports,
    "clickAmazonBlankAreaToCloseDropdowns",
    () => clickAmazonBlankAreaToCloseDropdowns
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillDefaultInputField", () => fillDefaultInputField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "isMatched", () => isMatched),
  parcelHelpers.export(exports, "fillRadioCheckField", () => fillRadioCheckField),
  parcelHelpers.export(exports, "fillCheckbox", () => fillCheckbox),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _dayjs = require("~node_modules/dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _phoneValue = require("./phone-value"),
  _country = require("./country");
function normalizeAnswerList(answer) {
  let answers = Array.isArray(answer) ? answer : [answer];
  return answers.map(item => String(item ?? "").trim()).filter(text => text.length > 0)
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
function setNativeValue(element, value) {
  let prototype = Object.getPrototypeOf(element),
    valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set ? valueDescriptor.set.call(element, value) : element.value = value
}
function getPageJQuery() {
  if ("undefined" == typeof window) return null;
  let pageWindow = window;
  return pageWindow.jQuery || pageWindow.$
}
function dispatchKeyboardEvent(element, eventType) {
  element.dispatchEvent(new KeyboardEvent(eventType, { bubbles: true, cancelable: true, key: "a", keyCode: 65, which: 65 }))
}
function simulateMouseClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
function isSelect2Select(select) {
  return select.classList.contains("select2-hidden-accessible") || !!getSelect2Container(select)
}
function getSelect2Container(select) {
  let nextSibling = select.nextElementSibling;
  return nextSibling?.classList.contains("select2") ? nextSibling : select.parentElement?.querySelector(".select2") || null
}
function getSelect2Selection(select) {
  let select2Container = getSelect2Container(select);
  return select2Container ? select2Container.querySelector(".select2-selection") || select2Container : null
}
function getSelect2SearchField() {
  return document.querySelector(".select2-container--open .select2-search__field, .select2-dropdown .select2-search__field")
}
async function waitForSelect2SearchField() {
  for (let attempt = 0; attempt < 10; attempt++) {
    let searchField = getSelect2SearchField();
    if (searchField) return searchField;
    await (0, _delay.delay)(100)
  }
  return null
}
function getSelect2ResultOptions() {
  return Array.from(document.querySelectorAll(".select2-container--open .select2-results__option, .select2-dropdown .select2-results__option"))
    .filter(resultOption => {
      let classList = resultOption.classList,
        optionText = resultOption.textContent?.trim() || "";
      return optionText.length > 0
        && "true" !== resultOption.getAttribute("aria-disabled")
        && !classList.contains("loading-results")
        && !classList.contains("select2-results__message")
    })
}
function findSelect2ResultOption(answerText) {
  return (0, _choiceMatch.findExactChoice)(
      getSelect2ResultOptions(),
      answerText,
      resultOption => resultOption.textContent
    )
    || null
}
async function waitForSelect2ResultOption(answerText) {
  for (let attempt = 0; attempt < 30; attempt++) {
    let resultOption = findSelect2ResultOption(answerText);
    if (resultOption) return resultOption;
    await (0, _delay.delay)(150)
  }
  return null
}
function typeIntoSelect2Search(searchField, searchText) {
  setNativeValue(searchField, searchText);
  let jQuery = getPageJQuery();
  if ("function" == typeof jQuery) try {
    jQuery(searchField).val(searchText).trigger("input").trigger("keyup");
    return
  } catch {}
  "undefined" != typeof InputEvent
    ? searchField.dispatchEvent(new InputEvent(
      "input",
      { bubbles: true, cancelable: true, inputType: "insertText", data: searchText }
    ))
    : dispatchInputAndChange(searchField),
    dispatchKeyboardEvent(searchField, "keydown"),
    dispatchKeyboardEvent(searchField, "keyup")
}
function dispatchEscapeKey(target) {
  target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Escape", keyCode: 27 }))
}
function blurElement(element) {
  element && (element.blur?.(),
    element.dispatchEvent(new FocusEvent("focusout", { bubbles: true })))
}
function clickAmazonBlankAreaToCloseDropdowns() {
  let activeElement = document.activeElement;
  blurElement(activeElement);
  let blankArea = document.querySelector(".application-content .question-form.active, .question-form.active, .application-content")
    || document.body;
  blankArea
    && (blankArea.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      blankArea.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      blankArea.click())
}
async function closeSelect2Dropdown(select, searchField, selection) {
  let jQuery = getPageJQuery();
  if ("function" == typeof jQuery) try {
    jQuery(select).select2("close")
  } catch {}
  searchField && dispatchEscapeKey(searchField),
    selection && dispatchEscapeKey(selection),
    dispatchEscapeKey(document),
    blurElement(searchField),
    blurElement(selection),
    blurElement(select),
    document.body?.click(),
    await (0, _delay.delay)(50)
}
function getSelect2DisplayedText(select) {
  let select2Container = getSelect2Container(select),
    renderedSelection = select2Container?.querySelector(".select2-selection__rendered");
  return renderedSelection?.getAttribute("title")
    || renderedSelection?.textContent?.trim()
    || select.selectedOptions?.[0]?.textContent?.trim()
    || ""
}
async function fillSelect2Field(select, answerText) {
  let selection = getSelect2Selection(select);
  if (!selection || !isElementEnabled(select) || select.multiple) return false;
  simulateMouseClick(selection), await (0, _delay.delay)(200);
  let searchField = await waitForSelect2SearchField();
  searchField
    && (searchField.focus(),
      searchField.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      typeIntoSelect2Search(searchField, answerText));
  let resultOption = await waitForSelect2ResultOption(answerText);
  if (!resultOption) return await closeSelect2Dropdown(select, searchField, selection),
    false;
  simulateMouseClick(resultOption),
    await (0, _delay.delay)(300),
    dispatchInputAndChange(select),
    await closeSelect2Dropdown(select, searchField, selection);
  let displayedText = getSelect2DisplayedText(select),
    selectedOptions = Array.from(select.options).filter(option => option.selected),
    selectedOption = 1 === selectedOptions.length ? selectedOptions[0] : undefined;
  return !!selectedOption
    && (0, _choiceMatch.isExactChoiceMatch)(selectedOption.textContent, answerText)
    && isElementEnabled(select)
    && !selectedOption.disabled
    && !selectedOption.closest("optgroup")?.disabled
    && !!selectedOption.value
    && selectedOption.selected
    && select.value === selectedOption.value
    && select.checkValidity()
    && "true" !== select.getAttribute("aria-invalid")
    && (0, _choiceMatch.isExactChoiceMatch)(displayedText, answerText)
}
function isValidDateString(dateString) {
  let isoMatch = dateString.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
  if (!isoMatch) return (0, _dayjsDefault.default)(dateString).isValid();
  let year = Number(isoMatch[1]),
    month = Number(isoMatch[2]),
    day = Number(isoMatch[3]),
    utcDate = new Date(0);
  return utcDate.setUTCFullYear(year, month - 1, day),
    utcDate.getUTCFullYear() === year
      && utcDate.getUTCMonth() === month - 1
      && utcDate.getUTCDate() === day
      && (0, _dayjsDefault.default)(dateString).isValid()
}
async function fillInputTextField(rule, answer, countryCodeSource) {
  let input = rule.$input, label = rule.label;
  if (!input) {
    console.error("[fillInputTextField] element is null");
    return
  }
  if (label.includes("Email") && input.value) return;
  let isPhoneField = label.toLowerCase().includes("phone") || label.toLowerCase().includes("mobile");
  if (isPhoneField) {
    if (!isElementEnabled(input) || input.readOnly || "string" != typeof answer || !answer.trim()) return false;
    let selectedFlag = input.previousElementSibling?.querySelector('div[class="iti__selected-flag"]'),
      countryList = input.previousElementSibling?.querySelector("ul"),
      phoneCountrySource = (0, _phoneValue.resolveAmazonPhoneCountrySource)(answer, countryCodeSource);
    if (countryList && selectedFlag) {
      selectedFlag.click(), await (0, _delay.delay)(200);
      let countryOption = (0, _phoneCountryCode.findPhoneCountryOptionElement)(
        phoneCountrySource,
        Array.from(countryList.querySelectorAll("li")),
        { debugLabel: label }
      );
      countryOption && (countryOption.click(), await (0, _delay.delay)(200))
    }
    if (answer = (0, _phoneValue.resolveAmazonPhoneValue)(answer, phoneCountrySource),
      input.focus(),
      !isElementEnabled(input) || input.readOnly) return false;
    input.value = answer;
    let prototype = Object.getPrototypeOf(input),
      valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
    valueDescriptor?.set && valueDescriptor.set.call(input, answer),
      input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, keyCode: 13 })),
      input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, keyCode: 13 })),
      input.blur(),
      await (0, _delay.delay)(100);
    let expectedDigits = answer.replace(/\D/g, "");
    return isElementEnabled(input)
      && !input.readOnly
      && !!expectedDigits
      && input.value.replace(/\D/g, "") === expectedDigits
      && input.checkValidity()
      && "true" !== input.getAttribute("aria-invalid")
  }
  if (!isElementEnabled(input) || input.readOnly || "string" != typeof answer || !answer.trim()) return false;
  let formattedValue = answer;
  if (input.placeholder && input.placeholder.includes("YYYY")) {
    if (label.includes("Today") || answer.toLowerCase().includes("immediately"))
      formattedValue = (0, _dayjsDefault.default)().format(input.placeholder);
    else {
      if (!isValidDateString(answer)) return false;
      formattedValue = (0, _dayjsDefault.default)(answer).format(input.placeholder)
    }
  }
  let probeInput = input.cloneNode();
  if (probeInput.value = formattedValue,
    probeInput.value !== formattedValue || !probeInput.checkValidity()) return false;
  await fillDefaultInputField(input, formattedValue);
  let activeDayCell = (0, _xpath.getFirstOrderedNode)("//td[@class='active day']");
  activeDayCell && activeDayCell.dispatchEvent(new Event("click", { bubbles: true }));
  let focusedMonthCell = (0, _xpath.getFirstOrderedNode)("//td[@class='month focused']");
  return focusedMonthCell && focusedMonthCell.dispatchEvent(new Event("click", { bubbles: true })),
    await (0, _delay.delay)(100),
    isElementEnabled(input) && !input.readOnly && input.value === formattedValue && input.checkValidity()
}
async function fillDefaultInputField(element, value) {
  if (!element) {
    console.error("element is null");
    return
  }
  element.focus(), element.value = value;
  let prototype = Object.getPrototypeOf(element),
    valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set && valueDescriptor.set.call(element, value),
    element.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, keyCode: 13 })),
    element.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, keyCode: 13 })),
    element.blur()
}
function isElementEnabled(element) {
  return element.isConnected && !element.matches(":disabled") && "true" !== element.getAttribute("aria-disabled")
}
async function fillSelectField(rule, answer) {
  let select = rule.$input, answers = normalizeAnswerList(answer);
  if (!select || !answers.length) return false;
  if (isSelect2Select(select)) {
    let isFilled = await fillSelect2Field(select, answers[0]);
    return !!isFilled && undefined
  }
  if (!isElementEnabled(select) || select.multiple) return false;
  let matchedOptions = Array.from(select.options)
    .filter(option => option.value && answers.some(answerText => isMatched(answerText, option.text)));
  if (1 !== matchedOptions.length) return false;
  let matchedOption = matchedOptions[0],
    isOptionSelectable = () => matchedOption.isConnected
      && !matchedOption.disabled
      && !matchedOption.closest("optgroup")?.disabled
      && 1 === Array.from(select.options).filter(candidateOption => candidateOption.value === matchedOption.value).length;
  return !!isOptionSelectable()
    && (select.focus(),
      select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      select.blur(),
      await (0, _delay.delay)(100),
      isElementEnabled(select)
        && isOptionSelectable()
        && matchedOption.selected
        && select.value === matchedOption.value
        && select.checkValidity())
}
function isMatched(answerText, optionText) {
  if (!answerText || !optionText || "string" != typeof answerText || "string" != typeof optionText) return false;
  let normalizedAnswer = answerText.replace(/[^a-zA-Z0-9\s]/g, "")?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim(),
    normalizedOption = optionText.replace(/[^a-zA-Z0-9\s]/g, "")?.replace(/\s*\*\s*/g, "")?.toLowerCase().trim();
  return !!normalizedAnswer && !!normalizedOption && normalizedAnswer === normalizedOption
}
function getCheckboxLabelText(checkbox) {
  let labelText = Array.from(checkbox.labels || [])[0]?.textContent,
    parentText = checkbox.parentElement?.innerText || checkbox.parentElement?.parentElement?.innerText,
    precedingLabelText = labelText || parentText ? "" : _xpath.getFirstOrderedNode("./preceding::label[1]", checkbox)?.innerText;
  return (labelText || parentText || precedingLabelText || "").replace(/\*/g, "").trim()
}
async function fillRadioCheckField(rule, answer) {
  let checkboxes = rule.$checkboxs || [],
    answers = normalizeAnswerList(answer);
  if (!checkboxes.length || !answers.length) return false;
  let matchedCheckboxes = checkboxes.filter(checkbox => answers.some(answerText => (0, _choiceMatch.isExactChoiceMatch)(getCheckboxLabelText(checkbox), answerText)));
  if (1 !== matchedCheckboxes.length) return false;
  let targetCheckbox = matchedCheckboxes[0];
  return !!isElementEnabled(targetCheckbox)
    && ("radio" === targetCheckbox.type
      ? targetCheckbox.checked || targetCheckbox.click()
      : await fillCheckbox(targetCheckbox, true),
      await (0, _delay.delay)(100),
      isElementEnabled(targetCheckbox)
        && targetCheckbox.checked
        && ("radio" !== targetCheckbox.type
          || checkboxes.every(otherCheckbox => otherCheckbox === targetCheckbox || !otherCheckbox.checked)))
}
async function fillCheckbox(checkbox, shouldDispatchClick = true) {
  if (checkbox.checked) return;
  checkbox.focus(),
    checkbox.dispatchEvent(new Event("focus", { bubbles: true, cancelable: false })),
    checkbox.checked = true,
    shouldDispatchClick && checkbox.dispatchEvent(new Event("click", { bubbles: true, cancelable: false })),
    checkbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let checkboxWrapper = (0, _xpath.getFirstOrderedNode)('./ancestor::div[@role="checkbox"]', checkbox);
  checkboxWrapper && checkboxWrapper.dispatchEvent(new Event("click", { bubbles: true, cancelable: false })),
    checkbox.blur(),
    checkbox.dispatchEvent(new Event("blur", { bubbles: true, cancelable: false }))
}
function isElementVisible(element) {
  let view = element.ownerDocument.defaultView;
  if (!view || !element.isConnected || 0 === element.getClientRects().length) return false;
  let current = element;
  for (; current;) {
    if (current.hidden || "true" === current.getAttribute("aria-hidden")) return false;
    let computedStyle = view.getComputedStyle(current);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility || "collapse" === computedStyle.visibility) return false;
    current = current.parentElement || current.getRootNode().host || null
  }
  return true
}
function isResumeUploadComplete(formSection, fileInput, fileName, previousIndicators) {
  return !(!formSection.isConnected || !fileInput.isConnected || fileInput.matches(":disabled"))
    && fileInput.files?.[0]?.name === fileName
    && Array.from(formSection.querySelectorAll(".upload-complete, [class*='success']"))
      .some(indicator => (!previousIndicators.has(indicator)
          || previousIndicators.get(indicator) !== `${indicator.getAttribute("data-filename") || ""}:${indicator.textContent || ""}`)
        && isElementVisible(indicator)
        && (indicator.getAttribute("data-filename") === fileName
          || (indicator.textContent || "").trim() === fileName
          || Array.from(indicator.querySelectorAll("*"))
            .some(descendant => descendant.textContent?.trim() === fileName)))
}
async function uploadResume(resumeUrl, onFieldFound, onFieldFilled) {
  let formTitle = (0, _xpath.getFirstOrderedNode)("//h2[@class='form-title']"),
    formSection = formTitle?.parentElement?.parentElement;
  if (!formTitle || "Upload your resume" !== formTitle.textContent || !formSection?.classList.contains("active")) return false;
  onFieldFound({ label: "Resume/CV", required: false });
  let replaceButton = formSection.querySelector("button.replace-button");
  replaceButton && (replaceButton.click(), await (0, _delay.delay)(1e3));
  let fileInput = formSection.querySelector('input[type="file"][id="resume_file_input"]');
  if (!fileInput || !fileInput.isConnected || fileInput.matches(":disabled")) return false;
  try {
    let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeUrl),
      resumeFile = dataTransfer.files[0];
    if (!resumeFile || !resumeFile.size || !fileInput.isConnected || fileInput.matches(":disabled")) return false;
    let previousIndicators = new Map(Array.from(formSection.querySelectorAll(".upload-complete, [class*='success']"))
      .map(indicator => [indicator,`${indicator.getAttribute("data-filename") || ""}:${indicator.textContent || ""}`]));
    fileInput.files = dataTransfer.files,
      fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
    let isUploaded = await (0, _getTargetOrTimeoutDefault.default)(
      () => isResumeUploadComplete(formSection, fileInput, resumeFile.name, previousIndicators),
      () => false,
      100
    );
    if (!isUploaded
      || (await (0, _delay.delay)(200),
        !isResumeUploadComplete(formSection, fileInput, resumeFile.name, previousIndicators))) return false;
    return onFieldFilled("Resume/CV"), true
  } catch {
    return console.warn("[Amazon][Resume] upload could not be verified"),
      false
  }
}
function submitHandler(_event) {}
