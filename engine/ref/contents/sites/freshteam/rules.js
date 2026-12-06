var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildFreshteamRequestRules", () => buildFreshteamRequestRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getEduRule", () => getEduRule),
  parcelHelpers.export(exports, "getExpRule", () => getExpRule),
  parcelHelpers.export(exports, "addEducation", () => addEducation),
  parcelHelpers.export(exports, "addEmployment", () => addEmployment),
  parcelHelpers.export(exports, "clearExistingEntries", () => clearExistingEntries),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
let EDUCATION_KEYWORDS = ["education"],
  EMPLOYMENT_KEYWORDS = ["employer", "employment"],
  PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  PHONE_NUMBER_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.",
  PHONE_FIELD_ATTRIBUTES = {
    mobile: {
      id: "applicant_lead_attributes[mobile]",
      name: "applicant[lead_attributes[mobile]]"
    },
    phone: {
      id: "applicant_lead_attributes[phone]",
      name: "applicant[lead_attributes[phone]]"
    }
  };
function normalizeLabel(label) {
  return String(label || "").trim().toLowerCase()
}
function isPhoneNumberRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return false;
  let phoneAttributes = PHONE_FIELD_ATTRIBUTES[normalizeLabel(rule.label)];
  if (!phoneAttributes) return false;
  let input = rule.$input;
  return input?.id === phoneAttributes.id && input.name === phoneAttributes.name
}
function buildFreshteamRequestRules(rules) {
  if (!rules.some(isPhoneNumberRule)) return rules;
  let hasCountryCodeRule = rules.some(rule => normalizeLabel(rule.label) === normalizeLabel(PHONE_COUNTRY_CODE_LABEL)),
    requestRules = [];
  for (let rule of rules) {
    if (isPhoneNumberRule(rule)) {
      hasCountryCodeRule
        || (requestRules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: PHONE_COUNTRY_CODE_LABEL,
          required: false
        }),
          hasCountryCodeRule = true),
        requestRules.push({ ...rule, description: PHONE_NUMBER_DESCRIPTION });
      continue
    }
    requestRules.push(rule)
  }
  return requestRules
}
async function extractRules() {
  let rules = [],
    applyButton = (0, _xpath.getFirstOrderedNodeSafe)(
      './/a[contains(@class, "btn btn-custom")]',
      document.body
    );
  applyButton && (applyButton.click(), await (0, _delay.delay)(500));
  let formGroups = (0, _xpath.getOrderedNodesSafe)(
    './/div[contains(@class, "form-group")] | .//div[contains(@class, "file-field")]',
    document.body
  );
  for (let formGroup of formGroups) {
    if (formGroup.classList.contains("link-group") || formGroup.classList.contains("section-group")) continue;
    let groupField = (0, _xpath.getFirstOrderedNodeSafe)('.//div[contains(@class, "group-field")]', formGroup);
    if (groupField) {
      let titleElement = (0, _xpath.getFirstOrderedNodeSafe)(
          './/div[contains(@class, "link-label-title")]',
          formGroup
        ),
        titleText = titleElement?.textContent?.trim() || "",
        isEducationSection = EDUCATION_KEYWORDS.some(keyword => titleText.toLowerCase().includes(keyword)),
        isEmploymentSection = EMPLOYMENT_KEYWORDS.some(keyword => titleText.toLowerCase().includes(keyword));
      if (isEducationSection) {
        let shouldAddEducation = !(0, _xpath.getFirstOrderedNodeSafe)(
            './/div[contains(@class, "education-group")]',
            formGroup
          ),
          educationRules = await getEduRule(formGroup, shouldAddEducation);
        rules.push(...educationRules)
      } else if (isEmploymentSection) {
        let shouldAddEmployment = !(0, _xpath.getFirstOrderedNodeSafe)('.//div[contains(@class, "employer-group")]', formGroup),
          employmentRules = await getExpRule(formGroup, shouldAddEmployment);
        rules.push(...employmentRules)
      }
    } else {
      let educationGroupAncestor = (0, _xpath.getFirstOrderedNodeSafe)(
          './ancestor::div[contains(@class, "education-group")]',
          formGroup
        ),
        employerGroupAncestor = (0, _xpath.getFirstOrderedNodeSafe)(
          './ancestor::div[contains(@class, "employer-group")]',
          formGroup
        );
      if (educationGroupAncestor || employerGroupAncestor) continue;
      let fieldElement = (0, _xpath.getFirstOrderedNodeSafe)(".//input | .//select | .//textarea", formGroup);
      if (fieldElement) {
        let rule = getRule(formGroup);
        rule && rule.label && "" !== rule.label.trim() && rules.push(rule)
      }
    }
  }
  return rules
}
function getRule(formGroup) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label", formGroup),
    label = labelElement?.textContent?.trim().replace("*", "") || "",
    textInput = (0, _xpath.getFirstOrderedNodeSafe)(
      './/input[@type="text" or @type="number" or @data-provide="datepicker"]',
      formGroup
    );
  if (textInput?.classList.contains("end_date")
    && "datepicker" === textInput.getAttribute("data-provide")
    && !isVisibleField(textInput))
    return null;
  textInput?.getAttribute("placeholder")?.trim() === "Hyperlink" && (label = "GitHub URL");
  let firstCheckbox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="checkbox"]', formGroup);
  if (!firstCheckbox && (!label || "" === label.trim())) return null;
  let requiredMark = (0, _xpath.getFirstOrderedNodeSafe)(".//span[@class='required']", formGroup),
    isRequired = !!requiredMark,
    radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', formGroup);
  if (radios.length > 0) {
    let radioParent = radios[0]?.closest("div") || formGroup,
      radioOptions = radios.map(radio => {
          let radioLabel = radio.closest("label");
          if (radioLabel) {
            let labelClone = radioLabel.cloneNode(true),
              clonedRadio = labelClone.querySelector('input[type="radio"]');
            return clonedRadio && clonedRadio.remove(),
              labelClone.textContent?.trim() || ""
          }
          return radio.value || ""
        })
        .filter(optionText => optionText.length > 0);
    if (radioOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: isRequired,
        $input: radios[0],
        $label: labelElement,
        $radioParent: radioParent,
        options: radioOptions
      }
  }
  if (textInput)
    return "datepicker" === textInput.getAttribute("data-provide")
      ? {
        label: label,
        required: isRequired,
        type: _enums.FIELD_TYPE.DATE,
        $input: textInput,
        $label: labelElement
      }
      : {
        label: label,
        required: isRequired,
        type: _enums.FIELD_TYPE.TEXT,
        $input: textInput,
        $label: labelElement
      };
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", formGroup);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", formGroup);
  if (select) {
    if (!label || "" === label.trim()) return null;
    let optionElements = (0, _xpath.getOrderedNodesSafe)("./option", select),
      options = optionElements.map(option => option.textContent?.trim() || "");
    return {
      label: label,
      required: isRequired,
      type: _enums.FIELD_TYPE.SELECT,
      $input: select,
      $label: labelElement,
      options: options
    }
  }
  let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', formGroup);
  if (checkboxes.length > 0) {
    let checkboxOptions = [], checkboxLabel = label;
    for (let checkbox of checkboxes) {
      let siblingSpan = (0, _xpath.getFirstOrderedNodeSafe)(
        "./following-sibling::span[1] | ./parent::*/span[1] | ./parent::span[1]",
        checkbox
      );
      if (siblingSpan) {
        let spanText = siblingSpan.textContent?.trim() || "";
        spanText && (checkboxOptions.push(spanText),
          checkboxLabel && "" !== checkboxLabel.trim() || (checkboxLabel = spanText))
      } else {
        let checkboxLabelElement = (0, _xpath.getFirstOrderedNodeSafe)(
          "./following-sibling::label | ./parent::*/label | ancestor::label",
          checkbox
        );
        if (checkboxLabelElement) {
          let labelClone = checkboxLabelElement.cloneNode(true),
            clonedCheckbox = labelClone.querySelector('input[type="checkbox"]');
          clonedCheckbox && clonedCheckbox.remove();
          let labelText = labelClone.textContent?.trim() || "";
          labelText
            && (checkboxOptions.push(labelText),
              checkboxLabel && "" !== checkboxLabel.trim() || (checkboxLabel = labelText))
        }
      }
    }
    return checkboxLabel && "" !== checkboxLabel.trim()
      ? {
        label: checkboxLabel,
        required: isRequired,
        type: _enums.FIELD_TYPE.CHECKBOX,
        options: checkboxOptions.length > 0 ? checkboxOptions : [checkboxLabel],
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement
      }
      : null
  }
  return null
}
function getEduRule(section, shouldAddEntry = true) {
  return (async() => {
    shouldAddEntry && await addEducation();
    let formGroups = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "education-group")]//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]',
        section
      ),
      childRules = [];
    for (let formGroup of formGroups) {
      let rule = getRule(formGroup);
      rule && rule.label && "" !== rule.label.trim() && childRules.push(rule)
    }
    return childRules.length > 0
      ? [
        {
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "Education",
          required: true,
          children: childRules,
          options: childRules.map(childRule => {
            let option = {
              label: childRule.label.trim(),
              required: childRule.required,
              type: childRule.type === _enums.FIELD_TYPE.SELECT || childRule.type === _enums.FIELD_TYPE.LISTBOX
                ? "listbox"
                : childRule.type === _enums.FIELD_TYPE.MULTI_SELECT
                  ? "multi-select"
                  : childRule.type === _enums.FIELD_TYPE.DATE ? "date" : childRule.type === _enums.FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
            };
            return childRule.type === _enums.FIELD_TYPE.DATE && (option.description = "MM/DD/YYYY"),
              childRule.type === _enums.FIELD_TYPE.CHECKBOX
                ? option.options = childRule.options && Array.isArray(childRule.options) ? childRule.options : []
                : childRule.options && Array.isArray(childRule.options) && (option.options = childRule.options),
              option
          })
        }
      ]
      : []
  })()
}
function getExpRule(section, shouldAddEntry = true) {
  return (async() => {
    if (!section) return [];
    shouldAddEntry && await addEmployment();
    let formGroups = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "employer-group")]//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]',
        section
      ),
      childRules = [];
    for (let formGroup of formGroups) {
      if (!formGroup) continue;
      let rule = getRule(formGroup);
      rule && childRules.push(rule)
    }
    return childRules.length > 0
      ? [
        {
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          required: true,
          children: childRules,
          options: childRules.map(childRule => {
            let option = {
              label: childRule.label.trim(),
              required: childRule.required,
              type: childRule.type === _enums.FIELD_TYPE.SELECT || childRule.type === _enums.FIELD_TYPE.LISTBOX
                ? "listbox"
                : childRule.type === _enums.FIELD_TYPE.MULTI_SELECT
                  ? "multi-select"
                  : childRule.type === _enums.FIELD_TYPE.DATE ? "date" : childRule.type === _enums.FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
            };
            return childRule.type === _enums.FIELD_TYPE.DATE && (option.description = "MM/DD/YYYY"),
              "Summary" === childRule.label
                && (option.description = "Provide a detailed job position summary highlighting personal strengths, no more than 225 characters."),
              childRule.type === _enums.FIELD_TYPE.CHECKBOX
                ? option.options = childRule.options && Array.isArray(childRule.options) ? childRule.options : []
                : childRule.options && Array.isArray(childRule.options) && (option.options = childRule.options),
              option
          })
        }
      ]
      : []
  })()
}
async function addEducation() {
  let addEducationButton = (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[contains(text(), "+ Add Education")]',
    document
  );
  addEducationButton && (addEducationButton.click(), await (0, _delay.delay)(100))
}
async function addEmployment() {
  let addEmployerButton = (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[contains(text(), "+ Add Employer")]',
    document
  );
  addEmployerButton && (addEmployerButton.click(), await (0, _delay.delay)(100))
}
async function clearExistingEntries() {
  let removeButtons = (0, _xpath.getOrderedNodesSafe)('.//button[contains(@class, "btn-remove")]', document.body);
  if (0 !== removeButtons.length) {
    for (let i = removeButtons.length - 1; i >= 0; i--) {
      let removeButton = removeButtons[i];
      removeButton
        && null !== removeButton.offsetParent
        && (removeButton.scrollIntoView({ behavior: "smooth", block: "center" }),
          await (0, _delay.delay)(100),
          removeButton.click(),
          await (0, _delay.delay)(200))
    }
    await (0, _delay.delay)(300)
  }
}
async function getFormSnapshot(rules) {
  return buildFormSnapshot(rules, "freshteam")
}
function buildFormSnapshot(rules, siteName) {
  let snapshot = {};
  for (let rule of rules) {
    let label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label))
      && !rule.__machineOnly
      && rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT)
      try {
        if (rule.type === _enums.FIELD_TYPE.CHECKBOX || rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
          snapshot[label] = getChoiceInputs(rule)
            .filter(choiceInput => isVisibleField(choiceInput) && choiceInput.checked)
            .map(getChoiceLabel)
            .filter(Boolean)
            .join(", ");
          continue
        }
        let input = rule.$input;
        if (!isVisibleField(input)) continue;
        snapshot[label] = getFieldValue(input)
      } catch (error) {
        console.warn(`[${siteName}] Failed to read snapshot field "${label}"`, error)
      }
  }
  return snapshot
}
function getChoiceInputs(rule) {
  let checkboxes = rule.$checkboxs;
  if (Array.isArray(checkboxes) && checkboxes.length > 0) return checkboxes;
  let groupInputs = Array.from(rule.$radioParent?.querySelectorAll?.('input[type="radio"], input[type="checkbox"]') || []);
  if (groupInputs.length > 0) return groupInputs;
  let input = rule.$input;
  return input && ["radio", "checkbox"].includes(input.type)
    ? input.name
      ? Array.from(document.getElementsByName(input.name))
        .filter(namedElement => namedElement instanceof HTMLInputElement && namedElement.type === input.type)
      : [input]
    : []
}
function isVisibleField(field) {
  if (!field) return false;
  let inputType = String(field.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType)
    && !field.hidden
    && !field.closest?.('[hidden], [aria-hidden="true"]')
    && !isHiddenByStyle(field)
}
function isHiddenByStyle(element) {
  let view = element.ownerDocument?.defaultView,
    getStyle = view?.getComputedStyle
      ? view.getComputedStyle.bind(view)
      : "undefined" != typeof window && "function" == typeof window.getComputedStyle
        ? window.getComputedStyle.bind(window)
        : null;
  if (!getStyle) return false;
  let current = element;
  for (; current;) {
    let style;
    try {
      style = getStyle(current)
    } catch {
      break
    }
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility) return true;
    current = current.parentElement
  }
  return false
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label")
      || input.getAttribute("aria-label")
      || input.nextElementSibling?.textContent
      || input.value
      || "")
    .trim()
}
function getFieldValue(field) {
  return field instanceof HTMLSelectElement
    ? String(field.selectedOptions?.[0]?.textContent || field.value || "").trim()
    : field instanceof HTMLInputElement && "checkbox" === field.type ? String(field.checked) : String(field.value || "")
}
