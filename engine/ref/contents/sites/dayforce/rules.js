var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "DAYFORCE_SECTIONS", () => DAYFORCE_SECTIONS),
  parcelHelpers.export(exports, "getCurrentDayforceElement", () => getCurrentDayforceElement),
  parcelHelpers.export(
    exports,
    "getDayforceDropdownCurrentValue",
    () => getDayforceDropdownCurrentValue
  ),
  parcelHelpers.export(exports, "getDayforceRuleFromElement", () => getDayforceRuleFromElement),
  parcelHelpers.export(exports, "dedupeDayforceFieldStatus", () => dedupeDayforceFieldStatus),
  parcelHelpers.export(exports, "getDayforceSectionRows", () => getDayforceSectionRows),
  parcelHelpers.export(exports, "getDayforceCompositeRules", () => getDayforceCompositeRules),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getDayforceNormalFormSnapshot",
    () => getDayforceNormalFormSnapshot
  ),
  parcelHelpers.export(
    exports,
    "getDayforceEducationEmploymentSnapshot",
    () => getDayforceEducationEmploymentSnapshot
  ),
  parcelHelpers.export(
    exports,
    "DAYFORCE_SUBMIT_BUTTON_SELECTOR",
    () => DAYFORCE_SUBMIT_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "isVisibleDayforceSubmitButton",
    () => isVisibleDayforceSubmitButton
  ),
  parcelHelpers.export(
    exports,
    "resolveDayforceSubmitButtonFromTarget",
    () => resolveDayforceSubmitButtonFromTarget
  ),
  parcelHelpers.export(exports, "getSubmitButton", () => getSubmitButton);
var _country = require("~constants/country"),
  _enums = require("~core/enums"),
  _answer = require("./answer");
let DAYFORCE_SECTIONS = {
  education: {
    label: "Education",
    type: _enums.FIELD_TYPE.EDUCATION,
    containerSelector: '[test-id*="education-history"]',
    rowSelector: 'form[id*="educationHistory"]',
    addButtonSelector: 'button[test-id*="add-educationhistory-record"]',
    fields: [
      {
        key: "Degree",
        selector: 'input[id*="degreeName"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "isCurrent",
        alternateKey: "isCurrent",
        selector: 'input[id*="notCompleted"]',
        isCheckbox: true,
        type: _enums.FIELD_TYPE.CHECKBOX
      },
      {
        key: "Major",
        alternateKey: "Study",
        selector: 'input[id*="majorName"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Minor",
        selector: 'input[id*="minorName"], input[id*="Minor"], input[name*="Minor"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Start Date",
        alternateKey: "Start",
        selector: 'input[id*="effectiveStart"]',
        type: _enums.FIELD_TYPE.DATE
      },
      {
        key: "End Date",
        alternateKey: "End",
        selector: 'input[id*="effectiveEnd"]',
        type: _enums.FIELD_TYPE.DATE
      },
      {
        key: "School",
        selector: 'input[id*="schoolName"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Country",
        selector: 'input[id*="countryCode"], input[name*="Country"]',
        type: _enums.FIELD_TYPE.DROPDOWN
      },
      {
        key: "State / Province",
        selector: 'input[id*="stateCode"], input[id*="StateProvince"], input[name*="StateProvince"]',
        type: _enums.FIELD_TYPE.DROPDOWN
      },
      {
        key: "City",
        selector: 'input[id*="city" i], input[name*="City" i]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "G.P.A",
        alternateKey: "gpa",
        alternateKeys: ["G.P.A."],
        selector: 'input[id*="gpa"], input[id*="GPA"], input[name*="GPA"]',
        type: _enums.FIELD_TYPE.TEXT
      }
    ]
  },
  workExperience: {
    label: "Employment",
    type: _enums.FIELD_TYPE.EMPLOYMENT,
    containerSelector: '[test-id*="work-history"]',
    rowSelector: 'form[id*="workHistory"]',
    addButtonSelector: 'button[test-id*="add-workhistory-record"]',
    fields: [
      {
        key: "Position Title",
        alternateKey: "jobTitle",
        selector: 'input[id*="title"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "isCurrent",
        selector: 'input[id*="isCurrent"]',
        isCheckbox: true,
        type: _enums.FIELD_TYPE.CHECKBOX
      },
      {
        key: "Employer Name",
        alternateKey: "organization",
        selector: 'input[id*="companyName"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Start Date",
        alternateKey: "Start",
        selector: 'input[id*="effectiveStart"]',
        type: _enums.FIELD_TYPE.DATE
      },
      {
        key: "End Date",
        alternateKey: "End",
        selector: 'input[id*="effectiveEnd"]',
        type: _enums.FIELD_TYPE.DATE
      },
      {
        key: "Country",
        selector: 'input[id*="countryCode"], input[id*="Country"]',
        type: _enums.FIELD_TYPE.DROPDOWN
      },
      {
        key: "State / Province",
        alternateKey: "State/Province",
        selector: 'input[id*="stateCode"], input[id*="StateProvince"], input[name*="StateProvince"]',
        type: _enums.FIELD_TYPE.DROPDOWN
      },
      {
        key: "Address Line 1",
        alternateKey: "location",
        selector: 'input[name*="Address1"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "City",
        alternateKey: "City",
        selector: 'input[id*="city"], input[name*="City"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Division / Dept.",
        alternateKey: "Division",
        selector: 'input[id*="department"], input[name*="DivisionDept"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Supervisor",
        alternateKey: "Supervisor",
        selector: 'input[name*="SupervisorName"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Reason for Leaving",
        alternateKey: "Reason for Leaving",
        selector: 'textarea[id*="reasonForLeaving"], input[name*="ReasonForLeaving"], textarea[test-id*="reasonforleaving"]',
        type: _enums.FIELD_TYPE.TEXT
      },
      {
        key: "Duties and Responsibilities",
        alternateKey: "Duties and Responsibilities",
        selector: 'textarea[id*="description"], input[name*="DutiesResponsibilities"], textarea[test-id*="dutiesandresponsibilities"]',
        type: _enums.FIELD_TYPE.TEXT
      }
    ]
  }
};
function isBlankText(text) {
  return !text || "" === text.trim()
}
function isEmptyValue(value) {
  return null == value || (Array.isArray(value) ? value.every(isEmptyValue) : "string" == typeof value && "" === value.trim())
}
function getFormItem(element) {
  return element.closest(".ant-form-item")
}
function getFieldLabelElement(element) {
  return getFormItem(element)?.querySelector("label")
}
function getAriaLabel(element) {
  return (element.getAttribute("aria-label") || element.closest(".ant-select")?.getAttribute("aria-label") || "").trim()
}
function getFieldLabelText(element, labelElement) {
  let labelText = labelElement.textContent?.trim() || "",
    questionIdPrefix = element.id?.match(/^([\w-]+_questionnaire_questions_\d+)_answerFollowup$/)?.[1];
  if (questionIdPrefix) {
    let parentQuestionText = element.ownerDocument?.querySelector(`label[for="${questionIdPrefix}_selectedOption"]`)?.textContent?.replace(
        /\s+/g,
        " "
      )
      .trim();
    if (parentQuestionText) return`${parentQuestionText} — ${labelText}`
  }
  if (!isCombobox(element)) return labelText;
  let ariaLabel = getAriaLabel(element);
  return "Country dialing code" === ariaLabel
      && labelText.includes("Phone Number")
      && (0, _answer.getDayforcePhoneCountryCodeLabel)(labelText)
    || labelText
}
function getDateFormatDescription(dateInput) {
  let minDate = dateInput.getAttribute("min"),
    maxDate = dateInput.getAttribute("max"),
    constraints = [minDate && `min ${minDate}`, maxDate && `max ${maxDate}`].filter(Boolean).join(", ");
  return constraints ? `Please format the date as YYYY-MM-DD (${constraints})` : "Please format the date as YYYY-MM-DD"
}
function isInHiddenFields(element) {
  return !!element.closest(".HiddenFields")
}
function isCombobox(element) {
  return "combobox" === element.getAttribute("role")
}
function isReadOnlyInput(input) {
  return !isCombobox(input)
    && (input.readOnly || "readonly" === input.getAttribute("readonly") || input.hasAttribute?.("readonly"))
}
function getOptionLabelText(optionInput) {
  let optionWrapper = optionInput.closest("label.ant-checkbox-wrapper, label.ant-radio-wrapper");
  return optionWrapper?.textContent?.trim() || ""
}
function getInputsByName(inputName) {
  return inputName ? Array.from(document.querySelectorAll(`input[name="${CSS.escape(inputName)}"]`)) : []
}
function getCheckboxGroupInputs(input) {
  let group = input.closest(".ant-checkbox-group, .ant-radio-group"),
    groupInputs = Array.from(group?.querySelectorAll('input[type="checkbox"], input[type="radio"]') || []);
  if (groupInputs.length > 0) return groupInputs;
  let namedInputs = getInputsByName(input.name);
  return namedInputs.length > 0 ? namedInputs : "checkbox" === input.type ? [input] : []
}
let PHONE_INPUT_SELECTORS = {
  "Home Phone Number": 'input[test-id="personal-info-home-phone-text-input"]',
  "Mobile Phone Number": 'input[test-id="personal-info-mobile-phone-text-input"]'
};
function findPhoneInputByLabel(element, label) {
  if ("INPUT" !== element.tagName) return null;
  let phoneSelector = PHONE_INPUT_SELECTORS[label];
  return phoneSelector ? document.querySelector(phoneSelector) : null
}
function getCurrentDayforceElement(element, label = "") {
  if ("undefined" == typeof document) return element;
  let getFallbackElement = () => findPhoneInputByLabel(element, label) || element;
  if (!element.id || "function" != typeof document.getElementById) return getFallbackElement();
  let currentElement = document.getElementById(element.id);
  return currentElement && currentElement.tagName === element.tagName ? currentElement : getFallbackElement()
}
function getCountryLabelByCode(countryCode) {
  let normalizedCode = countryCode?.trim().toLowerCase();
  return normalizedCode && _country.COUNTRY_OPTIONS.find(country => country.code.toLowerCase() === normalizedCode)?.label || ""
}
function getPhoneCountryCodeInput(element, label = "") {
  if ("undefined" == typeof document) return null;
  let countryCodeInputId = label.startsWith("Home Phone")
      ? "jobPostingApplication_personalInfo_homePhoneCountryCode"
      : label.startsWith("Mobile") ? "jobPostingApplication_personalInfo_mobilePhoneCountryCode" : "",
    countryCodeInput = countryCodeInputId ? document.getElementById?.(countryCodeInputId) : null;
  return countryCodeInput?.value
    ? countryCodeInput
    : element.closest(".ant-col, [class*='ant-col']")
      ?.querySelector('input[type="hidden"][id$="PhoneCountryCode"]')
}
function getDayforceDropdownCurrentValue(input, label = "") {
  if ((0, _answer.isDayforcePhoneCountryCodeLabel)(label)) {
    let countryLabel = getCountryLabelByCode(getPhoneCountryCodeInput(input, label)?.value);
    if (countryLabel) return countryLabel
  }
  let selectionItem = input.closest(".ant-select")?.querySelector(".ant-select-selection-item"),
    selectedText = selectionItem?.getAttribute("title") || selectionItem?.textContent || "";
  return (0, _answer.normalizeDayforceDropdownOptionText)(selectedText)
}
async function getDropdownOptions(input) {
  dispatchMouseDown(input), await sleep(500);
  let listbox = input.id ? document.querySelector(`#${CSS.escape(input.id)}_list`) : null,
    options = Array
      .from(listbox?.children || [])
      .map(optionElement => (0, _answer.normalizeDayforceDropdownOptionText)(optionElement.textContent))
      .filter(optionText => !isBlankText(optionText)),
    comboboxInput = input;
  return comboboxInput.blur?.(), await sleep(200), options
}
function dispatchMouseDown(element) {
  let mouseEvent = document.createEvent("MouseEvents");
  mouseEvent.initEvent("mousedown", true, true),
    element.dispatchEvent(mouseEvent)
}
function sleep(ms) {
  return new Promise(resolve => window.setTimeout(resolve, ms))
}
async function getDayforceRuleFromElement(element) {
  let input = element;
  if ("hidden" === input.type
    || "file" === input.type
    || input.disabled
    || input.matches?.(":disabled")
    || isReadOnlyInput(input)
    || isInHiddenFields(element))
    return null;
  if ("agreeCheckbox" === input.id && "checkbox" === input.type) {
    let acknowledgementHeading = element.closest(".submit-information")?.querySelector("h3"),
      acknowledgementText = acknowledgementHeading?.textContent?.trim();
    return acknowledgementText
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: acknowledgementText,
        required: true,
        $label: acknowledgementHeading,
        options: ["I Agree to the Candidate Acknowledgement"],
        $checkboxs: [input]
      }
      : null
  }
  let labelElement = getFieldLabelElement(element);
  if (!labelElement) return null;
  let label = getFieldLabelText(element, labelElement);
  if (isBlankText(label)) return null;
  let isRequired = input.required
    || "true" === input.getAttribute("aria-required")
    || String(labelElement.className || "").includes("required");
  if ("TEXTAREA" === element.tagName)
    return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: !!isRequired,
      $label: labelElement,
      $input: element
    };
  if ("INPUT" === element.tagName) {
    let inputType = input.type;
    if ("date" === inputType)
      return {
        type: _enums.FIELD_TYPE.DATE,
        label: label,
        required: !!isRequired,
        $label: labelElement,
        $input: element,
        description: getDateFormatDescription(input)
      };
    if ("checkbox" === inputType || "radio" === inputType) {
      let groupInputs = getCheckboxGroupInputs(input),
        optionLabels = groupInputs.map(checkbox => getOptionLabelText(checkbox))
          .filter(optionLabel => !isBlankText(optionLabel)),
        isSingleCheckbox = "checkbox" === inputType && 1 === groupInputs.length && 0 === optionLabels.length;
      return groupInputs.indexOf(input) >= 1 || !isSingleCheckbox && 0 === optionLabels.length
        ? null
        : {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: label,
          required: !!isRequired,
          $label: labelElement,
          options: isSingleCheckbox ? ["Yes", "No"] : optionLabels,
          $checkboxs: groupInputs
        }
    }
    return isCombobox(element)
      ? {
        type: _enums.FIELD_TYPE.DROPDOWN,
        label: label,
        required: !!isRequired,
        $input: element,
        $label: labelElement,
        options: await getDropdownOptions(element)
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: !!isRequired,
        $label: labelElement,
        $input: element
      }
  }
  if ("SELECT" === element.tagName) {
    let select = element,
      options = Array
        .from(select.options)
        .filter(option => !!option.value)
        .map(option => option.textContent?.trim() || "")
        .filter(optionText => !isBlankText(optionText));
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: !!isRequired,
      $input: select,
      $label: labelElement,
      options: options
    }
  }
  return null
}
function dedupeDayforceFieldStatus(fields) {
  let dedupedFields = [], seenLabels = new Set;
  for (let field of fields) {
    let label = field?.label?.trim();
    !label || seenLabels.has(label) || (seenLabels.add(label), dedupedFields.push(field))
  }
  return dedupedFields
}
function getDayforceFormRoots() {
  let availabilityRoots = Array.from(document.querySelectorAll('form[id="workHoursAvailability"]'));
  return console.debug("[Dayforce extraction] availability roots", { count: availabilityRoots.length }),
    [
      ...availabilityRoots,
      ...Array.from(document.querySelectorAll('form[id*="personalInfo"]')),
      ...Array.from(document.querySelectorAll('[test-id*="application-step-questionnaire"]'))
    ]
}
async function getRulesFromRoot(root) {
  let rules = [],
    rulesByLabel = new Map,
    elements = Array.from(root.querySelectorAll("workHoursAvailability" === root.id ? 'input[type="checkbox"]' : "input, textarea, select"));
  for (let element of elements) {
    let rule = await getDayforceRuleFromElement(element);
    if (!rule) continue;
    let existingRule = rulesByLabel.get(rule.label);
    if (existingRule && "$input" in existingRule) {
      let ariaLabel = existingRule.$input?.getAttribute?.("aria-label");
      ariaLabel && (existingRule.label = ariaLabel,
        rulesByLabel.set(ariaLabel, existingRule))
    }
    rulesByLabel.has(rule.label) || (rules.push(rule), rulesByLabel.set(rule.label, rule))
  }
  return rules
}
function getDayforceSectionRows(section) {
  let formIdPrefix = "Education" === section.label ? "educationHistory" : "workHistory",
    rowIdPattern = RegExp(`^${formIdPrefix}-(\\d+)$`, "i");
  return Array
    .from(document.querySelectorAll(section.rowSelector))
    .map((row, domIndex) => ({
      row: row,
      domIndex: domIndex,
      formIndex: Number(String(row.id || "").match(rowIdPattern)?.[1])
    }))
    .sort((rowA, rowB) => {
      let hasFormIndexA = Number.isFinite(rowA.formIndex),
        hasFormIndexB = Number.isFinite(rowB.formIndex);
      return hasFormIndexA && hasFormIndexB ? rowA.formIndex - rowB.formIndex : rowA.domIndex - rowB.domIndex
    })
    .map(({ row: row }) => row)
}
async function getDayforceCompositeRules(section) {
  let compositeRules = [];
  for (let row of getDayforceSectionRows(section)) {
    let childRules = [],
      elements = Array.from(row.querySelectorAll("input:not([type='submit']), textarea, select"));
    for (let element of elements) {
      let rule = await getDayforceRuleFromElement(element);
      rule && childRules.push(rule)
    }
    0 !== childRules.length
      && compositeRules.push({
        type: section.type,
        label: section.label,
        required: true,
        options: childRules.map(childRule => ({
          type: childRule.type,
          label: childRule.label,
          description: childRule.description,
          options: childRule.options || []
        })),
        children: childRules
      })
  }
  return compositeRules
}
async function getRules() {
  let rules = [];
  for (let root of getDayforceFormRoots()) rules.push(...await getRulesFromRoot(root));
  return rules.push(...await getDayforceCompositeRules(DAYFORCE_SECTIONS.education)),
    rules.push(...await getDayforceCompositeRules(DAYFORCE_SECTIONS.workExperience)),
    dedupeDayforceFieldStatus(rules)
}
function getElementValue(element, label = "") {
  let currentElement = getCurrentDayforceElement(element, label);
  if ("SELECT" === currentElement.tagName) {
    let select = currentElement;
    return select.options[select.selectedIndex]?.textContent?.trim() || ""
  }
  if ("INPUT" === currentElement.tagName) {
    let input = currentElement;
    if (isCombobox(input)) return getDayforceDropdownCurrentValue(input, label);
    if ("checkbox" === input.type) return input.checked ? "Yes" : "No";
    if ("radio" === input.type) {
      let checkedRadio = document.querySelector(`input[type="radio"][name="${CSS.escape(input.name)}"]:checked`);
      return checkedRadio?.value || ""
    }
  }
  return currentElement.value || currentElement.getAttribute("value") || ""
}
function flattenRules(rules) {
  return rules.flatMap(rule => Array.isArray(rule.children) ? flattenRules(rule.children) : [rule])
}
function isStructuredSectionRule(rule) {
  return Array.isArray(rule?.children)
    && (rule.type === _enums.FIELD_TYPE.EDUCATION
      || rule.type === _enums.FIELD_TYPE.EMPLOYMENT
      || rule.label === DAYFORCE_SECTIONS.education.label
      || rule.label === DAYFORCE_SECTIONS.workExperience.label)
}
function isInStructuredSection(element) {
  return Object.values(DAYFORCE_SECTIONS).some(section => element.closest(section.rowSelector))
}
function getCheckboxGroupValue(field) {
  let checkboxes = field.$checkboxs;
  if (!checkboxes?.length) return;
  if (1 === checkboxes.length) return checkboxes[0].checked ? "Yes" : "No";
  let checkedLabels = checkboxes
    .filter(checkbox => checkbox.checked)
    .map(checkbox => getOptionLabelText(checkbox) || checkbox.value || "")
    .filter(checkedLabel => !isBlankText(checkedLabel));
  return 0 === checkedLabels.length ? "" : 1 === checkedLabels.length ? checkedLabels[0] : checkedLabels
}
function getSnapshotFields(rules, options = {}) {
  return rules.length > 0
    ? flattenRules(rules)
    : Array
      .from(document.querySelectorAll("input, textarea, select"))
      .map(element => {
        if (options.excludeStructuredSections && isInStructuredSection(element)) return null;
        let labelElement = getFieldLabelElement(element),
          label = labelElement ? getFieldLabelText(element, labelElement) : "";
        if (!label) return null;
        if ("INPUT" === element.tagName) {
          let input = element;
          if ("checkbox" === input.type || "radio" === input.type) {
            let groupInputs = getCheckboxGroupInputs(input);
            return groupInputs.indexOf(input) >= 1
              ? null
              : {
                label: label,
                $input: input,
                $checkboxs: groupInputs.length > 0 ? groupInputs : [input]
              }
          }
        }
        return { label: label, $input: element }
      })
      .filter(field => !!field?.label)
}
function getFormSnapshot(rules = [], options = {}) {
  let snapshot = {}, fields = getSnapshotFields(rules, options);
  for (let field of fields) {
    let checkboxValue = getCheckboxGroupValue(field);
    if (undefined !== checkboxValue) {
      snapshot[field.label] = checkboxValue;
      continue
    }
    let input = field.$input;
    if (!input || "INPUT" === input.tagName && "file" === input.type) continue;
    let currentValue = getElementValue(input, field.label);
    !(Object.prototype.hasOwnProperty.call(snapshot, field.label)
        && !isEmptyValue(snapshot[field.label])
        && isEmptyValue(currentValue))
      && (!Object.prototype.hasOwnProperty.call(snapshot, field.label)
        || isEmptyValue(snapshot[field.label])
        || isEmptyValue(currentValue))
      && (snapshot[field.label] = currentValue)
  }
  return snapshot
}
function getDayforceNormalFormSnapshot(rules = []) {
  return getFormSnapshot(
    rules.filter(rule => !isStructuredSectionRule(rule)),
    { excludeStructuredSections: 0 === rules.length }
  )
}
function getSectionFieldLabel(fieldConfig, element) {
  let labelElement = getFieldLabelElement(element);
  return labelElement && getFieldLabelText(element, labelElement) || fieldConfig.key
}
function isUncheckedCurrentFlag(key, value) {
  let normalizedKey = key.trim().toLowerCase(),
    normalizedValue = String(value ?? "").trim().toLowerCase();
  return "no" === normalizedValue
    && ("iscurrent" === normalizedKey || "current job" === normalizedKey || "not completed" === normalizedKey)
}
function hasMeaningfulValue(record) {
  return Object.entries(record).some(([key, value]) => !isUncheckedCurrentFlag(key, value) && !isEmptyValue(value))
}
function pruneEmptyRecord(record) {
  return hasMeaningfulValue(record)
    ? Object.fromEntries(Object.entries(record)
      .filter(([key, value]) => !!isUncheckedCurrentFlag(key, value) || !isEmptyValue(value)))
    : null
}
function getSectionSnapshot(section) {
  return getDayforceSectionRows(section)
    .map(row => {
      let record = {};
      for (let fieldConfig of section.fields) {
        let fieldElement = row.querySelector(fieldConfig.selector);
        if (!fieldElement) continue;
        let label = getSectionFieldLabel(fieldConfig, fieldElement);
        if (fieldConfig.isCheckbox) {
          record[label] = fieldElement.checked ? "Yes" : "No";
          continue
        }
        record[label] = getElementValue(fieldElement, label)
      }
      return pruneEmptyRecord(record)
    })
    .filter(record => !!record)
}
function getDayforceEducationEmploymentSnapshot() {
  return {
    education: getSectionSnapshot(DAYFORCE_SECTIONS.education),
    employment: getSectionSnapshot(DAYFORCE_SECTIONS.workExperience)
  }
}
let DAYFORCE_SUBMIT_BUTTON_SELECTOR = 'button[test-id="application-submit"], button[test-id="application-next-step"]';
function isVisibleDayforceSubmitButton(button) {
  if (button.disabled || button.hidden || "true" === button.getAttribute("aria-hidden")) return false;
  let ancestor = button;
  for (; ancestor;) {
    if (ancestor.hidden || "true" === ancestor.getAttribute("aria-hidden")) return false;
    let computedStyle = window.getComputedStyle?.(ancestor);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
    if (ancestor === document.body) break;
    ancestor = ancestor.parentElement
  }
  return true
}
function resolveDayforceSubmitButtonFromTarget(target) {
  let button = target.closest(DAYFORCE_SUBMIT_BUTTON_SELECTOR);
  return button && isVisibleDayforceSubmitButton(button) ? button : null
}
function getSubmitButton() {
  return Array.from(document.querySelectorAll(DAYFORCE_SUBMIT_BUTTON_SELECTOR))
    .find(isVisibleDayforceSubmitButton)
}
