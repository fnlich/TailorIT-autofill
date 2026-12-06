var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PAYLOCITY_GPA_DESCRIPTION", () => PAYLOCITY_GPA_DESCRIPTION),
  parcelHelpers.export(
    exports,
    "PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION",
    () => PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION
  ),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getPaylocitySmsConsentRule", () => getPaylocitySmsConsentRule),
  parcelHelpers.export(
    exports,
    "hasPaylocitySmsConsentSelection",
    () => hasPaylocitySmsConsentSelection
  ),
  parcelHelpers.export(exports, "getReferenceRules", () => getReferenceRules),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _operations = require("./operations"),
  _date = require("./date"),
  _answer = require("~core/phone-country-code/answer");
let TEXT_INPUT_SELECTOR = 'input[type="text"], textarea',
  SMS_CONSENT_CONTROL_ID = "info.smsOptedIn",
  PAYLOCITY_GPA_DESCRIPTION = "Return GPA as numbers only, for example 3.88. Do not include a denominator such as /4.00.",
  PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION = "Return the date in MM/DD/YYYY format.",
  SALARY_RANGE_LABELS = {
    "info.minimumDesiredSalary": "Minimum Desired Salary",
    "info.maximumDesiredSalary": "Maximum Desired Salary"
  },
  REFERENCES_SECTION_SELECTOR = "#pcty-wr-apply-references",
  REFERENCE_FIELD_DESCRIPTION = "This is a reference contact field. Use the applicant's professional or personal reference information; do not use the applicant's own personal info.",
  REFERENCE_FIELD_ORDER = ["name", "email", "phone", "referenceType", "yearsKnown"],
  REFERENCE_FIELD_LABELS = {
    name: "Name",
    email: "Email Address",
    phone: "Phone Number",
    referenceType: "Personal or Work Reference?",
    yearsKnown: "Years Known"
  };
async function getRules(isRetry = false) {
  await preloadAllDropdownOptions(),
    await (0, _delay.delay)(300);
  let rules = [],
    body = document.body,
    excludedSectionSelectors = ["#pcty-wr-apply-education", "#pcty-wr-apply-workhistory", REFERENCES_SECTION_SELECTOR],
    generalRules = collectRulesFromContainer(body, [SMS_CONSENT_CONTROL_ID], excludedSectionSelectors);
  rules.push(...generalRules);
  let referenceRules = getReferenceRules();
  rules.push(...referenceRules);
  let eduRules = await getEduRules({ maxGroups: 1 });
  rules.push(...eduRules);
  let expRules = await getExpRules({ maxGroups: 1 });
  return (rules.push(...expRules), 0 !== rules.length || isRetry) ? rules : (await (0, _delay.delay)(1e3), await getRules(true))
}
function getPaylocitySmsConsentRule() {
  let smsConsentControl = document.getElementById(SMS_CONSENT_CONTROL_ID);
  if (!smsConsentControl?.matches('.rw-dropdownlist[role="combobox"]') || !isElementVisible(smsConsentControl)) return null;
  let label = getFieldLabel(smsConsentControl);
  return label
    ? {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      $input: smsConsentControl,
      $label: smsConsentControl,
      required: isFieldRequired(smsConsentControl),
      options: []
    }
    : null
}
function hasPaylocitySmsConsentSelection() {
  return /^(yes\*?|no)$/i.test(getDropdownText(document.getElementById(SMS_CONSENT_CONTROL_ID)))
}
function getReferenceRules() {
  let referencesSection = document.querySelector(REFERENCES_SECTION_SELECTOR);
  if (!referencesSection || !isElementVisible(referencesSection)) return [];
  let rulesByIndex = new Map,
    controls = [
      ...getTextInputs(referencesSection),
      ...Array.from(referencesSection.querySelectorAll('.rw-dropdownlist[role="combobox"]')),
      ...Array.from(referencesSection.querySelectorAll('[id*="-select-wrapper"]'))
    ];
  return controls.forEach(control => {
    if (!isElementVisible(control)) return;
    let parsedId = parseReferenceFieldId(control.id || "");
    if (!parsedId) return;
    let rule = buildReferenceRule(control, parsedId.field, parsedId.index),
      rulesByField = rulesByIndex.get(parsedId.index) || new Map;
    rulesByField.set(parsedId.field, rule),
      rulesByIndex.set(parsedId.index, rulesByField)
  }),
    Array
      .from(rulesByIndex.entries())
      .sort(([indexA], [indexB]) => indexA - indexB)
      .flatMap(([, fieldRules]) => REFERENCE_FIELD_ORDER.flatMap(fieldName => fieldRules.has(fieldName) ? [fieldRules.get(fieldName)] : []))
}
function parseReferenceFieldId(controlId) {
  let match = controlId.match(/^references\.(name|email|phone|referenceType|yearsKnown)\.(\d+)$/);
  return match ? { field: match[1], index: Number(match[2]) } : null
}
function buildReferenceRule(control, field, index) {
  let label = `Reference ${index + 1} ${REFERENCE_FIELD_LABELS[field]}`,
    isTextControl = "INPUT" === control.tagName || "TEXTAREA" === control.tagName;
  return isTextControl
    ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      $input: control,
      required: isFieldRequired(control),
      description: REFERENCE_FIELD_DESCRIPTION
    }
    : {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      $input: control,
      $label: control,
      required: isFieldRequired(control),
      options: getDropdownOptions(control),
      description: REFERENCE_FIELD_DESCRIPTION
    }
}
function isElementVisible(element) {
  let view = element.ownerDocument?.defaultView || ("undefined" != typeof window ? window : null);
  if (!view || "function" != typeof view.getComputedStyle) return true;
  let style = view.getComputedStyle(element);
  return "none" !== style.display
    && "hidden" !== style.visibility
    && ("function" != typeof element.getClientRects || element.getClientRects().length > 0)
}
function inferFieldType(element) {
  return SALARY_RANGE_LABELS[element.id]
    ? _enums.FIELD_TYPE.NUMBER
    : element.classList.contains("rw-dropdownlist")
      || element.id?.includes("-select-wrapper")
      || element.closest('[id*="-select-wrapper"]')
      ? _enums.FIELD_TYPE.SELECT
      : "radiogroup" === element.getAttribute("role") || element.querySelector('input[type="radio"]')
        ? _enums.FIELD_TYPE.CHECKBOX
        : (0, _date.inferPaylocityDateFormat)(element)
          ? _enums.FIELD_TYPE.DATE
          : "TEXTAREA" === element.tagName || "INPUT" === element.tagName && "text" === element.type ? _enums.FIELD_TYPE.TEXT : null
}
function isFieldRequired(element) {
  if (element.hasAttribute("required")) return true;
  let formGroup = element.closest('.form-group, [data-automation-id*="-wrapper"]');
  if (formGroup?.classList.contains("form-required")) return true;
  let elementId = element.id || element.getAttribute("id");
  if (elementId) {
    let forLabel = document.querySelector(`label[for="${elementId}"]`);
    if (forLabel) {
      let forLabelMarker = forLabel.querySelector("span > em");
      if (forLabelMarker && forLabelMarker.textContent?.trim().toLowerCase().includes("required")) return true
    }
  }
  let wrappingLabel = element.closest("label") || formGroup?.querySelector("label");
  if (wrappingLabel) {
    let wrappingLabelMarker = wrappingLabel.querySelector("span > em");
    if (wrappingLabelMarker && wrappingLabelMarker.textContent?.trim().toLowerCase().includes("required")) return true
  }
  return false
}
function getFieldLabel(element) {
  if (!element) return "";
  if (SALARY_RANGE_LABELS[element.id]) return SALARY_RANGE_LABELS[element.id];
  let dataFor = element.getAttribute("data-for");
  if (dataFor) return dataFor;
  let elementId = element.id || element.getAttribute("id");
  if (elementId) {
    let forLabel = document.querySelector(`label[for="${elementId}"]`);
    if (forLabel) {
      let labelSpan = forLabel.querySelector('[data-automation-id*="-label-span"]');
      if (labelSpan) {
        let labelSpanText = labelSpan.textContent
          ?.trim()
          .replace(/\s*\(required\)\s*/gi, "")
          .replace(
            /\s*\(optional\)\s*/gi,
            ""
          )
          .trim() || "";
        return labelSpanText
      }
      let forLabelText = forLabel.textContent
        ?.trim()
        .replace(/\s*\(required\)\s*/gi, "")
        .replace(
          /\s*\(optional\)\s*/gi,
          ""
        )
        .trim() || "";
      return forLabelText
    }
  }
  let sibling = element.previousElementSibling;
  for (; sibling;) {
    if ("LABEL" === sibling.tagName) {
      let siblingText = sibling.textContent
        ?.trim()
        .replace(/\s*\(required\)\s*/gi, "")
        .replace(
          /\s*\(optional\)\s*/gi,
          ""
        )
        .trim() || "";
      if (siblingText) return siblingText
    }
    break
  }
  let formGroup = element.closest(".form-group");
  if (formGroup) {
    let groupLabel = formGroup.querySelector(":scope > label");
    if (groupLabel) {
      let groupLabelText = groupLabel.textContent
          ?.trim()
          .replace(/\s*\(required\)\s*/gi, "")
          .replace(
            /\s*\(optional\)\s*/gi,
            ""
          )
          .trim()
        || "";
      return groupLabelText
    }
  }
  let wrapper = element.closest('[data-automation-id*="-wrapper"]'),
    wrapperSibling = wrapper?.previousElementSibling;
  if (wrapperSibling?.tagName === "LABEL") {
    let wrapperLabelText = wrapperSibling.textContent
        ?.trim()
        .replace(/\s*\(required\)\s*/gi, "")
        .replace(
          /\s*\(optional\)\s*/gi,
          ""
        )
        .trim()
      || "";
    if (wrapperLabelText) return wrapperLabelText
  }
  let parentLabel = element.closest("label");
  if (parentLabel) {
    let parentLabelSpan = parentLabel.querySelector('[data-automation-id*="-label-span"]');
    if (parentLabelSpan) {
      let parentLabelSpanText = parentLabelSpan.textContent?.trim() || "";
      return parentLabelSpanText
    }
    let parentLabelText = parentLabel.textContent
        ?.trim()
        .replace(/\s*\(required\)\s*/gi, "")
        .replace(
          /\s*\(optional\)\s*/gi,
          ""
        )
        .trim()
      || "";
    return parentLabelText
  }
  let nearbyLabel = element.parentElement?.querySelector("label");
  if (nearbyLabel) {
    let nearbyLabelText = nearbyLabel.textContent
        ?.trim()
        .replace(/\s*\(required\)\s*/gi, "")
        .replace(
          /\s*\(optional\)\s*/gi,
          ""
        )
        .trim()
      || "";
    return nearbyLabelText
  }
  let automationId = element.getAttribute("data-automation-id");
  if (automationId) {
    if (automationId.includes("startDate")) return "Start Date";
    if (automationId.includes("endDate")) return "End Date";
    let derivedLabel = automationId.replace(/^info|^public-site-/, "").replace(/-/g, " ").replace(/([A-Z])/g, " $1").trim();
    return derivedLabel
  }
  return ""
}
function collectRulesFromContainer(container, excludedIds = [], excludedSelectors = [], extractOptions = {}) {
  let rules = [],
    processedElements = new Set,
    isExcluded = element => excludedSelectors.some(selector => element.closest(selector)),
    dropdowns = container.querySelectorAll('.rw-dropdownlist[role="combobox"]');
  dropdowns.forEach(node => {
    let dropdown = node;
    if (excludedIds.includes(dropdown.id)
      || processedElements.has(dropdown)
      || isExcluded(dropdown)
      || hasDuplicateTextInput(container, dropdown)) return;
    let label = getFieldLabel(dropdown);
    if (shouldSkipLabel(label, extractOptions)) return;
    let dropdownOptions = getDropdownOptions(dropdown);
    rules.push({
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      $input: dropdown,
      $label: dropdown,
      required: isFieldRequired(dropdown),
      options: dropdownOptions
    }),
      processedElements.add(dropdown)
  });
  let selectWrappers = container.querySelectorAll('[id*="-select-wrapper"]');
  selectWrappers.forEach(node => {
    let wrapper = node,
      input = wrapper.querySelector('input[type="text"]');
    if (!input || excludedIds.includes(input.id) || processedElements.has(input) || isExcluded(wrapper)) return;
    let label = getFieldLabel(input);
    if (shouldSkipLabel(label, extractOptions)) return;
    let wrapperOptions = getDropdownOptions(wrapper);
    logStateOptions(label, input.id, wrapperOptions),
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        $input: wrapper,
        $label: wrapper,
        required: isFieldRequired(input),
        options: wrapperOptions
      }),
      processedElements.add(input)
  });
  let textInputs = container.querySelectorAll(TEXT_INPUT_SELECTOR);
  textInputs.forEach(node => {
    let input = node;
    if (!input.id
      || excludedIds.includes(input.id)
      || processedElements.has(input)
      || isExcluded(input)
      || input.closest('[id*="-select-wrapper"]')
      || input.closest(".rw-dropdownlist")
      || "info.skills" === input.id
      || input.closest(".react-tagsinput"))
      return;
    let textQuestion = input.closest(".text-question");
    if (textQuestion?.querySelector("p label") && textQuestion.querySelector("textarea") === input) return;
    let label = getFieldLabel(input);
    if (shouldSkipLabel(label, extractOptions)) return;
    let fieldType = inferFieldType(input);
    if (fieldType === _enums.FIELD_TYPE.TEXT || fieldType === _enums.FIELD_TYPE.NUMBER || fieldType === _enums.FIELD_TYPE.DATE) {
      let description = getFieldDescription(label, input);
      rules.push({
        type: fieldType,
        label: label,
        $input: input,
        required: isFieldRequired(input),
        ...description ? { description: description } : {}
      }),
        SALARY_RANGE_LABELS[input.id]
          && console.info(
            "[Paylocity][SalaryRange] extracted field",
            { id: input.id, label: label, type: fieldType }
          ),
        processedElements.add(input)
    }
  });
  let checkboxes = container.querySelectorAll('input[type="checkbox"]:not([role="switch"]):not(.category-filter-handler)');
  checkboxes.forEach(node => {
    let checkbox = node;
    if (!checkbox.id
      || excludedIds.includes(checkbox.id)
      || processedElements.has(checkbox)
      || isExcluded(checkbox)
      || checkbox.closest(".multi-question")) return;
    let label = getFieldLabel(checkbox);
    if (!label && checkbox.id) {
      let forLabel = container.querySelector(`label[for="${checkbox.id.replace(/\./g, "\\.")}"]`);
      forLabel && (label = forLabel.textContent?.trim() || "")
    }
    label
      && (rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        $label: checkbox.nextElementSibling || checkbox.parentElement,
        $checkboxs: [checkbox],
        required: isFieldRequired(checkbox),
        options: []
      }),
        processedElements.add(checkbox))
  });
  let skillsInput = container.querySelector("#info\\.skills");
  !skillsInput
    || processedElements.has(skillsInput)
    || isExcluded(skillsInput)
    || (rules.push({
      type: _enums.FIELD_TYPE.MULTI_SELECT,
      label: "Skills",
      $input: skillsInput,
      required: false,
      options: []
    }),
      processedElements.add(skillsInput));
  let radioGroups = container.querySelectorAll('[role="radiogroup"]');
  radioGroups.forEach(node => {
    let radioGroup = node;
    if (processedElements.has(radioGroup) || isExcluded(radioGroup)) return;
    let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (0 === radios.length) return;
    let label = radioGroup
      .getAttribute("data-automation-id")
      ?.replace(/^info\./, "")
      .replace(
        /([A-Z])/g,
        " $1"
      )
      .trim() || "";
    if (!label) return;
    let radioValues = radios.map(radio => radio.value).filter(Boolean);
    rules.push({
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      $label: radioGroup,
      $checkboxs: radios,
      required: false,
      options: radioValues
    }),
      processedElements.add(radioGroup)
  });
  let multiQuestions = container.querySelectorAll(".multi-question");
  multiQuestions.forEach(question => {
    if (isExcluded(question)) return;
    let questionLabel = question.querySelector("p span.type-semibold");
    if (!questionLabel) return;
    let choiceInputs = Array.from(question.querySelectorAll('input[type="radio"], input[type="checkbox"]'));
    if (0 === choiceInputs.length || choiceInputs.some(choiceInput => processedElements.has(choiceInput))) return;
    let optionLabels = choiceInputs.map(choiceInput => {
        let optionLabel = question.querySelector(`label[for="${choiceInput.id}"]`);
        return optionLabel?.textContent?.trim() || ""
      })
      .filter(Boolean);
    rules.push({
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: questionLabel.textContent?.trim() || "",
      $checkboxs: choiceInputs,
      $label: questionLabel,
      required: question.textContent?.includes("(required)") || false,
      options: optionLabels
    }),
      choiceInputs.forEach(choiceInput => processedElements.add(choiceInput))
  });
  let textQuestions = container.querySelectorAll(".text-question");
  return textQuestions.forEach(question => {
    if (isExcluded(question)) return;
    let questionLabel = question.querySelector("p label"),
      textarea = question.querySelector("textarea");
    if (!questionLabel || !textarea || processedElements.has(textarea)) return;
    let label = questionLabel.textContent
        ?.trim()
        .replace(/\s*\(required\)\s*/gi, "")
        .replace(
          /\s*\(optional\)\s*/gi,
          ""
        )
        .trim()
      || "";
    rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      $input: textarea,
      $label: questionLabel,
      required: /\(\s*required\s*\)/i.test(question.textContent || "")
    }),
      processedElements.add(textarea)
  }),
    rules
}
async function getEduRules(options = {}) {
  let rules = [],
    educationSection = document.querySelector("#pcty-wr-apply-education");
  if (!educationSection) return rules;
  let groups = Array.from(educationSection.querySelectorAll(".education-history-group")),
    targetGroups = "number" == typeof options.maxGroups ? groups.slice(0, options.maxGroups) : groups;
  for (let groupIndex = 0; groupIndex < targetGroups.length; groupIndex++) {
    let group = targetGroups[groupIndex];
    await selectGraduatedYes(group, groupIndex),
      await preloadDropdownOptions(group, true);
    let childRules = collectRulesFromContainer(group, [], [], { includeCountry: true }),
      stateInput = findEducationStateInput(group);
    stateInput
      && (removeRulesByInputId(childRules, stateInput.id),
        upsertRule(childRules, {
          type: _enums.FIELD_TYPE.TEXT,
          label: "State/Province",
          $input: stateInput,
          $label: stateInput,
          required: isFieldRequired(stateInput),
          $container: group
        }),
        removeEducationStateSelects(childRules));
    let degreeControl = group.querySelector(`#educationHistory\\.degreeId\\.${groupIndex}`);
    if (degreeControl) {
      let degreeOptions = getDropdownOptions(degreeControl);
      upsertRule(childRules, {
        type: _enums.FIELD_TYPE.SELECT,
        label: "Degree Obtained",
        $input: group,
        $label: degreeControl,
        required: false,
        options: degreeOptions,
        $container: group
      })
    }
    let graduationDateInput = group.querySelector(`#txt-educationHistory-graduationDate-${groupIndex}`);
    if (graduationDateInput) {
      let description = getFieldDescription("Graduation Date", graduationDateInput);
      upsertRule(childRules, {
        type: _enums.FIELD_TYPE.TEXT,
        label: "Graduation Date",
        $input: group,
        $label: graduationDateInput,
        required: false,
        ...description ? { description: description } : {},
        $container: group
      })
    }
    childRules.length > 0
      && rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: childRules,
        options: summarizeChildRules(childRules)
      })
  }
  return rules
}
async function selectGraduatedYes(group, groupIndex) {
  let graduateControl = group.querySelector(`#educationHistory\\.didYouGraduate\\.${groupIndex}`);
  if (!graduateControl) return;
  let currentValue = graduateControl.querySelector(".rw-input")?.textContent?.trim();
  if ("Yes" === currentValue) {
    console.info("[Paylocity][Education] conditional fields already visible", {
      controlId: graduateControl.id,
      isExpanded: isDropdownExpanded(graduateControl)
    }),
      await toggleDegreeDropdown(group, groupIndex);
    return
  }
  let toggle = graduateControl.querySelector("input, button") || graduateControl;
  await (0, _operations.dispatchClickSequence)(toggle);
  let listboxId = graduateControl.getAttribute("aria-owns");
  if (listboxId) {
    let listbox = document.getElementById(listboxId);
    if (listbox) {
      let optionItems = Array.from(listbox.querySelectorAll('li[role="option"]')),
        yesOption = optionItems.find(option => option.textContent?.trim().toLowerCase() === "yes");
      if (yesOption) {
        await (0, _operations.dispatchClickSequence)(yesOption, 50, 300);
        let isStillExpanded = isDropdownExpanded(graduateControl, toggle);
        isStillExpanded && await (0, _operations.dispatchClickSequence)(toggle),
          console.info("[Paylocity][Education] conditional graduate selection", {
            controlId: graduateControl.id,
            selectedYes: true,
            expandedAfterSelection: isStillExpanded,
            closeAttempted: isStillExpanded,
            isExpandedAfterHandling: isDropdownExpanded(graduateControl, toggle)
          }),
          await (0, _delay.delay)(200),
          await toggleDegreeDropdown(group, groupIndex)
      }
    }
  }
}
function isDropdownExpanded(control, toggle) {
  let ariaExpanded = control.getAttribute("aria-expanded") || toggle?.getAttribute("aria-expanded");
  return "true" === ariaExpanded
}
async function toggleDegreeDropdown(group, groupIndex) {
  let degreeControl = group.querySelector(`#educationHistory\\.degreeId\\.${groupIndex}`);
  if (!degreeControl) return;
  let toggle = degreeControl.querySelector("input, button") || degreeControl;
  await (0, _operations.dispatchClickSequence)(toggle, 50, 300),
    await (0, _operations.dispatchClickSequence)(toggle)
}
async function getExpRules(options = {}) {
  let rules = [],
    workHistorySection = document.querySelector("#pcty-wr-apply-workhistory");
  if (!workHistorySection) return rules;
  let groups = Array.from(workHistorySection.querySelectorAll(".work-history-group")),
    targetGroups = "number" == typeof options.maxGroups ? groups.slice(0, options.maxGroups) : groups;
  for (let groupIndex = 0; groupIndex < targetGroups.length; groupIndex++) {
    let group = targetGroups[groupIndex],
      childRules = collectRulesFromContainer(group, [], [], { includeCountry: true });
    childRules.length > 0
      && rules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "Employment",
        required: true,
        children: childRules,
        options: summarizeChildRules(childRules)
      })
  }
  return rules
}
let dropdownOptionsCache = new Map;
async function preloadAllDropdownOptions() {
  await preloadDropdownOptions(document)
}
async function preloadDropdownOptions(root, skipLoaded = false) {
  let dropdownSelectors = [
      '[role="combobox"][data-for]', ".rw-dropdownlist", '[id*="select-wrapper"]',
      'button[aria-haspopup="listbox"]'
    ],
    dropdowns = new Set;
  for (let dropdown of (dropdownSelectors.forEach(selector => {
    root.querySelectorAll(selector).forEach(element => {
      dropdowns.add(element)
    })
  }),
    dropdowns)) {
    if (dropdown.hasAttribute("disabled") || "true" === dropdown.getAttribute("aria-disabled")) continue;
    let innerInput = dropdown.querySelector("input");
    if (dropdown.id === SMS_CONSENT_CONTROL_ID
      || "public-site-address-country-select-wrapper" === dropdown.id
      || innerInput?.id === "public-site-address-country"
      || isShadowedStateDropdown(dropdown)
      || skipLoaded && getDropdownOptions(dropdown).length > 0)
      continue;
    let cacheKey = dropdown.id || dropdown.getAttribute("data-for") || "",
      toggle = dropdown.querySelector("input, button") || dropdown;
    await simulateClick(toggle), await (0, _delay.delay)(200);
    let options = collectDropdownOptions(dropdown);
    options.length > 0 && dropdownOptionsCache.set(cacheKey, options),
      await simulateClick(toggle),
      await (0, _delay.delay)(100)
  }
  await (0, _delay.delay)(300)
}
async function simulateClick(element) {
  let eventTypes = ["mousedown", "mouseup", "click"];
  for (let eventType of eventTypes)
    element.dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true, view: window })),
      await (0, _delay.delay)(50)
}
function collectDropdownOptions(dropdown) {
  let options = new Set,
    dropdownId = dropdown.id || dropdown.getAttribute("data-for") || "",
    collectFrom = container => {
      container
        && container.querySelectorAll('li[role="option"], [role="option"]')
          .forEach(optionElement => {
            let text = optionElement.textContent?.trim();
            text && "--" !== text && options.add(text)
          })
    };
  collectFrom(dropdown);
  let listboxId = dropdown.getAttribute("aria-owns") || dropdown.getAttribute("aria-controls");
  if (listboxId && collectFrom(document.getElementById(listboxId)),
    dropdown.id) {
    let controlId = dropdown.id,
      listboxIds = [`${controlId}__listbox`,`${controlId}-listbox`,`${controlId}_listbox`];
    listboxIds.forEach(candidateId => collectFrom(document.getElementById(candidateId)))
  }
  document.querySelectorAll('[role="listbox"]')
    .forEach(listbox => {
      let listboxKey = listbox.getAttribute("data-for") || listbox.id;
      listboxKey && (dropdownId.includes(listboxKey) || listboxKey.includes(dropdownId)) && collectFrom(listbox)
    });
  let baseId = dropdownId.replace(/-select-wrapper$/, "");
  return document.querySelectorAll('[id*="dropdown-list-container"]')
    .forEach(listContainer => {
      listContainer.id.includes(baseId)
        && listContainer.querySelectorAll("div[title]")
          .forEach(item => {
            let title = item.getAttribute("title")?.trim();
            title && "--" !== title && options.add(title)
          })
    }),
    Array.from(options)
}
function mergeOptions(existingOptions = [], incomingOptions = []) {
  let merged = new Set;
  return [...existingOptions, ...incomingOptions].forEach(option => {
    let trimmed = option?.trim();
    trimmed && merged.add(trimmed)
  }),
    Array.from(merged)
}
function upsertRule(rules, newRule) {
  let existingIndex = rules.findIndex(candidate => candidate.type === newRule.type && candidate.label === newRule.label);
  if (-1 === existingIndex) {
    rules.push(newRule);
    return
  }
  let existingRule = rules[existingIndex], nextRule = newRule;
  rules[existingIndex] = {
    ...existingRule,
    ...nextRule,
    options: mergeOptions(existingRule.options, nextRule.options)
  }
}
function removeRulesByInputId(rules, inputId) {
  for (let i = rules.length - 1; i >= 0; i--) getRuleInputId(rules[i]) === inputId && rules.splice(i, 1)
}
function getRuleInputId(rule) {
  let input = rule.$input;
  return input?.id || ""
}
function findEducationStateInput(container) {
  return getTextInputs(container).find(input => isEducationStateId(input.id || "")) || null
}
function isEducationStateId(id) {
  return /^educationHistory\.state\.\d+$/.test(id)
}
function removeEducationStateSelects(rules) {
  for (let i = rules.length - 1; i >= 0; i--) {
    let rule = rules[i];
    rule.type === _enums.FIELD_TYPE.SELECT
      && (isEducationStateId(getRuleInputId(rule)) || "State" === rule.label)
      && rules.splice(i, 1)
  }
}
function shouldSkipLabel(label, extractOptions) {
  return !label || "Country" === label && !extractOptions.includeCountry
}
function logStateOptions(label, controlId, options) {
  /^State(?:\/Province)?$/i.test(label.trim())
    && console.info(`[Paylocity][State] resolver options captured controlId=${controlId || "unknown"} optionCount=${options.length}`)
}
function isStateDropdownControl(element) {
  if (!isEducationStateControl(element) || "INPUT" === element.tagName || "TEXTAREA" === element.tagName) return false;
  let dataFor = element.getAttribute("data-for") || "";
  return element.classList.contains("rw-dropdownlist")
    || "combobox" === element.getAttribute("role")
    || element.id.includes("-select-wrapper")
    || "State" === dataFor
}
function isShadowedStateDropdown(element) {
  if (!isStateDropdownControl(element)) return false;
  let scope = element.closest(".education-history-group") || document.body;
  return hasDuplicateTextInput(scope, element)
}
function isEducationStateControl(element) {
  let elementId = element.id || "",
    listboxId = element.getAttribute("aria-owns") || element.getAttribute("aria-controls") || "";
  return isEducationStateId(elementId) || /^educationHistory\.state\.\d+(__listbox|-listbox|_listbox)$/.test(listboxId)
}
function hasDuplicateTextInput(container, element) {
  return !!element.id
    && getTextInputs(container)
      .some(input => input.id === element.id
        && input !== element
        && !input.closest(".rw-dropdownlist")
        && !input.closest('[id*="-select-wrapper"]'))
}
function summarizeChildRules(rules) {
  return rules.map(rule => {
    let typedRule = rule,
      summary = { type: typedRule.type, label: typedRule.label };
    return typedRule.options?.length && (summary.options = typedRule.options),
      typedRule.description && (summary.description = typedRule.description),
      summary
  })
}
function getFieldDescription(label, input) {
  if (input?.tagName === "INPUT" && "text" === input.type && /^(info\.cellPhone|info\.phone)$/.test(input.id)) {
    let formGroup = input.closest(".form-group"),
      controls = formGroup?.querySelectorAll("input, select, textarea"),
      hasInternationalHint = Array.from(formGroup?.querySelectorAll(":scope > .type-footnote") || [])
        .some(footnote => {
          if (!isElementVisible(footnote)) return false;
          let footnoteText = (footnote.textContent || "").replace(/\s+/g, " ").trim();
          return /international numbers/i.test(footnoteText)
            && /start with (?:a )?\+/i.test(footnoteText)
            && /country code/i.test(footnoteText)
        });
    if (controls?.length === 1 && controls[0] === input && hasInternationalHint) return _answer.INTERNATIONAL_PHONE_DESCRIPTION
  }
  let trimmedLabel = label.trim();
  if (/^Minimum Desired Salary$/i.test(trimmedLabel))
    return "Return the minimum desired salary as digits only, without currency symbols, commas, or units.";
  if (/^Maximum Desired Salary$/i.test(trimmedLabel))
    return "Return the maximum desired salary as digits only, without currency symbols, commas, or units.";
  if (/^GPA$/i.test(trimmedLabel)) return PAYLOCITY_GPA_DESCRIPTION;
  let dateFormat = input && (0, _date.inferPaylocityDateFormat)(input);
  return dateFormat
    ? (console.info("[Paylocity][Date] rule format inferred", {
      label: trimmedLabel,
      controlId: input.id,
      controlType: input.getAttribute("type") || input.type || null,
      placeholder: input.getAttribute("placeholder") || input.placeholder || null,
      dateFormat: dateFormat
    }),
      `Return the date in ${dateFormat} format.`)
    : /^Available to Start$/i.test(trimmedLabel) ? PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION : undefined
}
function getDropdownOptions(element) {
  let cacheKey = element.id || element.getAttribute("data-for") || "";
  return dropdownOptionsCache.has(cacheKey) ? dropdownOptionsCache.get(cacheKey) : collectDropdownOptions(element)
}
function getSubmitButtonText() {
  let submitButton = (0, _xpath.getFirstOrderedNode)(".//button[@id='btn-submit']");
  return submitButton && submitButton.textContent?.trim() || ""
}
function normalizeSnapshotValue(value) {
  if (null == value) return "";
  if (Array.isArray(value)) return value.map(normalizeSnapshotValue).filter(Boolean).join(", ");
  let text = String(value).trim();
  return "--" === text ? "" : text
}
function getOptionText(option) {
  if ("string" == typeof option) return normalizeSnapshotValue(option);
  if (option && "object" == typeof option) {
    let optionObject = option;
    return normalizeSnapshotValue(optionObject.label ?? optionObject.name ?? optionObject.value)
  }
  return ""
}
function getNestedInputValue(element) {
  let input = element?.querySelector?.('input:not([type="hidden"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea');
  return normalizeSnapshotValue(input?.value)
}
function getElementValue(element) {
  if (!element) return "";
  let dropdownText = getDropdownText(element);
  if (dropdownText) return dropdownText;
  let directValue = normalizeSnapshotValue(element.value);
  if (directValue) return directValue;
  let nestedValue = getNestedInputValue(element);
  if (nestedValue) return nestedValue;
  let selectedTexts = Array
    .from(element.selectedOptions || [])
    .map(option => option.textContent || option.value)
    .map(normalizeSnapshotValue)
    .filter(Boolean);
  return selectedTexts.length > 0 ? selectedTexts.join(", ") : normalizeSnapshotValue(element.textContent)
}
function getSelectValue(control) {
  if (!control) return "";
  if ("SELECT" === control.tagName)
    return Array
      .from(control.selectedOptions)
      .map(option => normalizeSnapshotValue(option.textContent))
      .filter(Boolean)
      .join(", ");
  let singleValue = control.querySelector(".input-select-input-single-value, .rw-input");
  if (singleValue) return normalizeSnapshotValue(singleValue.textContent);
  let chipValues = Array
    .from(control.querySelectorAll("button[aria-label]"))
    .map(button => button.getAttribute("aria-label")?.match(/^(.+?)\s+Dismiss$/i)?.[1])
    .map(normalizeSnapshotValue)
    .filter(Boolean);
  if (chipValues.length) return chipValues.join(", ");
  let combobox = control.matches('[role="combobox"]') ? control : control.querySelector('[role="combobox"]');
  return "true" === control.getAttribute("aria-expanded") || combobox?.getAttribute("aria-expanded") === "true"
    ? ""
    : getNestedInputValue(control)
}
function getCheckedOptionValue(rule) {
  let checkboxRule = rule,
    controls = checkboxRule.$checkboxs
      || (Array.isArray(checkboxRule.$input) ? checkboxRule.$input : checkboxRule.$input ? [checkboxRule.$input] : []),
    checkboxes = controls.filter(Boolean),
    checkedIndex = checkboxes.findIndex(checkbox => {
      let checked = checkbox.checked;
      return true === checked || checkbox.getAttribute?.("aria-checked") === "true"
    });
  if (checkedIndex < 0) return "";
  let optionValue = getOptionText(checkboxRule.options?.[checkedIndex]);
  if (optionValue) return optionValue;
  let elementValue = getElementValue(checkboxes[checkedIndex]);
  return elementValue && "on" !== elementValue.toLowerCase() ? elementValue : elementValue || "true"
}
function getTagValues(input) {
  let tagsInput = input?.closest(".react-tagsinput");
  return tagsInput
    ? Array
      .from(tagsInput.querySelectorAll(".react-tagsinput-tag"))
      .map(tag => {
        let removeText = tag.querySelector(".react-tagsinput-remove")?.textContent || "",
          tagText = tag.textContent || "";
        return removeText && tagText.endsWith(removeText) ? tagText.slice(0, -removeText.length).trim() : tagText.trim()
      })
      .filter(Boolean)
    : []
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX
    || rule.type === _enums.FIELD_TYPE.RADIO
    || rule.type === _enums.FIELD_TYPE.RADIOGROUP)
    return getCheckedOptionValue(rule);
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.SELECT
    ? getSelectValue(input)
    : "skills" === rule.label.trim().toLowerCase() && input?.id === "info.skills"
      ? getTagValues(input)
      : normalizePhoneValue(input, getElementValue(input))
}
function normalizePhoneValue(input, value) {
  return /^(info\.cellPhone|info\.phone)$/.test(input?.id || "") ? value.replace(/\D/g, "") : value
}
function appendRuleValues(snapshot, rules = []) {
  rules.forEach(rule => {
    if (!rule?.label
      || rule.type === _enums.FIELD_TYPE.EDUCATION
      || rule.type === _enums.FIELD_TYPE.EMPLOYMENT
      || rule.type === _enums.FIELD_TYPE.SECTION)
      return;
    let value = getRuleValue(rule);
    (Array.isArray(value) ? value.length > 0 : !!value) && (snapshot[rule.label] = value)
  })
}
function getFormSnapshot(rules = []) {
  let snapshot = {},
    infoFieldIds = [
      "info.firstName", "info.lastName", "info.middleName", "info.preferredName", "info.email",
      "info.cellPhone", "info.phone", "info.linkedIn", "info.referredBy"
    ];
  infoFieldIds.forEach(fieldId => {
    let input = document.getElementById(fieldId);
    if (input && input.value) {
      let key = fieldId.split(".")[1];
      snapshot[key] = normalizePhoneValue(input, input.value)
    }
  });
  let addressFieldIds = [
    "public-site-address-address-1", "public-site-address-address-2", "public-site-address-city",
    "public-site-address-county", "public-site-address-zip"
  ];
  addressFieldIds.forEach(fieldId => {
    let input = document.getElementById(fieldId);
    input && input.value && (snapshot[fieldId.replace("public-site-address-", "")] = input.value)
  });
  let workHistorySection = document.querySelector("#pcty-wr-apply-workhistory");
  if (workHistorySection) {
    let workGroups = workHistorySection.querySelectorAll(".work-history-group");
    snapshot.employment = Array.from(workGroups)
      .map((group, index) => {
        let entry = {},
          companyInput = group.querySelector(`#workHistory\\.companyName\\.${index}`);
        companyInput && (entry["Company Name"] = companyInput.value);
        let positionInput = group.querySelector(`#workHistory\\.position\\.${index}`);
        return positionInput && (entry.Position = positionInput.value), entry
      })
  }
  let educationSection = document.querySelector("#pcty-wr-apply-education");
  if (educationSection) {
    let educationGroups = educationSection.querySelectorAll(".education-history-group");
    snapshot.education = Array.from(educationGroups)
      .map((group, index) => {
        let entry = {},
          schoolInput = group.querySelector(`#educationHistory\\.name\\.${index}`);
        schoolInput && (entry["School Name"] = schoolInput.value);
        let areaOfStudyInput = group.querySelector(`#educationHistory\\.areaOfStudy\\.${index}`);
        areaOfStudyInput && (entry["Area of Study"] = areaOfStudyInput.value);
        let countryControl = group.querySelector(`#educationHistory\\.country\\.${index}`),
          country = getDropdownText(countryControl);
        country && (entry.Country = country);
        let cityInput = group.querySelector(`#educationHistory\\.city\\.${index}`);
        cityInput?.value && (entry.City = cityInput.value);
        let stateControl = group.querySelector(`#educationHistory\\.state\\.${index}`),
          stateInput = findTextInputById(group,`educationHistory.state.${index}`) || stateControl,
          stateLabel = getFieldLabel(stateInput),
          stateValue = getControlValue(stateInput);
        return stateValue && (entry[stateLabel || "State/Province"] = stateValue),
          entry
      })
  }
  appendRuleValues(snapshot, rules);
  let smsConsentRule = getPaylocitySmsConsentRule();
  return smsConsentRule
    && hasPaylocitySmsConsentSelection()
    && (snapshot[smsConsentRule.label] = getDropdownText(smsConsentRule.$input)),
    snapshot
}
function getDropdownText(dropdown) {
  let text = dropdown?.querySelector(".rw-input")?.textContent?.trim() || "";
  return "--" === text ? "" : text
}
function getControlValue(control) {
  return control
    ? control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement
      ? control.value?.trim() || ""
      : getDropdownText(control)
    : ""
}
function findTextInputById(container, id) {
  return getTextInputs(container).find(input => input.id === id) || null
}
function getTextInputs(container) {
  return Array.from(container.querySelectorAll(TEXT_INPUT_SELECTOR))
}
