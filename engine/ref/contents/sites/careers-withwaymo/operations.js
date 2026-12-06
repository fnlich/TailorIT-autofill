var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField2),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(
    exports,
    "removeExtraEducationSections",
    () => removeExtraEducationSections
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection);
var _checkbox = require("~contents/crawler/utils/checkbox"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _rules = require("./rules");
function normalizeAnswerValues(value) {
  if (Array.isArray(value)) return value.map(item => String(item ?? "").trim()).filter(itemText => "" !== itemText);
  let text = String(value ?? "").trim();
  return text ? [text] : []
}
function isBooleanChoiceMatch(choiceText, answers) {
  if (!answers.length) return false;
  let normalizedChoice = choiceText.toLowerCase(),
    firstAnswer = answers[0].toLowerCase();
  return "true" === firstAnswer && "yes" === normalizedChoice || "false" === firstAnswer && "no" === normalizedChoice
}
function isPhoneInput(input, label) {
  if (!(input instanceof HTMLInputElement)) return false;
  let descriptor = [label, input.type, input.id, input.name, input.autocomplete, input.placeholder, input.className].join(" ")
    .toLowerCase();
  return "tel" === input.type || input.classList.contains("iti__tel-input") || /\b(phone|mobile|tel)\b/.test(descriptor)
}
function normalizeCountryCode(country) {
  let normalizedCountry = String(country ?? "").trim().toLowerCase();
  return "ca" === normalizedCountry || normalizedCountry.includes("canada")
    ? "ca"
    : "us" === normalizedCountry || "usa" === normalizedCountry || normalizedCountry.includes("united states") ? "us" : ""
}
function resolveItiCountryCode(phoneAreaCode, country) {
  let compactAreaCode = phoneAreaCode.replace(/\s+/g, "");
  return "+1" === compactAreaCode ? "ca" === normalizeCountryCode(country) ? "ca" : "us" : ""
}
function setNativeInputValue(input, value) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) {
    nativeValueSetter.call(input, value);
    return
  }
  input.value = value
}
function simulateClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
}
async function selectPhoneCountry(phoneInput, phoneAreaCode, country) {
  let countryCode = resolveItiCountryCode(phoneAreaCode, country);
  if (!countryCode) return;
  let itiContainer = phoneInput.closest(".iti");
  if (!(itiContainer instanceof HTMLElement)) return;
  let selectedCountryButton = itiContainer.querySelector("button.iti__selected-country");
  if (!selectedCountryButton) return;
  selectedCountryButton.focus(),
    await (0, _delay.delay)(50),
    simulateClick(selectedCountryButton),
    await (0, _delay.delay)(300);
  let countryItem = itiContainer.querySelector(`li.iti__country[data-country-code="${countryCode}"]`);
  countryItem
    && (countryItem.scrollIntoView({ block: "center" }),
      await (0, _delay.delay)(100),
      simulateClick(countryItem),
      await (0, _delay.delay)(200))
}
async function fillPhoneInput(phoneInput, phoneNumber, phoneAreaCode, country) {
  return !!(isInputEditable(phoneInput) && "string" == typeof phoneNumber && phoneNumber.trim())
    && (phoneInput.focus(),
      await (0, _delay.delay)(100),
      !!isInputEditable(phoneInput)
        && (setNativeInputValue(phoneInput, ""),
          (0, _dom.triggerEvents)(phoneInput, ["input"]),
          await (0, _delay.delay)(100),
          !!isInputEditable(phoneInput)
            && (setNativeInputValue(phoneInput, phoneNumber),
              (0, _dom.triggerEvents)(phoneInput, ["input"]),
              await (0, _delay.delay)(200),
              phoneAreaCode && await selectPhoneCountry(phoneInput, phoneAreaCode, country),
              phoneInput.blur(),
              await (0, _delay.delay)(100),
              isInputEditable(phoneInput)
                && phoneInput.value === phoneNumber
                && phoneInput.checkValidity()
                && "true" !== phoneInput.getAttribute("aria-invalid"))))
}
function isInputEditable(input) {
  return input.isConnected
    && !input.readOnly
    && !input.matches(":disabled")
    && !input.closest('[aria-disabled="true"], [inert]')
}
async function fillInputTextField2(input, value, phoneAreaCode, country, label) {
  if (!input || !isInputEditable(input) || "string" != typeof value || !value.trim()) return false;
  if (isPhoneInput(input, label)) return await fillPhoneInput(input, value, phoneAreaCode, country);
  let fillResult = await (0, _dom.fillInputTextField)(input, value);
  return false !== fillResult
    && (await (0, _delay.delay)(100),
      isInputEditable(input)
        && input.value === value
        && input.checkValidity()
        && "true" !== input.getAttribute("aria-invalid"))
}
function getSelectizeControl(select) {
  if (!select.classList.contains("selectized")) return null;
  let nextSibling = select.nextElementSibling;
  if (nextSibling instanceof HTMLElement && nextSibling.classList.contains("selectize-control")) return nextSibling;
  let parent = select.parentElement,
    selectizeControl = parent?.querySelector(":scope > .selectize-control");
  return selectizeControl ?? null
}
function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim().toLowerCase()
}
function getSelectizeInstance(select, selectizeControl) {
  let selectInstance = select.selectize;
  if (selectInstance) return selectInstance;
  let controlInstance = selectizeControl.selectize;
  return controlInstance || null
}
function findUniqueMatchingOption(optionElements, answers) {
  let selectableOptions = optionElements.filter(optionElement => {
    if (optionElement.classList.contains("create") || optionElement.classList.contains("optgroup-header")) return false;
    let dataValue = optionElement.getAttribute("data-value");
    return null != dataValue && "" !== dataValue
  });
  if (!selectableOptions.length) return null;
  let normalizedAnswers = answers.map(answer => normalizeText(answer)).filter(Boolean),
    matchedOptions = selectableOptions.filter(candidate => normalizedAnswers.includes(normalizeText(candidate.textContent || "")));
  return 1 === matchedOptions.length ? matchedOptions[0] : null
}
async function waitForSelectizeOptions(select, selectizeControl, timeoutMs, intervalMs) {
  let deadline = Date.now() + timeoutMs;
  for (; Date.now() < deadline;) {
    let dropdownContentSelector = ".selectize-dropdown .selectize-dropdown-content",
      dropdownContent = selectizeControl.querySelector(dropdownContentSelector)
        || selectizeControl.parentElement?.querySelector(dropdownContentSelector)
        || select.parentElement?.querySelector(dropdownContentSelector)
        || Array.from(document.querySelectorAll(dropdownContentSelector))
          .find(candidateDropdown => null !== candidateDropdown.offsetParent)
        || null;
    if (dropdownContent) {
      let optionElements = Array.from(dropdownContent.querySelectorAll(".option[data-selectable][data-value]"))
        .filter(optionElement => {
          if (optionElement.classList.contains("optgroup-header")) return false;
          let dataValue = optionElement.getAttribute("data-value");
          return null != dataValue && "" !== dataValue
        });
      if (optionElements.length > 0) return optionElements
    }
    await (0, _delay.delay)(intervalMs)
  }
  return null
}
async function fillSelectizeField(select, selectizeControl, answers) {
  let searchInput = selectizeControl.querySelector(".selectize-input input"),
    isSelectUsable = () => select.isConnected
      && !select.matches(":disabled")
      && !select.multiple
      && searchInput?.isConnected
      && !searchInput.matches(":disabled");
  if (!searchInput || !isSelectUsable()) return false;
  for (let answer of answers) {
    let searchText = answer.trim();
    if (!searchText) continue;
    searchInput.focus(),
      searchInput.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(50),
      setNativeInputValue(searchInput, ""),
      searchInput.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(30),
      setNativeInputValue(searchInput, searchText),
      searchInput.dispatchEvent(new Event("input", { bubbles: true })),
      searchInput.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key: searchText.slice(-1) || "a" }));
    let optionElements = await waitForSelectizeOptions(select, selectizeControl, 3e3, 100);
    if (!optionElements || 0 === optionElements.length) continue;
    let matchedOption = findUniqueMatchingOption(optionElements, [answer]);
    if (!matchedOption || "true" === matchedOption.getAttribute("aria-disabled") || matchedOption.matches(":disabled")) continue;
    let optionValue = matchedOption.getAttribute("data-value")?.trim() || "",
      isOptionUsable = () => matchedOption.isConnected
        && "true" !== matchedOption.getAttribute("aria-disabled")
        && !matchedOption.matches(":disabled")
        && !matchedOption.closest('[aria-disabled="true"], [inert]');
    if (!optionValue || !isSelectUsable() || !isOptionUsable()) return false;
    let selectize = getSelectizeInstance(select, selectizeControl);
    if (selectize && optionValue) {
      if (!isSelectUsable() || !isOptionUsable()) return false;
      "function" == typeof selectize.setValue
        ? selectize.setValue(optionValue)
        : "function" == typeof selectize.addItem && selectize.addItem(optionValue);
      for (let setValueAttempt = 0; setValueAttempt < 10; setValueAttempt++) {
        if (await (0, _delay.delay)(100),
          isSelectUsable() && select.value === optionValue && 1 === select.selectedOptions.length && select.checkValidity())
          return selectize.close?.(), searchInput.blur(), true;
        await (0, _delay.delay)(100)
      }
    }
    if (!isSelectUsable() || !isOptionUsable()) return false;
    matchedOption.scrollIntoView({ block: "center" }),
      matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 })),
      matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0 })),
      matchedOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })),
      await (0, _delay.delay)(100);
    for (let clickAttempt = 0; clickAttempt < 10; clickAttempt++) {
      if (isSelectUsable() && select.value === optionValue && 1 === select.selectedOptions.length && select.checkValidity()) return searchInput.blur(), true;
      await (0, _delay.delay)(100)
    }
  }
  return searchInput.blur(), false
}
async function fillSelectField(rule, value) {
  let answers = normalizeAnswerValues(value), select = rule.$input;
  if (!(select instanceof HTMLSelectElement) || 0 === answers.length) return false;
  let selectizeControl = getSelectizeControl(select);
  if (selectizeControl) return await fillSelectizeField(select, selectizeControl, answers);
  let uniqueAnswers = [...new Set(answers)],
    isSelectUsable = () => select.isConnected && !select.matches(":disabled") && !select.multiple;
  if (1 !== uniqueAnswers.length || !isSelectUsable()) return false;
  let matchedOptions = Array.from(select.options)
    .filter(option => (0, _answer.isMatched)((option.textContent || option.value || "").trim(), uniqueAnswers[0])
      || (0, _answer.isMatched)(option.value, uniqueAnswers[0]));
  if (1 !== matchedOptions.length) return false;
  let targetOption = matchedOptions[0],
    isOptionUsable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionUsable()
    && (select.selectedIndex = Array.from(select.options).indexOf(targetOption),
      (0, _dom.triggerEvents)(select, ["focus", "input", "change", "blur"]),
      await (0, _delay.delay)(100),
      isSelectUsable() && isOptionUsable() && select.selectedOptions[0] === targetOption && select.checkValidity())
}
async function fillCheckboxField(rule, value) {
  let answers = normalizeAnswerValues(value);
  if (!answers.length) return false;
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length) return false;
  let formContainer = (0, _rules.getFormContainer)(),
    targetCheckboxes = new Set;
  for (let answer of answers) {
    let matchedCheckboxes = checkboxes.filter(checkbox => {
      let choiceText = (0, _answer2.getChoiceText)(checkbox, formContainer ?? document);
      return (0, _answer.isMatched)(choiceText, answer) || isBooleanChoiceMatch(choiceText, [answer])
    });
    if (1 !== matchedCheckboxes.length) return false;
    targetCheckboxes.add(matchedCheckboxes[0])
  }
  let isCheckboxUsable = checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && "true" !== checkbox.getAttribute("aria-disabled");
  if (checkboxes.some(checkbox => !checkbox.isConnected
    || (checkbox.checked !== targetCheckboxes.has(checkbox) || targetCheckboxes.has(checkbox))
      && !isCheckboxUsable(checkbox))) return false;
  for (let checkbox of checkboxes)
    if (checkbox.checked !== targetCheckboxes.has(checkbox)) {
      if (!isCheckboxUsable(checkbox)) return false;
      checkbox.click(), await (0, _delay.delay)(100)
    }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => checkbox.isConnected
      && (!targetCheckboxes.has(checkbox) || isCheckboxUsable(checkbox))
      && checkbox.checked === targetCheckboxes.has(checkbox)
      && checkbox.checkValidity())
}
async function fillRadioGroupFiled(rule, value) {
  let answers = [...new Set(normalizeAnswerValues(value))];
  if (1 !== answers.length || !rule.$radioParent) return false;
  let radioParent = rule.$radioParent,
    radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    formContainer = (0, _rules.getFormContainer)(),
    matchedRadios = radios.filter(radio => {
      let choiceText = (0, _answer2.getChoiceText)(radio, formContainer ?? document);
      return (0, _answer.isMatched)(choiceText, answers[0]) || isBooleanChoiceMatch(choiceText, answers)
    });
  if (1 !== matchedRadios.length) return false;
  let targetRadio = matchedRadios[0],
    originalForm = targetRadio.form,
    originalName = targetRadio.name,
    isRadioUsable = () => targetRadio.isConnected
      && !targetRadio.matches(":disabled")
      && "true" !== targetRadio.getAttribute("aria-disabled")
      && !targetRadio.closest("[inert]")
      && radioParent.contains(targetRadio)
      && targetRadio.form === originalForm
      && targetRadio.name === originalName;
  return !!isRadioUsable()
    && (await (0, _checkbox.fillCheckbox)(targetRadio, true),
      await (0, _delay.delay)(100),
      isRadioUsable()
        && targetRadio.checked
        && targetRadio.checkValidity()
        && "true" !== targetRadio.getAttribute("aria-invalid")
        && 1 === radios.filter(radio => radio.checked).length)
}
async function removeResume() {
  let formContainer = (0, _rules.getFormContainer)(),
    fileInput = formContainer?.querySelector('input[type="file"]') ?? null;
  return !!fileInput && (fileInput.value = "",
    (0, _dom.triggerEvents)(fileInput, ["input", "change", "blur"]),
    true)
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let formContainer = (0, _rules.getFormContainer)(),
    resumeInput = formContainer?.querySelector('input[type="file"]') ?? null;
  if (!resumeInput) return false;
  try {
    let resumeBlob = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
    return await (0, _dom.uploadFiles)(
      resumeInput,
      resumeBlob,
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      true
    ),
      await (0, _delay.delay)(300),
      true
  } catch (error) {
    return false
  }
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterInput = (0, _rules.getCoverLetterInput)();
  if (!coverLetterInput) return false;
  try {
    let coverLetterBlob = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter);
    return await (0, _dom.uploadFiles)(
      coverLetterInput,
      coverLetterBlob,
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Cover Letter"
    ),
      await (0, _delay.delay)(300),
      true
  } catch (error) {
    return false
  }
}
async function removeExtraEducationSections() {
  let formContainer = (0, _rules.getFormContainer)(),
    educationSection = formContainer?.querySelector(".education-section");
  if (!(educationSection instanceof HTMLElement)) return;
  let remainingAttempts = 20;
  for (; remainingAttempts-- > 0;) {
    let removeButton = educationSection.querySelector('button.education-question-remove-education[data-action="call-to-action--greenhouse--education#removeEducation"]');
    if (!removeButton) break;
    removeButton.click(), await (0, _delay.delay)(200)
  }
}
async function preFillForm() {
  let formContainer = (0, _rules.getFormContainer)();
  if (!formContainer) {
    let applyLink = document.querySelector('a.button.button4[href="#apply"]');
    if (!applyLink) return;
    applyLink.click();
    for (let attempt = 0; attempt < 30 && (await (0, _delay.delay)(100),
      !(formContainer = (0, _rules.getFormContainer)())); attempt++)
      ;
  }
  formContainer
    && (formContainer.scrollIntoView({ behavior: "smooth", block: "start" }),
      await removeExtraEducationSections())
}
async function addEducationSection(sectionCount) {
  if (sectionCount <= 0) return;
  let formContainer = (0, _rules.getFormContainer)(),
    educationContainer = formContainer?.querySelector(".greenhouse-education");
  if (!(educationContainer instanceof HTMLElement)) return;
  let getGroupCount = () => educationContainer.querySelectorAll(".education-question-group").length,
    missingCount = sectionCount - getGroupCount();
  if (missingCount <= 0) return;
  let addButton = educationContainer.querySelector('button[data-action*="call-to-action--greenhouse--education#addEducation"]');
  if (addButton) for (let i = 0; i < missingCount; i++) addButton.click(), await (0, _delay.delay)(300)
}
async function addEmploymentSection(_sectionCount) {}
