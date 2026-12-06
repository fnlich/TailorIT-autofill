var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "extractSingleCheckbox", () => extractSingleCheckbox),
  parcelHelpers.export(exports, "extractCheckbox", () => extractCheckbox),
  parcelHelpers.export(exports, "getWorkableSalaryFieldType", () => getWorkableSalaryFieldType),
  parcelHelpers.export(exports, "isWorkablePhoneInput", () => isWorkablePhoneInput),
  parcelHelpers.export(exports, "expandWorkablePhoneRule", () => expandWorkablePhoneRule),
  parcelHelpers.export(exports, "getWorkableLabelMeta", () => getWorkableLabelMeta),
  parcelHelpers.export(
    exports,
    "getWorkableCoverLetterStatus",
    () => getWorkableCoverLetterStatus
  ),
  parcelHelpers.export(exports, "getTypingSteps", () => getTypingSteps),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(
    exports,
    "getWorkableSubmitButtonSelector",
    () => getWorkableSubmitButtonSelector
  ),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(
    exports,
    "getLatestSavedEducationFocusRule",
    () => getLatestSavedEducationFocusRule
  ),
  parcelHelpers.export(
    exports,
    "getLatestSavedExperienceFocusRule",
    () => getLatestSavedExperienceFocusRule
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _phoneCountryCode = require("~contents/sites/workable/phone-country-code"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
async function getRules() {
  let fieldElements = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']"))
      .flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement)),
    rules = [];
  for (let fieldElement of fieldElements) {
    if ("education" === fieldElement.dataset.ui) {
      let educationRules = await extractEducationRules(fieldElement);
      educationRules && rules.push(...educationRules);
      continue
    }
    if ("experience" === fieldElement.dataset.ui) {
      let experienceRules = await extractExperienceRules(fieldElement);
      experienceRules && rules.push(...experienceRules);
      continue
    }
    let rule = await extractFieldRule(fieldElement);
    rule && rules.push(...expandWorkablePhoneRule(rule))
  }
  return rules
}
async function getEduRules() {
  let fieldElements = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']"))
      .flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement)),
    rules = [];
  for (let fieldElement of fieldElements)
    if ("education" === fieldElement.dataset.ui) {
      let educationRules = await extractEducationRules(fieldElement);
      educationRules && rules.push(...educationRules)
    }
  return rules
}
async function getExpRules() {
  let fieldElements = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']"))
      .flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement)),
    rules = [];
  for (let fieldElement of fieldElements)
    if ("experience" === fieldElement.dataset.ui) {
      let experienceRules = await extractExperienceRules(fieldElement);
      experienceRules && rules.push(...experienceRules)
    }
  return rules
}
async function extractEducationRules(section) {
  if ("education" !== section.dataset.ui) return null;
  let editors = Array.from(section.querySelectorAll("ul>li [data-ui='editor']"))
    .filter(editor => editor instanceof HTMLElement);
  if (!editors?.length) return null;
  let rules = [];
  for (let editor of editors) {
    let fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement),
      children = [];
    for (let fieldElement of fieldElements) {
      let rule = await extractFieldRule(fieldElement);
      rule && children.push(rule)
    }
    children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "education",
        children: children,
        options: [
          ...children.map(childRule => ({
            type: childRule.type,
            label: childRule.label,
            options: childRule.options || []
          }))
        ],
        $input: editor,
        $label: editor,
        required: false
      })
  }
  return rules
}
async function extractExperienceRules(section) {
  if ("experience" !== section.dataset.ui) return null;
  let editors = Array.from(section.querySelectorAll("ul>li [data-ui='editor']"))
    .filter(editor => editor instanceof HTMLElement);
  if (!editors?.length) return null;
  let rules = [];
  for (let editor of editors) {
    let fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement),
      children = [];
    for (let fieldElement of fieldElements) {
      let rule = await extractFieldRule(fieldElement);
      rule && children.push(rule)
    }
    let currentRoleRule = extractCurrentRoleCheckbox(editor);
    currentRoleRule && children.push(currentRoleRule),
      children.length
        && rules.push({
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "experience",
          children: children,
          options: [
            ...children.map(childRule => ({
              type: childRule.type,
              label: childRule.label,
              options: childRule.options || []
            }))
          ],
          $input: editor,
          $label: editor,
          required: false
        })
  }
  return rules
}
async function extractFieldRule(fieldElement) {
  return fieldElement instanceof HTMLElement
    && ("absolute" !== fieldElement.style.position
      || "1px" !== fieldElement.style.width
      || "hidden" !== fieldElement.style.overflow)
    ? extractCheckbox(fieldElement)
      || extractSingleCheckbox(fieldElement)
      || await extractSelectRule(fieldElement)
      || extractInputRule(fieldElement)
    : null
}
function cleanLabelText(text) {
  return (text || "").replace(/\s+/g, " ").replace(/^\*\s*/, "").trim()
}
function getAriaLabelledByText(element) {
  let labelledBy = element?.getAttribute?.("aria-labelledby");
  return labelledBy
    ? labelledBy
      .split(/\s+/)
      .map(labelId => document.getElementById(labelId)?.textContent || "")
      .join(" ")
      .replace(
        /\s+/g,
        " "
      )
      .trim()
    : ""
}
function getCheckboxAriaLabel(input) {
  let ownLabel = getAriaLabelledByText(input);
  if (ownLabel) return ownLabel;
  let checkboxWrapper = "function" == typeof input.closest ? input.closest("[role='checkbox'], [role='radio']") : null;
  return getAriaLabelledByText(checkboxWrapper)
}
function extractSingleCheckbox(container) {
  let checkboxes = Array.from(container.querySelectorAll("input[type='checkbox']"));
  if (1 !== checkboxes.length) return null;
  let checkbox = checkboxes[0];
  if (checkbox.closest("fieldset, [role='group'], [role='radiogroup'], [data-ui='experience']"))
    return null;
  let labelElement = checkbox.closest("label") || container.querySelector("label") || container,
    labelText = [
        checkbox.getAttribute("aria-label"),
        getCheckboxAriaLabel(checkbox),
        checkbox.labels?.[0]?.textContent ?? "",
        labelElement.textContent,
        container.textContent
      ].map(cleanLabelText)
      .find(Boolean);
  return labelText
    ? {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: checkbox.required
        || "true" === checkbox.getAttribute("aria-required")
        || /^\s*\*/.test(labelElement.textContent || container.textContent || ""),
      $checkboxs: checkboxes,
      $input: checkbox,
      options: [labelText],
      $label: labelElement
    }
    : null
}
function extractCurrentRoleCheckbox(editor) {
  let currentCheckbox = (0, _xpath.getFirstOrderedNode)(
    ".//div[@role='checkbox' and @aria-labelledby='checkbox_label_current']",
    editor
  );
  if (currentCheckbox) {
    let labelSpan = (0, _xpath.getFirstOrderedNode)("following-sibling::span", currentCheckbox);
    if (!labelSpan) return null;
    let checkboxes = Array.from(currentCheckbox.querySelectorAll("input[type='checkbox']"));
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: labelSpan.textContent?.trim(),
      required: true,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      options: [labelSpan.textContent?.trim() || ""],
      $label: labelSpan
    }
  }
}
function isDescendantOf(node, ancestor) {
  let parent = node.parentElement;
  for (; parent;) {
    if (parent === ancestor) return true;
    parent = parent.parentElement
  }
  return false
}
function findElementById(root, id) {
  return Array.from(root.querySelectorAll("[id]")).find(element => element.id === id) || null
}
function getGroupLabelText(group, container) {
  return (group.getAttribute("aria-labelledby") || "")
    .split(/\s+/)
    .map(labelId => findElementById(container, labelId))
    .filter(labelElement => !!labelElement && !isDescendantOf(labelElement, group))
    .map(labelNode => labelNode.innerText || labelNode.textContent || "")
    .join(" ")
}
function getRadioOptionLabel(optionElement) {
  let labelSpan = optionElement.querySelector("[data-radioLabel], span[id]");
  return (labelSpan?.innerText || labelSpan?.textContent || optionElement.innerText || optionElement.textContent || "").replace(
      /\s+/g,
      " "
    )
    .trim()
}
function getCheckboxOptionLabel(input) {
  let labelSpan = input.closest("label")?.querySelector("span[id]");
  return (labelSpan?.innerText || labelSpan?.textContent || "").replace(/\s+/g, " ").trim()
}
function extractCheckbox(container) {
  let group = container.querySelector("fieldset[role='radiogroup'], div[role='radiogroup'], [role='group']");
  if (!group) return null;
  let label = (getGroupLabelText(group, container)
      || Array.from(container.querySelectorAll("span[id]")).find(span => !isDescendantOf(span, group))?.textContent
      || "")
    .replace(
      /\s+/g,
      " "
    )
    .replace(
      /^\*\s*/,
      ""
    )
    .trim();
  if (!label) return null;
  let optionLabels = [],
    inputs = [],
    optionElements = Array.from(group.querySelectorAll("[role='radio'], [role='checkbox'], [data-ui='option']"));
  for (let optionElement of optionElements) {
    let optionInput = optionElement.querySelector("input[type='radio'], input[type='checkbox']"),
      optionLabel = "checkbox" === optionElement.getAttribute("role") && optionInput
        ? getCheckboxOptionLabel(optionInput)
        : getRadioOptionLabel(optionElement);
    optionInput && optionLabel && (optionLabels.push(optionLabel), inputs.push(optionInput))
  }
  if (!inputs.length) return null;
  let isRequired = inputs.some(input => input.required || "true" === input.getAttribute("aria-required"))
    || "true" === group.getAttribute("aria-required")
    || /(^|\s)\*/.test(container.innerText || container.textContent || "");
  return {
    type: _enums.FIELD_TYPE.CHECKBOX,
    label: label,
    required: isRequired,
    $checkboxs: inputs,
    options: optionLabels,
    $input: inputs[0],
    $label: group
  }
}
async function extractSelectRule(fieldElement) {
  let wrapper = fieldElement.querySelector("div");
  if (!wrapper) return null;
  let labelSpan = wrapper.querySelector("span");
  if (!labelSpan) return null;
  let labelIdSpan = labelSpan.querySelector("span[id]"),
    label = labelIdSpan?.textContent?.trim() || labelSpan?.textContent?.trim();
  if (!label || "Country" === label) return null;
  let isRequired = labelSpan?.textContent?.trim()?.startsWith("*") || false;
  isRequired && (label = label.replace("*", "").trim());
  let selectContainer = wrapper.querySelector('div[data-input-type="select"]');
  if (!selectContainer) return null;
  let textInput = selectContainer.querySelector('input[type="text"]');
  if (!textInput) return null;
  textInput.click(), await (0, _delay.delay)(400);
  let optionsText = selectContainer.innerText.trim(),
    options = optionsText.split("\n").filter(line => "" !== line);
  if (document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    !options.length)
    return null;
  let inputs = Array.from(wrapper.querySelectorAll("input"));
  if (!inputs?.length) return null;
  let lastInput = inputs[inputs.length - 1];
  return lastInput
    ? {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      options: options,
      $input: lastInput,
      $label: wrapper
    }
    : null
}
function getWorkableSalaryFieldType(label) {
  let lowerLabel = (label || "").toLowerCase();
  return /\b(salary|compensation|pay)\b/.test(lowerLabel)
    ? /\b(range|minimum and maximum|min and max)\b/.test(lowerLabel) ? _enums.FIELD_TYPE.TEXT : _enums.FIELD_TYPE.NUMBER
    : _enums.FIELD_TYPE.TEXT
}
function isWorkablePhoneInput(input) {
  if (!input) return false;
  if ("tel" === (input.type || "").toLowerCase()) return true;
  let inputName = (input.name || "").toLowerCase(),
    inputId = (input.id || "").toLowerCase();
  return !!(inputName.includes("phone")
    || inputId.includes("phone")
    || "function" == typeof input.closest && input.closest(".iti"))
}
function expandWorkablePhoneRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT || !isWorkablePhoneInput(rule.$input)) return [rule];
  let phoneContainer = (0, _phoneCountryCode.getWorkablePhoneCountryContainer)(rule.$input),
    countryButton = phoneContainer?.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox']");
  if (!phoneContainer || !countryButton) return [rule];
  let countryOptions = (0, _phoneCountryCode.getWorkablePhoneCountryOptions)(phoneContainer);
  if (!countryOptions.length) return [rule];
  let phoneRule = {
    ...rule,
    description: _phoneCountryCode.WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  };
  return [
    {
      type: _enums.FIELD_TYPE.SELECT,
      label: _phoneCountryCode.WORKABLE_PHONE_COUNTRY_CODE_LABEL,
      required: rule.required,
      options: countryOptions.map(_phoneCountryCode.formatWorkablePhoneCountryOption),
      $input: rule.$input,
      $label: countryButton
    },
    phoneRule
  ]
}
function getWorkableLabelMeta(labelElement) {
  if (!labelElement) return { labelText: null, required: false };
  let span = labelElement.querySelector("span");
  if (!span) return { labelText: null, required: false };
  let idSpan = span.querySelector("span[id]"),
    labelText = idSpan?.textContent?.trim() || span?.textContent?.trim() || null;
  if (!labelText) return { labelText: null, required: false };
  let isRequired = span.textContent?.trim()?.startsWith("*") || false;
  return isRequired && (labelText = labelText.replace("*", "").trim()),
    {
      labelText: labelText = labelText.replace(/\s+/g, " ").trim(),
      required: isRequired
    }
}
function getWorkableCoverLetterStatus(root) {
  let coverLetterTextarea = root.querySelector('textarea[data-ui="cover_letter"], textarea#cover_letter');
  if (!coverLetterTextarea) return "";
  let{ required: required } = getWorkableLabelMeta(coverLetterTextarea.closest("label"));
  return required ? "required" : "optional"
}
function extractInputRule(fieldElement) {
  let input = fieldElement.querySelector("input:not([type='file']):not([type='hidden']):not([type='checkbox']):not([type='radio']), textarea");
  if (!input || ["file", "checkbox", "radio"].includes(input.type)) return null;
  let labelElement = input.labels?.[0] || fieldElement.querySelector("div>label"),
    labelMeta = getWorkableLabelMeta(labelElement),
    ariaLabel = getAriaLabelledByText(input),
    label = (ariaLabel || labelMeta.labelText || labelElement?.textContent || "")
      .replace(/^\s*\*\s*/, "")
      .replace(
        /\s+/g,
        " "
      )
      .trim();
  if (!label) return null;
  let ariaLabelElement = ariaLabel
      ? (input.getAttribute("aria-labelledby") || "")
        .split(/\s+/)
        .map(labelId => document.getElementById(labelId))
        .find(element => element?.textContent?.trim())
      : null,
    labelNode = ariaLabelElement || labelElement;
  if (!labelNode) return null;
  let isRequired = input.required
    || "true" === input.getAttribute("aria-required")
    || labelMeta.required
    || /^\s*\*/.test(ariaLabel || labelElement?.textContent || "");
  if ("Date" === label) {
    let dateLabel = labelElement?.querySelector("span span[id]") || labelNode;
    if (dateLabel) {
      let sectionHeading = (0, _xpath.getFirstOrderedNode)('ancestor::section[@data-ui="section"]//h2', dateLabel);
      if (sectionHeading && sectionHeading.textContent?.trim() === "Details") return null
    }
  }
  return {
    type: getWorkableSalaryFieldType(label),
    label: label,
    required: isRequired,
    $input: input,
    $label: labelNode
  }
}
function getTypingSteps(text) {
  let value = text ?? "", steps = [];
  for (let i = 0; i < value.length; i++) steps.push({ char: value[i], valueSoFar: value.slice(0, i + 1) });
  return steps
}
function getSubmitButtonText() {
  return "Submit application"
}
function getWorkableSubmitButtonSelector() {
  return`.//*[@data-ui="apply-button"] | .//button[contains(., "${getSubmitButtonText()}")]`
}
function getEducationRules() {
  let educationSection = document.querySelector("div[data-ui='education'], section[data-ui='education']");
  if (!educationSection) return [];
  let items = Array.from(educationSection.querySelectorAll("ul > li")),
    rules = [];
  return items.forEach(item => {
    let children = [],
      descriptionLists = item.querySelectorAll("dl");
    descriptionLists.forEach(descriptionList => {
      let term = descriptionList.querySelector("dt"),
        detail = descriptionList.querySelector("dd");
      if (term && detail) {
        let label = term.innerText.replace(":", "").trim();
        children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          $label: term,
          $input: detail,
          required: false
        })
      }
    }),
      0 === children.length && children.push(...extractEditorFieldRules(item)),
      children.length > 0
        && rules.push({
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "education",
          children: children,
          $input: item,
          required: false,
          options: []
        })
  }),
    rules
}
function getExperienceRules() {
  let experienceSection = document.querySelector("div[data-ui='experience'], section[data-ui='experience']");
  if (!experienceSection) return [];
  let items = Array.from(experienceSection.querySelectorAll("ul > li")),
    rules = [];
  return items.forEach(item => {
    let children = [],
      descriptionLists = item.querySelectorAll("dl");
    descriptionLists.forEach(descriptionList => {
      let term = descriptionList.querySelector("dt"),
        detail = descriptionList.querySelector("dd");
      if (term && detail) {
        let label = term.innerText.trim();
        children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          $label: term,
          $input: detail,
          required: false
        })
      }
    }),
      0 === children.length && children.push(...extractEditorFieldRules(item)),
      children.length > 0
        && rules.push({
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "workExperience",
          children: children,
          $input: item,
          required: false,
          options: []
        })
  }),
    rules
}
function extractEditorFieldRules(item) {
  let rules = [];
  for (let editor of item.querySelectorAll("[data-ui='editor']")) {
    let inputs = editor.querySelectorAll("input:not([type='hidden']):not([type='file']):not([type='checkbox']):not([type='radio']), textarea, select");
    for (let input of inputs) {
      let labelElement = input.labels?.[0],
        label = (getAriaLabelledByText(input) || getWorkableLabelMeta(labelElement).labelText || labelElement?.textContent || "")
          .replace(
            /^\s*\*\s*/,
            ""
          )
          .replace(
            /:/g,
            ""
          )
          .replace(
            /\s+/g,
            " "
          )
          .trim();
      label
        && rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          $label: labelElement || input,
          $input: input,
          required: false
        })
    }
    let currentRoleRule = extractCurrentRoleCheckbox(editor);
    currentRoleRule && rules.push(currentRoleRule)
  }
  return rules
}
function normalizeLabelKey(label) {
  return String(label || "").replace(/:/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function buildLatestSavedFocusRule(rules, focusRule) {
  if (!focusRule || !("children" in focusRule)) return null;
  let editingRule = rules.find(rule => {
    let input = "$input" in rule ? rule.$input : null;
    return !!(input && "function" == typeof input.querySelector && input.querySelector("[data-ui='edit-section']"))
  });
  if (!editingRule || !("children" in editingRule) || !("$input" in editingRule)) return null;
  let editingElement = editingRule.$input,
    editingChildren = editingRule.children,
    children = focusRule.children.map(child => {
      let matchedChild = editingChildren.find(candidate => normalizeLabelKey(candidate.label) === normalizeLabelKey(child.label)),
        childInput = matchedChild && "$input" in matchedChild ? matchedChild.$input : editingElement,
        childLabel = matchedChild && "$label" in matchedChild ? matchedChild.$label : editingElement;
      return {
        type: child.type,
        label: child.label,
        required: child.required,
        $input: childInput,
        $label: childLabel
      }
    });
  return {
    type: focusRule.type,
    label: focusRule.label,
    required: focusRule.required,
    options: "options" in focusRule ? focusRule.options : [],
    $input: editingElement,
    $label: editingElement,
    children: children
  }
}
function getLatestSavedEducationFocusRule(focusRule) {
  return buildLatestSavedFocusRule(getEducationRules(), focusRule)
}
function getLatestSavedExperienceFocusRule(focusRule) {
  return buildLatestSavedFocusRule(getExperienceRules(), focusRule)
}
async function getFormSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && "$input" in rule
      && rule.$input
      && (snapshot[rule.label] = readRuleValue(rule));
  let educationRules = getEducationRules();
  educationRules.length > 0
    && (snapshot.education = educationRules.map(educationRule => {
      let entry = {};
      return educationRule.children.forEach(child => {
        entry[child.label] = readRuleValue(child)
      }),
        entry
    }));
  let experienceRules = getExperienceRules();
  return experienceRules.length > 0
    && (snapshot.employment = experienceRules.map(experienceRule => {
      let entry = {};
      return experienceRule.children.forEach(child => {
        entry[child.label] = readRuleValue(child)
      }),
        entry
    })),
    snapshot
}
function readRuleValue(rule) {
  let{ $input: input, type: type, $checkboxs: checkboxes, options: options } = rule;
  if (!input) return "";
  if (rule.label === _phoneCountryCode.WORKABLE_PHONE_COUNTRY_CODE_LABEL) {
    let phoneContainer = (0, _phoneCountryCode.getWorkablePhoneCountryContainer)(input);
    return phoneContainer ? (0, _phoneCountryCode.readWorkableSelectedPhoneCountry)(phoneContainer) : ""
  }
  if (type === _enums.FIELD_TYPE.CHECKBOX) {
    if (checkboxes && checkboxes.length > 0) {
      let checkedValues = checkboxes.map((checkbox, index) => checkbox.checked ? options?.[index] || "Checked" : null).filter(Boolean);
      return 1 === checkedValues.length ? checkedValues[0] : checkedValues
    }
    return input.checked || false
  }
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement)
    return input.value || "";
  let text = input.innerText?.trim() || input.textContent?.trim() || "";
  return text
}
