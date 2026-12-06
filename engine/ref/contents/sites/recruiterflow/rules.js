var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "RECRUITERFLOW_PHONE_COUNTRY_CODE_LABEL",
    () => RECRUITERFLOW_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "RECRUITERFLOW_PHONE_WITH_COUNTRY_CODE_DESCRIPTION",
    () => RECRUITERFLOW_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getRecruiterflowPhoneRules", () => getRecruiterflowPhoneRules),
  parcelHelpers.export(exports, "getFieldLabel", () => getFieldLabel),
  parcelHelpers.export(exports, "isFieldRequired", () => isFieldRequired),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "readRecruiterflowPhoneCountryCode",
    () => readRecruiterflowPhoneCountryCode
  );
var _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _delay = require("~utils/delay");
let RECRUITERFLOW_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  RECRUITERFLOW_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = _phoneCountryCode.LOCAL_PHONE_DESCRIPTION;
async function getRules(isRetry = false) {
  let rules = [];
  await waitForFormContainer(), await expandCollapsedSections();
  let formContainer = document.querySelector(".apply-to-job-form-inputs-container");
  if (formContainer) {
    let excludedSelectors = [".experience-inputs-container", ".education-inputs-container"];
    rules.push(...await extractFieldRules(formContainer, excludedSelectors))
  }
  return 0 !== rules.length || isRetry ? rules : (await (0, _delay.delay)(1500), await getRules(true))
}
async function extractFieldRules(container, excludeSelectors = []) {
  let rules = [],
    processedElements = new Set,
    isExcluded = element => excludeSelectors.some(selector => element.closest(selector)),
    reactSelectInputs = container.querySelectorAll('input[id*="react-select"][role="combobox"]');
  for (let selectInputNode of Array.from(reactSelectInputs)) {
    let selectInput = selectInputNode;
    if (processedElements.has(selectInput) || isExcluded(selectInput)) continue;
    let fieldLabel = getFieldLabel(selectInput);
    if (!fieldLabel) continue;
    let multiSelectWrapper = selectInput.closest(".multi-select-input-wrapper"),
      singleSelectWrapper = selectInput.closest(".single-select-input-wrapper"),
      selectWrapper = multiSelectWrapper || singleSelectWrapper;
    if (selectWrapper) {
      let labelElement = selectWrapper.querySelector(".form-label"),
        selectLabel = labelElement ? cleanLabelText(labelElement.textContent || "") : fieldLabel,
        selectType = multiSelectWrapper ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT,
        wrapperInput = selectWrapper.querySelector("input");
      wrapperInput.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
        await (0, _delay.delay)(300);
      let listbox = document.querySelector('div[role="listbox"][id*="-listbox"]'),
        options = [];
      if (listbox) {
        let optionElements = listbox.querySelectorAll('div[role="option"]');
        options = Array
          .from(optionElements)
          .map(optionElement => {
            let optionText = optionElement.querySelector(".custom-single-select-option, .custom-multi-select-option")?.textContent;
            return (optionText || optionElement.textContent || "").trim()
          })
          .filter(option => "" !== option),
          wrapperInput.dispatchEvent(new MouseEvent("click", { bubbles: true })),
          await (0, _delay.delay)(100)
      }
      rules.push({
        type: selectType,
        label: selectLabel,
        $input: selectInput,
        $label: labelElement || selectInput,
        required: isFieldRequired(selectInput),
        options: options
      })
    } else
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: fieldLabel,
        $input: selectInput,
        $label: selectInput.closest(".common-input-wrapper") || selectInput,
        required: isFieldRequired(selectInput)
      });
    processedElements.add(selectInput)
  }
  let textInputs = container.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"])');
  textInputs.forEach(inputNode => {
    let input = inputNode;
    if (processedElements.has(input) || isExcluded(input) || input.id.includes("react-select")) return;
    let inputLabel = getFieldLabel(input);
    if (!inputLabel) return;
    let fieldType = getFieldType(input),
      rule = {
        type: fieldType,
        label: inputLabel,
        $input: input,
        $label: input.closest(".common-input-wrapper") || input,
        required: isFieldRequired(input),
        ...fieldType === _enums.FIELD_TYPE.DATE ? { description: "MM/DD/YYYY" } : {}
      };
    rules.push(...getRecruiterflowPhoneRules(rule)),
      processedElements.add(input)
  });
  let textareas = container.querySelectorAll("textarea");
  textareas.forEach(textareaNode => {
    let textarea = textareaNode;
    if (processedElements.has(textarea) || isExcluded(textarea)) return;
    let textareaLabel = getFieldLabel(textarea);
    textareaLabel
      && (rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: textareaLabel,
        $input: textarea,
        $label: textarea.closest(".common-input-wrapper") || textarea,
        required: isFieldRequired(textarea)
      }),
        processedElements.add(textarea))
  });
  let checkboxes = container.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(checkboxNode => {
    let checkbox = checkboxNode;
    if (processedElements.has(checkbox) || isExcluded(checkbox) || checkbox.closest(".multi-select-input-wrapper")) return;
    let checkboxLabel = getFieldLabel(checkbox);
    checkboxLabel
      && (rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: checkboxLabel,
        $checkboxs: [checkbox],
        $label: checkbox.parentElement,
        required: isFieldRequired(checkbox),
        options: [checkboxLabel]
      }),
        processedElements.add(checkbox))
  });
  let yesNoGroups = container.querySelectorAll(".yes-no-inputs");
  return yesNoGroups.forEach(groupNode => {
    let yesNoGroup = groupNode;
    if (isExcluded(yesNoGroup)) return;
    let buttons = yesNoGroup.querySelectorAll("button");
    if (0 === buttons.length || processedElements.has(buttons[0])) return;
    let yesNoWrapper = yesNoGroup.closest(".yes-no-input-wrapper");
    if (!yesNoWrapper) return;
    let labelElement = yesNoWrapper.querySelector(".form-label"),
      questionLabel = labelElement ? cleanLabelText(labelElement.textContent || "") : "";
    if (!questionLabel) return;
    let yesButton = yesNoGroup.querySelector(".yes-input"),
      noButton = yesNoGroup.querySelector(".no-input");
    yesButton
      && noButton
      && (rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: questionLabel,
        $checkboxs: [yesButton, noButton],
        $label: labelElement,
        required: isFieldRequired(yesNoWrapper),
        options: ["Yes", "No"]
      }),
        buttons.forEach(button => processedElements.add(button)))
  }),
    rules
}
function getRecruiterflowPhoneRules(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return [rule];
  let phoneInput = rule.$input,
    isPhoneField = rule.label.toLowerCase().includes("phone")
      || phoneInput?.type === "tel"
      || phoneInput?.name?.toLowerCase().includes("phone");
  if (!phoneInput || !isPhoneField) return [rule];
  let itiContainer = phoneInput.closest(".iti"),
    selectedCountryButton = itiContainer?.querySelector("button.iti__selected-country");
  if (!itiContainer || !selectedCountryButton) return [rule];
  let countryOptions = Array
    .from(itiContainer.querySelectorAll("li.iti__country[data-country-code]"))
    .map(countryItem => {
      let countryName = countryItem.querySelector(".iti__country-name")?.textContent?.trim() || "",
        dialCode = (countryItem.getAttribute("data-dial-code") || countryItem.querySelector(".iti__dial-code")?.textContent || "").replace(
          /\D/g,
          ""
        );
      return [countryName, dialCode ? `+${dialCode}` : ""].filter(Boolean).join(" ")
    })
    .filter(Boolean)
    .filter((countryOption, index, allOptions) => allOptions.indexOf(countryOption) === index);
  return 0 === countryOptions.length
    ? [rule]
    : [
      { ...rule, description: RECRUITERFLOW_PHONE_WITH_COUNTRY_CODE_DESCRIPTION },
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: RECRUITERFLOW_PHONE_COUNTRY_CODE_LABEL,
        required: rule.required,
        options: countryOptions,
        $input: phoneInput,
        $label: rule.$label
      }
    ]
}
function getFieldLabel(element) {
  if (element.closest(".additional-info-inputs-container")) {
    let additionalInfoWrapper = element.closest(".text-area-input-wrapper, .text-input-wrapper, .multi-select-input-wrapper");
    if (additionalInfoWrapper) {
      if (additionalInfoWrapper.classList.contains("currency-range-select-number-input-wrapper")
        && "input" === element.tagName.toLowerCase()) {
        let rangePlaceholder = element.getAttribute("placeholder");
        if (rangePlaceholder && ("min" === rangePlaceholder.toLowerCase() || "max" === rangePlaceholder.toLowerCase())) return`${rangePlaceholder} Compensation`
      }
      let additionalInfoLabel = additionalInfoWrapper.querySelector(".form-label");
      if (additionalInfoLabel) return cleanLabelText(additionalInfoLabel.textContent || "")
    }
  }
  if ("textarea" === element.tagName.toLowerCase()) {
    let textareaWrapper = element.closest(".text-area-input-wrapper");
    if (textareaWrapper) {
      let textareaLabel = textareaWrapper.querySelector(".form-label");
      if (textareaLabel) return cleanLabelText(textareaLabel.textContent || "")
    }
  }
  let reactSelectLabel = getReactSelectPlaceholderLabel(element);
  if (reactSelectLabel) return reactSelectLabel;
  let placeholder = element.getAttribute("placeholder");
  if (placeholder
    && !placeholder.toLowerCase().includes("select")
    && !placeholder.toLowerCase().includes("enter")
    && !placeholder.toLowerCase().includes("click"))
    return cleanLabelText(placeholder);
  let selectWrapper = element.closest(".single-select-input-wrapper, .multi-select-input-wrapper, .currency-range-select-number-input-wrapper");
  if (selectWrapper) {
    if (selectWrapper.classList.contains("currency-range-select-number-input-wrapper")
      && "input" === element.tagName.toLowerCase()) {
      let rangeInputPlaceholder = element.getAttribute("placeholder");
      if (rangeInputPlaceholder
        && ("min" === rangeInputPlaceholder.toLowerCase() || "max" === rangeInputPlaceholder.toLowerCase())) return`${rangeInputPlaceholder} Compensation`
    }
    let selectLabel = selectWrapper.querySelector(".form-label");
    if (selectLabel) return cleanLabelText(selectLabel.textContent || "")
  }
  let inputWrapper = element.closest(".common-input-wrapper, .full-name-input-wrapper, .email-input-wrapper, .phone-number-input-wrapper, .location-input-wrapper, .text-input-wrapper, .text-area-input-wrapper, .yes-no-input-wrapper");
  if (inputWrapper) {
    let wrapperLabel = inputWrapper.querySelector(".form-label");
    if (!wrapperLabel && inputWrapper.parentElement) {
      let outerWrapper = inputWrapper.parentElement.closest(".full-name-input-wrapper, .email-input-wrapper, .phone-number-input-wrapper, .location-input-wrapper, .yes-no-input-wrapper");
      outerWrapper && (wrapperLabel = outerWrapper.querySelector(".form-label"))
    }
    if (wrapperLabel) return cleanLabelText(wrapperLabel.textContent || "")
  }
  if ("checkbox" === element.type) {
    let checkboxLabel = element.parentElement?.querySelector("label");
    if (checkboxLabel) return cleanLabelText(checkboxLabel.textContent || "")
  }
  let nameAttribute = element.getAttribute("name");
  if (nameAttribute) {
    let nameParts = nameAttribute.split("."),
      lastNamePart = nameParts[nameParts.length - 1];
    return lastNamePart.replace(/_/g, " ").replace(/-/g, " ").replace(
      /\b\w/g,
      letter => letter.toUpperCase()
    )
  }
  return ""
}
function getReactSelectPlaceholderLabel(input) {
  if ("input" !== input.tagName.toLowerCase() || !input.id?.includes("react-select")) return "";
  let describedBy = input.getAttribute("aria-describedby") || "",
    placeholderId = describedBy.split(/\s+/).find(describedById => describedById.includes("placeholder"));
  if (!placeholderId) return "";
  let placeholderElement = input.ownerDocument?.getElementById(placeholderId),
    placeholderText = cleanLabelText(placeholderElement?.textContent || "");
  return !placeholderText
    || placeholderText.toLowerCase().includes("select")
    || placeholderText.toLowerCase().includes("enter")
    || placeholderText.toLowerCase().includes("click")
    ? ""
    : placeholderText
}
function getFieldType(element) {
  let tagName = element.tagName.toLowerCase(),
    inputType = element.type,
    classList = element.classList;
  return classList.contains("react-datepicker-ignore-onclickoutside")
    || element.closest(".react-datepicker-wrapper")
    || placeholderIncludes(element, "Date")
    ? _enums.FIELD_TYPE.DATE
    : "textarea" === tagName
      ? _enums.FIELD_TYPE.TEXT
      : "checkbox" === inputType ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT
}
function isFieldRequired(element) {
  if (element.hasAttribute("required") || "true" === element.getAttribute("aria-required")) return true;
  let fieldWrapper = element.closest(".full-name-input-wrapper, .email-input-wrapper, .phone-number-input-wrapper, .location-input-wrapper, .text-input-wrapper, .text-area-input-wrapper, .single-select-input-wrapper, .multi-select-input-wrapper, .yes-no-input-wrapper, .currency-range-input-wrapper, .currency-range-select-number-input-wrapper"),
    formLabel = fieldWrapper?.querySelector(".form-label");
  if (formLabel) return !!formLabel.querySelector(".required");
  let ancestor = element.parentElement;
  for (; ancestor
    && !ancestor.matches(".additional-info-inputs-container, .basic-info-inputs-container, .apply-to-job-form-inputs-container");) {
    let siblingLabel = Array.from(ancestor.children).find(child => child.matches(".form-label"));
    if (siblingLabel) return !!siblingLabel.querySelector(".required");
    ancestor = ancestor.parentElement
  }
  return false
}
async function getExpRules() {
  let expRules = [],
    experienceWrappers = document.querySelectorAll(".experience-input-wrapper");
  for (let wrapperNode of Array.from(experienceWrappers)) {
    let experienceWrapper = wrapperNode,
      childRules = await extractFieldRules(experienceWrapper);
    childRules.length > 0
      && expRules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "Employment",
        required: true,
        children: childRules,
        options: childRules.map(childRule => ({
          type: childRule.type,
          label: childRule.label,
          ...childRule.options ? { options: childRule.options } : {}
        }))
      })
  }
  return expRules
}
async function getEduRules() {
  let eduRules = [],
    educationWrappers = document.querySelectorAll(".education-input-wrapper");
  for (let wrapperNode of Array.from(educationWrappers)) {
    let educationWrapper = wrapperNode,
      childRules = await extractFieldRules(educationWrapper);
    childRules.length > 0
      && eduRules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: childRules,
        options: childRules.map(childRule => ({
          type: childRule.type,
          label: childRule.label,
          ...childRule.options ? { options: childRule.options } : {}
        }))
      })
  }
  return eduRules
}
function cleanLabelText(text) {
  return text.replace(/\*/g, "").replace(/\(optional\)/gi, "").replace(/\(required\)/gi, "").trim()
}
function placeholderIncludes(element, searchText) {
  let placeholder = element.getAttribute("placeholder");
  return !!placeholder && placeholder.includes(searchText)
}
async function waitForFormContainer() {
  let timeoutMs = 5e3, startTime = Date.now();
  for (; Date.now() - startTime < timeoutMs;) {
    if (document.querySelector(".apply-to-job-form-inputs-container")) {
      await (0, _delay.delay)(500);
      return
    }
    await (0, _delay.delay)(100)
  }
}
async function expandCollapsedSections() {
  let sectionHeaders = document.querySelectorAll(".input-section-container");
  for (let sectionHeader of Array.from(sectionHeaders)) {
    let sectionContent = sectionHeader.nextElementSibling;
    sectionContent && "none" === sectionContent.style.display && (sectionHeader.click(), await (0, _delay.delay)(200))
  }
}
function getSubmitButtonText() {
  let submitButton = document.querySelector("button#submit-application-button, button.submit-application-button");
  return submitButton && submitButton.textContent?.trim() || ""
}
let EXPERIENCE_WRAPPER_SELECTOR = ".experience-input-wrapper",
  EDUCATION_WRAPPER_SELECTOR = ".education-input-wrapper",
  REPEATABLE_SECTION_SELECTOR = `${EXPERIENCE_WRAPPER_SELECTOR}, ${EDUCATION_WRAPPER_SELECTOR}`;
function getFieldValue(field) {
  if ("select" === field.tagName.toLowerCase())
    return Array.from(field.selectedOptions).map(option => option.textContent?.trim() || option.value).join(", ");
  let inputType = (field.type || "text").toLowerCase();
  return "checkbox" === inputType || "radio" === inputType ? field.checked ? "Yes" : "No" : field.value || ""
}
function getSectionSnapshots(selector) {
  return Array
    .from(document.querySelectorAll(selector))
    .map(section => {
      let sectionSnapshot = {};
      return section.querySelectorAll("input, textarea, select")
        .forEach(fieldNode => {
          let field = fieldNode,
            inputType = (field.type || "text").toLowerCase();
          if ("hidden" === inputType || "file" === inputType) return;
          let fieldLabel = getFieldLabel(field);
          if (!fieldLabel) return;
          let fieldValue = getFieldValue(field);
          fieldValue && (sectionSnapshot[fieldLabel] = fieldValue)
        }),
        sectionSnapshot
    })
    .filter(snapshot => Object.keys(snapshot).length > 0)
}
function getAdditionalFormSnapshotData() {
  return {
    education: getSectionSnapshots(EDUCATION_WRAPPER_SELECTOR),
    employment: getSectionSnapshots(EXPERIENCE_WRAPPER_SELECTOR)
  }
}
function getUniqueSnapshotKey(snapshot, label, element) {
  if (undefined === snapshot[label]) return label;
  let identifier = element.name || element.id;
  return identifier ? `${label} (${identifier})` : label
}
function getFormSnapshot() {
  let snapshot = {},
    fields = document.querySelectorAll("input, textarea, select");
  fields.forEach(fieldNode => {
    let field = fieldNode;
    if (field.closest?.(REPEATABLE_SECTION_SELECTOR)) return;
    let fieldValue = getFieldValue(field);
    if (!field.name || !fieldValue) return;
    let fieldLabel = getFieldLabel(field) || field.name;
    snapshot[getUniqueSnapshotKey(snapshot, fieldLabel, field)] = fieldValue
  });
  let phoneInput = document.querySelector('input#user-phone, input[name="personal_info.phone"]');
  phoneInput?.value && (snapshot.Phone = phoneInput.value);
  let phoneCountryCode = phoneInput ? readRecruiterflowPhoneCountryCode(phoneInput) : "";
  return phoneCountryCode && (snapshot[RECRUITERFLOW_PHONE_COUNTRY_CODE_LABEL] = phoneCountryCode),
    snapshot
}
function readRecruiterflowPhoneCountryCode(phoneInput) {
  let itiContainer = phoneInput.closest(".iti");
  if (!itiContainer) return "";
  let activeCountry = itiContainer.querySelector("li.iti__country.iti__active[data-country-code]")
    || itiContainer.querySelector('li.iti__country[aria-selected="true"][data-country-code]');
  if (activeCountry) {
    let activeCountryName = activeCountry.querySelector(".iti__country-name")?.textContent?.trim() || "",
      activeDialCode = (activeCountry.getAttribute("data-dial-code") || activeCountry.querySelector(".iti__dial-code")?.textContent || "").replace(
        /\D/g,
        ""
      );
    return [activeCountryName, activeDialCode ? `+${activeDialCode}` : ""].filter(Boolean).join(" ")
  }
  let selectedCountryButton = itiContainer.querySelector("button.iti__selected-country"),
    buttonTitle = selectedCountryButton?.getAttribute("title")?.trim() || "",
    titleDialDigits = buttonTitle.match(/\+\s*(\d{1,4})/)?.[1] || "",
    countryName = buttonTitle.replace(/\s*:?\s*\+\s*\d{1,4}\s*$/, "").trim(),
    selectedDialCode = selectedCountryButton?.querySelector(".iti__selected-dial-code")?.textContent?.trim() || "",
    dialCode = selectedDialCode || (titleDialDigits ? `+${titleDialDigits}` : "");
  return [countryName, dialCode].filter(Boolean).join(" ")
}
