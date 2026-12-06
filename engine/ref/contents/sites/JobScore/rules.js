var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "findRadioGroupByText", () => findRadioGroupByText),
  parcelHelpers.export(exports, "extractEmploymentRules", () => extractEmploymentRules),
  parcelHelpers.export(exports, "extractEducationRules", () => extractEducationRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "extractIframeFormRules", () => extractIframeFormRules);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _answers = require("./answers");
function isRichTextTextarea(element) {
  if ("TEXTAREA" !== element.tagName) return false;
  let textarea = element;
  return null !== textarea.closest(".js-section-cover-letter")
    || null !== textarea.closest(".fr-box")
    || "ApplyFlowRichEditor" === textarea.getAttribute("j-component")
    || null !== textarea.closest('[role="application"]')
}
function isFieldVisible(element) {
  let computedStyle = window.getComputedStyle(element);
  if ("none" === computedStyle.display) return !!isRichTextTextarea(element);
  if ("INPUT" === element.tagName && "hidden" === element.type || element.closest("script")) return false;
  let previewContainer = element.closest('[data-display="preview"]');
  if (previewContainer
    || element.classList.contains("js-hide")
    || element.closest(".js-hide")
    || !isRichTextTextarea(element) && (element.classList.contains("hide") || element.closest(".hide")))
    return false;
  let referredByContainer = element.closest(".js-referred-by-someone-container");
  if (referredByContainer) return false;
  let referralSourceContainer = element.closest("#source_referral, .referral-source");
  if (referralSourceContainer) return false;
  let current = element;
  for (; current && current !== document.body;) {
    let currentStyle = window.getComputedStyle(current),
      display = currentStyle.display;
    if (current.classList.contains("js-area-loader")) {
      current = current.parentElement;
      continue
    }
    if (current.hasAttribute("data-display") && "form" === current.getAttribute("data-display")) {
      if ("none" === display || "hidden" === currentStyle.visibility || "0" === currentStyle.opacity) return false;
      current = current.parentElement;
      continue
    }
    if (current.style && "none" === current.style.display || "none" === display) return false;
    let inlineStyle = current.getAttribute("style");
    if (inlineStyle && /display\s*:\s*none/i.test(inlineStyle)) return false;
    current = current.parentElement
  }
  return true
}
function isAncestorChainVisible(element) {
  let current = element;
  for (; current && current !== document.body;) {
    if (current.classList.contains("js-area-loader")) {
      current = current.parentElement;
      continue
    }
    let currentStyle = window.getComputedStyle(current);
    if (current.style?.display === "none"
      || "none" === currentStyle.display
      || "hidden" === currentStyle.visibility
      || "0" === currentStyle.opacity)
      return false;
    let inlineStyle = current.getAttribute("style");
    if (inlineStyle && /display\s*:\s*none/i.test(inlineStyle)) return false;
    current = current.parentElement
  }
  return true
}
function isElementHidden(element) {
  if (element.classList.contains("hide") || element.classList.contains("js-hide")) return true;
  let computedStyle = window.getComputedStyle(element);
  return element.style?.display === "none"
    || "none" === computedStyle.display
    || "hidden" === computedStyle.visibility
    || "0" === computedStyle.opacity
}
function getVisibleText(element) {
  let textParts = [], childNodes = Array.from(element.childNodes);
  if (0 === childNodes.length) return element.textContent?.trim() || "";
  for (let childNode of childNodes) {
    if (childNode.nodeType === Node.TEXT_NODE) {
      textParts.push(childNode.textContent || "");
      continue
    }
    if (childNode.nodeType === Node.ELEMENT_NODE) {
      let childElement = childNode;
      isElementHidden(childElement) || textParts.push(getVisibleText(childElement))
    }
  }
  return textParts.join(" ").replace(/\s+/g, " ").trim()
}
function isSourceField(fieldId, fieldName) {
  let trimmedId = (fieldId || "").trim(),
    trimmedName = (fieldName ?? "").trim();
  return trimmedId.startsWith("candidate_card_source_") && !trimmedId.includes("referral")
    || trimmedName.includes("candidate_card[source_") && !trimmedName.includes("referral")
}
async function extractRules(formSelector, shouldFallbackToForm = false) {
  let rules = [], form = document.querySelector(formSelector);
  if (!form && (shouldFallbackToForm && (form = document.querySelector("form")),
    !form)) return rules;
  let fields = form.querySelectorAll("input, select, textarea"),
    isQuestionsSection = formSelector.includes("js-section-questions") || formSelector.includes("questions"),
    processedCheckboxQuestions = new Set;
  for (let field of fields) {
    let element = field,
      elementId = element.id || "",
      elementName = element.getAttribute("name") || "",
      isSource = isSourceField(elementId, elementName);
    if (!isSource) {
      let referralContainer = element.closest("#source_referral, .referral-source");
      if (referralContainer) continue;
      let lowerId = elementId.toLowerCase(),
        lowerName = elementName.toLowerCase();
      if (lowerId.includes("source_referral") || lowerName.includes("source_referral")) continue
    }
    if (isSource && !isAncestorChainVisible(element) || !isQuestionsSection && !isFieldVisible(element)) continue;
    if (isQuestionsSection) {
      let otherFieldContainer = element.closest('[data-context="custom-question-mc-details"], .js-oneline-textfield-for-multiple-choice-container'),
        isOtherField = element.classList.contains("js-other-field")
          || !!otherFieldContainer
          || elementName.includes("candidate_answer_other[")
          || elementId.includes("candidate_answer_other_");
      if (isOtherField) {
        otherFieldContainer?.classList.contains("hide")
          || element.classList.contains("hide")
          || null !== element.closest(".hide")
          || otherFieldContainer && otherFieldContainer.closest(".hide"),
          otherFieldContainer && "none" === window.getComputedStyle(otherFieldContainer).display
            || window.getComputedStyle(element).display;
        continue
      }
    }
    if ("INPUT" === field.tagName && "checkbox" === field.type) {
      let checkboxQuestion = element.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
      if (checkboxQuestion) {
        if (processedCheckboxQuestions.has(checkboxQuestion)) continue;
        processedCheckboxQuestions.add(checkboxQuestion)
      }
    }
    let rule = await extractRule(element);
    rule && rules.push(rule)
  }
  return rules
}
function getFallbackLabel(element) {
  if ("INPUT" === element.tagName) {
    let input = element;
    if (input.placeholder && input.placeholder.trim()) return input.placeholder.trim()
  } else if ("TEXTAREA" === element.tagName) {
    let textarea = element;
    if (textarea.placeholder && textarea.placeholder.trim()) return textarea.placeholder.trim()
  } else if ("SELECT" === element.tagName) {
    let select = element;
    if (select.options && select.options.length > 0) {
      let firstOption = select.options[0];
      if (firstOption && firstOption.textContent && firstOption.textContent.trim()) return firstOption.textContent.trim()
    }
  }
  if (element.id && element.id.trim()) return element.id.trim();
  if ("name" in element && element.name) {
    let fieldName = element.name;
    if (fieldName && fieldName.trim()) return fieldName.trim()
  }
  return ""
}
function getFieldValue(element) {
  if ("INPUT" === element.tagName) {
    let input = element;
    if ("checkbox" === input.type) return input.checked ? "Yes" : "No";
    if ("radio" === input.type) {
      let checkedRadio = document.querySelector(`input[type="radio"][name="${input.name}"]:checked`);
      return checkedRadio?.value || ""
    }
    return input.value || ""
  }
  if ("SELECT" === element.tagName) {
    let select = element;
    return select.options[select.selectedIndex]?.textContent?.trim() || ""
  }
  return "TEXTAREA" === element.tagName && element.value || ""
}
function getFieldLabelText(element) {
  let labelElement = findLabelElement(element);
  if (labelElement) {
    let labelText = getVisibleText(labelElement);
    if (labelText) {
      let labelFormGroup = labelElement.closest(".js-form-group"),
        elementFormGroup = element.closest(".js-form-group");
      if (!labelFormGroup || !elementFormGroup || labelFormGroup === elementFormGroup) return labelText
    }
  }
  return getFallbackLabel(element) || null
}
async function extractRule(element) {
  let labelElement,
    fieldType,
    foundLabel = findLabelElement(element),
    label = "";
  if (foundLabel) label = getVisibleText(foundLabel), labelElement = foundLabel;
  else {
    if (!(label = getFallbackLabel(element))) return null;
    labelElement = element
  }
  let isRequired = foundLabel ? isRequiredField(foundLabel) : isRequiredField(labelElement),
    inputElement = null;
  if ("BUTTON" === element.tagName && "listbox" === element.getAttribute("aria-haspopup")) {
    fieldType = _enums.FIELD_TYPE.LISTBOX, inputElement = element;
    let listboxOptions = await getListboxOptions(element);
    return {
      label: label,
      type: _enums.FIELD_TYPE.LISTBOX,
      required: isRequired,
      options: listboxOptions,
      $input: inputElement,
      $label: labelElement
    }
  }
  let formGroup = element.closest(".js-form-group");
  if (formGroup) {
    let multiSelect = formGroup.querySelector('[class*="multi-select"], [class*="multiselect"], [data-multi-select]');
    if (multiSelect && (multiSelect.contains(element) || element === multiSelect)) {
      fieldType = _enums.FIELD_TYPE.MULTI_SELECT,
        inputElement = element;
      let multiSelectOptions = await getMultiSelectOptions(multiSelect);
      return {
        label: label,
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        required: isRequired,
        options: multiSelectOptions,
        $input: inputElement,
        $label: labelElement
      }
    }
  }
  if ("INPUT" === element.tagName) {
    let input = element;
    if ("checkbox" === input.type) {
      let checkboxQuestion = input.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
      if (checkboxQuestion) {
        let checkboxOptions = getCheckboxQuestionOptions(checkboxQuestion),
          questionColumn = checkboxQuestion.closest('.js-col-md-6[data-context="custom-question-col"]'),
          questionLabel = label;
        if (questionColumn) {
          let controlLabel = questionColumn.querySelector("label.js-control-label");
          controlLabel && (questionLabel = controlLabel.textContent?.trim() || label)
        }
        return checkboxQuestion.querySelector('input[type="checkbox"]'),
          {
            label: questionLabel,
            type: _enums.FIELD_TYPE.SELECT,
            required: isRequired,
            options: checkboxOptions,
            $input: checkboxQuestion,
            $label: questionColumn?.querySelector("label.js-control-label") || labelElement
          }
      }
      return fieldType = _enums.FIELD_TYPE.CHECKBOX,
        getCheckboxOptions(element),
        {
          label: label,
          type: _enums.FIELD_TYPE.CHECKBOX,
          required: isRequired,
          options: [],
          $input: element,
          $label: labelElement,
          $checkboxs: []
        }
    }
    if ("radio" === input.type) {
      fieldType = _enums.FIELD_TYPE.RADIOGROUP;
      let radioParent = findRadioParent(element),
        radioOptions = getRadioOptions(radioParent);
      return {
        label: label,
        type: _enums.FIELD_TYPE.RADIOGROUP,
        required: isRequired,
        options: radioOptions,
        $input: element,
        $label: labelElement,
        $radioParent: radioParent
      }
    }
    fieldType = input.closest('[data-candidate-question-type="number"]') ? _enums.FIELD_TYPE.NUMBER : _enums.FIELD_TYPE.TEXT,
      inputElement = input
  } else if ("SELECT" === element.tagName) {
    fieldType = _enums.FIELD_TYPE.SELECT, inputElement = element;
    let selectOptions = await getSelectOptions(inputElement);
    return {
      label: label,
      type: _enums.FIELD_TYPE.SELECT,
      required: isRequired,
      options: selectOptions,
      $input: inputElement,
      $label: labelElement
    }
  } else {
    if ("TEXTAREA" !== element.tagName) return null;
    fieldType = _enums.FIELD_TYPE.TEXT, inputElement = element
  }
  let rule = {
    label: label,
    type: fieldType,
    required: isRequired,
    $input: inputElement,
    $label: labelElement
  };
  return "What is your desired compensation?" === label
    && (rule.description = "Please return the desired compensation as a number (digits only)"),
    "What salary are you seeking for this position?" === label
      && (rule.description = "Please return the desired salary as a number (digits only)"),
    "What is your desired base salary?" === label
      && (rule.description = "Please return the desired base salary as a number (digits only)"),
    "What is your desired salary range?" === label
      && (rule.description = "Please return the desired base salary as a range, not an exact number."),
    rule
}
function isRequiredField(element) {
  if (element && element.classList.contains("js-required")) return true;
  let text = element.textContent || "";
  if (text.includes("*") || text.includes("✱")) return true;
  let requiredMarker = element.querySelector('[aria-required="true"], .required, [class*="required"]');
  if (requiredMarker) return true;
  if ("INPUT" === element.tagName || "SELECT" === element.tagName || "TEXTAREA" === element.tagName) {
    let field = element;
    if (field.hasAttribute("required") || "true" === field.getAttribute("aria-required")) return true;
    let formGroup = element.closest(".js-form-group");
    if (formGroup) {
      let requiredIndicator = formGroup.querySelector('.js-required, [class*="required"]');
      if (requiredIndicator) return true
    }
  }
  return false
}
function hasRequiredMarker(container) {
  return container.querySelectorAll('.js-required, [required], *[aria-required="true"]').length > 0
}
function findRadioParent(radio) {
  if (radio.parentElement
    && (radio.parentElement.querySelector(`input[type="radio"][name="${radio.name}"]`)
      || radio.closest('[role="radiogroup"]')))
    return radio.closest('[role="radiogroup"]') || radio.parentElement;
  let radios = document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`);
  return radios.length > 0 ? radios[0].parentElement || document.body : radio.parentElement || document.body
}
function getRadioOptions(radioParent) {
  let radios = radioParent.querySelectorAll('input[type="radio"]'),
    options = [];
  return radios.forEach(radio => {
    let radioId = radio.id;
    if (radioId) {
      let label = document.querySelector(`label[for="${radioId}"]`);
      label && label.textContent && options.push(label.textContent.trim())
    }
    if (radio.nextElementSibling?.nodeType === Node.ELEMENT_NODE) {
      let nextSibling = radio.nextElementSibling;
      "LABEL" === nextSibling.tagName && nextSibling.textContent && options.push(nextSibling.textContent.trim())
    }
  }),
    options
}
function findRadioGroupByText(container, text, radioSelector) {
  let allElements = container.querySelectorAll("*"),
    labelElement = null;
  for (let node of Array.from(allElements)) {
    let element = node, elementText = element.textContent || "";
    if (elementText.includes(text)) {
      if ("STRONG" === element.tagName || "P" === element.tagName) {
        labelElement = element;
        break
      }
      labelElement || (labelElement = element)
    }
  }
  if (!labelElement) return null;
  let section = labelElement.closest(".js-fieldset") || labelElement.closest(".js-area-container") || container,
    radioParent = section.querySelector(radioSelector);
  if (!radioParent) return null;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  if (0 === radios.length) return null;
  let options = getRadioOptions(radioParent),
    label = labelElement.textContent?.trim() || text;
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: label,
    required: hasRequiredMarker(radioParent),
    $label: labelElement,
    options: options,
    $radioParent: radioParent,
    $input: radios.length > 0 ? radios[0] : radioParent
  }
}
function getCheckboxOptions(container) {
  let options = [],
    checkboxes = container.querySelectorAll('input[type="checkbox"]');
  return checkboxes.forEach(checkbox => {
    options.push(checkbox.textContent?.trim() || "")
  }),
    options
}
function getCheckboxQuestionOptions(checkboxQuestion) {
  let options = [],
    checkboxes = checkboxQuestion.querySelectorAll('input[type="checkbox"]');
  return checkboxes.forEach(node => {
    let checkbox = node, checkboxId = checkbox.id;
    if (checkboxId) {
      let label = document.querySelector(`label[for="${checkboxId}"]`);
      if (label && label.textContent) {
        let labelText = label.textContent.trim();
        labelText && options.push(labelText)
      }
    }
    if (!checkboxId || !document.querySelector(`label[for="${checkboxId}"]`)) {
      let checkboxContainer = checkbox.closest(".js-checkbox-container");
      if (checkboxContainer) {
        let controlLabel = checkboxContainer.querySelector("label.js-control-label");
        if (controlLabel && controlLabel.textContent) {
          let controlLabelText = controlLabel.textContent.trim();
          controlLabelText && !options.includes(controlLabelText) && options.push(controlLabelText)
        }
      }
    }
  }),
    options
}
function findLabelElement(element) {
  let elementId = element.id;
  if (elementId) {
    let labelFor = document.querySelector(`label[for="${elementId}"]`);
    if (labelFor) return labelFor
  }
  let formGroup = element.closest(".js-form-group");
  if (formGroup) {
    let controlLabel = formGroup.querySelector("label.js-control-label");
    if (controlLabel) return controlLabel
  }
  let areaContainer = element.closest(".js-section-cover-letter, .js-area-container");
  if (areaContainer) {
    let headingSpan = areaContainer.querySelector(".js-area-heading span");
    if (headingSpan && headingSpan.textContent?.trim()) return headingSpan;
    let noHeaderSpan = areaContainer.querySelector(".js-no-header-label-container span");
    if (noHeaderSpan && noHeaderSpan.textContent?.trim()) return noHeaderSpan;
    let spans = Array.from(areaContainer.querySelectorAll("span"));
    for (let span of spans) {
      let spanText = span.textContent?.trim();
      if (spanText
        && !span.classList.contains("fr-sr-only")
        && null !== span.offsetParent
        && element.compareDocumentPosition(span) & Node.DOCUMENT_POSITION_PRECEDING)
        return span
    }
  }
  let ancestor = element.parentElement;
  for (; ancestor;) {
    let controlLabels = Array.from(ancestor.querySelectorAll("label.js-control-label")),
      closestLabel = null;
    for (let candidateLabel of controlLabels)
      ancestor.contains(candidateLabel)
        && ancestor.contains(element)
        && element.compareDocumentPosition(candidateLabel) & Node.DOCUMENT_POSITION_PRECEDING
        && (closestLabel
          ? (element.compareDocumentPosition(closestLabel),
            element.compareDocumentPosition(candidateLabel),
            candidateLabel.compareDocumentPosition(closestLabel) & Node.DOCUMENT_POSITION_FOLLOWING
              && (closestLabel = candidateLabel))
          : closestLabel = candidateLabel);
    if (closestLabel) return closestLabel;
    ancestor = ancestor.parentElement
  }
  let sibling = element.previousElementSibling;
  for (; sibling;) {
    if ("LABEL" === sibling.tagName
      || "SPAN" === sibling.tagName && sibling.textContent?.trim() && !sibling.classList.contains("fr-sr-only"))
      return sibling;
    sibling = sibling.previousElementSibling
  }
  let wrappingLabel = element.closest("label");
  return wrappingLabel || null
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
async function getListboxOptions(button) {
  let options = [];
  try {
    let listboxId = button.getAttribute("aria-controls"),
      listbox = null;
    if (listboxId && (listbox = document.getElementById(listboxId)),
      !listbox) {
      let listboxes = document.querySelectorAll('ul[role="listbox"], div[role="listbox"]');
      for (let node of Array.from(listboxes)) {
        let candidateListbox = node;
        if (null !== candidateListbox.offsetParent) {
          listbox = candidateListbox;
          break
        }
      }
    }
    if (listbox && null !== listbox.offsetParent
      || (button.click(),
        await (0, _delay.delay)(300),
        listboxId && (listbox = document.getElementById(listboxId)),
        listbox || (listbox = document.querySelector('ul[role="listbox"], div[role="listbox"]'))),
      listbox) {
      let optionElements = listbox.querySelectorAll('li[role="option"], div[role="option"], option');
      optionElements.forEach(optionElement => {
        let optionText = optionElement.textContent?.trim();
        optionText && "" !== optionText && options.push(optionText)
      }),
        "true" === button.getAttribute("aria-expanded") && (button.click(), await (0, _delay.delay)(100))
    }
  } catch (error) {}
  return options
}
async function getMultiSelectOptions(multiSelect) {
  let options = [];
  try {
    let optionElements = multiSelect.querySelectorAll('li[role="option"], div[role="option"], option, [class*="option"]');
    if (optionElements.forEach(optionElement => {
      let optionText = optionElement.textContent?.trim();
      optionText && "" !== optionText && options.push(optionText)
    }),
      0 === options.length) {
      let trigger = multiSelect.querySelector('input, button, [role="combobox"]');
      if (trigger) {
        trigger.click(), await (0, _delay.delay)(300);
        let openedOptionElements = document.querySelectorAll('li[role="option"], div[role="option"], option, [class*="option"]');
        openedOptionElements.forEach(openedOption => {
          let openedOptionText = openedOption.textContent?.trim();
          openedOptionText && "" !== openedOptionText && options.push(openedOptionText)
        }),
          trigger && (trigger.click(), await (0, _delay.delay)(100))
      }
    }
  } catch (error) {}
  return options
}
function getFieldType(element) {
  switch (element.tagName) {
    case "INPUT": {
      let inputType = element.type.toLowerCase();
      if ("checkbox" === inputType) return _enums.FIELD_TYPE.CHECKBOX;
      if ("radio" === inputType) return _enums.FIELD_TYPE.RADIOGROUP;
      return _enums.FIELD_TYPE.TEXT
    }
    case "SELECT":
      return _enums.FIELD_TYPE.SELECT;
    default:
      return _enums.FIELD_TYPE.TEXT
  }
}
async function createChildRule(element, label, fieldType) {
  let rule = {
    label: label,
    type: fieldType,
    required: element.required,
    $label: element,
    $input: element
  };
  if (fieldType === _enums.FIELD_TYPE.SELECT && "SELECT" === element.tagName) {
    let select = element,
      isDateSelect = (0, _answers.isDateSelectField)(select, (select.name || "").toLowerCase(), label.toLowerCase());
    isDateSelect || (rule.options = await getSelectOptions(select))
  }
  return rule
}
function buildChildOptions(childRules) {
  return childRules.map(rule => {
    let option = { type: rule.type, label: rule.label };
    if ((rule.type === _enums.FIELD_TYPE.SELECT
        || rule.type === _enums.FIELD_TYPE.CHECKBOX
        || rule.type === _enums.FIELD_TYPE.RADIOGROUP)
      && "options" in rule
      && Array.isArray(rule.options)) {
      let ruleOptions = rule.options;
      ruleOptions.length > 0 && "string" == typeof ruleOptions[0] && (option.options = ruleOptions)
    }
    return rule.type === _enums.FIELD_TYPE.DATE && "description" in rule && (option.description = rule.description),
      option
  })
}
async function extractEmploymentRules(containerSelector) {
  let rules = [],
    container = document.querySelector(containerSelector);
  if (!container) return rules;
  async function extractChildRule(element) {
    let label = getFallbackLabel(element);
    return label ? await createChildRule(element, label, getFieldType(element)) : null
  }
  let titleInputs = Array.from(container.querySelectorAll('input[name="title"]'));
  if (0 === titleInputs.length) return rules;
  for (let i = 0; i < titleInputs.length; i++) {
    let titleInput = titleInputs[i],
      employerWrapper = titleInput.closest(".employer_wrapper");
    if (!employerWrapper) continue;
    let employerTitleInputs = Array.from(employerWrapper.querySelectorAll('input[name="title"]')),
      positionIndex = employerTitleInputs.indexOf(titleInput);
    employerTitleInputs.length;
    let experienceRow = titleInput.closest(".js-experience-row");
    if (!experienceRow) continue;
    let children = [],
      processedElements = new Set,
      rowFields = Array.from(experienceRow.querySelectorAll("input, select, textarea"));
    for (let rowField of rowFields) {
      if (processedElements.has(rowField)) continue;
      let childRule = await extractChildRule(rowField);
      childRule && (children.push(childRule), processedElements.add(rowField))
    }
    if (0 === positionIndex) {
      let employerFields = Array.from(employerWrapper.querySelectorAll("input, select, textarea"))
        .filter(candidate => {
          let candidateName = candidate.getAttribute("name")?.toLowerCase() || "";
          return candidateName.includes("employer") || candidateName.includes("company")
        });
      for (let employerField of employerFields) {
        if (processedElements.has(employerField)) continue;
        let employerRule = await extractChildRule(employerField);
        employerRule && (children.unshift(employerRule),
          processedElements.add(employerField))
      }
    }
    if (0 === children.length) continue;
    let options = buildChildOptions(children),
      isRequired = children.some(child => child.required),
      employmentRule = {
        label: "Employment",
        children: children,
        required: isRequired,
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        options: options
      };
    rules.push(employmentRule)
  }
  return rules
}
async function extractEducationRules(containerSelector) {
  let rules = [],
    container = document.querySelector(containerSelector);
  if (!container) return rules;
  async function extractChildRule(element) {
    let label = getFallbackLabel(element);
    if ("SELECT" === element.tagName) {
      let select = element,
        selectName = select.name?.toLowerCase() || "";
      selectName.includes("graduation_date") || selectName.includes("graduation")
        ? label = "End"
        : (selectName.includes("degree_id") || selectName.includes("degree") && !selectName.includes("major"))
          && (label = "Degree")
    }
    if ("INPUT" === element.tagName) {
      let input = element, inputName = input.name?.toLowerCase() || "";
      inputName.includes("school") ? label = "School" : inputName.includes("major") && (label = "Major")
    }
    return label ? await createChildRule(element, label, getFieldType(element)) : null
  }
  let educationRows = Array.from(container.querySelectorAll('[data-context="education-row"]'));
  if (0 === educationRows.length) return rules;
  for (let i = 0; i < educationRows.length; i++) {
    let educationRow = educationRows[i],
      rowFields = educationRow.querySelectorAll("input, select, textarea"),
      children = [];
    for (let node of rowFields) {
      let rowField = node;
      if (!isFieldVisible(rowField)) continue;
      let childRule = await extractChildRule(rowField);
      childRule && children.push(childRule)
    }
    if (0 === children.length) continue;
    let options = buildChildOptions(children),
      isRequired = children.some(child => child.required),
      educationRule = {
        label: "Education",
        children: children,
        required: isRequired,
        type: _enums.FIELD_TYPE.EDUCATION,
        options: options
      };
    rules.push(educationRule)
  }
  return rules
}
async function getFormSnapshot() {
  let snapshot = {},
    fields = document.querySelectorAll("input, select, textarea"),
    processedElements = new Set,
    processedCheckboxQuestions = new Set;
  for (let node of fields) {
    let element = node;
    if (element.closest(".js-area-container.experience") || element.closest(".js-area-container.education"))
      continue;
    let elementId = element.id ?? "",
      elementName = element.name ?? "",
      isSource = isSourceField(String(elementId), String(elementName));
    if (!isSource && element.closest("#source_referral, .referral-source") || isSource && !isAncestorChainVisible(element)) continue;
    let isInQuestionsSection = null !== element.closest(".js-section-questions");
    if (!isInQuestionsSection && !isSource && !isFieldVisible(element)) continue;
    if (isInQuestionsSection) {
      let otherFieldContainer = element.closest('[data-context="custom-question-mc-details"], .js-oneline-textfield-for-multiple-choice-container'),
        isOtherField = element.classList.contains("js-other-field") || !!otherFieldContainer;
      if (isOtherField) {
        let isHiddenByClass = otherFieldContainer?.classList.contains("hide")
            || element.classList.contains("hide")
            || null !== element.closest(".hide")
            || otherFieldContainer && null !== otherFieldContainer.closest(".hide"),
          isHiddenByStyle = otherFieldContainer && "none" === window.getComputedStyle(otherFieldContainer).display
            || "none" === window.getComputedStyle(element).display;
        if (isHiddenByClass || isHiddenByStyle || !isFieldVisible(element)) continue
      }
    }
    if (isInQuestionsSection && "INPUT" === element.tagName && "checkbox" === element.type) {
      let checkboxQuestion = element.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
      if (checkboxQuestion) {
        if (processedCheckboxQuestions.has(checkboxQuestion)) continue;
        processedCheckboxQuestions.add(checkboxQuestion);
        let questionColumn = checkboxQuestion.closest('.js-col-md-6[data-context="custom-question-col"]'),
          questionLabelElement = questionColumn?.querySelector("label.js-control-label"),
          questionLabel = questionLabelElement?.textContent?.trim() || getFieldLabelText(element) || "";
        if (!questionLabel) continue;
        let checkedLabels = [],
          checkboxes = Array.from(checkboxQuestion.querySelectorAll('input[type="checkbox"]'));
        for (let checkbox of checkboxes) {
          if (!checkbox.checked) continue;
          let checkboxId = checkbox.id, checkboxLabel = "";
          if (checkboxId) {
            let checkboxLabelElement = document.querySelector(`label[for="${checkboxId}"]`);
            checkboxLabel = checkboxLabelElement?.textContent?.trim() || ""
          }
          checkboxLabel || (checkboxLabel = checkbox.value || ""),
            checkboxLabel && checkedLabels.push(checkboxLabel)
        }
        checkedLabels.length > 0 && (snapshot[questionLabel] = checkedLabels.join(", "));
        continue
      }
      let singleQuestionColumn = element.closest('.js-col-md-6[data-context="custom-question-col"]'),
        singleLabelElement = singleQuestionColumn?.querySelector("label.js-control-label"),
        singleLabel = singleLabelElement?.textContent?.trim() || getFieldLabelText(element) || "";
      if (singleLabel) {
        let singleCheckbox = element, singleCheckboxLabel = "";
        if (singleCheckbox.id) {
          let singleCheckboxLabelElement = document.querySelector(`label[for="${singleCheckbox.id}"]`);
          singleCheckboxLabel = singleCheckboxLabelElement?.textContent?.trim() || ""
        }
        snapshot[singleLabel] = singleCheckbox.checked ? singleCheckboxLabel || "Yes" : "No",
          processedElements.add(element);
        continue
      }
    }
    if (processedElements.has(element)) continue;
    let label = getFieldLabelText(element);
    if (!label) continue;
    let value = getFieldValue(element);
    if (value) {
      if (undefined !== snapshot[label] && snapshot[label] !== value) {
        let fieldName = element.name;
        if (fieldName) {
          let labelWithName = `${label} (${fieldName})`;
          snapshot[labelWithName] = value
        } else {
          let fieldId = element.id;
          fieldId ? snapshot[`${label} (${fieldId})`] = value : snapshot[label] = value
        }
      } else snapshot[label] = value
    }
    processedElements.add(element)
  }
  let experienceContainer = document.querySelector(".js-area-container.experience[data-display='form']")
    || document.querySelector(".js-area-container.experience[data-display='preview']")
    || document.querySelector(".js-area-container.experience");
  if (experienceContainer) {
    let titleInputs = Array.from(experienceContainer.querySelectorAll('input[name="title"]')),
      employmentEntries = [];
    for (let i = 0; i < titleInputs.length; i++) {
      let titleInput = titleInputs[i],
        employerWrapper = titleInput.closest(".employer_wrapper");
      if (!employerWrapper) continue;
      let experienceRow = titleInput.closest(".js-experience-row");
      if (!experienceRow) continue;
      let employerTitleInputs = Array.from(employerWrapper.querySelectorAll('input[name="title"]')),
        positionIndex = employerTitleInputs.indexOf(titleInput),
        employmentEntry = {},
        processedRowFields = new Set,
        rowFields = Array.from(experienceRow.querySelectorAll("input, select, textarea"));
      for (let rowField of rowFields) {
        if (processedRowFields.has(rowField)) continue;
        let rowFieldLabel = getFallbackLabel(rowField),
          rowFieldName = rowField.name?.toLowerCase() || "";
        if (rowFieldName.includes("title")
          ? rowFieldLabel = "Title"
          : rowFieldName.includes("position_start_date") || rowFieldName.includes("start") && !rowFieldName.includes("end")
            ? rowFieldLabel = "Start"
            : (rowFieldName.includes("position_end_date") || rowFieldName.includes("end") && !rowFieldName.includes("start"))
              && (rowFieldLabel = "End"),
          rowFieldLabel) {
          let rowFieldValue = getFieldValue(rowField);
          rowFieldValue && (employmentEntry[rowFieldLabel] = rowFieldValue)
        }
        processedRowFields.add(rowField)
      }
      if (0 === positionIndex) {
        let employerFields = Array.from(employerWrapper.querySelectorAll("input, select, textarea"))
          .filter(candidate => {
            let candidateName = candidate.getAttribute("name")?.toLowerCase() || "";
            return candidateName.includes("employer") || candidateName.includes("company")
          });
        for (let employerField of employerFields) {
          if (processedRowFields.has(employerField)) continue;
          let employerLabel = getFallbackLabel(employerField),
            employerFieldName = employerField.name?.toLowerCase() || "";
          if ((employerFieldName.includes("employer") || employerFieldName.includes("company")) && (employerLabel = "Employer"),
            employerLabel) {
            let employerValue = getFieldValue(employerField);
            employerValue && (employmentEntry[employerLabel] = employerValue)
          }
          processedRowFields.add(employerField)
        }
      }
      Object.keys(employmentEntry).length > 0 && employmentEntries.push(employmentEntry)
    }
    employmentEntries.length > 0 && (snapshot.employment = employmentEntries)
  }
  let educationPreview = document.querySelector('.js-area-container.education[data-display="preview"]'),
    educationForm = document.querySelector('.js-area-container.education[data-display="form"]'),
    findEducationRows = educationContainer => {
      let contextRows = Array.from(educationContainer.querySelectorAll('[data-context="education-row"]'));
      if (contextRows.length > 0) return contextRows;
      let classRows = Array.from(educationContainer.querySelectorAll(".js-education-row, .education-row, .education_row, .edu-row, .edu_row"));
      if (classRows.length > 0) return classRows;
      let namedFields = Array.from(educationContainer.querySelectorAll("input[name], select[name], textarea[name]")),
        rowSet = new Set;
      for (let namedField of namedFields) {
        let namedFieldName = namedField.name?.toLowerCase?.() || "";
        if (!namedFieldName.includes("school")
          && !namedFieldName.includes("major")
          && !namedFieldName.includes("degree")
          && !namedFieldName.includes("graduation")
          && !namedFieldName.includes("education"))
          continue;
        let rowElement = namedField.closest("[data-context]")
          || namedField.closest(".js-form-row, .js-row, .row")
          || namedField.closest("li, tr, fieldset");
        rowElement && rowSet.add(rowElement)
      }
      return rowSet.size > 0 ? Array.from(rowSet) : [educationContainer]
    },
    readEducationFromForm = formContainer => {
      if (!formContainer) return [];
      let educationEntries = [];
      for (let educationRow of findEducationRows(formContainer)) {
        let educationFields = educationRow.querySelectorAll("input, select, textarea"),
          educationEntry = {};
        for (let educationNode of educationFields) {
          let educationField = educationNode;
          if ("INPUT" === educationField.tagName && "hidden" === educationField.type) continue;
          let educationLabel = getFallbackLabel(educationField),
            educationFieldName = educationField.name?.toLowerCase() || "";
          "SELECT" === educationField.tagName
            ? educationFieldName.includes("graduation_date") || educationFieldName.includes("graduation")
              ? educationLabel = "End"
              : (educationFieldName.includes("degree_id")
                  || educationFieldName.includes("degree") && !educationFieldName.includes("major"))
                && (educationLabel = "Degree")
            : "INPUT" === educationField.tagName
              && (educationFieldName.includes("school")
                ? educationLabel = "School"
                : educationFieldName.includes("major") && (educationLabel = "Major"));
          let educationValue = getFieldValue(educationField);
          educationLabel && educationValue && (educationEntry[educationLabel] = educationValue)
        }
        "string" == typeof educationEntry.School && educationEntry.School.trim() && educationEntries.push(educationEntry)
      }
      return educationEntries
    },
    readEducationFromPreview = previewContainer => {
      if (!previewContainer) return [];
      let previewEntries = [],
        previewRows = Array.from(previewContainer.querySelectorAll('.js-row[data-context="area-content"]'));
      for (let previewRow of previewRows) {
        let previewEntry = {},
          yearMatch = (previewRow.textContent?.trim() || "").match(/\b(19|20)\d{2}\b/);
        yearMatch && (previewEntry.End = yearMatch[0]);
        let schoolName = previewRow.querySelector("strong")?.textContent?.trim() || "";
        schoolName && (previewEntry.School = schoolName);
        let degreeText = previewRow.querySelector(".js-form-group")?.textContent?.replace(/\s+/g, " ").trim() || "";
        if (degreeText) {
          let degreeMatch = degreeText.match(/^(.*?)\s+in\s+(.*)$/i);
          if (degreeMatch) {
            let degree = degreeMatch[1]?.trim(),
              major = degreeMatch[2]?.trim();
            degree && (previewEntry.Degree = degree),
              major && (previewEntry.Major = major)
          } else previewEntry.Degree = degreeText
        }
        Object.keys(previewEntry).length > 0 && previewEntries.push(previewEntry)
      }
      return previewEntries
    },
    educationArea = document.querySelector(".js-area-container.education"),
    formEducation = readEducationFromForm(educationForm || (educationArea?.getAttribute("data-display") !== "preview" ? educationArea : null)),
    education = formEducation.length > 0
      ? formEducation
      : readEducationFromPreview(educationPreview || (educationArea?.getAttribute("data-display") === "preview" ? educationArea : null));
  return education.length > 0 && (snapshot.education = education), snapshot
}
function extractRadioSectionRule(section, defaultLabel, radioSelector) {
  if (!section) return null;
  let labelElement = null;
  (labelElement = section.querySelector("span.js-required"))
    || (labelElement = section.querySelector(".js-area-heading .js-required")),
    labelElement || (labelElement = section.querySelector(".js-area-heading")),
    labelElement || (labelElement = section.querySelector("strong"));
  let radioParent = section.querySelector(radioSelector);
  if (!radioParent) return null;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  if (0 === radios.length) return null;
  let options = [];
  radios.forEach(radio => {
    let optionText = null, radioId = radio.id;
    if (radioId) {
      let labelFor = radioParent.querySelector(`label[for="${radioId}"]`) || document.querySelector(`label[for="${radioId}"]`);
      labelFor && labelFor.textContent && (optionText = labelFor.textContent.trim())
    }
    if (!optionText && radio.nextElementSibling?.nodeType === Node.ELEMENT_NODE) {
      let nextSibling = radio.nextElementSibling;
      "LABEL" === nextSibling.tagName && nextSibling.textContent && (optionText = nextSibling.textContent.trim())
    }
    if (!optionText) {
      let radioWrapper = radio.closest(".js-row, .js-col-md-12, div");
      if (radioWrapper) {
        let wrapperLabel = radioWrapper.querySelector(`label[for="${radioId}"]`) || radioWrapper.querySelector("label");
        wrapperLabel && wrapperLabel.textContent && (optionText = wrapperLabel.textContent.trim())
      }
    }
    optionText && !options.includes(optionText) && options.push(optionText)
  });
  let label = defaultLabel;
  if (labelElement) {
    if ("SPAN" === labelElement.tagName && labelElement.classList.contains("js-required")) label = labelElement.textContent?.trim() || defaultLabel;
    else {
      let requiredSpan = labelElement.querySelector("span.js-required");
      label = requiredSpan ? requiredSpan.textContent?.trim() || defaultLabel : labelElement.textContent?.trim() || defaultLabel
    }
  }
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: label,
    required: hasRequiredMarker(section),
    $label: labelElement || section,
    options: options,
    $radioParent: radioParent,
    $input: radios.length > 0 ? radios[0] : radioParent
  }
}
let EEO_SELECTORS = {
  gender: "#genderSection",
  race: "#raceSection",
  protectedVeteran: '[data-context-invalidate="protected_veteran_id"]',
  disability: "#desabilitySection",
  disabilityRadio: '[data-context-invalidate="disability2014_id"]',
  fullName: "#candidate_card_full_name"
};
function extractGenderRule(form) {
  let genderSection = form.querySelector(EEO_SELECTORS.gender);
  return genderSection ? extractRadioSectionRule(genderSection, "Gender", '[data-context-invalidate="gender_id"]') : null
}
function extractRaceRule(form) {
  let raceSection = form.querySelector(EEO_SELECTORS.race);
  return raceSection
    ? extractRadioSectionRule(
      raceSection,
      "Race/Ethnic Identification",
      '[data-context-invalidate="race_id"]'
    )
    : null
}
function extractProtectedVeteranRule(form) {
  let veteranRadioParent = form.querySelector(EEO_SELECTORS.protectedVeteran);
  if (!veteranRadioParent) return null;
  let listItem = veteranRadioParent.closest("li"),
    section = veteranRadioParent.closest(".js-fieldset")
      || listItem?.closest(".js-fieldset")
      || veteranRadioParent.closest(".js-area-container")
      || listItem;
  if (!section) return null;
  let label = "Protected Veteran";
  if (listItem) {
    let listItemClone = listItem.cloneNode(true),
      clonedRadioParent = listItemClone.querySelector(EEO_SELECTORS.protectedVeteran);
    clonedRadioParent && clonedRadioParent.remove(),
      label = (listItemClone.textContent?.trim() || "").replace(/\s+/g, " ").trim() || label
  }
  let rule = extractRadioSectionRule(section, label, EEO_SELECTORS.protectedVeteran);
  return rule && listItem && "Protected Veteran" !== label && (rule.label = label, rule.$label = listItem),
    rule
}
function extractDisabilityRule(form) {
  let disabilitySection = form.querySelector(EEO_SELECTORS.disability)
    || form.querySelector(EEO_SELECTORS.disabilityRadio)?.closest(".js-area-container");
  if (!disabilitySection) return null;
  let rule = extractRadioSectionRule(
    disabilitySection,
    "How do I know if I have a disability?",
    EEO_SELECTORS.disabilityRadio
  );
  if (rule) {
    let questionElement = Array.from(disabilitySection.querySelectorAll("*"))
      .find(element => (element.textContent || "").includes("How do I know if I have a disability?"));
    questionElement && (rule.label = "How do I know if I have a disability?",
      rule.$label = questionElement)
  }
  return rule
}
function extractFullNameRule(form) {
  let fullNameInput = form.querySelector(EEO_SELECTORS.fullName);
  if (!fullNameInput) return null;
  let labelElement = null,
    label = "Your Name",
    inputRow = fullNameInput.closest(".js-row");
  if (inputRow) {
    let sibling = inputRow.previousElementSibling;
    for (; sibling;) {
      let siblingText = sibling.textContent?.trim() || "";
      if ("Your Name" === siblingText || siblingText.includes("Your Name") && siblingText.length < 50) {
        let labelContainer = sibling.querySelector(".js-col-md-12, div") || sibling;
        labelElement = labelContainer,
          label = labelContainer.textContent?.trim() || "Your Name";
        break
      }
      sibling = sibling.previousElementSibling
    }
  }
  if (!labelElement) {
    let section = fullNameInput.closest(".js-fieldset, .js-area-container");
    if (section)
      for (let row of Array.from(section.querySelectorAll(".js-row, div"))) {
        let rowText = row.textContent?.trim() || "";
        if (("Your Name" === rowText || rowText.includes("Your Name") && rowText.length < 50)
          && row.compareDocumentPosition(fullNameInput) & Node.DOCUMENT_POSITION_FOLLOWING) {
          labelElement = row, label = rowText;
          break
        }
      }
  }
  let isRequired = fullNameInput.hasAttribute("required")
    || "true" === fullNameInput.getAttribute("aria-required")
    || labelElement?.querySelector(".js-required, [required]") !== null;
  return {
    label: label,
    type: _enums.FIELD_TYPE.TEXT,
    required: isRequired,
    $input: fullNameInput,
    $label: labelElement || fullNameInput.closest(".js-form-group") || fullNameInput
  }
}
async function extractIframeFormRules() {
  let eeoForm = document.querySelector("form#eeoOfccpForm");
  if (!eeoForm) return [];
  let rules = [], genderRule = extractGenderRule(eeoForm);
  genderRule && rules.push(genderRule);
  let raceRule = extractRaceRule(eeoForm);
  raceRule && rules.push(raceRule);
  let veteranRule = extractProtectedVeteranRule(eeoForm);
  veteranRule && rules.push(veteranRule);
  let disabilityRule = extractDisabilityRule(eeoForm);
  disabilityRule && rules.push(disabilityRule);
  let fullNameRule = extractFullNameRule(eeoForm);
  return fullNameRule && rules.push(fullNameRule), rules
}
