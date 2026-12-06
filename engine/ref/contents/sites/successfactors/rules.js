var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsRadioGroupValue",
    () => getSuccessFactorsRadioGroupValue
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsProfileVisibilityRule",
    () => isSuccessFactorsProfileVisibilityRule
  ),
  parcelHelpers.export(
    exports,
    "prepareSuccessFactorsRulesForAnswer",
    () => prepareSuccessFactorsRulesForAnswer
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "captureSuccessFactorsStructuredRefreshState",
    () => captureSuccessFactorsStructuredRefreshState
  ),
  parcelHelpers.export(
    exports,
    "refreshSuccessFactorsStructuredRules",
    () => refreshSuccessFactorsStructuredRules
  ),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _comboboxReadiness = require("./combobox-readiness"),
  _stateCandidates = require("./state-candidates"),
  _countryOptions = require("./country-options"),
  _countryCandidates = require("./country-candidates"),
  _fieldValidation = require("./field-validation"),
  _ui5Fields = require("./ui5-fields"),
  _ordinarySections = require("./ordinary-sections"),
  _countryLabels = require("./country-labels"),
  _applicantInput = require("./applicant-input"),
  _wotcScreening = require("./wotc-screening"),
  _checkboxAnswer = require("./checkbox-answer"),
  _selectOptions = require("./select-options"),
  _registrationCredentials = require("./registration-credentials");
let FORM_FIELD_SELECTOR = ".RCMFormField.rcmFormElement, .RCMFormField.rcmFormQuestionElement",
  UI5_DATE_PICKER_SELECTOR = "ui5-date-picker-xweb-calendar-widget, ui5-date-picker-xweb-dynamic-content",
  TYPE3_CONTAINER_SELECTOR = "div.container-fluid",
  FORM_SECTION_SELECTOR = "div.rcmFormSection.row",
  RECORD_SECTION_LABELS = {
    [_enums.FIELD_TYPE.EMPLOYMENT]: "Employment",
    [_enums.FIELD_TYPE.EDUCATION]: "Education"
  };
function normalizeText(text) {
  return (text || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function findUI5DatePickerInput(container) {
  let datePicker = container.querySelector(UI5_DATE_PICKER_SELECTOR);
  if (!datePicker) return null;
  let innerWidget = datePicker.shadowRoot?.querySelector("ui5-datetime-input-xweb-calendar-widget, ui5-input-xweb-calendar-widget"),
    innerInput = innerWidget?.shadowRoot?.querySelector("input"),
    shadowInput = datePicker.shadowRoot?.querySelector("input");
  return innerInput || shadowInput || datePicker
}
function isEducationLabel(label) {
  let normalizedLabel = normalizeText(label);
  return normalizedLabel.includes("education") || normalizedLabel.includes("educational background")
}
function isEmploymentLabel(label) {
  let normalizedLabel = normalizeText(label);
  return "career" === normalizedLabel
    || normalizedLabel.includes("employ")
    || normalizedLabel.includes("experience")
    || normalizedLabel.includes("work history")
}
function isQualificationSectionLabel(label) {
  let normalizedLabel = normalizeText(label);
  return normalizedLabel.includes("course")
    || normalizedLabel.includes("workshop")
    || normalizedLabel.includes("seminar")
    || normalizedLabel.includes("certification")
    || normalizedLabel.includes("license")
    || normalizedLabel.includes("language skill")
}
function findType3Container() {
  let containers = Array.from(document.querySelectorAll(TYPE3_CONTAINER_SELECTOR));
  return containers.find(container => container.querySelector(FORM_SECTION_SELECTOR))
    || document.querySelector("form#careerform")
    || document.querySelector(TYPE3_CONTAINER_SELECTOR)
}
function getFormSections(container) {
  return Array.from(container.querySelectorAll(FORM_SECTION_SELECTOR))
}
function getSectionLabels(sections) {
  return sections.map(section => {
      let sectionLabel = section.querySelector(".rcmFormSectionTopBar")?.textContent
        || section.querySelector("h2")?.textContent
        || section.id
        || "";
      return sectionLabel.replace(/\s+/g, " ").trim()
    })
    .filter(Boolean)
}
function buildGroupRule(type, label, children, required = children.length > 0) {
  return {
    type: type,
    label: label,
    required: required,
    children: children,
    options: children.map(child => ({
      type: child.type,
      label: child.label,
      required: true === child.required,
      ...child.options?.length ? { options: child.options } : {}
    }))
  }
}
function applyRecordSectionLabel(rule) {
  let sectionLabel = RECORD_SECTION_LABELS[rule.type];
  return sectionLabel ? { ...rule, label: sectionLabel } : rule
}
function getRadioGroupInputs(radioGroup) {
  let radioInputs = Array.from(radioGroup.querySelectorAll('input[type="radio"]'))
      .filter(radio => radio.closest('[role="radiogroup"]') === radioGroup),
    radioNames = new Set(radioInputs.map(radio => radio.name));
  return 1 === radioNames.size ? radioInputs : []
}
function getRadioInputLabel(radio, radioGroup) {
  let ariaLabel = radio.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let labelTexts = Array.from(radio.labels || []).map(labelElement => labelElement.textContent?.trim() || "").filter(Boolean);
  if (1 === labelTexts.length) return labelTexts[0];
  for (let ancestor = radio; ancestor && ancestor !== radioGroup; ancestor = ancestor.parentElement) {
    let nextSibling = ancestor.nextElementSibling;
    if (nextSibling?.tagName === "LABEL") return nextSibling.textContent?.trim() || ""
  }
  return ""
}
function getRadioGroupOptions(radioGroup) {
  let radioInputs = getRadioGroupInputs(radioGroup);
  if (radioInputs.length > 0) return radioInputs.map(radio => getRadioInputLabel(radio, radioGroup)).filter(Boolean);
  let labelElements = "UL" === radioGroup.tagName
    ? Array.from(radioGroup.querySelectorAll("li")).map(item => item.querySelector("label"))
    : Array.from(radioGroup.querySelectorAll(".radioLabel, label"));
  return labelElements.map(labelElement => labelElement?.textContent?.trim() || "").filter(Boolean)
}
function getSuccessFactorsRadioGroupValue(radioGroup) {
  let radioInputs = Array.from(radioGroup.querySelectorAll('input[type="radio"]'))
    .filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  if (radioInputs.length > 0) {
    let checkedRadios = getRadioGroupInputs(radioGroup).filter(radio => radio.checked);
    return 1 === checkedRadios.length ? getRadioInputLabel(checkedRadios[0], radioGroup) : ""
  }
  let checkedRoleRadios = Array.from(radioGroup.querySelectorAll('[role="radio"][aria-checked="true"]'))
    .filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  return 1 !== checkedRoleRadios.length
    ? ""
    : checkedRoleRadios[0].closest(".globalRadio")?.querySelector(".radioLabel")?.textContent?.trim() || ""
}
function isSuccessFactorsProfileVisibilityRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.RADIOGROUP) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent) return false;
  let radioInputs = getRadioGroupInputs(radioParent);
  return radioInputs.length > 0 && radioInputs.every(radio => "fbclc_searPref" === radio.name)
}
function prepareSuccessFactorsRulesForAnswer(rules) {
  let preparedRules = [], hasEmployment = false, hasEducation = false;
  for (let rule of rules)
    isSuccessFactorsProfileVisibilityRule(rule)
      || (0, _wotcScreening.isSuccessFactorsWotcScreeningAttestation)(rule)
      || (0, _checkboxAnswer.isSuccessFactorsRegistrationJobAlertsRule)(rule)
      || (0, _applicantInput.isSuccessFactorsApplicantInput)(rule)
      || (rule.type === _enums.FIELD_TYPE.EMPLOYMENT
        ? hasEmployment || (preparedRules.push(applyRecordSectionLabel(rule)),
          hasEmployment = true)
        : rule.type === _enums.FIELD_TYPE.EDUCATION
          ? hasEducation || (preparedRules.push(applyRecordSectionLabel(rule)),
            hasEducation = true)
          : preparedRules.push(rule));
  return preparedRules
}
function isQualificationSectionRule(rule) {
  return rule.type === _enums.FIELD_TYPE.SECTION && isQualificationSectionLabel(rule.label)
}
function cleanLabelText(text) {
  return (text || "")
    .replace(/\u00a0/g, " ")
    .replace(/\*/g, " ")
    .replace(/\s*:\s*$/g, "")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isElementVisible(element) {
  if (!element || element.classList.contains("displayNone")) return false;
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
}
function getAttachmentFieldValue(field) {
  if (!field.classList.contains("attachmentField") && !field.querySelector(".attachmentComponentInput"))
    return null;
  let fieldLabel = cleanLabelText(field.querySelector(".rcmFormFieldLabel")?.textContent),
    downloadLabel = field.querySelector('[id$="_attachDownloadLabel"]'),
    downloadLink = downloadLabel?.querySelector("a");
  if (!downloadLabel || !isElementVisible(downloadLabel)) return "";
  let attachmentName = cleanLabelText(downloadLink?.textContent || downloadLabel.textContent);
  if (!attachmentName) return "";
  let resumePlaceholder = "Upload a Resume",
    coverLetterPlaceholder = "Attach a Cover Letter";
  return "Resume / CV" === fieldLabel && attachmentName === resumePlaceholder
    || "Cover Letter" === fieldLabel && attachmentName === coverLetterPlaceholder
    ? ""
    : attachmentName
}
async function extractRules(options = {}) {
  options.discoverOnly || await (0, _ui5Fields.prepareSuccessFactorsUI5Options)(options.optionSession);
  let ui5Rules = (0, _ui5Fields.extractSuccessFactorsUI5Rules)();
  if (ui5Rules.length) return attachRuleDescriptions(ui5Rules), ui5Rules;
  let rules = [],
    profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]');
  if (profileUpperLayout) {
    let orderedInputs = (0, _xpath.getOrderedNodesSafe)(".//input", profileUpperLayout),
      profileInputs = orderedInputs;
    for (let input of profileInputs) {
      let inputRule = await extractFieldRule(input, options);
      inputRule && rules.push(inputRule)
    }
    let profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
    if (profileLowerLayout) {
      let lowerLayoutRules = await extractProfileLowerLayoutRules(profileLowerLayout, false, options);
      rules.push(...lowerLayoutRules)
    }
  } else {
    let tables = document.querySelectorAll('table[role="presentation"], table#fieldsContainer'),
      type3Container = findType3Container(),
      sections = type3Container ? getFormSections(type3Container) : [],
      type3Layout = type3Container;
    if (type3Layout) {
      let type3Sections = sections;
      console.info(
        "[SuccessFactors][extractRules] type3 layout",
        JSON.stringify({
          sectionCount: type3Sections.length,
          sectionLabels: getSectionLabels(type3Sections)
        })
      );
      let expandCollapseButton = document.querySelector('a[role="button"][class="expandCollapseTxt"]');
      for (let section of (expandCollapseButton && !options.discoverOnly && expandCollapseButton.click(),
        type3Sections)) {
        let sectionResult = await extractFieldRuleType1(section, options);
        if (sectionResult) {
          if (Array.isArray(sectionResult)) rules.push(...sectionResult);
          else if (sectionResult.type !== _enums.FIELD_TYPE.SECTION || isQualificationSectionRule(sectionResult)) rules.push(sectionResult);
          else for (let child of sectionResult.children) rules.push(child)
        }
      }
      console.info(
        "[SuccessFactors][extractRules] type3 result",
        JSON.stringify({ ruleCount: rules.length, ruleLabels: rules.map(rule => rule.label) })
      )
    }
    if (tables.length > 0) {
      let tableRules = await extractRulesFromTables(tables, options);
      rules.push(...tableRules);
      let questionsSection = document.querySelector('ol[id="questions"][class="questionsSection"]');
      if (questionsSection) {
        let questionRules = await extractRulesFromQuestionSelection(questionsSection);
        rules.push(...questionRules)
      }
      console.info(
        "[SuccessFactors][extractRules] legacy table result",
        JSON.stringify({ tableCount: tables.length, ruleCount: tableRules.length })
      )
    }
    type3Layout
      || 0 !== tables.length
      || console.info(
        "[SuccessFactors][extractRules] no supported layout",
        JSON.stringify({
          tableCount: tables.length,
          hasProfileUpperLayout: false,
          hasType3Container: false
        })
      )
  }
  return (attachRuleDescriptions(rules),
    rules = (0, _ordinarySections.flattenSuccessFactorsOrdinarySections)(
      rules,
      isQualificationSectionRule
    ),
    options.discoverOnly)
    ? (0, _ordinarySections.flattenSuccessFactorsOrdinarySections)(
      rules,
      isQualificationSectionRule
    )
    : (0, _countryCandidates.applySuccessFactorsCountryCandidates)((0, _stateCandidates.applySuccessFactorsUSStateCandidates)((0,
      _registrationCredentials.excludeSuccessFactorsRegistrationEmailRules)((0,
      _registrationCredentials.excludeSuccessFactorsRegistrationPasswordRules)(rules))))
}
function attachRuleDescriptions(rules) {
  for (let rule of rules) {
    let children = rule.children;
    if (children
      && (attachRuleDescriptions(children),
        Array.isArray(rule.options)
          && (rule.options = rule.options.map((option, index) => {
            let child = children[index];
            return child?.description && option?.label === child.label ? { ...option, description: child.description } : option
          }))),
      rule.type !== _enums.FIELD_TYPE.TEXT || !rule.$input)
      continue;
    let textDescription = (0, _fieldValidation.getSuccessFactorsTextDescription)(rule.$input);
    textDescription && (rule.description = [rule.description, textDescription].filter(Boolean).join(". "))
  }
}
function isRecordFieldType(fieldType) {
  return fieldType === _enums.FIELD_TYPE.EDUCATION || fieldType === _enums.FIELD_TYPE.EMPLOYMENT
}
function detectStructuredLayout() {
  let profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]'),
    profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
  if (profileUpperLayout || profileLowerLayout) {
    if (!profileUpperLayout || !profileLowerLayout) return null;
    let panels = Array.from(profileLowerLayout.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]')),
      panelScopes = panels.map(panel => ({
          element: panel,
          label: panel.getAttribute("aria-label") || "",
          type: getSectionFieldType(panel.getAttribute("aria-label") || "")
        }))
        .filter(panelScope => isRecordFieldType(panelScope.type));
    return {
      kind: "type2",
      anchors: [profileUpperLayout, profileLowerLayout, ...panels],
      scopes: panelScopes
    }
  }
  let type3Container = findType3Container(),
    sections = type3Container ? getFormSections(type3Container) : [];
  if (type3Container && sections.length) {
    let sectionScopes = sections.map(section => {
        let sectionLabel = section.querySelector(".rcmFormSectionTopBar")?.textContent?.trim() || "";
        return {
          element: section,
          label: sectionLabel,
          type: getSectionFieldType(sectionLabel)
        }
      })
      .filter(sectionScope => isRecordFieldType(sectionScope.type));
    return { kind: "type3", anchors: [type3Container, ...sections], scopes: sectionScopes }
  }
  let tables = Array.from(document.querySelectorAll('table[role="presentation"], table#fieldsContainer'));
  return tables.length ? { kind: "type1", anchors: tables, scopes: [] } : null
}
function containsAcrossShadowRoots(ancestor, node) {
  for (let current = node; current;) {
    if (current === ancestor) return true;
    current = current.parentElement || current.getRootNode?.()?.host || null
  }
  return false
}
function captureNodeBinding(node) {
  let field = node,
    ownedListId = node.getAttribute("aria-owns") || node.getAttribute("aria-controls"),
    ownedList = ownedListId ? (node.ownerDocument || document).getElementById(ownedListId) : null,
    describeOption = option => {
      let optionElement = option;
      return [
        option.id,
        option.getAttribute("value"),
        optionElement.value,
        option.textContent,
        optionElement.disabled,
        optionElement.selected,
        option.getAttribute("aria-disabled"),
        option.hasAttribute?.("disabled"),
        !!option.closest?.("optgroup[disabled]")
      ]
    };
  return {
    node: node,
    parent: node.parentElement,
    form: node.closest?.("form") || null,
    ownedList: ownedList,
    signature: JSON.stringify([
      node.tagName,
      ...[
        "id", "name", "type", "role", "class", "aria-owns", "aria-controls", "aria-labelledby",
        "aria-required", "required", "disabled", "readonly", "aria-disabled", "aria-readonly",
        "aria-checked", "aria-busy"
      ].map(attributeName => node.getAttribute(attributeName)),
      "LABEL" === node.tagName ? node.textContent : null,
      field.value,
      field.checked,
      field.disabled,
      field.readOnly,
      node.matches?.(":disabled"),
      "SELECT" === node.tagName ? Array.from(node.querySelectorAll("option")).map(describeOption) : null,
      ownedList
        ? [
          ownedList.getAttribute("role"),
          ownedList.getAttribute("aria-busy"),
          Array.from((node.ownerDocument || document).querySelectorAll("[id]")).filter(element => element.id === ownedListId).length,
          Array.from(ownedList.querySelectorAll("li")).map(describeOption)
        ]
        : null
    ])
  }
}
function captureOrdinaryBindings(layout) {
  return Array
    .from(document.querySelectorAll('input, textarea, select, label, [role="radiogroup"], [role="radio"], ui5-date-picker-xweb-calendar-widget'))
    .filter(element => !layout.scopes.some(scope => containsAcrossShadowRoots(scope.element, element)))
    .map(captureNodeBinding)
}
function captureScopeNodes(scope) {
  return [scope.element, ...Array.from(scope.element.querySelectorAll("*"))].map(element => {
    let binding = captureNodeBinding(element);
    return ["LABEL", "BUTTON", "LI", "OPTION"].includes(element.tagName) && (binding.signature += element.textContent || ""),
      binding
  })
}
function areBindingsUnchanged(expectedBindings, actualBindings) {
  return expectedBindings.length === actualBindings.length
    && expectedBindings.every((binding, index) => true === binding.node.isConnected
      && binding.node === actualBindings[index].node
      && binding.parent === actualBindings[index].parent
      && binding.form === actualBindings[index].form
      && binding.ownedList === actualBindings[index].ownedList
      && binding.signature === actualBindings[index].signature)
}
function collectRuleElements(rule) {
  let elements = [],
    collect = currentRule => {
      for (let key of ["$input", "$radioParent", "$checkboxs"]) {
        let value = currentRule[key];
        Array.isArray(value) ? elements.push(...value) : value && elements.push(value)
      }
      for (let child of currentRule.children || []) collect(child)
    };
  return collect(rule), [...new Set(elements)]
}
function captureSuccessFactorsStructuredRefreshState(rules, onFailure) {
  let fail = reason => (onFailure?.(reason), null),
    layout = detectStructuredLayout();
  if (!layout) return fail("unsupported-layout");
  if (layout.anchors.some(anchor => true !== anchor.isConnected)) return fail("detached-layout");
  let scopes = layout.scopes.map(scope => ({ ...scope, rules: [], nodes: captureScopeNodes(scope), bindings: [] })),
    ordinaryElements = [];
  for (let rule of rules) {
    let ruleElements = collectRuleElements(rule);
    if (ruleElements.some(element => true !== element.isConnected)) return fail("detached-input");
    if (isRecordFieldType(rule.type)) {
      let ownerScopes = scopes.filter(scope => scope.type === rule.type
        && (ruleElements.length
          ? ruleElements.every(element => containsAcrossShadowRoots(scope.element, element))
          : normalizeText(scope.label) === normalizeText(rule.label)));
      if (1 !== ownerScopes.length) return fail("record-owner-ambiguous");
      ownerScopes[0].rules.push(rule),
        ownerScopes[0].bindings.push(...ruleElements.map(captureNodeBinding))
    } else {
      if (!ruleElements.length && rule.type !== _enums.FIELD_TYPE.SECTION) return fail("ordinary-input-missing");
      if (ruleElements.some(element => scopes.some(scope => containsAcrossShadowRoots(scope.element, element)))) return fail("ordinary-inside-record");
      if (rule.type === _enums.FIELD_TYPE.TEXT && ruleElements.some(element => "combobox" === element.getAttribute("role")))
        return fail("ordinary-type-promoted");
      if (rule.type === _enums.FIELD_TYPE.SELECT
        && ruleElements.some(element => "INPUT" === element.tagName && "combobox" !== element.getAttribute("role")))
        return null;
      ordinaryElements.push(...ruleElements)
    }
  }
  return {
    rules: rules,
    layout: layout,
    anchorBindings: layout.anchors.map(anchor => ({ ...captureNodeBinding(anchor), signature: "" })),
    ordinary: captureOrdinaryBindings(layout),
    bindings: ordinaryElements.map(captureNodeBinding),
    scopes: scopes
  }
}
async function refreshSuccessFactorsStructuredRules(state, options = {}) {
  if (!state) return null;
  let layout = detectStructuredLayout();
  if (!layout
    || layout.kind !== state.layout.kind
    || layout.anchors.length !== state.layout.anchors.length
    || layout.scopes.length !== state.scopes.length
    || layout.anchors.some((anchor, index) => anchor !== state.layout.anchors[index] || true !== anchor.isConnected)
    || layout.scopes.some((scope, index) => scope.element !== state.scopes[index]?.element
      || scope.label !== state.scopes[index]?.label
      || scope.type !== state.scopes[index]?.type)
    || !areBindingsUnchanged(
      state.anchorBindings,
      layout.anchors.map(anchor => ({ ...captureNodeBinding(anchor), signature: "" }))
    )
    || !areBindingsUnchanged(state.ordinary, captureOrdinaryBindings(layout))
    || !areBindingsUnchanged(
      state.bindings,
      state.bindings.map(binding => captureNodeBinding(binding.node))
    ))
    return null;
  let replacements = new Map;
  for (let scope of state.scopes) {
    let scopeRules;
    if (!(areBindingsUnchanged(scope.nodes, captureScopeNodes(scope))
      && areBindingsUnchanged(
        scope.bindings,
        scope.bindings.map(binding => captureNodeBinding(binding.node))
      ))) {
      if ("type2" === layout.kind) scopeRules = await extractProfileLowerLayoutRules(scope.element, true, options);
      else {
        let sectionResult = await extractFieldRuleType1(scope.element, options);
        scopeRules = sectionResult ? Array.isArray(sectionResult) ? sectionResult : [sectionResult] : []
      }
      if (scopeRules.some(rule => rule.type !== scope.type)
        || (attachRuleDescriptions(scopeRules),
          scopeRules = (0, _countryCandidates.applySuccessFactorsCountryCandidates)(scopeRules),
          !scope.rules.length && scopeRules.length))
        return null;
      scope.rules.forEach((rule, index) => replacements.set(rule, 0 === index ? scopeRules : []))
    }
  }
  let finalLayout = detectStructuredLayout();
  return finalLayout
    && finalLayout.kind === layout.kind
    && finalLayout.anchors.length === layout.anchors.length
    && areBindingsUnchanged(
      state.anchorBindings,
      finalLayout.anchors.map(anchor => ({ ...captureNodeBinding(anchor), signature: "" }))
    )
    && areBindingsUnchanged(state.ordinary, captureOrdinaryBindings(finalLayout))
    && areBindingsUnchanged(
      state.bindings,
      state.bindings.map(binding => captureNodeBinding(binding.node))
    )
    ? replacements.size ? state.rules.flatMap(rule => replacements.get(rule) || [rule]) : state.rules
    : null
}
async function extractRulesFromTables(tables, options = {}) {
  let rules = [], skippedType3Tables = 0;
  for (let table of tables) {
    if (table.querySelector(FORM_SECTION_SELECTOR)) {
      skippedType3Tables++;
      continue
    }
    let rows = table.querySelectorAll("tr");
    for (let row of rows) {
      let rule = await extractFieldRuleFromTableRowEnhanced(row, options);
      rule && rules.push(rule)
    }
  }
  return console.info(
    "[SuccessFactors][extractRules] legacy table scan",
    JSON.stringify({
      tableCount: tables.length,
      skippedType3Tables: skippedType3Tables,
      ruleCount: rules.length
    })
  ),
    rules
}
async function extractFieldRule(field, options = {}) {
  try {
    let labelElement = null;
    labelElement = field.querySelector("label");
    let sibling = field.previousElementSibling;
    for (; sibling;) {
      if ("LABEL" === sibling.tagName) {
        labelElement = sibling;
        break
      }
      sibling = sibling.previousElementSibling
    }
    if (!labelElement) {
      let labelAncestor = field.parentElement;
      for (; labelAncestor && "candidate_profile" !== labelAncestor.id;) {
        let ancestorLabel = labelAncestor.querySelector("label");
        if (ancestorLabel) {
          labelElement = ancestorLabel;
          break
        }
        labelAncestor = labelAncestor.parentElement
      }
    }
    if (!labelElement) {
      let siblingAncestor = field.parentElement;
      for (; siblingAncestor && "candidate_profile" !== siblingAncestor.id;) {
        let previousSibling = siblingAncestor.previousElementSibling;
        for (; previousSibling;) {
          if ("LABEL" === previousSibling.tagName) {
            labelElement = previousSibling;
            break
          }
          let nestedLabel = previousSibling.querySelector("label");
          if (nestedLabel) {
            labelElement = nestedLabel;
            break
          }
          previousSibling = previousSibling.previousElementSibling
        }
        if (labelElement) break;
        siblingAncestor = siblingAncestor.parentElement
      }
    }
    if (!labelElement) return null;
    let labelText = labelElement.textContent?.trim() || "";
    if (!labelText) return null;
    labelText.startsWith("*") && (labelText = labelText.substring(1).trim());
    let requiredMarker = labelElement.querySelector('span[class*="required"]'),
      isRequired = !!requiredMarker,
      radioGroup = field.querySelector('[role="radiogroup"]');
    if (radioGroup) {
      let radioOptions = getRadioGroupOptions(radioGroup);
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: labelText,
        required: isRequired || "true" === radioGroup.getAttribute("aria-required"),
        options: radioOptions,
        $radioParent: radioGroup
      }
    }
    let selects = Array.from(field.querySelectorAll("select"));
    if (selects.length > 1) return null;
    let select = selects[0];
    if (select)
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: isRequired
          || select.required
          || null !== select.getAttribute("required")
          || "true" === select.getAttribute("aria-required")
          || labelElement.textContent?.trim().startsWith("*") === true
          || "Required" === labelElement.getAttribute("title"),
        $input: select,
        options: (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(select)
          .map(_selectOptions.getSuccessFactorsNativeOptionText)
      };
    let input = null;
    if (!(input = "INPUT" === field.tagName || "TEXTAREA" === field.tagName ? field : field.querySelector("input, textarea"))
      || "hidden" === input.getAttribute("type")) {
      let datePickerInput = findUI5DatePickerInput(field);
      if (datePickerInput) return {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: isRequired,
        $input: datePickerInput
      }
    }
    if (!input) return null;
    let inputType = (input.getAttribute("type") || "text").toUpperCase(),
      role = input.getAttribute("role") || "";
    if ("CHECKBOX" === inputType) return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: isRequired,
      $input: input
    };
    if ("TEXT" === inputType && isComboboxInput(input, role)) {
      let ownedListId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "",
        comboboxOptions = ownedListId ? await readComboboxOptions(input, options) : [];
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: isRequired,
        $input: input,
        options: comboboxOptions
      }
    }
    if ("TEXTAREA" === input.tagName || ["TEXT", "CURRENCY", "EMAIL", "TEL", "URL", "NUMBER"].includes(inputType))
      return {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: isRequired,
        $input: input
      };
    return null
  } catch (error) {
    return console.error("[extractFieldRule] Error:", error), null
  }
}
async function extractFieldRuleType1(section, options = {}) {
  try {
    let topBarButton = (0, _xpath.getFirstOrderedNodeSafe)(
        './/button[contains(@class, "rcmFormSectionTopBar")]',
        section
      ),
      sectionType = _enums.FIELD_TYPE.TEXT,
      sectionLabel = "";
    if (topBarButton
      && (sectionLabel = topBarButton.textContent?.trim() || "",
        sectionType = getSectionFieldType(sectionLabel)),
      sectionType === _enums.FIELD_TYPE.EDUCATION) {
      let educationRules = await extractRecordRules(section, _enums.FIELD_TYPE.EDUCATION, sectionLabel, options);
      return educationRules.length ? educationRules : [buildGroupRule(_enums.FIELD_TYPE.EDUCATION, sectionLabel, [], false)]
    }
    if (sectionType !== _enums.FIELD_TYPE.EMPLOYMENT) return await extractSectionRule(section, sectionLabel, options);
    {
      let employmentRules = await extractRecordRules(section, _enums.FIELD_TYPE.EMPLOYMENT, sectionLabel, options);
      return employmentRules.length ? employmentRules : [buildGroupRule(_enums.FIELD_TYPE.EMPLOYMENT, sectionLabel, [], false)]
    }
  } catch (error) {
    return console.error("[extractFieldRuleType1] Error extracting field rule:", error),
      null
  }
}
async function extractRecordRules(section, recordType, sectionLabel, options = {}) {
  let records = [],
    recordLabel = sectionLabel?.trim() || (recordType === _enums.FIELD_TYPE.EDUCATION ? "Education" : "Experience"),
    rows = section.querySelectorAll('div[class="row"]');
  for (let row of rows) options.optionSession?.registerRecordScope(row);
  for (let recordRow of rows) {
    let children = [],
      fields = recordRow.querySelectorAll(FORM_FIELD_SELECTOR);
    for (let field of fields) {
      let rule = await extractFieldRule(field, { ...options, recordScope: recordRow });
      rule && children.push(rule)
    }
    children.length > 0 && records.push(buildGroupRule(recordType, recordLabel, children, true))
  }
  return records
}
async function extractSectionRule(section, sectionLabel = "", options = {}) {
  let children = [],
    fields = section.querySelectorAll(FORM_FIELD_SELECTOR);
  for (let field of fields) {
    let rule = await extractFieldRule(field, options);
    rule && children.push(rule)
  }
  return children.length > 0
    ? buildGroupRule(
      _enums.FIELD_TYPE.SECTION,
      isQualificationSectionLabel(sectionLabel) ? sectionLabel : "General",
      children,
      false
    )
    : isQualificationSectionLabel(sectionLabel) ? buildGroupRule(_enums.FIELD_TYPE.SECTION, sectionLabel, [], false) : null
}
async function extractFieldRuleFromTableRowEnhanced(row, options = {}) {
  try {
    let cells = row.children;
    if (cells.length < 2) return null;
    let labelCell = cells[0],
      labelElement = labelCell.querySelector("label");
    if (!labelElement)
      return console.warn("[extractFieldRuleFromTableRow3] Label not found in first child"),
        null;
    let rawLabel = labelElement.textContent?.trim().toLowerCase() || "",
      label = (0, _ordinarySections.getSuccessFactorsTableQuestionLabel)(row, rawLabel),
      normalizedLabel = label.replace(/\s+/g, " ").trim();
    if ("resume" === normalizedLabel
      || "resume/cv" === normalizedLabel
      || "resume / cv" === normalizedLabel
      || "coverletter" === normalizedLabel
      || "cover letter" === normalizedLabel)
      return null;
    let isRequired = "Required" === labelElement.getAttribute("title")
        || !!labelElement.querySelector(".required, .requiredAccessible"),
      inputCell = cells[1],
      input = null,
      radioGroup = inputCell.querySelector('[role="radiogroup"]');
    if (radioGroup) {
      let radioOptions = getRadioGroupOptions(radioGroup);
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: isRequired
          || "true" === radioGroup.getAttribute("aria-required")
          || Array.from(radioGroup.querySelectorAll('input[type="radio"]')).some(radio => radio.required),
        options: radioOptions,
        $radioParent: radioGroup
      }
    }
    let select = inputCell.querySelector("select");
    if (select) {
      let selectOptions = (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(select)
        .map(_selectOptions.getSuccessFactorsNativeOptionText);
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired,
        $input: select,
        options: selectOptions
      }
    }
    if ((input = inputCell.querySelector("input")) || (input = inputCell.querySelector("textarea")),
      !input || "hidden" === input.getAttribute("type")) {
      let datePickerInput = findUI5DatePickerInput(inputCell);
      if (datePickerInput) return {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: datePickerInput
      };
      input && "hidden" === input.getAttribute("type") && (input = input.nextElementSibling)
    }
    if (!input)
      return console.warn(
        "[extractFieldRuleFromTableRowEnhanced] Input element not found in second child for:",
        label
      ),
        null;
    let inputType = (input.getAttribute("type") || "text").toUpperCase(),
      role = input.getAttribute("role") || input.getAttribute("type") || "";
    if ("CHECKBOX" === inputType) return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      $input: input
    };
    if ("TEXT" === inputType && isComboboxInput(input, role)) {
      let ownedListId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "",
        comboboxOptions = ownedListId ? await readComboboxOptions(input, options) : [];
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired,
        $input: input,
        options: comboboxOptions
      }
    }
    if ("TEXT" === inputType) return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      $input: input
    };
    return null
  } catch (error) {
    return console.error("[extractFieldRuleFromTableRowEnhanced] Error:", error),
      null
  }
}
function parseQuestionLabel(item, labelElement) {
  let labelText = (labelElement.textContent || "").replace(/^\s*\*\s*/, "").trim(),
    radios = Array.from(item.querySelectorAll('input[type="radio"]')),
    fieldset = radios[0]?.closest("fieldset");
  if (!fieldset
    || fieldset.closest("li") !== item
    || radios.some(radio => radio.closest("li") !== item || radio.closest("fieldset") !== fieldset))
    return { label: labelText };
  let legends = Array.from(fieldset.children).filter(child => "LEGEND" === child.tagName),
    legendText = 1 === legends.length && legends[0].textContent?.trim() || "";
  if (!legendText || !labelText.startsWith(legendText)) return { label: labelText };
  let description = labelText.slice(legendText.length).trim();
  return { label: legendText, ...description ? { description: description } : {} }
}
async function extractRulesFromQuestionSelection(questionsList) {
  let rules = [], items = questionsList.querySelectorAll("li");
  for (let item of items)
    try {
      let labelElement = item.querySelector('span[class="questionFieldLabel"]');
      if (!labelElement) {
        console.warn("[extractRulesFromQuestionSelection] Label not found in item");
        continue
      }
      let questionLabel = parseQuestionLabel(item, labelElement),
        label = questionLabel.label;
      if (!label) {
        console.warn("[extractRulesFromQuestionSelection] Empty label text");
        continue
      }
      let isRequired = null !== labelElement.querySelector('span[class="required"]') || (labelElement.textContent || "").includes("*");
      label.startsWith("*") && (label = label.substring(1).trim());
      let checkboxColumns = item.querySelectorAll('div[class="checkbox_column"]'),
        checkboxWrapper = item.querySelector('div[class="checkbox_column_wrapper "]');
      if (checkboxColumns.length > 0 && checkboxWrapper) {
        let options = [];
        for (let column of checkboxColumns) {
          let optionLabel = column.querySelector("label")?.textContent?.trim();
          optionLabel && options.push(optionLabel)
        }
        rules.push({
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: label,
          ...questionLabel.description ? { description: questionLabel.description } : {},
          required: isRequired,
          options: options,
          $radioParent: checkboxWrapper
        });
        continue
      }
      let textarea = item.querySelector("textarea");
      if (textarea) {
        rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          required: isRequired,
          $input: textarea
        });
        continue
      }
      let input = Array.from(item.querySelectorAll("input"))
        .find(candidateInput => "hidden" !== candidateInput.getAttribute("type"));
      if (input) {
        rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          required: isRequired,
          $input: input
        });
        continue
      }
      console.warn(
        "[extractRulesFromQuestionSelection] No radio/textarea/input found for:",
        label
      )
    } catch (error) {
      console.error("[extractRulesFromQuestionSelection] Error processing item:", error)
    }
  return rules
}
function isComboboxInput(input, role) {
  return "combobox" === role || !!input.closest?.(".sfCascadingPicklist")
}
async function readComboboxOptions(input, options) {
  if (options.discoverOnly) return [];
  let ariaLabel = input.getAttribute("aria-label")?.replace(/[*:]/g, "").trim() || "",
    readOptions = () => (0, _comboboxReadiness.readSuccessFactorsComboboxOptions)(
      input,
      (0, _countryLabels.isSuccessFactorsCountryCatalogLabel)(ariaLabel)
        ? _countryOptions.readSuccessFactorsCountryOptions
        : undefined
    );
  return options.optionSession ? options.optionSession.read(input, readOptions, options.recordScope) : readOptions()
}
function getSectionFieldType(label) {
  let normalizedLabel = normalizeText(label);
  return isEducationLabel(normalizedLabel)
    ? _enums.FIELD_TYPE.EDUCATION
    : isEmploymentLabel(normalizedLabel)
      ? _enums.FIELD_TYPE.EMPLOYMENT
      : (normalizedLabel.includes("certification")
        || normalizedLabel.includes("license")
        || normalizedLabel.includes("language")
        || normalizedLabel.includes("relocate")
        || normalizedLabel.includes("information"),
        _enums.FIELD_TYPE.SECTION)
}
async function extractFieldRuleFromTableRow(row, options = {}) {
  try {
    let cells = row.querySelectorAll("td"),
      labelCell = cells[0],
      label = (0, _ordinarySections.getSuccessFactorsTableQuestionLabel)(
        row,
        labelCell.textContent?.trim() || ""
      );
    if (!label) return null;
    label.startsWith("*") && (label = label.substring(1).trim());
    let requiredMarker = labelCell.querySelector('span[class="required"]'),
      isRequired = !!requiredMarker,
      inputCell = cells[1],
      input = null;
    if ((input = inputCell.querySelector("input")) || (input = inputCell.querySelector("textarea")),
      !input) {
      let datePickerInput = findUI5DatePickerInput(inputCell);
      if (datePickerInput) return {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: datePickerInput
      }
    }
    if (!input)
      return console.warn(
        "[extractFieldRuleFromTableRow] Input element not found in second td for:",
        label
      ),
        null;
    let inputType = (input.getAttribute("type") || "text").toUpperCase(),
      role = input.getAttribute("role") || "";
    if ("CHECKBOX" === inputType) return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      $input: input
    };
    if ("TEXT" === inputType && isComboboxInput(input, role)) {
      let ownedListId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "",
        comboboxOptions = ownedListId ? await readComboboxOptions(input, options) : [];
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired,
        $input: input,
        options: comboboxOptions
      }
    }
    if ("TEXT" === inputType) return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      $input: input
    };
    return null
  } catch (error) {
    return console.warn("[extractFieldRuleFromTableRow] Error:", error),
      null
  }
}
async function extractProfileLowerLayoutRules(container, isSinglePanel = false, options = {}) {
  let rules = [],
    panels = isSinglePanel ? [container] : container.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]');
  for (let panel of panels) {
    let panelLabel = panel.getAttribute("aria-label") || "",
      tables = panel.querySelectorAll('table[role="presentation"][class="axial"]');
    if (isRecordFieldType(getSectionFieldType(panelLabel))) for (let table of tables) options.optionSession?.registerRecordScope(table);
    for (let recordTable of tables) {
      let tableOptions = isRecordFieldType(getSectionFieldType(panelLabel)) ? { ...options, recordScope: recordTable } : options,
        rows = recordTable.querySelectorAll("tr"),
        children = [];
      for (let row of rows) {
        let rule = await extractFieldRuleFromTableRow(row, tableOptions);
        rule && children.push(rule)
      }
      if (children.length > 0) {
        if (panelLabel.toLowerCase().includes("more information")) rules.push(...children);
        else {
          let panelType = getSectionFieldType(panelLabel),
            groupRule = {
              label: panelLabel,
              required: true,
              type: panelType,
              children: children,
              options: children.map(child => ({
                type: child.type,
                label: child.label,
                required: true === child.required,
                ...child.options?.length ? { options: child.options } : {}
              }))
            };
          rules.push(groupRule)
        }
      }
    }
  }
  return rules
}
function getProfileLowerLayoutSnapshot(lowerLayout) {
  let snapshot = {},
    panels = lowerLayout.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]');
  for (let panel of panels) {
    let panelLabel = panel.getAttribute("aria-label") || "",
      lowerLabel = panelLabel.toLowerCase();
    isEducationLabel(lowerLabel)
      ? snapshot.education = extractPanelRecords(panel)
      : isEmploymentLabel(lowerLabel) && (snapshot.employment = extractPanelRecords(panel))
  }
  return snapshot
}
function getType3RecordSnapshot(container) {
  let snapshot = {}, sections = getFormSections(container);
  for (let section of sections) {
    let topBarButton = section.querySelector('button[class*="rcmFormSectionTopBar"]');
    if (!topBarButton) continue;
    let sectionLabel = topBarButton.textContent?.trim().toLowerCase() || "",
      records = [],
      rows = section.querySelectorAll('div[class="row"]');
    for (let row of rows) {
      let record = {},
        fields = row.querySelectorAll(FORM_FIELD_SELECTOR);
      for (let field of fields) {
        let labelElement = field.querySelector("label");
        if (!labelElement) continue;
        let label = labelElement.textContent?.trim() || "";
        if (label.startsWith("*") && (label = label.substring(1).trim()),
          !label) continue;
        let radioGroup = field.querySelector('[role="radiogroup"]');
        if (radioGroup) {
          record[label] = getSuccessFactorsRadioGroupValue(radioGroup);
          continue
        }
        let input = findUI5DatePickerInput(field) || field.querySelector("input, textarea, select");
        if (!input) continue;
        let value = "";
        input instanceof HTMLInputElement && "checkbox" === input.type
          ? value = input.checked
          : (HTMLSelectElement, value = input.value || ""),
          record[label] = value
      }
      Object.keys(record).length > 0 && records.push(record)
    }
    isEducationLabel(sectionLabel)
      ? snapshot.education = records
      : isEmploymentLabel(sectionLabel) && (snapshot.employment = records)
  }
  return snapshot
}
function getAdditionalFormSnapshotData() {
  let profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]'),
    profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
  if (profileUpperLayout && profileLowerLayout) return getProfileLowerLayoutSnapshot(profileLowerLayout);
  let type3Container = findType3Container();
  return type3Container ? getType3RecordSnapshot(type3Container) : {}
}
function getFormSnapshot() {
  let ui5Snapshot = (0, _ui5Fields.getSuccessFactorsUI5Snapshot)();
  if (Object.keys(ui5Snapshot).length) return ui5Snapshot;
  let snapshot = {},
    passwordInputs = (0,
      _registrationCredentials.getSuccessFactorsRegistrationPasswordInputs)(),
    profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]'),
    profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
  if (profileUpperLayout && profileLowerLayout) {
    let upperLabels = profileUpperLayout.querySelectorAll("label");
    for (let upperLabel of upperLabels) {
      let upperLabelText = upperLabel.textContent?.trim() || "";
      if (!upperLabelText) continue;
      let labelWrapper = upperLabel.parentElement;
      if (!labelWrapper) continue;
      let inputContainer = labelWrapper.nextElementSibling;
      if (!inputContainer) continue;
      let upperInput = inputContainer.querySelector("input");
      if (upperInput) {
        if (passwordInputs.has(upperInput)) continue;
        snapshot[upperLabelText] = "checkbox" === upperInput.type ? upperInput.checked : upperInput.value || ""
      }
    }
    let attachmentFields = profileUpperLayout.querySelectorAll(".RCMFormField.attachmentField");
    for (let attachmentField of attachmentFields) {
      let attachmentLabel = cleanLabelText(attachmentField.querySelector(".rcmFormFieldLabel")?.textContent);
      attachmentLabel && (snapshot[attachmentLabel] = getAttachmentFieldValue(attachmentField) ?? "")
    }
    let panels = profileLowerLayout.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]');
    for (let panel of panels) {
      let panelLabel = panel.getAttribute("aria-label") || "",
        lowerPanelLabel = panelLabel.toLowerCase();
      if (!(lowerPanelLabel.includes("education")
          || lowerPanelLabel.includes("work experience")
          || lowerPanelLabel.includes("employment"))
        && "career" !== normalizeText(panelLabel)
        && panelLabel) {
        let panelRecords = extractPanelRecords(panel);
        if (normalizeText(panelLabel).includes("more information")) for (let record of panelRecords) Object.assign(snapshot, record);
        else snapshot[panelLabel] = panelRecords
      }
    }
    return snapshot
  }
  let tables = document.querySelectorAll('table[role="presentation"], table#fieldsContainer');
  if (tables.length > 0) {
    for (let table of tables) {
      if (table.querySelector(FORM_SECTION_SELECTOR) || table.closest?.(FORM_SECTION_SELECTOR)) continue;
      let rows = table.querySelectorAll("tr");
      for (let row of rows) {
        let cells = row.children;
        if (cells.length < 2) continue;
        let labelCell = cells[0],
          rowLabelElement = labelCell.querySelector("label");
        if (!rowLabelElement) continue;
        let rowLabel = rowLabelElement.textContent?.trim() || "";
        if (rowLabel.startsWith("*") && (rowLabel = rowLabel.substring(1).trim()),
          !rowLabel) continue;
        let inputCell = cells[1],
          attachmentValue = getAttachmentFieldValue(inputCell);
        if (null !== attachmentValue) {
          snapshot[rowLabel] = attachmentValue;
          continue
        }
        let rowValue = "",
          rowRadioGroup = inputCell.querySelector('[role="radiogroup"]');
        if (rowRadioGroup) rowValue = getSuccessFactorsRadioGroupValue(rowRadioGroup);
        else {
          let rowInput = findUI5DatePickerInput(inputCell) || inputCell.querySelector("input, textarea");
          if (rowInput) {
            if (passwordInputs.has(rowInput)) continue;
            rowValue = "checkbox" === rowInput.type ? rowInput.checked : rowInput.value || ""
          }
        }
        snapshot[rowLabel] = rowValue
      }
    }
    let questionsSection = document.querySelector('ol[id="questions"][class="questionsSection"]');
    if (questionsSection) {
      let questionItems = questionsSection.querySelectorAll("li");
      for (let questionItem of questionItems) {
        let questionLabelElement = questionItem.querySelector('span[class="questionFieldLabel"]');
        if (!questionLabelElement) continue;
        let questionLabel = parseQuestionLabel(questionItem, questionLabelElement).label;
        if (questionLabel.startsWith("*") && (questionLabel = questionLabel.substring(1).trim()),
          !questionLabel) continue;
        let checkboxColumns = questionItem.querySelectorAll('div[class="checkbox_column"]'),
          checkboxWrapper = questionItem.querySelector('div[class="checkbox_column_wrapper "]');
        if (checkboxColumns.length > 0 && checkboxWrapper) {
          let checkedRadio = questionItem.querySelector('input[type="radio"]:checked');
          if (checkedRadio) {
            let checkedColumn = checkedRadio.closest('div[class="checkbox_column"]'),
              checkedLabel = checkedColumn?.querySelector("label") ?? checkedRadio.nextElementSibling;
            snapshot[questionLabel] = checkedLabel?.textContent?.trim() || ""
          }
          continue
        }
        let textarea = questionItem.querySelector("textarea");
        if (textarea) {
          snapshot[questionLabel] = textarea.value || "";
          continue
        }
        let questionInput = Array.from(questionItem.querySelectorAll("input"))
          .find(candidateInput => "hidden" !== candidateInput.getAttribute("type"));
        questionInput
          && (snapshot[questionLabel] = "checkbox" === questionInput.type ? questionInput.checked : questionInput.value || "")
      }
    }
    if (!findType3Container()?.querySelector(FORM_SECTION_SELECTOR)) return snapshot
  }
  let type3Container = findType3Container();
  if (type3Container) {
    let sections = getFormSections(type3Container);
    for (let section of sections) {
      let topBarButton = section.querySelector('button[class*="rcmFormSectionTopBar"]');
      if (topBarButton) {
        let sectionLabel = topBarButton.textContent || "";
        if (isEducationLabel(sectionLabel) || isEmploymentLabel(sectionLabel)) continue
      }
      let fields = section.querySelectorAll(".RCMFormField");
      for (let field of fields) {
        let fieldLabelElement = field.querySelector("label");
        if (!fieldLabelElement) continue;
        let fieldLabel = fieldLabelElement.textContent?.trim() || "";
        if (fieldLabel.startsWith("*") && (fieldLabel = fieldLabel.substring(1).trim()),
          !fieldLabel || Object.prototype.hasOwnProperty.call(snapshot, fieldLabel))
          continue;
        let fieldAttachmentValue = getAttachmentFieldValue(field);
        if (null !== fieldAttachmentValue) {
          snapshot[fieldLabel] = fieldAttachmentValue;
          continue
        }
        let fieldRadioGroup = field.querySelector('[role="radiogroup"]');
        if (fieldRadioGroup) {
          snapshot[fieldLabel] = getSuccessFactorsRadioGroupValue(fieldRadioGroup);
          continue
        }
        let fieldInput = findUI5DatePickerInput(field) || field.querySelector("input, textarea, select");
        if (!fieldInput || passwordInputs.has(fieldInput)) continue;
        let fieldValue = "";
        fieldInput instanceof HTMLInputElement && "checkbox" === fieldInput.type
          ? fieldValue = fieldInput.checked
          : (HTMLSelectElement, fieldValue = fieldInput.value || ""),
          snapshot[fieldLabel] = fieldValue
      }
    }
  }
  return snapshot
}
function extractPanelRecords(panel) {
  let records = [],
    tables = panel.querySelectorAll('table[role="presentation"]');
  for (let table of tables) {
    let record = {}, rows = table.querySelectorAll("tr");
    for (let row of rows) {
      let cells = row.querySelectorAll("td");
      if (cells.length < 2) continue;
      let labelCell = cells[0],
        label = labelCell.textContent?.trim() || "";
      if (label.startsWith("*") && (label = label.substring(1).trim()),
        !label) continue;
      let valueCell = cells[1],
        value = "",
        input = findUI5DatePickerInput(valueCell) || valueCell.querySelector("input, textarea");
      if (input) value = "checkbox" === input.type ? input.checked : input.value || "";
      else {
        let titledElement = valueCell.querySelector("[title]");
        titledElement && (value = titledElement.getAttribute("title") || "")
      }
      record[label] = value
    }
    Object.keys(record).length > 0 && records.push(record)
  }
  return records
}
