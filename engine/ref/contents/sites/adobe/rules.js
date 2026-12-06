var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getEducationRule", () => getEducationRule),
  parcelHelpers.export(exports, "getExperienceRule", () => getExperienceRule),
  parcelHelpers.export(exports, "getCurrencyPageField", () => getCurrencyPageField),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  );
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
function isLeafFormGroup(node) {
  return !node.querySelector("div.form-group.field")
}
function getLeafFormGroups(xpath, root = document.body) {
  return (0, _xpath.getOrderedNodesSafe)(xpath, root).filter(isLeafFormGroup)
}
function extractRules() {
  let rules = [], currentPageField = getCurrencyPageField();
  if (currentPageField.includes("My Experience")) {
    let arrayFieldsets = (0, _xpath.getOrderedNodesSafe)(
        '//fieldset[contains(@class, "field-array-of-object")]',
        document.body
      ),
      seenLabels = new Set;
    for (let fieldset of arrayFieldsets)
      if (fieldset.id.includes("educationData")) {
        let firstEducationFieldset = (0, _xpath.getFirstOrderedNodeSafe)('//fieldset[@id="educationData[0]"]', document.body);
        if (firstEducationFieldset) {
          let educationRule = getEducationRule(firstEducationFieldset);
          educationRule && rules.push(educationRule)
        }
      } else if (fieldset.id.includes("experienceData")) {
        let firstExperienceFieldset = (0, _xpath.getFirstOrderedNodeSafe)('//fieldset[@id="experienceData[0]"]', document.body);
        if (firstExperienceFieldset) {
          let experienceRule = getExperienceRule(firstExperienceFieldset);
          experienceRule && rules.push(experienceRule)
        }
      } else {
        let formGroups = getLeafFormGroups(
          './/div[contains(@class, "form-group") and contains(@class, "field-")]',
          fieldset
        );
        for (let formGroup of formGroups) {
          let rule = getRule(formGroup);
          rule && !seenLabels.has(rule.label) && (seenLabels.add(rule.label), rules.push(rule))
        }
      }
  } else {
    let formGroups = getLeafFormGroups('//div[contains(@class, "form-group") and contains(@class, "field-")]'),
      seenLabels = new Set;
    for (let formGroup of formGroups) {
      let rule = getRule(formGroup);
      rule && !seenLabels.has(rule.label) && (seenLabels.add(rule.label), rules.push(rule))
    }
  }
  return rules
}
function getRule(container) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
    './/label[contains(@class, "control-label")] | .//label[@for] | .//span[contains(@class, "checkboxText")] | .//div[contains(@class, "checkbox")]//label',
    container
  );
  if (!labelElement) return null;
  let label = labelElement.textContent.trim().split("\n")[0].replace("*", ""),
    requiredMark = (0, _xpath.getFirstOrderedNodeSafe)('.//span[contains(@class, "required")]', container),
    isRequired = !!requiredMark,
    select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", container);
  if (select) {
    let optionElements = (0, _xpath.getOrderedNodesSafe)(".//option", select),
      optionTexts = optionElements.map(optionElement => optionElement.textContent.trim());
    if (optionTexts.length > 0)
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired,
        $input: select,
        $label: labelElement,
        options: optionTexts.filter(optionText => "Please Select" !== optionText)
      }
  }
  let input = (0, _xpath.getFirstOrderedNodeSafe)(
    './/input[not(@type) or @type="text" or @type="email" or @type="tel" or @type="url" or @type="search" or @type="number"]',
    container
  );
  if (input) {
    let inputId = input.id?.toLowerCase() || "",
      isDateInput = inputId.includes("date");
    return isDateInput
      ? {
        type: _enums.FIELD_TYPE.DATE,
        label: label,
        required: isRequired,
        $input: input,
        $label: labelElement
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: input,
        $label: labelElement
      }
  }
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", container);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', container);
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => {
        let ariaLabel = checkbox.getAttribute("aria-label");
        if (ariaLabel) return ariaLabel;
        let checkboxTextSpan = (0, _xpath.getFirstOrderedNodeSafe)(
          './/span[contains(@class, "checkboxText")]',
          checkbox.closest("div") || container
        );
        return checkboxTextSpan?.textContent?.trim() || label
      })
      .filter(optionText => null !== optionText && optionText.length > 0);
    if (checkboxOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: isRequired,
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement,
        options: checkboxOptions
      }
  }
  let radioGroup = (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[contains(@class, "field-radio-group")]',
    container
  );
  if (radioGroup) {
    let radioItems = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "radio")]', radioGroup);
    if (radioItems.length > 0) {
      let radioOptions = radioItems.map(radioItem => {
          let radioTextSpan = (0, _xpath.getFirstOrderedNodeSafe)('.//span[@class="radio-text"]', radioItem);
          if (radioTextSpan) {
            let radioText = radioTextSpan.textContent?.trim() || "";
            if (radioText) return radioText
          }
          return null
        })
        .filter(optionText => null !== optionText && optionText.length > 0);
      if (radioOptions.length > 0) {
        let firstRadio = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="radio"]', radioItems[0]);
        if (firstRadio)
          return {
            type: _enums.FIELD_TYPE.RADIOGROUP,
            label: label,
            required: isRequired,
            $input: firstRadio,
            $radioParent: radioGroup,
            $label: labelElement,
            options: radioOptions
          }
      }
    }
  }
  return null
}
function getEducationRule(fieldset) {
  let fieldNodes = (0, _xpath.getOrderedNodesSafe)(
      './/div[contains(@class, "row form-group field field-")] | .//div[contains(@class, "form-group") and contains(@class, "row")] | .//div[@id="I currently work here"]',
      fieldset
    ),
    children = [];
  for (let fieldNode of fieldNodes) {
    let rule = getRule(fieldNode);
    rule && children.push(rule)
  }
  return children.length > 0
    ? {
      type: _enums.FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children: children,
      options: children.map(child => {
        let option = {
          type: child.type === _enums.FIELD_TYPE.SELECT || child.type === _enums.FIELD_TYPE.LISTBOX
            ? "listbox"
            : child.type === _enums.FIELD_TYPE.MULTI_SELECT
              ? "multi-select"
              : child.type === _enums.FIELD_TYPE.DATE ? "date" : child.type === _enums.FIELD_TYPE.CHECKBOX ? "checkbox" : "text",
          label: child.label
        };
        return child.type === _enums.FIELD_TYPE.DATE && (option.description = "MM/DD/YYYY"),
          child.options && Array.isArray(child.options) && (option.options = child.options),
          option
      })
    }
    : null
}
function getExperienceRule(fieldset) {
  if (!fieldset) return null;
  let fieldNodes = (0, _xpath.getOrderedNodesSafe)(
      './/div[contains(@class, "row form-group field field-")] | .//div[contains(@class, "form-group") and contains(@class, "row")] | .//div[contains(@class, "daterangepicker-checkbox")]',
      fieldset
    ),
    children = [];
  for (let fieldNode of fieldNodes) {
    if (!fieldNode) continue;
    let rule = getRule(fieldNode);
    rule && children.push(rule)
  }
  return children.length > 0
    ? {
      type: _enums.FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: true,
      children: children,
      options: children.map(child => {
        let option = {
          type: child.type === _enums.FIELD_TYPE.SELECT || child.type === _enums.FIELD_TYPE.LISTBOX
            ? "listbox"
            : child.type === _enums.FIELD_TYPE.MULTI_SELECT
              ? "multi-select"
              : child.type === _enums.FIELD_TYPE.DATE ? "date" : child.type === _enums.FIELD_TYPE.CHECKBOX ? "checkbox" : "text",
          label: child.label
        };
        return child.type === _enums.FIELD_TYPE.DATE && (option.description = "MM/DD/YYYY"),
          child.options && Array.isArray(child.options) && (option.options = child.options),
          option
      })
    }
    : null
}
function getCurrencyPageField() {
  let currentStepTitle = (0, _xpath.getFirstOrderedNodeSafe)(
    './/li[contains(@class, "slick-current")]//span[@class="title"]',
    document.body
  );
  return currentStepTitle && currentStepTitle.textContent?.trim() || ""
}
function getEduRules() {
  let eduRules = [],
    educationFieldsets = (0, _xpath.getOrderedNodesSafe)(
      '//fieldset[starts-with(@id, "educationData[")]',
      document.body
    );
  for (let fieldset of educationFieldsets) {
    let educationRule = getEducationRule(fieldset);
    educationRule && eduRules.push(educationRule)
  }
  return eduRules
}
function getRuleValue(rule) {
  let fieldRule = rule;
  try {
    switch (rule.type) {
      case _enums.FIELD_TYPE.TEXT:
      case _enums.FIELD_TYPE.DATE:
      case _enums.FIELD_TYPE.SEARCH: {
        let input = fieldRule.$input;
        return input?.value?.trim() ?? ""
      }
      case _enums.FIELD_TYPE.SELECT:
      case _enums.FIELD_TYPE.SELECT_ORIGINAL:
      case _enums.FIELD_TYPE.LISTBOX: {
        let select = fieldRule.$input;
        if (!select || "SELECT" !== select.tagName) return "";
        let selectedOption = select.options[select.selectedIndex];
        return selectedOption?.textContent?.trim() || select.value || ""
      }
      case _enums.FIELD_TYPE.CHECKBOX: {
        let checkboxes = fieldRule.$checkboxs,
          options = fieldRule.options;
        if (!checkboxes?.length) return "";
        if (checkboxes.length > 1 && options?.length) {
          let checkedOptions = [];
          return checkboxes.forEach((checkbox, index) => {
            checkbox.checked && options[index] && checkedOptions.push(options[index])
          }),
            checkedOptions.join(", ")
        }
        return checkboxes[0].checked ? "Yes" : "No"
      }
      case _enums.FIELD_TYPE.RADIOGROUP: {
        let radioParent = fieldRule.$radioParent,
          options = fieldRule.options;
        if (!radioParent) return "";
        let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
          checkedRadio = radios.find(radio => radio.checked);
        if (!checkedRadio) return "";
        let checkedIndex = radios.indexOf(checkedRadio);
        if (options && checkedIndex >= 0 && checkedIndex < options.length) return options[checkedIndex];
        let radioLabel = checkedRadio.closest("label"),
          radioTextSpan = radioLabel?.querySelector("span.radio-text");
        return radioTextSpan?.textContent?.trim() || checkedRadio.value || ""
      }
      default:
        return ""
    }
  } catch {
    return ""
  }
}
function getFormSnapshot(rules, _eduRules) {
  let snapshot = {};
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && (snapshot[rule.label] = getRuleValue(rule));
  return snapshot
}
function getSectionSnapshots(sectionRules) {
  return sectionRules.map(sectionRule => {
    let record = {};
    for (let child of sectionRule.children ?? []) record[child.label] = getRuleValue(child);
    return record
  })
}
function getAdditionalFormSnapshotData(rules, eduRules) {
  let additionalData = {},
    employmentRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT),
    educationRules = eduRules && eduRules.length > 0 ? eduRules : rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
  return employmentRules.length > 0 && (additionalData.employment = getSectionSnapshots(employmentRules)),
    educationRules.length > 0 && (additionalData.education = getSectionSnapshots(educationRules)),
    additionalData
}
