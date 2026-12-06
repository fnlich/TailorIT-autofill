var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isUnsupportedJobdivaReferenceLabel",
    () => isUnsupportedJobdivaReferenceLabel
  ),
  parcelHelpers.export(
    exports,
    "isInsideUnsupportedJobdivaReferenceSection",
    () => isInsideUnsupportedJobdivaReferenceSection
  ),
  parcelHelpers.export(exports, "findLabel", () => findLabel),
  parcelHelpers.export(
    exports,
    "buildJobdivaPhoneSnapshotEntries",
    () => buildJobdivaPhoneSnapshotEntries
  ),
  parcelHelpers.export(
    exports,
    "buildJobdivaSelectSnapshotEntries",
    () => buildJobdivaSelectSnapshotEntries
  ),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getEducationRulesForRoot", () => getEducationRulesForRoot),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "getExperienceRulesForRoot", () => getExperienceRulesForRoot),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "excludeJobdivaSignInRules", () => excludeJobdivaSignInRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer = require("./answer"),
  _signinCredentials = require("./signin-credentials"),
  _signupPassword = require("./signup-password"),
  _surface = require("./surface");
let hasClassXPath = className => `contains(concat(" ", normalize-space(@class), " "), " ${className} ")`,
  FORM_LAYOUT_XPATH = `.//div[${hasClassXPath("jd-form-layout")}]`,
  CHECKBOX_LABEL_XPATH = `.//label[${hasClassXPath("jd-checkbox")}]`,
  FIELD_LABEL_XPATH = `.//label[${hasClassXPath("jd-label")}]`,
  FORM_SELECT_XPATH = `.//div[${hasClassXPath("jd-form-select")}]`,
  FORM_PHONE_XPATH = `.//div[${hasClassXPath("jd-form-phone")}]`,
  TEXT_INPUT_XPATH = `.//input[${hasClassXPath("jd-form")} and not(@type="checkbox") and not(@type="radio") and not(@type="hidden") and not(@type="submit") and not(@type="button") and not(@type="reset") and not(@type="file")]`,
  TEXTAREA_XPATH = `.//textarea[${hasClassXPath("jd-form")}]`,
  DROPDOWN_ITEM_XPATH = `.//div[${hasClassXPath("dropdown-menu")}]//*[${hasClassXPath("dropdown-item")}]`,
  EDUCATION_CONTAINER_XPATH = './/*[contains(translate(@id, "EDUCATION", "education"), "education") or contains(translate(@class, "EDUCATION", "education"), "education")]';
function cleanText(text) {
  return text.replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim()
}
function isVisible(element) {
  return element.getClientRects().length > 0
    && "none" !== window.getComputedStyle(element).display
    && "hidden" !== window.getComputedStyle(element).visibility
}
function isUnsupportedJobdivaReferenceLabel(label) {
  let normalizedLabel = cleanText(label).toLowerCase();
  return !(!normalizedLabel || normalizedLabel.includes("preference")) && /\breferences?\b/.test(normalizedLabel)
}
function getSectionTitle(section) {
  if (!section) return "";
  let titleNode = section.querySelector(".jd-reg-title h2, .jd-reg-title");
  return cleanText(titleNode?.textContent || "")
}
function isInsideUnsupportedJobdivaReferenceSection(element) {
  if (element.closest(".jd-reg-card.id-reg-reference")) return true;
  let containers = [
    element.closest(".row"),
    element.closest(".modal-content"),
    element.closest(".job-app-main"),
    element.closest("form")
  ];
  return containers.some(container => isUnsupportedJobdivaReferenceLabel(getSectionTitle(container)))
}
function getVisibleLabelText(root) {
  let walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        let parent = node.parentElement;
        return !parent || parent.closest("a, button, script, style, svg")
          ? NodeFilter.FILTER_REJECT
          : (node.textContent || "").trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
      }
    }),
    texts = [],
    currentNode = walker.nextNode();
  for (; currentNode;) {
    let text = (currentNode.textContent || "").trim();
    text && texts.push(text), currentNode = walker.nextNode()
  }
  return cleanText(texts.join(" "))
}
function getOwnText(element) {
  let ownText = Array
    .from(element.childNodes)
    .filter(node => node.nodeType === Node.TEXT_NODE)
    .map(node => node.textContent || "")
    .join(" ");
  return cleanText(ownText)
}
function getRadioLabel(radio) {
  let forLabelText = radio.id ? cleanText(document.querySelector(`label[for="${radio.id}"]`)?.textContent || "") : "",
    wrappingLabelText = cleanText(radio.closest("label")?.textContent || ""),
    siblingText = cleanText(radio.nextElementSibling?.textContent || ""),
    radioButtonText = cleanText(radio.closest(".radio-button")?.textContent || "");
  return forLabelText || wrappingLabelText || siblingText || radioButtonText || cleanText(radio.value)
}
function findLabel(element) {
  let formLayout = (0, _xpath.getFirstOrderedNodeSafe)(
    `ancestor::div[${hasClassXPath("jd-form-layout")}][1]`,
    element
  );
  if (formLayout) {
    let layoutLabel = (0, _xpath.getFirstOrderedNodeSafe)(FIELD_LABEL_XPATH, formLayout);
    if (layoutLabel) return layoutLabel
  }
  let checkboxLabel = (0, _xpath.getFirstOrderedNodeSafe)(
    `ancestor::label[${hasClassXPath("jd-checkbox")}][1]`,
    element
  );
  if (checkboxLabel) {
    let innerLabel = (0, _xpath.getFirstOrderedNodeSafe)("./label", checkboxLabel);
    return innerLabel || checkboxLabel
  }
  return null
}
function isFieldRequired(container, label) {
  if (label && /\*/.test(label.textContent || "")) return true;
  let requiredInput = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//input[@required or @aria-required='true'] | .//textarea[@required or @aria-required='true'] | .//select[@required or @aria-required='true']",
    container
  );
  return !!requiredInput
}
function getSelectOptions(select) {
  if (select instanceof HTMLSelectElement) {
    let nativeOptions = Array
      .from(select.options)
      .filter(option => "" !== option.value
        && !option.disabled
        && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled))
      .map(option => (option.textContent || "").trim())
      .filter(Boolean);
    return Array.from(new Set(nativeOptions))
  }
  let itemNodes = (0, _xpath.getOrderedNodesSafe)(DROPDOWN_ITEM_XPATH, select),
    options = [],
    seen = new Set;
  for (let item of itemNodes) {
    let text = (item.textContent || "").trim();
    text && (seen.has(text) || (seen.add(text), options.push(text)))
  }
  return options
}
function summarizeChildRules(rules) {
  return rules.map(rule => ({ label: rule.label, type: rule.type, options: rule.options || [] }))
}
function buildJobdivaPhoneSnapshotEntries(phone) {
  let entries = {
    [_answer.JOBDIVA_PHONE_COUNTRY_CODE_LABEL]: String(phone.country || "").trim(),
    [cleanText(phone.label) || "Phone"]: String(phone.text || "").trim()
  };
  return undefined !== phone.type && (entries[_answer.JOBDIVA_PHONE_TYPE_LABEL] = String(phone.type || "").trim()),
    entries
}
function getSelectedText(select) {
  if (select instanceof HTMLSelectElement)
    return "" === select.value ? "" : (select.selectedOptions[0]?.textContent || "").trim();
  let selectedItem = (0, _xpath.getFirstOrderedNodeSafe)(
    `.//*[${hasClassXPath("dropdown-item")} and contains(concat(" ", normalize-space(@class), " "), " selected ")]`,
    select
  );
  if (selectedItem) return cleanText(selectedItem.textContent || "");
  let truncatedText = (0, _xpath.getFirstOrderedNodeSafe)(`.//span[${hasClassXPath("text-truncate")}]`, select);
  if (truncatedText) return cleanText(truncatedText.textContent || "");
  let toggleButton = (0, _xpath.getFirstOrderedNodeSafe)('.//button[@data-bs-toggle="dropdown"]', select);
  return cleanText(toggleButton?.textContent || "")
}
function buildJobdivaSelectSnapshotEntries(label, values) {
  let cleanLabel = cleanText(label);
  if (!cleanLabel) return [];
  let cleanValues = values.map(value => cleanText(String(value ?? "")));
  if (["From", "To"].includes(cleanLabel) && cleanValues.length >= 2)
    return [[`${cleanLabel} Month`, cleanValues[0]], [`${cleanLabel} Year`, cleanValues[1]]].filter(([, value]) => !!value);
  let firstValue = cleanValues.find(Boolean);
  return firstValue ? [[cleanLabel, firstValue]] : []
}
function buildSelectRule(container, select, label, labelText) {
  return {
    label: cleanText(labelText),
    type: _enums.FIELD_TYPE.SELECT,
    required: isFieldRequired(container, label),
    options: getSelectOptions(select),
    $input: select,
    $label: label
  }
}
function buildPhoneSectionRule(container, label) {
  let phoneWrapper = (0, _xpath.getFirstOrderedNodeSafe)(FORM_PHONE_XPATH, container);
  if (!phoneWrapper) return null;
  let typeSelect = (0, _xpath.getFirstOrderedNodeSafe)(
      `.//div[${hasClassXPath("jd-form-select")}][1]`,
      container
    ),
    countrySelect = (0, _xpath.getFirstOrderedNodeSafe)(
      `.//div[${hasClassXPath("dropright")}][1]`,
      phoneWrapper
    ),
    telInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="tel"]', phoneWrapper);
  if (!countrySelect || !telInput) return null;
  let required = isFieldRequired(container, label), children = [];
  return typeSelect
    && children.push({
      label: "type",
      type: _enums.FIELD_TYPE.SELECT,
      required: required,
      options: getSelectOptions(typeSelect),
      $input: typeSelect,
      $label: label
    }),
    children.push(
      {
        label: "country",
        type: _enums.FIELD_TYPE.SELECT,
        required: required,
        options: getSelectOptions(countrySelect),
        $input: countrySelect,
        $label: label
      },
      {
        label: "text",
        type: _enums.FIELD_TYPE.TEXT,
        required: required,
        $input: telInput,
        $label: label
      }
    ),
    {
      label: cleanText(label.textContent || ""),
      type: _enums.FIELD_TYPE.SECTION,
      required: required,
      children: children,
      options: summarizeChildRules(children),
      $input: phoneWrapper
    }
}
async function getRule(element) {
  if (!element) return null;
  let formLayout = element.classList.contains("jd-form-layout")
    ? element
    : (0, _xpath.getFirstOrderedNodeSafe)(
      `ancestor::div[${hasClassXPath("jd-form-layout")}][1]`,
      element
    ) || element;
  if (isInsideUnsupportedJobdivaReferenceSection(formLayout)) return null;
  let layoutLabel = (0, _xpath.getFirstOrderedNodeSafe)(FIELD_LABEL_XPATH, formLayout),
    checkboxLabel = "LABEL" === element.tagName && element.classList.contains("jd-checkbox") ? element : null,
    checkboxInnerLabel = checkboxLabel ? (0, _xpath.getFirstOrderedNodeSafe)("./label", checkboxLabel) || checkboxLabel : null,
    labelElement = checkboxInnerLabel || layoutLabel;
  if (!labelElement) return null;
  let labelText = checkboxLabel
    ? getVisibleLabelText(labelElement) || cleanText(checkboxLabel.textContent || "")
    : cleanText(labelElement.textContent || "");
  if (isUnsupportedJobdivaReferenceLabel(labelText)) return null;
  let phoneRule = layoutLabel ? buildPhoneSectionRule(formLayout, layoutLabel) : null;
  if (phoneRule) return phoneRule;
  let fieldType = null, input = null;
  if (checkboxLabel)
    fieldType = (input = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="checkbox"]', checkboxLabel))
      ? _enums.FIELD_TYPE.CHECKBOX
      : null;
  else {
    let radioInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="radio"]', formLayout),
      textInput = (0, _xpath.getFirstOrderedNodeSafe)(TEXT_INPUT_XPATH, formLayout),
      textarea = (0, _xpath.getFirstOrderedNodeSafe)(TEXTAREA_XPATH, formLayout),
      select = (0, _xpath.getFirstOrderedNodeSafe)(`.//select | ${FORM_SELECT_XPATH}`, formLayout);
    radioInput
      ? (fieldType = _enums.FIELD_TYPE.RADIOGROUP, input = radioInput)
      : textInput
        ? (fieldType = _enums.FIELD_TYPE.TEXT, input = textInput)
        : textarea
          ? (fieldType = _enums.FIELD_TYPE.TEXT, input = textarea)
          : select && (fieldType = _enums.FIELD_TYPE.SELECT, input = select)
  }
  if (!fieldType || !input) return null;
  let required = isFieldRequired(checkboxLabel || formLayout, labelElement),
    options = [];
  if (fieldType === _enums.FIELD_TYPE.SELECT && (options = getSelectOptions(input)),
    fieldType === _enums.FIELD_TYPE.RADIOGROUP) {
    let radioParent = formLayout || input.closest("form"),
      allRadios = Array.from((radioParent || document).querySelectorAll('input[type="radio"]')),
      firstRadio = input,
      groupRadios = firstRadio.name ? allRadios.filter(radio => radio.name === firstRadio.name) : allRadios,
      radioOptions = groupRadios.map(radio => {
          let forLabelText = radio.id ? (document.querySelector(`label[for="${radio.id}"]`)?.textContent || "").trim() : "",
            wrappingLabelText = radio.closest("label")?.textContent?.trim() || "";
          return cleanText(forLabelText || wrappingLabelText || radio.value)
        })
        .filter(Boolean);
    return {
      label: labelText,
      type: fieldType,
      required: required,
      options: Array.from(new Set(radioOptions)),
      $input: firstRadio,
      $radioParent: radioParent || formLayout,
      $label: labelElement
    }
  }
  return fieldType === _enums.FIELD_TYPE.CHECKBOX
    ? {
      label: labelText,
      type: fieldType,
      required: required,
      options: checkboxLabel?.querySelectorAll('input[type="checkbox"]').length === 1 ? ["Yes", "No"] : [labelText],
      $checkboxs: [input],
      $input: input,
      $label: labelElement
    }
    : {
      label: labelText,
      type: fieldType,
      required: required,
      options: options,
      $input: input,
      $label: labelElement
    }
}
function isInsideEduExpSection(element) {
  return !!(0, _xpath.getFirstOrderedNodeSafe)(
    `ancestor-or-self::*[${hasClassXPath("education")} or ${hasClassXPath("id-reg-education")} or ${hasClassXPath("id-reg-workexperience")} or contains(translate(@id, "EDUCATIONMPLYRCWORK", "educationmplyrcwork"), "education") or contains(translate(@id, "EDUCATIONMPLYRCWORK", "educationmplyrcwork"), "workexperience")][1]`,
    element
  )
}
async function extractSectionRules(section) {
  let rules = [],
    layouts = (0, _xpath.getOrderedNodesSafe)(`.//div[${hasClassXPath("jd-form-layout")}]`, section),
    seenKeys = new Set;
  for (let layout of layouts) {
    if (!(0, _surface.isJobdivaFieldWrapper)(layout)) continue;
    let label = (0, _xpath.getFirstOrderedNodeSafe)(FIELD_LABEL_XPATH, layout),
      selects = (0, _xpath.getOrderedNodesSafe)(FORM_SELECT_XPATH, layout);
    if (label && selects.length >= 2 && ["From", "To"].includes(cleanText(label.textContent || ""))) {
      let labelText = cleanText(label.textContent || "");
      rules.push(
        buildSelectRule(layout, selects[0], label,`${labelText} Month`),
        buildSelectRule(layout, selects[1], label,`${labelText} Year`)
      );
      continue
    }
    let rule = await getRule(layout);
    if (!rule) continue;
    let key = `${rule.label}:${rule.type}`;
    seenKeys.has(key) || (seenKeys.add(key), rules.push(rule))
  }
  return rules
}
function buildSectionOptions(rules) {
  return summarizeChildRules(rules)
}
function getRadioGroupLabel(group) {
  let ownText = getOwnText(group);
  if (ownText) return ownText;
  let labelNode = group.querySelector(".jd-label, label, legend, h1, h2, h3, h4, h5, h6");
  if (labelNode) return cleanText(labelNode.textContent || "");
  let firstRadio = group.querySelector('input[type="radio"]');
  return cleanText(firstRadio?.name || "")
}
function extractStandaloneRadioRules(root, seenKeys, options = {}) {
  let rules = [],
    groups = Array.from(root.querySelectorAll(".radio-buttons-div"));
  for (let group of groups) {
    if (!(0, _surface.isJobdivaFieldWrapper)(group)
      || group.closest(".jd-form-layout")
      || options.skipEduExp && isInsideEduExpSection(group)
      || isInsideUnsupportedJobdivaReferenceSection(group))
      continue;
    let radios = Array.from(group.querySelectorAll('input[type="radio"]')).filter(isVisible);
    if (0 === radios.length) continue;
    let label = getRadioGroupLabel(group);
    if (!label || isUnsupportedJobdivaReferenceLabel(label)) continue;
    let key = `${label}:${_enums.FIELD_TYPE.RADIOGROUP}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    let radioOptions = radios.map(getRadioLabel).filter(Boolean);
    rules.push({
      label: label,
      type: _enums.FIELD_TYPE.RADIOGROUP,
      required: /\*/.test(getOwnText(group)) || radios.some(radio => radio.required || "true" === radio.getAttribute("aria-required")),
      options: Array.from(new Set(radioOptions)),
      $input: radios[0],
      $radioParent: group,
      $radios: radios
    })
  }
  return rules
}
function getExpandedCards(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(card => !!card.querySelector(".jd-form-layout"))
}
async function getEducationRules() {
  return getEducationRulesForRoot(document)
}
async function getEducationRulesForRoot(root = document) {
  let rules = [], educationSections = getEducationSections(root);
  for (let section of educationSections) {
    let children = await extractSectionRules(section);
    0 !== children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: children,
        options: buildSectionOptions(children)
      })
  }
  return rules
}
async function getExperienceRules() {
  return getExperienceRulesForRoot(document)
}
async function getExperienceRulesForRoot(root = document) {
  let rules = [], experienceSections = getExperienceSections(root);
  for (let section of experienceSections) {
    let children = await extractSectionRules(section);
    0 !== children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "Experience",
        required: true,
        children: children,
        options: buildSectionOptions(children)
      })
  }
  return rules
}
async function extractRules(root = document, mode = "regular") {
  let rules = [],
    seenKeys = new Set,
    layouts = (0, _xpath.getOrderedNodesSafe)(FORM_LAYOUT_XPATH, root);
  for (let layout of layouts) {
    if (!(0, _surface.isJobdivaFieldWrapper)(layout) || isInsideEduExpSection(layout)) continue;
    let layoutRule = await getRule(layout);
    if (!layoutRule) continue;
    let layoutKey = `${layoutRule.label}:${layoutRule.type}`;
    seenKeys.has(layoutKey) || (seenKeys.add(layoutKey), rules.push(layoutRule))
  }
  let checkboxLabels = (0, _xpath.getOrderedNodesSafe)(CHECKBOX_LABEL_XPATH, root);
  for (let checkboxLabel of checkboxLabels) {
    if (!(0, _surface.isJobdivaFieldWrapper)(checkboxLabel) || isInsideEduExpSection(checkboxLabel)) continue;
    let checkboxRule = await getRule(checkboxLabel);
    if (!checkboxRule) continue;
    let checkboxKey = `${checkboxRule.label}:${checkboxRule.type}`;
    seenKeys.has(checkboxKey) || (seenKeys.add(checkboxKey), rules.push(checkboxRule))
  }
  if (rules.push(...extractStandaloneRadioRules(root, seenKeys)),
    "regular" === mode) {
    let educationRules = await getEducationRulesForRoot(root);
    educationRules.length > 0 && rules.push(educationRules[0]);
    let experienceRules = await getExperienceRulesForRoot(root);
    experienceRules.length > 0 && rules.push(experienceRules[0])
  }
  return rules
}
function excludeJobdivaSignInRules(rules, root = document) {
  let signInInputs = (0, _signinCredentials.getJobdivaSignInInputs)(root);
  return rules.flatMap(rule => {
    if (signInInputs.has(rule.$input) || (0, _signupPassword.isJobdivaPasswordInput)(rule.$input)) return [];
    if (rule.type !== _enums.FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    let filteredChildren = excludeJobdivaSignInRules(rule.children, root);
    return filteredChildren.length > 0 ? [{ ...rule, children: filteredChildren }] : []
  })
}
function getEducationSections(root = document) {
  let educationCards = getExpandedCards(root, ".jd-reg-card.id-reg-education");
  if (educationCards.length > 0) return educationCards;
  let educationContainer = (0, _xpath.getFirstOrderedNodeSafe)(EDUCATION_CONTAINER_XPATH, root);
  return educationContainer ? [educationContainer] : []
}
function getExperienceSections(root = document) {
  return getExpandedCards(root, ".jd-reg-card.id-reg-workexperience")
}
function buildFormValues(root = document, options = {}) {
  let values = {},
    skipEduExp = true === options.skipEduExp,
    layouts = (0, _xpath.getOrderedNodesSafe)(FORM_LAYOUT_XPATH, root);
  for (let layout of layouts) {
    if (!(0, _surface.isJobdivaFieldWrapper)(layout)
      || skipEduExp && isInsideEduExpSection(layout)
      || isInsideUnsupportedJobdivaReferenceSection(layout)) continue;
    let labelNode = (0, _xpath.getFirstOrderedNodeSafe)(FIELD_LABEL_XPATH, layout);
    if (!labelNode) continue;
    let label = cleanText(labelNode.textContent || "");
    if (!label) continue;
    let phoneRule = buildPhoneSectionRule(layout, labelNode);
    if (phoneRule) {
      let typeRule = phoneRule.children.find(child => "type" === child.label),
        countryRule = phoneRule.children.find(child => "country" === child.label),
        textRule = phoneRule.children.find(child => "text" === child.label),
        phoneType = typeRule ? getSelectedText(typeRule.$input) : "",
        phoneCountry = countryRule ? getSelectedText(countryRule.$input) : "",
        phoneText = textRule?.$input.value || "";
      Object.assign(
        values,
        buildJobdivaPhoneSnapshotEntries({
          label: label,
          type: typeRule ? phoneType : undefined,
          country: phoneCountry,
          text: phoneText
        })
      );
      continue
    }
    let textInput = (0, _xpath.getFirstOrderedNodeSafe)(TEXT_INPUT_XPATH, layout);
    if (textInput) {
      if (options.excludedInputs?.has(textInput) || (0, _signupPassword.isJobdivaPasswordInput)(textInput)) continue;
      values[label] = "password" === textInput.type ? "" : textInput.value || "";
      continue
    }
    let textarea = (0, _xpath.getFirstOrderedNodeSafe)(TEXTAREA_XPATH, layout);
    if (textarea) {
      values[label] = textarea.value || "";
      continue
    }
    let selects = (0, _xpath.getOrderedNodesSafe)(`.//select | ${FORM_SELECT_XPATH}`, layout);
    if (selects.length > 0) {
      let selectedValues = selects.map(select => getSelectedText(select));
      for (let[key, value]of buildJobdivaSelectSnapshotEntries(label, selectedValues))
        values[key] = value
    }
  }
  let checkboxLabels = (0, _xpath.getOrderedNodesSafe)(CHECKBOX_LABEL_XPATH, root);
  for (let checkboxLabel of checkboxLabels) {
    if (!(0, _surface.isJobdivaFieldWrapper)(checkboxLabel)
      || skipEduExp && isInsideEduExpSection(checkboxLabel)
      || isInsideUnsupportedJobdivaReferenceSection(checkboxLabel)) continue;
    let checkbox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="checkbox"]', checkboxLabel);
    if (!checkbox) continue;
    let innerLabel = (0, _xpath.getFirstOrderedNodeSafe)("./label", checkboxLabel),
      checkboxText = getVisibleLabelText(innerLabel || checkboxLabel) || cleanText(checkboxLabel.textContent || "");
    checkboxText && (values[checkboxText] = checkbox.checked ? "Yes" : "No")
  }
  let seenRadioKeys = new Set;
  for (let radioRule of extractStandaloneRadioRules(root, seenRadioKeys, { skipEduExp: skipEduExp })) {
    let radios = radioRule.$radios || [],
      checkedRadio = radios.find(radio => radio.checked);
    values[radioRule.label] = checkedRadio ? getRadioLabel(checkedRadio) : ""
  }
  return values
}
function getFormSnapshot(root = document) {
  let signInInputs = (0, _signinCredentials.getJobdivaSignInInputs)(root),
    snapshot = buildFormValues(root, { skipEduExp: true, excludedInputs: signInInputs }),
    educationSections = getEducationSections(root);
  if (educationSections.length > 0) {
    let educationSnapshots = educationSections.map(section => buildFormValues(section, { excludedInputs: signInInputs }));
    snapshot.education = educationSnapshots.filter(entry => Object.keys(entry).length > 0)
  }
  let experienceSections = getExperienceSections(root);
  if (experienceSections.length > 0) {
    let employmentSnapshots = experienceSections.map(section => buildFormValues(section, { excludedInputs: signInInputs }));
    snapshot.employment = employmentSnapshots.filter(entry => Object.keys(entry).length > 0)
  }
  return snapshot
}
