var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getPersonioFileSnapshots", () => getPersonioFileSnapshots),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let FORM_FIELD_SELECTOR = 'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), textarea, select',
  DOCUMENT_FIELD_SELECTOR = ".document-field-wrapper";
function normalizeWhitespace(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function cleanLabelText(text) {
  return normalizeWhitespace(text)
    .replace(/\s*\*+\s*/g, " ")
    .replace(
      /\(\s*(required|erforderlich)\s*\)/gi,
      ""
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function stripAsterisks(text) {
  return normalizeWhitespace(text).replace(/\s*\*+\s*/g, " ").trim()
}
function getDocumentLabel(wrapper) {
  let labelledById = wrapper.getAttribute("aria-labelledby")?.trim() || "",
    labelElement = labelledById && document.getElementById(labelledById) || wrapper.querySelector('[class*="documentCategoryLabel"]');
  return cleanLabelText(labelElement?.textContent)
}
function getUploadedFileName(wrapper) {
  let uploadedList = wrapper.querySelector("[class*='uploadedFilesList'], [role='list'][aria-label*='Uploaded files']"),
    fileNameElement = uploadedList?.querySelector("[class*='uploadedFileName']")
      || wrapper.querySelector("[class*='uploadedFileName']");
  return normalizeWhitespace(fileNameElement?.textContent)
}
function getPersonioFileSnapshots() {
  let snapshots = {},
    wrappers = Array.from(document.querySelectorAll(DOCUMENT_FIELD_SELECTOR));
  for (let wrapper of wrappers) {
    let fileInput = wrapper.querySelector('input[type="file"]'),
      label = getDocumentLabel(wrapper),
      fileName = getUploadedFileName(wrapper);
    fileInput && label && fileName && (snapshots[label] = fileName)
  }
  return snapshots
}
function getNameAttribute(element) {
  return cleanLabelText(element.getAttribute("name"))
}
function isVisible(element) {
  if (!(element instanceof HTMLElement)
    || "true" === element.getAttribute("aria-hidden")
    || element.hidden
    || element.closest("[aria-hidden='true'], [hidden]")
    || "hidden" === window.getComputedStyle(element).visibility)
    return false;
  for (let node = element; node; node = node.parentElement)
    if ("none" === window.getComputedStyle(node).display) return false;
  return true
}
function isFillableField(field) {
  return !(!(field instanceof HTMLInputElement)
        && !(field instanceof HTMLTextAreaElement)
        && !(field instanceof HTMLSelectElement)
      || field.disabled
      || field.matches(":disabled")
      || field instanceof HTMLInputElement && ["hidden", "file", "submit", "button", "reset", "image"].includes(field.type))
    && isVisible(field)
}
function findMainForm() {
  let forms = Array.from(document.querySelectorAll("form")).filter(isVisible),
    bestForm = null,
    bestScore = -1;
  for (let form of forms) {
    let fieldCount = Array.from(form.querySelectorAll(FORM_FIELD_SELECTOR)).filter(isFillableField).length,
      labelCount = Array.from(form.querySelectorAll("label, legend")).filter(isVisible).length,
      score = 10 * fieldCount + labelCount;
    score > bestScore && (bestScore = score, bestForm = form)
  }
  return bestForm || document.body
}
function getAriaLabelledByText(element) {
  let labelIds = (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
  return normalizeWhitespace(labelIds
    .map(labelId => document.getElementById(labelId))
    .filter(isVisible)
    .map(labelElement => labelElement.textContent)
    .join(" "))
}
function isMeaningfulLabel(text) {
  return !!text && !/^(select|choose|option|yes|no|upload|browse)$/i.test(text)
}
function findFieldContainer(field, root) {
  let maxFieldCount = field instanceof HTMLInputElement && ["radio", "checkbox"].includes(field.type) ? 12 : 4,
    current = field.parentElement,
    fallbackContainer = field.parentElement || root;
  for (; current && current !== root && current !== document.body;) {
    let idAndClass = `${current.id} ${current.className}`,
      fieldCount = Array.from(current.querySelectorAll(FORM_FIELD_SELECTOR)).filter(isFillableField).length,
      hasLabel = !!current.querySelector("label, legend"),
      looksLikeFieldWrapper = /field|form|question|group|row|item|control|wrapper|input/i.test(idAndClass);
    if ((hasLabel || looksLikeFieldWrapper) && (fallbackContainer = current),
      (hasLabel || looksLikeFieldWrapper) && fieldCount <= maxFieldCount) return current;
    current = current.parentElement
  }
  return fallbackContainer
}
function findLabelFor(root, fieldId) {
  if (!fieldId) return null;
  let label = root.querySelector(`label[for="${CSS.escape(fieldId)}"]`);
  return isVisible(label) ? label : null
}
function findDirectLabel(field, container) {
  let fieldId = field.id,
    forLabel = findLabelFor(container, fieldId) || findLabelFor(document, fieldId);
  if (forLabel) return forLabel;
  let wrappingLabel = field.closest("label");
  return isVisible(wrappingLabel) ? wrappingLabel : null
}
function findFieldLabelElement(field, container) {
  let directLabel = findDirectLabel(field, container);
  if (directLabel) return directLabel;
  let legend = container.querySelector("legend");
  if (isVisible(legend)) return legend;
  let candidates = Array.from(container.querySelectorAll("label, legend, h1, h2, h3, h4, h5, h6, p, span, div"))
    .filter(candidate => {
      if (!isVisible(candidate) || candidate.contains(field) && "LABEL" !== candidate.tagName) return false;
      let candidateText = cleanLabelText(candidate.textContent);
      return isMeaningfulLabel(candidateText)
    });
  return candidates[0] || null
}
function findGroupLabelElement(field) {
  let ancestor = field.parentElement;
  for (; ancestor && ancestor !== document.body;) {
    let labelledBy = ancestor.getAttribute("aria-labelledby");
    if (labelledBy) {
      let labelIds = labelledBy.split(/\s+/).filter(Boolean);
      for (let labelId of labelIds) {
        let labelElement = document.getElementById(labelId);
        if (isVisible(labelElement)) return labelElement
      }
    }
    let legend = ancestor.querySelector(":scope > legend");
    if (isVisible(legend)) return legend;
    ancestor = ancestor.parentElement
  }
  return null
}
function getFieldLabel(field, container) {
  let directLabel = findDirectLabel(field, container),
    directLabelText = cleanLabelText(directLabel?.textContent),
    groupLabelText = cleanLabelText(findGroupLabelElement(field)?.textContent),
    nameAttribute = getNameAttribute(field);
  if (directLabelText)
    return groupLabelText && /^(first|last|middle)$/i.test(directLabelText) && /name/i.test(groupLabelText)
      ? `${directLabelText} ${groupLabelText}`
      : /^first$/i.test(directLabelText) && /first_?name/i.test(nameAttribute)
        ? "First Name"
        : /^last$/i.test(directLabelText) && /last_?name/i.test(nameAttribute) ? "Last Name" : directLabelText;
  let ariaLabel = cleanLabelText(field.getAttribute("aria-label"));
  if (ariaLabel && isMeaningfulLabel(ariaLabel)) return ariaLabel;
  let ariaLabelledByText = cleanLabelText(getAriaLabelledByText(field));
  if (ariaLabelledByText && isMeaningfulLabel(ariaLabelledByText)) return ariaLabelledByText;
  let labelElement = findFieldLabelElement(field, container);
  return cleanLabelText(labelElement?.textContent)
}
function isFieldRequired(field, labelElement, container) {
  if (field.hasAttribute("required") || "true" === field.getAttribute("aria-required")) return true;
  let labelTexts = [
    labelElement?.textContent,
    findGroupLabelElement(field)?.textContent,
    findFieldLabelElement(field, container)?.textContent,
    container.textContent
  ];
  return labelTexts.some(text => /\*|\(\s*(required|erforderlich)\s*\)/i.test(text || ""))
}
function getOptionLabel(optionInput, container) {
  let forLabelText = stripAsterisks((findLabelFor(container, optionInput.id) || findLabelFor(document, optionInput.id))?.textContent);
  if (forLabelText) return forLabelText;
  let wrappingLabelText = stripAsterisks(optionInput.closest("label")?.textContent);
  if (wrappingLabelText) return wrappingLabelText;
  let ariaLabel = stripAsterisks(optionInput.getAttribute("aria-label"));
  return ariaLabel || stripAsterisks(optionInput.value)
}
function getGroupLabel(inputs, container) {
  let groupLabelElement = findGroupLabelElement(inputs[0]),
    groupLabelText = cleanLabelText(groupLabelElement?.textContent);
  if (groupLabelElement && groupLabelText) return { label: groupLabelText, $label: groupLabelElement };
  let optionLabels = inputs.map(input => getOptionLabel(input, container)),
    legend = container.querySelector("legend"),
    legendText = cleanLabelText(legend?.textContent);
  if (legendText) return { label: legendText, $label: legend };
  let candidates = Array.from(container.querySelectorAll("label, h1, h2, h3, h4, h5, h6, p, span, div"))
    .filter(isVisible);
  for (let candidate of candidates) {
    let candidateText = cleanLabelText(candidate.textContent);
    if (candidateText && (!optionLabels.includes(candidateText) || !(inputs.length > 1))) return { label: candidateText, $label: candidate }
  }
  let firstOptionLabel = optionLabels[0];
  return firstOptionLabel ? { label: firstOptionLabel, $label: container } : null
}
function getChoiceGroup(field, root) {
  let container = findFieldContainer(field, root),
    inputType = field.type,
    inputs = Array.from(container.querySelectorAll(`input[type="${inputType}"]`))
      .filter(input => isFillableField(input)),
    groupKey = field.name || field.id,
    group = groupKey && inputs.some(input => input.name === groupKey || input.id === groupKey)
      ? inputs.filter(input => input.name === groupKey || input.id === groupKey)
      : inputs;
  return { container: container, group: group }
}
function buildTextRule(field, root) {
  let container = findFieldContainer(field, root),
    nameAttribute = field.getAttribute("name")?.toLowerCase() || "",
    label = "first_name" === nameAttribute
      ? "First Name"
      : "last_name" === nameAttribute ? "Last Name" : getFieldLabel(field, container);
  if (!label) return null;
  let labelElement = findFieldLabelElement(field, container) || container,
    required = isFieldRequired(field, labelElement, container);
  return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $input: field,
    $label: labelElement
  }
}
function buildSelectRule(select, root) {
  let container = findFieldContainer(select, root),
    label = getFieldLabel(select, container);
  if (!label) return null;
  let labelElement = findFieldLabelElement(select, container) || container,
    options = Array
      .from(select.options)
      .filter(option => !option.disabled && !option.closest("optgroup[disabled]"))
      .map(option => stripAsterisks(option.textContent))
      .filter(optionText => optionText && !/^(select|please select)$/i.test(optionText));
  return {
    type: select.multiple ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT,
    label: label,
    required: isFieldRequired(select, labelElement, container),
    $input: select,
    $label: labelElement,
    options: options
  }
}
function buildChoiceRule(field, root) {
  let{ container: container, group: group } = getChoiceGroup(field, root),
    inputType = field.type;
  if (0 === group.length) return null;
  let groupLabel = getGroupLabel(group, container);
  if (!groupLabel?.label) return null;
  let options = group.map(input => getOptionLabel(input, container)).filter(Boolean);
  return "radio" === inputType
    ? {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: groupLabel.label,
      required: group.some(input => isFieldRequired(input, groupLabel.$label, container)),
      $input: group[0],
      $label: groupLabel.$label,
      $radioParent: container,
      options: options
    }
    : {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: groupLabel.label,
      required: group.some(input => isFieldRequired(input, groupLabel.$label, container)),
      $checkboxs: group,
      $input: group[0],
      $label: groupLabel.$label,
      options: options
    }
}
async function extractRules() {
  let form = findMainForm(),
    fields = Array.from(form.querySelectorAll(FORM_FIELD_SELECTOR)).filter(isFillableField),
    rules = [],
    processedFields = new Set;
  for (let field of fields)
    if (!processedFields.has(field)) {
      if (field instanceof HTMLInputElement && ["radio", "checkbox"].includes(field.type)) {
        let choiceRule = buildChoiceRule(field, form);
        if (choiceRule) {
          let{ group: group } = getChoiceGroup(field, form);
          group.forEach(input => processedFields.add(input)),
            rules.push(choiceRule)
        }
        continue
      }
      if (field instanceof HTMLSelectElement) {
        let selectRule = buildSelectRule(field, form);
        selectRule && (processedFields.add(field), rules.push(selectRule));
        continue
      }
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        let textRule = buildTextRule(field, form);
        textRule && (processedFields.add(field), rules.push(textRule))
      }
    }
  return rules
}
function getSelectedOptionText(select) {
  let selectedOption = select.options[select.selectedIndex] || Array.from(select.options).find(option => option.selected);
  return stripAsterisks(selectedOption?.textContent || select.value)
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxes = rule.$checkboxs.filter(checkbox => checkbox instanceof HTMLInputElement),
      checkedLabels = checkboxes.map((checkbox, index) => checkbox.checked ? stripAsterisks(rule.options?.[index] || "") : "")
        .filter(Boolean);
    return 0 === checkedLabels.length ? "" : 1 === checkedLabels.length ? checkedLabels[0] : checkedLabels
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let groupName = rule.$input?.name,
      checkedRadio = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]:checked'))
        .find(radio => !groupName || radio.name === groupName);
    return checkedRadio ? getOptionLabel(checkedRadio, rule.$radioParent) : ""
  }
  return rule.type === _enums.FIELD_TYPE.MULTI_SELECT
    ? Array
      .from(rule.$input.selectedOptions)
      .map(option => stripAsterisks(option.textContent))
      .filter(Boolean)
    : rule.type === _enums.FIELD_TYPE.SELECT
      ? getSelectedOptionText(rule.$input)
      : rule.type === _enums.FIELD_TYPE.TEXT && rule.$input.value || ""
}
async function getFormSnapshot() {
  let rules = await extractRules(), snapshot = {};
  for (let rule of rules) snapshot[rule.label] = getRuleValue(rule);
  return Object.assign(snapshot, getPersonioFileSnapshots()), snapshot
}
