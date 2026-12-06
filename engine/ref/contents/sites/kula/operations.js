var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "getKulaSectionAddButton", () => getKulaSectionAddButton),
  parcelHelpers.export(exports, "getKulaCoverLetterStatus", () => getKulaCoverLetterStatus),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillPhoneField", () => fillPhoneField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillSearchField", () => fillSearchField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("~contents/methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay"),
  _phoneCountryCode = require("./phone-country-code"),
  _experienceLocationMatch = require("./experience-location-match");
function getKulaSectionAddButton(sectionLabel) {
  let xpath = `//button[normalize-space(text())='Add' and ancestor::div[contains(@class, 'chakra-form-control')]//p[normalize-space(text())='${sectionLabel}']]`;
  return document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
}
async function preFillForm() {
  let applicationFormButton = Array.from(document.querySelectorAll("button, a, [role='button']"))
    .find(button => /application form/i.test(button.textContent || ""));
  applicationFormButton && (applicationFormButton.click(), await (0, _delay.delay)(300));
  let applyButton = Array.from(document.querySelectorAll("button, a, [role='button']"))
    .find(button => /apply for this position/i.test(button.textContent || ""));
  applyButton && (applyButton.click(), await (0, _delay.delay)(500));
  let educationSections = document.querySelectorAll('div[data-test-id="education"]');
  if (0 === educationSections.length) {
    let addEducationButton = getKulaSectionAddButton("Education");
    addEducationButton && (addEducationButton.click(), await (0, _delay.delay)(500))
  }
  let experienceSections = document.querySelectorAll('div[data-test-id="experience"]');
  if (0 === experienceSections.length) {
    let addExperienceButton = getKulaSectionAddButton("Experience");
    addExperienceButton && (addExperienceButton.click(), await (0, _delay.delay)(500))
  }
}
function getFileInput(inputId) {
  return document.querySelector(`input[type="file"]#${inputId}`)
}
function getFileFormControl(inputId) {
  return getFileInput(inputId)?.closest(".chakra-form-control, [class*='form-control']")
}
function getUploadedContainer(inputId) {
  let formControl = getFileFormControl(inputId);
  if (!formControl) return null;
  let uploadedLabel = Array.from(formControl.querySelectorAll("div, p, span"))
    .find(node => /^uploaded$/i.test(node.textContent?.trim() || ""));
  if (!uploadedLabel) return null;
  let currentElement = uploadedLabel.parentElement;
  for (; currentElement && currentElement !== formControl;) {
    if (currentElement.querySelector("button")) return currentElement;
    currentElement = currentElement.parentElement
  }
  return uploadedLabel.parentElement
}
function getDeleteTrigger(inputId) {
  let uploadedContainer = getUploadedContainer(inputId);
  if (!uploadedContainer) return null;
  let deleteButton = uploadedContainer.querySelector('[aria-label*="delete" i], [aria-label*="remove" i], button[title*="delete" i], button[title*="remove" i]');
  if (deleteButton) return deleteButton;
  let lastChild = uploadedContainer.lastElementChild;
  return lastChild && lastChild !== uploadedContainer && (lastChild.querySelector("svg") || lastChild.childElementCount > 0)
    ? lastChild
    : null
}
function isFileInputRequired(inputId) {
  let fileInput = getFileInput(inputId);
  if (!fileInput) return false;
  if (fileInput.required || "true" === fileInput.getAttribute("aria-required")) return true;
  let fieldLabel = document.querySelector(`label[for="${inputId}"]`);
  return /[*\uff0a]/.test(fieldLabel?.textContent || "")  // \uff0a = full-width *
}
function isUploadRequired(inputId) {
  return "cover_letter" === inputId || isFileInputRequired(inputId)
}
function getKulaCoverLetterStatus() {
  let coverLetterInput = getFileInput("cover_letter");
  return coverLetterInput ? "required" : ""
}
async function removeUploadedFile(inputId) {
  if (!getUploadedContainer(inputId)) return true;
  let deleteTrigger = getDeleteTrigger(inputId);
  if (!deleteTrigger) return console.warn(`[kula] Failed to find delete trigger for ${inputId}`),
    false;
  deleteTrigger.click();
  let isRemoved = await (0, _observer.waitForCondition)(
    () => !getUploadedContainer(inputId),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  );
  return isRemoved && await (0, _delay.delay)(150), isRemoved
}
async function uploadFileToInput(inputId, fileData, onStart, onSuccess, onFailure, fieldLabel) {
  onStart({
    label: fieldLabel,
    required: isUploadRequired(inputId),
    ..."Cover Letter" === fieldLabel ? { type: "file" } : {}
  });
  let isRemoved = await removeUploadedFile(inputId);
  if (!isRemoved) return onFailure(fieldLabel), false;
  let hasFileInput = await (0, _observer.waitForCondition)(
    () => !!getFileInput(inputId),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  );
  if (!hasFileInput) return onFailure(fieldLabel), false;
  let fileInput = getFileInput(inputId);
  if (!fileInput?.files) return onFailure(fieldLabel), false;
  fileInput.files = fileData.files,
    fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let isUploaded = await (0, _observer.waitForCondition)(
    () => !!getUploadedContainer(inputId),
    { timeout: 4e3, interval: 100, observeTarget: document.body }
  );
  return isUploaded ? (onSuccess(fieldLabel), true) : (onFailure(fieldLabel), false)
}
let MONTH_INDEX_BY_NAME = {
    jan: 0,
    january: 0,
    feb: 1,
    february: 1,
    mar: 2,
    march: 2,
    apr: 3,
    april: 3,
    may: 4,
    jun: 5,
    june: 5,
    jul: 6,
    july: 6,
    aug: 7,
    august: 7,
    sep: 8,
    sept: 8,
    september: 8,
    oct: 9,
    october: 9,
    nov: 10,
    november: 10,
    dec: 11,
    december: 11
  },
  MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function parseMonthYear(text) {
  let dateMatch = text.trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!dateMatch) return null;
  let monthIndex = MONTH_INDEX_BY_NAME[dateMatch[1].toLowerCase()],
    year = Number(dateMatch[2]);
  return null != monthIndex && Number.isFinite(year)
    ? {
      displayValue: `${MONTH_ABBREVIATIONS[monthIndex]} ${year}`,
      monthIndex: monthIndex,
      year: year
    }
    : null
}
function isKulaDateInput(input) {
  return "input" === input.tagName.toLowerCase()
    && (input.classList.contains("kula-date-field-input-trigger")
      || null !== input.closest(".kula-date-field-shell")
      || null !== input.closest(".react-datepicker-wrapper"))
}
function getDatepickerPopper(input) {
  let dateFieldShell = input.closest(".kula-date-field-shell");
  return dateFieldShell?.querySelector(".react-datepicker-popper") || document.querySelector(".react-datepicker-popper")
}
function getDisplayedYear(popper) {
  let headerText = popper.querySelector(".react-datepicker-year-header")?.textContent || "",
    yearMatch = headerText.match(/\b(\d{4})\b/);
  return yearMatch ? Number(yearMatch[1]) : null
}
async function navigateToYear(popper, targetYear) {
  for (let attempt = 0; attempt < 30; attempt++) {
    let currentYear = getDisplayedYear(popper);
    if (!currentYear) return false;
    if (currentYear === targetYear) return true;
    let direction = targetYear < currentYear ? "previous" : "next",
      navigationButton = popper.querySelector(`.react-datepicker__navigation--${direction}`);
    if (!navigationButton) return false;
    navigationButton.click(), await (0, _delay.delay)(120)
  }
  return getDisplayedYear(popper) === targetYear
}
function findMonthOption(popper, parsedDate) {
  let monthOptions = Array.from(popper.querySelectorAll(".react-datepicker__month-text"));
  return monthOptions.find(option => {
      let className = String(option.className),
        ariaLabel = option.getAttribute("aria-label") || "",
        isDisabled = "true" === option.getAttribute("aria-disabled") || className.includes("react-datepicker__month-text--disabled");
      return !isDisabled
        && className.includes(`react-datepicker__month-${parsedDate.monthIndex}`)
        && (!ariaLabel || ariaLabel.includes(String(parsedDate.year)))
    })
    || null
}
async function fillMonthYearDate(input, value) {
  let parsedDate = parseMonthYear(value);
  if (!parsedDate) return false;
  input.focus(), input.click();
  let isPopperOpen = await (0, _observer.waitForCondition)(
    () => !!getDatepickerPopper(input),
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  );
  if (!isPopperOpen) return false;
  let popper = getDatepickerPopper(input);
  if (!popper) return false;
  let isYearReached = await navigateToYear(popper, parsedDate.year);
  if (!isYearReached) return false;
  let monthOption = findMonthOption(popper, parsedDate);
  return !!monthOption
    && (monthOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      monthOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      monthOption.click(),
      await (0, _observer.waitForCondition)(
        () => input.value.trim() === parsedDate.displayValue,
        { timeout: 1500, interval: 100, observeTarget: document.body }
      ))
}
async function fillInputTextField(input, value) {
  if (!input?.isConnected || input.disabled || input.matches(":disabled") || !value?.trim()) return false;
  if (isKulaDateInput(input) && await fillMonthYearDate(input, value)) return input.isConnected && !input.disabled && !!input.value;
  if (input.readOnly) return false;
  input.focus();
  let valuePrototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(valuePrototype, "value")?.set;
  return valueSetter ? valueSetter.call(input, value || "") : input.value = value || "",
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(80),
    input.dispatchEvent(new KeyboardEvent(
      "keydown",
      { key: "Escape", keyCode: 27, code: "Escape", bubbles: true, cancelable: true }
    )),
    await (0, _delay.delay)(50),
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(50),
    input.isConnected && !input.disabled && !input.readOnly && input.value === value && input.checkValidity()
}
async function fillPhoneField(rule, value) {
  let input = rule.$input;
  if (!input || !value) return false;
  let digits = value.replace(/\D/g, "") || value;
  return await fillInputTextField(input, digits)
}
async function fillSelectField(rule, values) {
  let targetValue = values?.[0];
  if (!targetValue) return false;
  let input = rule.$input;
  if (!input) return false;
  if (rule.label === _phoneCountryCode.KULA_PHONE_COUNTRY_CODE_LABEL && "button" === input.tagName.toLowerCase())
    return await (0, _phoneCountryCode.fillKulaPhoneCountryCode)(input, targetValue);
  if ("select" === input.tagName.toLowerCase()) {
    let selectElement = input;
    if (!selectElement.isConnected || selectElement.disabled || selectElement.matches(":disabled")) return false;
    let isOptionEnabled = option => !option.disabled && !option.closest("optgroup[disabled]"),
      matchedSelectOption = (0, _choiceMatch.findExactChoice)(
        Array.from(selectElement.options).filter(isOptionEnabled),
        targetValue,
        option => option.textContent,
        option => option.value
      );
    return !!matchedSelectOption
      && (selectElement.value = matchedSelectOption.value,
        selectElement.dispatchEvent(new Event("change", { bubbles: true })),
        selectElement.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(80),
        selectElement.isConnected
          && !selectElement.matches(":disabled")
          && isOptionEnabled(matchedSelectOption)
          && matchedSelectOption.isConnected
          && selectElement.selectedOptions[0] === matchedSelectOption
          && selectElement.checkValidity())
  }
  let comboboxInput = input,
    isInputEnabled = () => comboboxInput.isConnected
      && !comboboxInput.disabled
      && !comboboxInput.matches(":disabled")
      && "true" !== comboboxInput.getAttribute("aria-disabled");
  if (!isInputEnabled()) return false;
  let selectContainer = comboboxInput.closest('[class*="-container"]');
  if (!selectContainer) return false;
  let isReadOnly = "true" === comboboxInput.getAttribute("aria-readonly") || "none" === comboboxInput.inputMode;
  if (comboboxInput.focus(),
    comboboxInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", keyCode: 40, bubbles: true })),
    await (0, _delay.delay)(350),
    !isInputEnabled())
    return false;
  if (!isReadOnly) {
    let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    valueSetter ? valueSetter.call(comboboxInput, targetValue) : comboboxInput.value = targetValue,
      comboboxInput.dispatchEvent(new Event("input", { bubbles: true })),
      comboboxInput.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(400)
  }
  let controlledIds = (comboboxInput.getAttribute("aria-controls") || comboboxInput.getAttribute("aria-owns") || "").split(/\s+/)
      .filter(Boolean),
    menus = controlledIds.length
      ? controlledIds.map(menuId => document.getElementById(menuId)).filter(menu => !!menu)
      : Array.from(selectContainer.querySelectorAll('[class*="-menu"], [role="listbox"]')),
    outermostMenus = menus.filter(menu => !menus.some(otherMenu => otherMenu !== menu && otherMenu.contains(menu)));
  if (1 !== outermostMenus.length) return false;
  let menuOptions = Array.from(outermostMenus[0].querySelectorAll('[class*="-option"], [role="option"]')),
    matchedOption = (0, _choiceMatch.findExactChoice)(
      menuOptions,
      targetValue,
      menuOption => menuOption.textContent
    ),
    isOptionSelectable = () => matchedOption?.isConnected
      && "true" !== matchedOption.getAttribute("aria-disabled")
      && !matchedOption.matches(":disabled")
      && !matchedOption.closest('[aria-disabled="true"], [inert]');
  if (!isInputEnabled() || !isOptionSelectable()) return false;
  matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    matchedOption.click(),
    await (0, _delay.delay)(100);
  let selectedLabels = Array.from(selectContainer.querySelectorAll('[class*="-singleValue"], [class*="-multiValueLabel"]'))
    .map(valueElement => valueElement.textContent?.trim() || "");
  return isInputEnabled()
    && comboboxInput.checkValidity()
    && "true" !== comboboxInput.getAttribute("aria-invalid")
    && 1 === selectedLabels.length
    && (0, _choiceMatch.isExactChoiceMatch)(selectedLabels[0], targetValue)
}
async function fillExperiencePopoverSearch(input, value) {
  let fieldContainer = input.closest('[data-test-id="industry"], [data-test-id="location"]');
  if (!fieldContainer || !input.isConnected || input.disabled || input.readOnly) return false;
  let valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!valueSetter) return false;
  let committedValue = value,
    setInputValue = nextValue => {
      valueSetter.call(input, nextValue),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true }))
    },
    getVisiblePopover = () => {
      let visiblePopovers = Array.from(fieldContainer.querySelectorAll('section.chakra-popover__content[role="dialog"]'))
        .filter(popover => {
          let style = getComputedStyle(popover);
          return popover.isConnected && "none" !== style.display && "hidden" !== style.visibility && Number(style.opacity || 1) > .1
        });
      return 1 === visiblePopovers.length ? visiblePopovers[0] : null
    },
    clearAndFail = () => (input.isConnected && input.value === committedValue && (setInputValue(""), input.blur()),
      false);
  input.focus(), setInputValue(value);
  try {
    for (let attempt = 0; attempt < 20; attempt++) {
      if (await (0, _delay.delay)(150),
        !input.isConnected || input.value !== value) return false;
      let activePopover = getVisiblePopover();
      if (!activePopover || "true" === input.getAttribute("aria-busy")) continue;
      let candidateOptions = Array.from(activePopover.children)
          .filter(child => child instanceof HTMLElement
            && "DIV" === child.tagName
            && "true" !== child.getAttribute("aria-disabled")
            && !child.matches(":disabled")
            && !/^Add and select\b/i.test(child.textContent?.trim() || "")),
        exactMatches = candidateOptions.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent, value)),
        matchedOptions = exactMatches.length
          ? exactMatches
          : /\.location$/.test(input.name || input.id)
            ? candidateOptions.filter(option => (0,
              _experienceLocationMatch.isEquivalentKulaExperienceLocation)(
              value,
              option.textContent?.trim() || ""
            ))
            : [];
      if (1 !== matchedOptions.length) continue;
      let selectedOption = matchedOptions[0],
        selectedText = selectedOption.textContent?.trim() || "";
      if (getVisiblePopover() !== activePopover
        || !selectedOption.isConnected
        || (selectedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
          selectedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
          selectedOption.click(),
          committedValue = selectedText,
          await (0, _delay.delay)(200),
          getVisiblePopover() || !(0, _choiceMatch.isExactChoiceMatch)(input.value, selectedText))
        || (input.blur(),
          await (0, _delay.delay)(100),
          !input.isConnected
            || !(0, _choiceMatch.isExactChoiceMatch)(input.value, selectedText)
            || "true" === input.getAttribute("aria-invalid")
            || fieldContainer.hasAttribute("data-invalid")
            || fieldContainer.querySelector(".chakra-form__error-message")))
        break;
      return true
    }
    return clearAndFail()
  } catch (error) {
    throw clearAndFail(), error
  }
}
async function fillSearchField(rule, values) {
  let searchValue = values?.[0];
  if (!searchValue) return;
  let input = rule.$input;
  if (!input) return;
  if (input.closest('[data-test-id="experience"]')
    && /^profile\.experience\[\d+\]\.(industry|location)$/.test(input.name || input.id))
    return fillExperiencePopoverSearch(input, searchValue);
  let companyContainer = input.closest('[data-test-id="company"]'),
    isCompanyField = !!companyContainer,
    valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set,
    findDropdown = () => {
      let popovers = Array.from((companyContainer || document).querySelectorAll('.chakra-popover__content, [class*="popover__content"], section[role="dialog"]'));
      for (let popover of popovers) {
        let style = getComputedStyle(popover);
        if ("hidden" !== style.visibility && "none" !== style.display && parseFloat(style.opacity || "1") > .1) return popover
      }
      if (isCompanyField) return null;
      let selectContainer = input.closest('[class*="-container"]');
      return selectContainer?.querySelector('[class*="-menu"]')
        || selectContainer?.querySelector('[role="listbox"]')
        || document.querySelector('[class*="-menu"]:not([style*="display: none"])')
        || document.querySelector('[role="listbox"]:not([style*="display: none"])')
    },
    getDropdownOptions = dropdown => {
      if (isCompanyField)
        return Array.from(dropdown.children)
          .filter(child => {
            let childText = child.textContent?.trim() || "";
            return "div" === child.tagName.toLowerCase()
              && !!child.querySelector("p")
              && !!childText
              && !/^Add and select\b/i.test(childText)
              && "true" !== child.getAttribute("aria-disabled")
          });
      let candidates = Array.from(dropdown.querySelectorAll('div[class*="css-"], p, span, [class*="-option"], [role="option"], li, button'));
      return candidates.filter(candidate => {
        let candidateText = (candidate.textContent || "").trim();
        if (0 === candidateText.length) return false;
        let nestedContainer = candidate.querySelector('div[class*="css-"], section, article');
        return !nestedContainer
      })
    },
    clickOption = async option => {
      option.scrollIntoView({ block: "nearest", behavior: "auto" }),
        await (0, _delay.delay)(50),
        option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(30),
        option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
        option.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(200)
    },
    maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    input.focus(),
      await (0, _delay.delay)(150),
      valueSetter ? valueSetter.call(input, searchValue) : input.value = searchValue,
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true }));
    let activeDropdown = null;
    for (let pollIndex = 0; pollIndex < 15 && (await (0, _delay.delay)(200), !(activeDropdown = findDropdown())); pollIndex++)
      ;
    if (!activeDropdown) continue;
    let dropdownOptions = [];
    for (let optionPollIndex = 0; optionPollIndex < 10; optionPollIndex++) {
      await (0, _delay.delay)(200);
      let currentDropdown = findDropdown();
      if (!currentDropdown) {
        activeDropdown = null;
        break
      }
      if ((dropdownOptions = getDropdownOptions(activeDropdown = currentDropdown)).length > 0) break
    }
    if (!activeDropdown || 0 === dropdownOptions.length) continue;
    let matchedOption = (0, _choiceMatch.findExactChoice)(dropdownOptions, searchValue, option => option.textContent);
    if (matchedOption && findDropdown()) {
      if (await clickOption(matchedOption), !findDropdown()) {
        if (isCompanyField
          && (!(0, _choiceMatch.isExactChoiceMatch)(input.value, matchedOption.textContent)
            || "true" === input.getAttribute("aria-invalid")))
          break;
        if (input.blur(), await (0, _delay.delay)(100), isCompanyField) {
          if (!(0, _choiceMatch.isExactChoiceMatch)(input.value, matchedOption.textContent)
            || "true" === input.getAttribute("aria-invalid")
            || companyContainer?.querySelector(".chakra-form__error-message"))
            break;
          return true
        }
        return
      }
      if (!isCompanyField
        && (input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true })),
          await (0, _delay.delay)(150),
          !findDropdown())) {
        input.blur(), await (0, _delay.delay)(100);
        return
      }
    }
  }
  if (isCompanyField)
    return valueSetter ? valueSetter.call(input, "") : input.value = "",
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.blur(),
      false;
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13, bubbles: true })),
    await (0, _delay.delay)(150),
    input.blur(),
    await (0, _delay.delay)(100)
}
async function fillCheckboxField(rule, values) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length
    || !values?.length
    || values.some(value => !value?.trim())
    || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.matches(":disabled")))
    return false;
  let matchedCheckboxes = values.map(value => (0, _choiceMatch.findExactChoice)(
    checkboxes,
    value,
    checkbox => checkbox.labels?.[0]?.textContent || checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label"),
    checkbox => checkbox.value
  ));
  if (matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox)) return false;
  let checkboxesToCheck = new Set(matchedCheckboxes);
  for (let checkbox of checkboxes)
    checkboxesToCheck.has(checkbox) !== checkbox.checked
      && (checkbox.click(),
        checkbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(60));
  return await (0, _delay.delay)(80),
    checkboxes.every(checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked === checkboxesToCheck.has(checkbox))
}
async function fillRadioGroupField(rule, values) {
  let targetValue = values?.[0]?.toLowerCase().trim();
  if (!targetValue) return false;
  let radios = Array.from((rule.$radioParent || document).querySelectorAll('input[type="radio"]')),
    matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios.filter(radio => radio.isConnected && !radio.matches(":disabled")),
      targetValue,
      radio => radio.labels?.[0]?.textContent || radio.closest("label")?.textContent || radio.getAttribute("aria-label"),
      radio => radio.value
    );
  return !!matchedRadio
    && (matchedRadio.click(),
      matchedRadio.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(60),
      matchedRadio.isConnected && !matchedRadio.matches(":disabled") && matchedRadio.checked)
}
async function uploadResume(resume, onStart, onSuccess, onFailure) {
  await uploadFileToInput(
    "resume",
    await (0, _answer.fetchPdfAsBlob)(resume),
    onStart,
    onSuccess,
    onFailure,
    "Resume/CV"
  )
}
async function uploadCoverLetter(coverLetter, onStart, onSuccess, onFailure) {
  await uploadFileToInput(
    "cover_letter",
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    onStart,
    onSuccess,
    onFailure,
    "Cover Letter"
  )
}
