var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "extractEduOrEmpRules", () => extractEduOrEmpRules),
  parcelHelpers.export(
    exports,
    "getHrmdirectCompositeSectionLabel",
    () => getHrmdirectCompositeSectionLabel
  ),
  parcelHelpers.export(exports, "resolveHrmdirectFieldType", () => resolveHrmdirectFieldType),
  parcelHelpers.export(
    exports,
    "mergeHrmdirectCurrentPageSnapshot",
    () => mergeHrmdirectCurrentPageSnapshot
  ),
  parcelHelpers.export(
    exports,
    "getHrmdirectCurrentPageForm",
    () => getHrmdirectCurrentPageForm
  ),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "serializeHrmdirectNormalSnapshotValue",
    () => serializeHrmdirectNormalSnapshotValue
  ),
  parcelHelpers.export(
    exports,
    "getHrmdirectCurrentPageSnapshot",
    () => getHrmdirectCurrentPageSnapshot
  );
var _referenceFields = require("./reference-fields"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
async function extractRules() {
  let rules = [],
    sectionContainers = (0, _xpath.getOrderedNodesSafe)("//div[@class='section-container' and not(ancestor::div[@class='section-container'])]");
  for (let sectionContainer of sectionContainers) {
    let addRowButton = (0, _xpath.getFirstOrderedNodeSafe)(
      './/a[@class="btn btn-block-xs btn-default add-row-button" and normalize-space(text())="Add Additional Row" and not(ancestor::div[contains(@style, "display: none")])]',
      sectionContainer
    );
    if (addRowButton && !(0, _referenceFields.isHrmdirectReferenceSection)(sectionContainer)) {
      let sectionType;
      let sectionText = sectionContainer.textContent?.toLowerCase() || "";
      if (sectionText.includes("school")
        || sectionText.includes("education")
        || sectionText.includes("major")
        || sectionText.includes("degree")
        ? sectionType = _enums.FIELD_TYPE.EDUCATION
        : (sectionText.includes("company")
            || sectionText.includes("supervisor")
            || sectionText.includes("reason for leaving"))
          && (sectionType = _enums.FIELD_TYPE.EMPLOYMENT),
        sectionType) {
        let compositeRules = await extractEduOrEmpRules(sectionContainer, sectionType);
        rules.push(...compositeRules);
        continue
      }
    }
    let formFields = (0, _xpath.getOrderedNodesSafe)(".//div[contains(@class, 'form-field')]", sectionContainer);
    for (let formField of formFields) {
      let fieldRule = await extractFormFieldRule(formField);
      fieldRule && rules.push(fieldRule)
    }
  }
  if (0 === rules.length) {
    let form = (0, _xpath.getFirstOrderedNodeSafe)("//form"),
      formControls = [];
    formControls.push(...(0, _xpath.getOrderedNodesSafe)(".//input | .//textarea | .//select", form));
    let radioGroups = new Map;
    for (let control of formControls)
      if ("INPUT" === control.tagName) {
        let input = control;
        if ("text" === input.type || "email" === input.type || "tel" === input.type || "number" === input.type) {
          let textRule = await extractTextInputRule(input, form);
          textRule && rules.push(textRule)
        } else if ("radio" === input.type) {
          let radioName = input.name;
          radioGroups.has(radioName) || radioGroups.set(radioName, []),
            radioGroups.get(radioName)?.push(input)
        }
      } else if ("SELECT" === control.tagName) {
        let selectRule = await extractSelectRule(control, form);
        selectRule && rules.push(selectRule)
      } else if ("TEXTAREA" === control.tagName) {
        let textareaRule = await extractTextareaRule(control, form);
        textareaRule && rules.push(textareaRule)
      }
    for (let[_radioName, radios]of radioGroups)
      if (radios.length > 0) {
        let radioRule = await extractRadioGroupRule(radios, form);
        radioRule && rules.push(radioRule)
      }
  }
  return rules.map(_referenceFields.markHrmdirectReferenceRule)
}
function isFieldRequired(input) {
  return input.required
    || "true" === input.getAttribute("aria-required")
    || "This field is required." === input.getAttribute("tooltiptext")
}
async function extractTextInputRule(input, _form) {
  let label = findLabelElement(input)?.textContent?.trim() || "";
  label.endsWith("*") && (label = label.slice(0, -1).trim());
  let required = isFieldRequired(input);
  return { label: label, type: _enums.FIELD_TYPE.TEXT, required: required, $input: input }
}
async function extractSelectRule(select, _form) {
  let labelElement = select.closest(".form-field")?.querySelector('[class="control-label field-title"]');
  if (!labelElement) {
    let selectParent = select.parentElement;
    selectParent && (labelElement = selectParent.previousElementSibling)
  }
  if (!labelElement) return null;
  let label = labelElement.textContent?.trim() || "";
  label.endsWith("*") && (label = label.slice(0, -1).trim());
  let required = isFieldRequired(select) || labelElement.textContent?.includes("*") || false,
    options = await getSelectOptions(select);
  return {
    label: label,
    type: _enums.FIELD_TYPE.SELECT,
    required: required,
    options: options,
    $input: select
  }
}
async function extractTextareaRule(textarea, _form) {
  let label = "", textareaParent = textarea.parentElement;
  if (textareaParent) {
    let labelElement = textareaParent.previousElementSibling;
    labelElement && (label = labelElement.textContent?.trim() || "")
  }
  if (!label) return null;
  label.endsWith("*") && (label = label.slice(0, -1).trim());
  let required = isFieldRequired(textarea);
  return {
    label: label,
    type: _enums.FIELD_TYPE.TEXT,
    required: required,
    $input: textarea
  }
}
async function extractRadioGroupRule(radios, _form) {
  if (0 === radios.length) return null;
  let firstRadio = radios[0],
    label = "",
    radioGroup = firstRadio.closest("div[class*='radio-group']");
  if (radioGroup) {
    let groupLabel = radioGroup.querySelector("label:not(.btn)");
    groupLabel && (label = groupLabel.textContent?.trim() || "")
  }
  if (!label) return null;
  label = label.replace(/\*$/, "").trim();
  let required = radios.some(radioInput => radioInput.required),
    options = [];
  for (let radio of radios) {
    let optionLabel = radio.closest("label");
    if (optionLabel) {
      let optionSpan = optionLabel.querySelector("span.l10n"),
        optionText = optionSpan?.textContent?.trim();
      optionText && options.push(optionText)
    }
  }
  return {
    label: label,
    type: _enums.FIELD_TYPE.RADIOGROUP,
    required: required,
    options: [...new Set(options)],
    $input: radios[0]
  }
}
async function extractEduOrEmpRules(section, fieldType) {
  let rules = [],
    repeatables = (0, _xpath.getOrderedNodesSafe)(".//div[@class='section-repeatable']", section);
  for (let repeatable of repeatables) {
    let childRules = [],
      formFields = (0, _xpath.getOrderedNodesSafe)(".//div[contains(@class, 'form-field')]", repeatable);
    for (let formField of formFields) {
      let childRule = await extractFormFieldRule(formField);
      childRule && childRules.push(childRule)
    }
    if (childRules.length > 0) {
      let compositeRule = {
        label: getHrmdirectCompositeSectionLabel(fieldType),
        type: fieldType,
        required: true,
        options: childRules.map(child => {
          let option = { label: child.label, type: child.type },
            childWithOptions = child;
          return childWithOptions.options && Array.isArray(childWithOptions.options) && childWithOptions.options.length > 0
            ? { ...option, options: childWithOptions.options }
            : option
        }),
        $input: repeatable,
        children: childRules
      };
      rules.push(compositeRule)
    }
  }
  rules.length > 0
    && console.info("[HRMDirect Rules] extracted structured section", {
      type: fieldType,
      progressLabel: getHrmdirectCompositeSectionLabel(fieldType),
      repeatableCount: rules.length
    });
  let allFormFields = (0, _xpath.getOrderedNodesSafe)(".//div[contains(@class, 'form-field')]", section),
    standaloneFormFields = allFormFields.filter(field => !repeatables.some(repeatableSection => repeatableSection.contains(field)));
  for (let standaloneField of standaloneFormFields) {
    let standaloneRule = await extractFormFieldRule(standaloneField);
    standaloneRule && rules.push(standaloneRule)
  }
  return rules
}
function getHrmdirectCompositeSectionLabel(fieldType) {
  return fieldType === _enums.FIELD_TYPE.EMPLOYMENT ? "Employment" : "Education"
}
function resolveHrmdirectFieldType(formField, input, isDate = false) {
  let className = String(formField.className ?? "");
  return className.includes("resume-upload")
    ? null
    : className.includes("radio")
      ? _enums.FIELD_TYPE.RADIOGROUP
      : className.includes("checkbox")
        ? _enums.FIELD_TYPE.CHECKBOX
        : isDate
          ? _enums.FIELD_TYPE.DATE
          : className.includes("dropdown") && "SELECT" === input.tagName ? _enums.FIELD_TYPE.SELECT : _enums.FIELD_TYPE.TEXT
}
async function extractFormFieldRule(formField) {
  let input = formField.querySelector("input, select, textarea");
  if (!input) return null;
  let labelElement = formField.querySelector(".control-label.field-title, label.control-label");
  if (!labelElement && input.id) {
    let form = formField.closest("form.section-form") || formField;
    labelElement = form.querySelector(`label[for="${input.id}"]`)
  }
  if (labelElement || (labelElement = findLabelElement(input)),
    !labelElement) return null;
  let label = labelElement.textContent?.trim() || "";
  label = label.replace(/\*$/, "").trim();
  let required = labelElement.textContent?.includes("*") || false,
    className = formField.className,
    hasDateInput = !!(0, _xpath.getFirstOrderedNode)('.//input[contains(@class, "date-input")]', formField),
    fieldType = resolveHrmdirectFieldType(formField, input, hasDateInput);
  if (!fieldType) return null;
  className.includes("dropdown")
    && fieldType === _enums.FIELD_TYPE.TEXT
    && console.info(
      "[HRMDirect Rules] dynamic dropdown resolved as text",
      { label: label, tagName: input.tagName, connected: input.isConnected }
    );
  let options = [];
  if (fieldType === _enums.FIELD_TYPE.SELECT) {
    if ("SELECT" === input.tagName) return {
      label: label,
      type: fieldType,
      required: required,
      options: options = await getSelectOptions(input),
      $input: input
    }
  } else if (fieldType === _enums.FIELD_TYPE.RADIOGROUP || fieldType === _enums.FIELD_TYPE.CHECKBOX) {
    let choiceInputs = getChoiceInputs(formField);
    return {
      label: label,
      type: fieldType,
      required: required,
      options: options = getChoiceOptionLabels(choiceInputs),
      $input: input
    }
  }
  return { label: label, type: fieldType, required: required, $input: input }
}
function getChoiceOptionLabels(choiceInputs) {
  let optionLabels = [];
  for (let choiceInput of choiceInputs) {
    let parentLabel = getParentLabel(choiceInput),
      optionLabel = parentLabel?.textContent?.trim() || choiceInput.value || "";
    optionLabel && optionLabels.push(optionLabel)
  }
  return optionLabels
}
function findLabelElement(input, scope = input.closest("form.section-form") || input) {
  let inputId = input.id;
  if (inputId) {
    let labelForInput = scope.querySelector(`label[for="${inputId}"]`);
    if (labelForInput) return labelForInput
  }
  let container = input.closest("div, fieldset, form");
  if (container) {
    let containerLabel = container.querySelector("label");
    if (containerLabel) return containerLabel;
    let previousSibling = container.previousElementSibling;
    if ("LABEL" === previousSibling.tagName) return previousSibling
  }
  let sibling = input.previousElementSibling;
  for (; sibling;) {
    if ("LABEL" === sibling.tagName) return sibling;
    sibling = sibling.previousElementSibling
  }
  return null
}
function getParentLabel(input) {
  let parent = input.parentElement;
  return "LABEL" === parent.tagName ? parent : null
}
function getChoiceInputs(formField) {
  let choiceInputs = (0, _xpath.getOrderedNodesSafe)(
    './/input[@type="radio"] | .//input[@type="checkbox"]',
    formField
  );
  return choiceInputs
}
async function getSelectOptions(select) {
  let options = [];
  return "SELECT" === select.tagName
    && Array.from(select.options)
      .forEach(option => {
        option.value && "" !== option.value && options.push(option.textContent?.trim() || option.value)
      }),
    options
}
function detectSectionFieldType(section) {
  let sectionText = section.textContent?.toLowerCase() || "";
  return sectionText.includes("school")
    || sectionText.includes("edu")
    || sectionText.includes("major")
    || sectionText.includes("degree")
    ? _enums.FIELD_TYPE.EDUCATION
    : sectionText.includes("company")
      || sectionText.includes("supervisor")
      || sectionText.includes("reason for leaving")
      ? _enums.FIELD_TYPE.EMPLOYMENT
      : _enums.FIELD_TYPE.EDUCATION
}
function mergeHrmdirectCurrentPageSnapshot(formSnapshot, additionalSnapshot) {
  return { ...formSnapshot, ...additionalSnapshot }
}
function getHrmdirectCurrentPageForm(root = document) {
  return root.querySelector("form.section-form")
}
function getCurrentPageSections() {
  let form = getHrmdirectCurrentPageForm();
  return form
    ? (0, _xpath.getOrderedNodesSafe)(
      ".//div[@class='section-container' and not(ancestor::div[@class='section-container'])]",
      form
    )
    : []
}
function getAdditionalFormSnapshotData() {
  let snapshot = {}, sections = getCurrentPageSections();
  for (let section of sections) {
    let addRowButton = (0, _xpath.getFirstOrderedNodeSafe)(
      './/a[@class="btn btn-block-xs btn-default add-row-button" and normalize-space(text())="Add Additional Row" and not(ancestor::div[contains(@style, "display: none")])]',
      section
    );
    if (!addRowButton) continue;
    let rows = getRepeatableSectionRows(section),
      sectionKey = detectSectionFieldType(section) === _enums.FIELD_TYPE.EDUCATION ? "education" : "employment";
    snapshot[sectionKey] || (snapshot[sectionKey] = []),
      snapshot[sectionKey].push(...rows)
  }
  return snapshot
}
function getFormSnapshot() {
  let snapshot = {}, sections = getCurrentPageSections();
  if (0 === sections.length) {
    let personalInfoForm = document.querySelector("form#personal-info-form");
    if (personalInfoForm) return getPersonalInfoFormSnapshot(personalInfoForm)
  }
  for (let section of sections) {
    let addRowButton = (0, _xpath.getFirstOrderedNodeSafe)(
      './/a[@class="btn btn-block-xs btn-default add-row-button" and normalize-space(text())="Add Additional Row" and not(ancestor::div[contains(@style, "display: none")])]',
      section
    );
    if (addRowButton) continue;
    let formFields = (0, _xpath.getOrderedNodesSafe)(".//div[contains(@class, 'form-field')]", section);
    for (let formField of formFields) {
      let fieldSnapshot = getFormFieldSnapshot(formField);
      fieldSnapshot && (snapshot[fieldSnapshot.label] = serializeHrmdirectNormalSnapshotValue(fieldSnapshot.value))
    }
  }
  return snapshot
}
function getPersonalInfoFormSnapshot(form) {
  let snapshot = {},
    formGroups = Array.from(form.querySelectorAll(".form-group"));
  for (let formGroup of formGroups) {
    let labelElement = formGroup.querySelector(".control-label") || formGroup.querySelector(".radio-label"),
      input = formGroup.querySelector("input, select, textarea");
    if (!labelElement || !input) continue;
    let label = (labelElement.textContent || "").trim().replace(/\s*\*\s*$/, "");
    if (!label) continue;
    let value = "";
    if ("INPUT" === input.tagName && "radio" === input.type) {
      let checkedRadio = formGroup.querySelector('input[type="radio"]:checked');
      value = checkedRadio && (checkedRadio.closest("label")?.textContent?.trim() || checkedRadio.value) || ""
    } else if ("SELECT" === input.tagName) {
      let select = input;
      value = select.options[select.selectedIndex]?.textContent?.trim() || ""
    } else value = input.value || "";
    snapshot[label] = value
  }
  return snapshot
}
function serializeHrmdirectNormalSnapshotValue(value) {
  return Array.isArray(value) ? value.join(", ") : value
}
function getHrmdirectCurrentPageSnapshot() {
  return mergeHrmdirectCurrentPageSnapshot(getFormSnapshot(), getAdditionalFormSnapshotData())
}
function getRepeatableSectionRows(section) {
  let rows = [],
    repeatables = (0, _xpath.getOrderedNodesSafe)(".//div[@class='section-repeatable']", section);
  for (let repeatable of repeatables) {
    let row = {},
      formFields = (0, _xpath.getOrderedNodesSafe)(".//div[contains(@class, 'form-field')]", repeatable);
    for (let formField of formFields) {
      let fieldSnapshot = getFormFieldSnapshot(formField);
      fieldSnapshot && (row[fieldSnapshot.label] = fieldSnapshot.value)
    }
    rows.push(row)
  }
  return rows
}
function getFormFieldSnapshot(formField) {
  let control = formField.querySelector("input, select, textarea");
  if (!control) return null;
  let form = formField.closest("form.section-form") || formField,
    labelElement = formField.querySelector('[class="control-label field-title"]');
  if (labelElement || (labelElement = findLabelElement(control, form)),
    !labelElement) return null;
  let label = labelElement.textContent?.trim() || "";
  label.endsWith("*") && (label = label.slice(0, -1).trim());
  let value = "";
  if ("INPUT" === control.tagName) {
    let input = control;
    if ("checkbox" === input.type) {
      let checkedLabels = [],
        checkboxName = input.name,
        checkboxes = checkboxName ? Array.from(form.querySelectorAll(`input[type="checkbox"][name="${checkboxName}"]`)) : [input];
      for (let checkbox of checkboxes)
        if (checkbox.checked) {
          let checkboxLabel = "",
            checkboxLabelElement = form.querySelector(`label[for="${checkbox.id}"]`);
          (checkboxLabel = checkboxLabelElement
              ? checkboxLabelElement.textContent?.trim() || ""
              : checkbox.parentElement?.tagName === "LABEL" ? checkbox.parentElement.textContent?.trim() || "" : checkbox.value || "")
            && checkedLabels.push(checkboxLabel)
        }
      value = checkedLabels
    } else if ("radio" === input.type) {
      let checkedRadio = form.querySelector(`input[type="radio"][name="${input.name}"]:checked`);
      if (checkedRadio) {
        let radioLabel = getParentLabel(checkedRadio);
        value = radioLabel ? radioLabel.textContent?.trim() || "" : checkedRadio.value || ""
      } else value = ""
    } else value = input.value || ""
  } else if ("SELECT" === control.tagName) {
    let select = control;
    value = select.options[select.selectedIndex]?.textContent?.trim() || ""
  } else if ("TEXTAREA" === control.tagName) {
    let textarea = control;
    value = textarea.value || ""
  }
  return { label: label, value: value }
}
