import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { readSuccessFactorsComboboxOptions } from "./combobox-readiness";
import { applySuccessFactorsUSStateCandidates } from "./state-candidates";
import { readSuccessFactorsCountryOptions } from "./country-options";
import { applySuccessFactorsCountryCandidates } from "./country-candidates";
import { getSuccessFactorsTextDescription } from "./field-validation";
import { prepareSuccessFactorsUI5Options, extractSuccessFactorsUI5Rules, getSuccessFactorsUI5Snapshot } from "./ui5-fields";
import { flattenSuccessFactorsOrdinarySections, getSuccessFactorsTableQuestionLabel } from "./ordinary-sections";
import { isSuccessFactorsCountryCatalogLabel } from "./country-labels";
import { isSuccessFactorsApplicantInput } from "./applicant-input";
import { isSuccessFactorsWotcScreeningAttestation } from "./wotc-screening";
import { isSuccessFactorsRegistrationJobAlertsRule } from "./checkbox-answer";
import { getSuccessFactorsNativeSelectOptions, getSuccessFactorsNativeOptionText } from "./select-options";
import { excludeSuccessFactorsRegistrationEmailRules, excludeSuccessFactorsRegistrationPasswordRules, getSuccessFactorsRegistrationPasswordInputs } from "./registration-credentials";
import { FORM_FIELD_SELECTOR, RULES_UI5_DATE_PICKER_SELECTOR, TYPE3_CONTAINER_SELECTOR, FORM_SECTION_SELECTOR, RECORD_SECTION_LABELS, RESUME_PLACEHOLDER, COVER_LETTER_PLACEHOLDER } from "../../constants/sites/successfactors";
function normalizeText(text) {
  return (text || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function findUI5DatePickerInput(container) {
  const datePicker = container.querySelector(RULES_UI5_DATE_PICKER_SELECTOR);
  if (!datePicker) return null;
  const innerWidget = datePicker.shadowRoot?.querySelector("ui5-datetime-input-xweb-calendar-widget, ui5-input-xweb-calendar-widget");
  const innerInput = innerWidget?.shadowRoot?.querySelector("input");
  const shadowInput = datePicker.shadowRoot?.querySelector("input");
  return innerInput || shadowInput || datePicker;
}
function isEducationLabel(label) {
  const normalizedLabel = normalizeText(label);
  return normalizedLabel.includes("education") || normalizedLabel.includes("educational background");
}
function isEmploymentLabel(label) {
  const normalizedLabel = normalizeText(label);
  return normalizedLabel === "career" || normalizedLabel.includes("employ") || normalizedLabel.includes("experience") || normalizedLabel.includes("work history");
}
function isQualificationSectionLabel(label) {
  const normalizedLabel = normalizeText(label);
  return normalizedLabel.includes("course") || normalizedLabel.includes("workshop") || normalizedLabel.includes("seminar") || normalizedLabel.includes("certification") || normalizedLabel.includes("license") || normalizedLabel.includes("language skill");
}
function findType3Container() {
  const containers = Array.from(document.querySelectorAll(TYPE3_CONTAINER_SELECTOR));
  return containers.find(container => container.querySelector(FORM_SECTION_SELECTOR)) || document.querySelector("form#careerform") || document.querySelector(TYPE3_CONTAINER_SELECTOR);
}
function getFormSections(container) {
  return Array.from(container.querySelectorAll(FORM_SECTION_SELECTOR));
}
function getSectionLabels(sections) {
  return sections.map(section => {
    const sectionLabel = section.querySelector(".rcmFormSectionTopBar")?.textContent || section.querySelector("h2")?.textContent || section.id || "";
    return sectionLabel.replace(/\s+/g, " ").trim();
  }).filter(Boolean);
}
function buildGroupRule(type, label, children, required = children.length > 0) {
  return {
    type,
    label,
    required,
    children,
    options: children.map(child => ({
      type: child.type,
      label: child.label,
      required: child.required === true,
      ...(child.options?.length ? {
        options: child.options
      } : {})
    }))
  };
}
function applyRecordSectionLabel(rule) {
  const sectionLabel = RECORD_SECTION_LABELS[rule.type];
  return sectionLabel ? {
    ...rule,
    label: sectionLabel
  } : rule;
}
function getRadioGroupInputs(radioGroup) {
  const radioInputs = Array.from(radioGroup.querySelectorAll('input[type="radio"]')).filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  const radioNames = new Set(radioInputs.map(radio => radio.name));
  return radioNames.size === 1 ? radioInputs : [];
}
function getRadioInputLabel(radio, radioGroup) {
  const ariaLabel = radio.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const labelTexts = Array.from(radio.labels || []).map(labelElement => labelElement.textContent?.trim() || "").filter(Boolean);
  if (labelTexts.length === 1) return labelTexts[0];
  for (let ancestor = radio; ancestor && ancestor !== radioGroup; ancestor = ancestor.parentElement) {
    const nextSibling = ancestor.nextElementSibling;
    if (nextSibling?.tagName === "LABEL") return nextSibling.textContent?.trim() || "";
  }
  return "";
}
function getRadioGroupOptions(radioGroup) {
  const radioInputs = getRadioGroupInputs(radioGroup);
  if (radioInputs.length > 0) return radioInputs.map(radio => getRadioInputLabel(radio, radioGroup)).filter(Boolean);
  const labelElements = radioGroup.tagName === "UL" ? Array.from(radioGroup.querySelectorAll("li")).map(item => item.querySelector("label")) : Array.from(radioGroup.querySelectorAll(".radioLabel, label"));
  return labelElements.map(labelElement => labelElement?.textContent?.trim() || "").filter(Boolean);
}
export function getSuccessFactorsRadioGroupValue(radioGroup) {
  const radioInputs = Array.from(radioGroup.querySelectorAll('input[type="radio"]')).filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  if (radioInputs.length > 0) {
    const checkedRadios = getRadioGroupInputs(radioGroup).filter(radio => radio.checked);
    return checkedRadios.length === 1 ? getRadioInputLabel(checkedRadios[0], radioGroup) : "";
  }
  const checkedRoleRadios = Array.from(radioGroup.querySelectorAll('[role="radio"][aria-checked="true"]')).filter(radio => radio.closest('[role="radiogroup"]') === radioGroup);
  return checkedRoleRadios.length !== 1 ? "" : checkedRoleRadios[0].closest(".globalRadio")?.querySelector(".radioLabel")?.textContent?.trim() || "";
}
export function isSuccessFactorsProfileVisibilityRule(rule) {
  if (rule.type !== FIELD_TYPE.RADIOGROUP) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent) return false;
  const radioInputs = getRadioGroupInputs(radioParent);
  return radioInputs.length > 0 && radioInputs.every(radio => radio.name === "fbclc_searPref");
}
export function prepareSuccessFactorsRulesForAnswer(rules) {
  const preparedRules = [];
  let hasEmployment = false;
  let hasEducation = false;
  for (const rule of rules) if (!(isSuccessFactorsProfileVisibilityRule(rule) || isSuccessFactorsWotcScreeningAttestation(rule) || isSuccessFactorsRegistrationJobAlertsRule(rule) || isSuccessFactorsApplicantInput(rule))) if (rule.type === FIELD_TYPE.EMPLOYMENT) {
    if (!hasEmployment) {
      preparedRules.push(applyRecordSectionLabel(rule));
      hasEmployment = true;
    }
  } else if (rule.type === FIELD_TYPE.EDUCATION) {
    if (!hasEducation) {
      preparedRules.push(applyRecordSectionLabel(rule));
      hasEducation = true;
    }
  } else preparedRules.push(rule);
  return preparedRules;
}
function isQualificationSectionRule(rule) {
  return rule.type === FIELD_TYPE.SECTION && isQualificationSectionLabel(rule.label);
}
function cleanLabelText(text) {
  return (text || "").replace(/\u00a0/g, " ").replace(/\*/g, " ").replace(/\s*:\s*$/g, "").replace(/\s+/g, " ").trim();
}
function isElementVisible(element) {
  if (!element || element.classList.contains("displayNone")) return false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
}
function getAttachmentFieldValue(field) {
  if (!field.classList.contains("attachmentField") && !field.querySelector(".attachmentComponentInput")) return null;
  const fieldLabel = cleanLabelText(field.querySelector(".rcmFormFieldLabel")?.textContent);
  const downloadLabel = field.querySelector('[id$="_attachDownloadLabel"]');
  const downloadLink = downloadLabel?.querySelector("a");
  if (!downloadLabel || !isElementVisible(downloadLabel)) return "";
  const attachmentName = cleanLabelText(downloadLink?.textContent || downloadLabel.textContent);
  if (!attachmentName) return "";
  return fieldLabel === "Resume / CV" && attachmentName === RESUME_PLACEHOLDER || fieldLabel === "Cover Letter" && attachmentName === COVER_LETTER_PLACEHOLDER ? "" : attachmentName;
}
export async function extractRules(options: Record<string, any> = {}) {
  if (!options.discoverOnly) await prepareSuccessFactorsUI5Options(options.optionSession);
  const ui5Rules = extractSuccessFactorsUI5Rules();
  if (ui5Rules.length) {
    attachRuleDescriptions(ui5Rules);
    return ui5Rules;
  }
  let rules = [];
  const profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]');
  if (profileUpperLayout) {
    const orderedInputs = getOrderedNodesSafe(".//input", profileUpperLayout);
    const profileInputs = orderedInputs;
    for (const input of profileInputs) {
      const inputRule = await extractFieldRule(input, options);
      if (inputRule) rules.push(inputRule);
    }
    const profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
    if (profileLowerLayout) {
      const lowerLayoutRules = await extractProfileLowerLayoutRules(profileLowerLayout, false, options);
      rules.push(...lowerLayoutRules);
    }
  } else {
    const tables = document.querySelectorAll('table[role="presentation"], table#fieldsContainer');
    const type3Container = findType3Container();
    const sections = type3Container ? getFormSections(type3Container) : [];
    const type3Layout = type3Container;
    if (type3Layout) {
      const type3Sections = sections;
      console.info("[SuccessFactors][extractRules] type3 layout", JSON.stringify({
        sectionCount: type3Sections.length,
        sectionLabels: getSectionLabels(type3Sections)
      }));
      const expandCollapseButton = document.querySelector<HTMLAnchorElement>('a[role="button"][class="expandCollapseTxt"]');
      for (const section of (expandCollapseButton && !options.discoverOnly && expandCollapseButton.click(), type3Sections)) {
        const sectionResult = await extractFieldRuleType1(section, options);
        if (sectionResult) {
          if (Array.isArray(sectionResult)) rules.push(...sectionResult);else if (sectionResult.type !== FIELD_TYPE.SECTION || isQualificationSectionRule(sectionResult)) rules.push(sectionResult);else for (const child of sectionResult.children) rules.push(child);
        }
      }
      console.info("[SuccessFactors][extractRules] type3 result", JSON.stringify({
        ruleCount: rules.length,
        ruleLabels: rules.map(rule => rule.label)
      }));
    }
    if (tables.length > 0) {
      const tableRules = await extractRulesFromTables(tables, options);
      rules.push(...tableRules);
      const questionsSection = document.querySelector('ol[id="questions"][class="questionsSection"]');
      if (questionsSection) {
        const questionRules = await extractRulesFromQuestionSelection(questionsSection);
        rules.push(...questionRules);
      }
      console.info("[SuccessFactors][extractRules] legacy table result", JSON.stringify({
        tableCount: tables.length,
        ruleCount: tableRules.length
      }));
    }
    if (!(type3Layout || tables.length !== 0)) console.info("[SuccessFactors][extractRules] no supported layout", JSON.stringify({
      tableCount: tables.length,
      hasProfileUpperLayout: false,
      hasType3Container: false
    }));
  }
  return (attachRuleDescriptions(rules), rules = flattenSuccessFactorsOrdinarySections(rules, isQualificationSectionRule), options.discoverOnly) ? flattenSuccessFactorsOrdinarySections(rules, isQualificationSectionRule) : applySuccessFactorsCountryCandidates(applySuccessFactorsUSStateCandidates(excludeSuccessFactorsRegistrationEmailRules(excludeSuccessFactorsRegistrationPasswordRules(rules))));
}
function attachRuleDescriptions(rules) {
  for (const rule of rules) {
    const children = rule.children;
    if (children) {
      attachRuleDescriptions(children);
      if (Array.isArray(rule.options)) rule.options = rule.options.map((option, index) => {
        const child = children[index];
        return child?.description && option?.label === child.label ? {
          ...option,
          description: child.description
        } : option;
      });
    }
    if (rule.type !== FIELD_TYPE.TEXT || !rule.$input) continue;
    const textDescription = getSuccessFactorsTextDescription(rule.$input);
    if (textDescription) rule.description = [rule.description, textDescription].filter(Boolean).join(". ");
  }
}
function isRecordFieldType(fieldType) {
  return fieldType === FIELD_TYPE.EDUCATION || fieldType === FIELD_TYPE.EMPLOYMENT;
}
function detectStructuredLayout() {
  const profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]');
  const profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
  if (profileUpperLayout || profileLowerLayout) {
    if (!profileUpperLayout || !profileLowerLayout) return null;
    const panels = Array.from(profileLowerLayout.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]'));
    const panelScopes = panels.map(panel => ({
      element: panel,
      label: panel.getAttribute("aria-label") || "",
      type: getSectionFieldType(panel.getAttribute("aria-label") || "")
    })).filter(panelScope => isRecordFieldType(panelScope.type));
    return {
      kind: "type2",
      anchors: [profileUpperLayout, profileLowerLayout, ...panels],
      scopes: panelScopes
    };
  }
  const type3Container = findType3Container();
  const sections = type3Container ? getFormSections(type3Container) : [];
  if (type3Container && sections.length) {
    const sectionScopes = sections.map(section => {
      const sectionLabel = section.querySelector(".rcmFormSectionTopBar")?.textContent?.trim() || "";
      return {
        element: section,
        label: sectionLabel,
        type: getSectionFieldType(sectionLabel)
      };
    }).filter(sectionScope => isRecordFieldType(sectionScope.type));
    return {
      kind: "type3",
      anchors: [type3Container, ...sections],
      scopes: sectionScopes
    };
  }
  const tables = Array.from(document.querySelectorAll('table[role="presentation"], table#fieldsContainer'));
  return tables.length ? {
    kind: "type1",
    anchors: tables,
    scopes: []
  } : null;
}
function containsAcrossShadowRoots(ancestor, node) {
  for (let current = node; current;) {
    if (current === ancestor) return true;
    current = current.parentElement || current.getRootNode?.()?.host || null;
  }
  return false;
}
function captureNodeBinding(node) {
  const field = node;
  const ownedListId = node.getAttribute("aria-owns") || node.getAttribute("aria-controls");
  const ownedList = ownedListId ? (node.ownerDocument || document).getElementById(ownedListId) : null;
  const describeOption = option => {
    const optionElement = option;
    return [option.id, option.getAttribute("value"), optionElement.value, option.textContent, optionElement.disabled, optionElement.selected, option.getAttribute("aria-disabled"), option.hasAttribute?.("disabled"), !!option.closest?.("optgroup[disabled]")];
  };
  return {
    node,
    parent: node.parentElement,
    form: node.closest?.("form") || null,
    ownedList,
    signature: JSON.stringify([node.tagName, ...["id", "name", "type", "role", "class", "aria-owns", "aria-controls", "aria-labelledby", "aria-required", "required", "disabled", "readonly", "aria-disabled", "aria-readonly", "aria-checked", "aria-busy"].map(attributeName => node.getAttribute(attributeName)), node.tagName === "LABEL" ? node.textContent : null, field.value, field.checked, field.disabled, field.readOnly, node.matches?.(":disabled"), node.tagName === "SELECT" ? Array.from(node.querySelectorAll("option")).map(describeOption) : null, ownedList ? [ownedList.getAttribute("role"), ownedList.getAttribute("aria-busy"), Array.from((node.ownerDocument || document).querySelectorAll("[id]")).filter(element => element.id === ownedListId).length, Array.from(ownedList.querySelectorAll("li")).map(describeOption)] : null])
  };
}
function captureOrdinaryBindings(layout) {
  return Array.from(document.querySelectorAll('input, textarea, select, label, [role="radiogroup"], [role="radio"], ui5-date-picker-xweb-calendar-widget')).filter(element => !layout.scopes.some(scope => containsAcrossShadowRoots(scope.element, element))).map(captureNodeBinding);
}
function captureScopeNodes(scope) {
  return [scope.element, ...Array.from(scope.element.querySelectorAll("*"))].map(element => {
    const binding = captureNodeBinding(element);
    if (["LABEL", "BUTTON", "LI", "OPTION"].includes(element.tagName)) binding.signature += element.textContent || "";
    return binding;
  });
}
function areBindingsUnchanged(expectedBindings, actualBindings) {
  return expectedBindings.length === actualBindings.length && expectedBindings.every((binding, index) => binding.node.isConnected === true && binding.node === actualBindings[index].node && binding.parent === actualBindings[index].parent && binding.form === actualBindings[index].form && binding.ownedList === actualBindings[index].ownedList && binding.signature === actualBindings[index].signature);
}
function collectRuleElements(rule) {
  const elements = [];
  const collect = currentRule => {
    for (const key of ["$input", "$radioParent", "$checkboxs"]) {
      const value = currentRule[key];
      if (Array.isArray(value)) elements.push(...value);else if (value) elements.push(value);
    }
    for (const child of currentRule.children || []) collect(child);
  };
  collect(rule);
  return [...new Set(elements)];
}
export function captureSuccessFactorsStructuredRefreshState(rules, onFailure) {
  const fail = reason => {
    onFailure?.(reason);
    return null;
  };
  const layout = detectStructuredLayout();
  if (!layout) return fail("unsupported-layout");
  if (layout.anchors.some(anchor => anchor.isConnected !== true)) return fail("detached-layout");
  const scopes = layout.scopes.map(scope => ({
    ...scope,
    rules: [],
    nodes: captureScopeNodes(scope),
    bindings: []
  }));
  const ordinaryElements = [];
  for (const rule of rules) {
    const ruleElements = collectRuleElements(rule);
    if (ruleElements.some(element => element.isConnected !== true)) return fail("detached-input");
    if (isRecordFieldType(rule.type)) {
      const ownerScopes = scopes.filter(scope => scope.type === rule.type && (ruleElements.length ? ruleElements.every(element => containsAcrossShadowRoots(scope.element, element)) : normalizeText(scope.label) === normalizeText(rule.label)));
      if (ownerScopes.length !== 1) return fail("record-owner-ambiguous");
      ownerScopes[0].rules.push(rule);
      ownerScopes[0].bindings.push(...ruleElements.map(captureNodeBinding));
    } else {
      if (!ruleElements.length && rule.type !== FIELD_TYPE.SECTION) return fail("ordinary-input-missing");
      if (ruleElements.some(element => scopes.some(scope => containsAcrossShadowRoots(scope.element, element)))) return fail("ordinary-inside-record");
      if (rule.type === FIELD_TYPE.TEXT && ruleElements.some(element => element.getAttribute("role") === "combobox")) return fail("ordinary-type-promoted");
      if (rule.type === FIELD_TYPE.SELECT && ruleElements.some(element => element.tagName === "INPUT" && element.getAttribute("role") !== "combobox")) return null;
      ordinaryElements.push(...ruleElements);
    }
  }
  return {
    rules,
    layout,
    anchorBindings: layout.anchors.map(anchor => ({
      ...captureNodeBinding(anchor),
      signature: ""
    })),
    ordinary: captureOrdinaryBindings(layout),
    bindings: ordinaryElements.map(captureNodeBinding),
    scopes
  };
}
export async function refreshSuccessFactorsStructuredRules(state, options = {}) {
  if (!state) return null;
  const layout = detectStructuredLayout();
  if (!layout || layout.kind !== state.layout.kind || layout.anchors.length !== state.layout.anchors.length || layout.scopes.length !== state.scopes.length || layout.anchors.some((anchor, index) => anchor !== state.layout.anchors[index] || anchor.isConnected !== true) || layout.scopes.some((scope, index) => scope.element !== state.scopes[index]?.element || scope.label !== state.scopes[index]?.label || scope.type !== state.scopes[index]?.type) || !areBindingsUnchanged(state.anchorBindings, layout.anchors.map(anchor => ({
    ...captureNodeBinding(anchor),
    signature: ""
  }))) || !areBindingsUnchanged(state.ordinary, captureOrdinaryBindings(layout)) || !areBindingsUnchanged(state.bindings, state.bindings.map(binding => captureNodeBinding(binding.node)))) return null;
  const replacements = new Map();
  for (const scope of state.scopes) {
    let scopeRules;
    if (!(areBindingsUnchanged(scope.nodes, captureScopeNodes(scope)) && areBindingsUnchanged(scope.bindings, scope.bindings.map(binding => captureNodeBinding(binding.node))))) {
      if (layout.kind === "type2") scopeRules = await extractProfileLowerLayoutRules(scope.element, true, options);else {
        const sectionResult = await extractFieldRuleType1(scope.element, options);
        scopeRules = sectionResult ? Array.isArray(sectionResult) ? sectionResult : [sectionResult] : [];
      }
      if (scopeRules.some(rule => rule.type !== scope.type) || (attachRuleDescriptions(scopeRules), scopeRules = applySuccessFactorsCountryCandidates(scopeRules), !scope.rules.length && scopeRules.length)) return null;
      scope.rules.forEach((rule, index) => replacements.set(rule, index === 0 ? scopeRules : []));
    }
  }
  const finalLayout = detectStructuredLayout();
  return finalLayout && finalLayout.kind === layout.kind && finalLayout.anchors.length === layout.anchors.length && areBindingsUnchanged(state.anchorBindings, finalLayout.anchors.map(anchor => ({
    ...captureNodeBinding(anchor),
    signature: ""
  }))) && areBindingsUnchanged(state.ordinary, captureOrdinaryBindings(finalLayout)) && areBindingsUnchanged(state.bindings, state.bindings.map(binding => captureNodeBinding(binding.node))) ? replacements.size ? state.rules.flatMap(rule => replacements.get(rule) || [rule]) : state.rules : null;
}
async function extractRulesFromTables(tables, options = {}) {
  const rules = [];
  let skippedType3Tables = 0;
  for (const table of tables) {
    if (table.querySelector(FORM_SECTION_SELECTOR)) {
      skippedType3Tables++;
      continue;
    }
    const rows = table.querySelectorAll("tr");
    for (const row of rows) {
      const rule = await extractFieldRuleFromTableRowEnhanced(row, options);
      if (rule) rules.push(rule);
    }
  }
  console.info("[SuccessFactors][extractRules] legacy table scan", JSON.stringify({
    tableCount: tables.length,
    skippedType3Tables,
    ruleCount: rules.length
  }));
  return rules;
}
async function extractFieldRule(field, options = {}) {
  try {
    let labelElement = null;
    labelElement = field.querySelector("label");
    let sibling = field.previousElementSibling;
    while (sibling) {
      if (sibling.tagName === "LABEL") {
        labelElement = sibling;
        break;
      }
      sibling = sibling.previousElementSibling;
    }
    if (!labelElement) {
      let labelAncestor = field.parentElement;
      while (labelAncestor && labelAncestor.id !== "candidate_profile") {
        const ancestorLabel = labelAncestor.querySelector("label");
        if (ancestorLabel) {
          labelElement = ancestorLabel;
          break;
        }
        labelAncestor = labelAncestor.parentElement;
      }
    }
    if (!labelElement) {
      let siblingAncestor = field.parentElement;
      while (siblingAncestor && siblingAncestor.id !== "candidate_profile") {
        let previousSibling = siblingAncestor.previousElementSibling;
        while (previousSibling) {
          if (previousSibling.tagName === "LABEL") {
            labelElement = previousSibling;
            break;
          }
          const nestedLabel = previousSibling.querySelector("label");
          if (nestedLabel) {
            labelElement = nestedLabel;
            break;
          }
          previousSibling = previousSibling.previousElementSibling;
        }
        if (labelElement) break;
        siblingAncestor = siblingAncestor.parentElement;
      }
    }
    if (!labelElement) return null;
    let labelText = labelElement.textContent?.trim() || "";
    if (!labelText) return null;
    if (labelText.startsWith("*")) labelText = labelText.substring(1).trim();
    const requiredMarker = labelElement.querySelector('span[class*="required"]');
    const isRequired = !!requiredMarker;
    const radioGroup = field.querySelector('[role="radiogroup"]');
    if (radioGroup) {
      const radioOptions = getRadioGroupOptions(radioGroup);
      return {
        type: FIELD_TYPE.RADIOGROUP,
        label: labelText,
        required: isRequired || radioGroup.getAttribute("aria-required") === "true",
        options: radioOptions,
        $radioParent: radioGroup
      };
    }
    const selects = Array.from(field.querySelectorAll("select"));
    if (selects.length > 1) return null;
    const select = selects[0];
    if (select) return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired || select.required || select.getAttribute("required") !== null || select.getAttribute("aria-required") === "true" || labelElement.textContent?.trim().startsWith("*") === true || labelElement.getAttribute("title") === "Required",
      $input: select,
      options: getSuccessFactorsNativeSelectOptions(select).map(getSuccessFactorsNativeOptionText)
    };
    let input = null;
    if (!(input = field.tagName === "INPUT" || field.tagName === "TEXTAREA" ? field : field.querySelector("input, textarea")) || input.getAttribute("type") === "hidden") {
      const datePickerInput = findUI5DatePickerInput(field);
      if (datePickerInput) return {
        type: FIELD_TYPE.TEXT,
        label: labelText,
        required: isRequired,
        $input: datePickerInput
      };
    }
    if (!input) return null;
    const inputType = (input.getAttribute("type") || "text").toUpperCase();
    const role = input.getAttribute("role") || "";
    if (inputType === "CHECKBOX") return {
      type: FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: isRequired,
      $input: input
    };
    if (inputType === "TEXT" && isComboboxInput(input, role)) {
      const ownedListId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
      const comboboxOptions = ownedListId ? await readComboboxOptions(input, options) : [];
      return {
        type: FIELD_TYPE.SELECT,
        label: labelText,
        required: isRequired,
        $input: input,
        options: comboboxOptions
      };
    }
    if (input.tagName === "TEXTAREA" || ["TEXT", "CURRENCY", "EMAIL", "TEL", "URL", "NUMBER"].includes(inputType)) return {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $input: input
    };
    return null;
  } catch (error) {
    console.error("[extractFieldRule] Error:", error);
    return null;
  }
}
async function extractFieldRuleType1(section, options = {}) {
  try {
    const topBarButton = getFirstOrderedNodeSafe('.//button[contains(@class, "rcmFormSectionTopBar")]', section);
    let sectionType = FIELD_TYPE.TEXT;
    let sectionLabel = "";
    if (topBarButton) {
      sectionLabel = topBarButton.textContent?.trim() || "";
      sectionType = getSectionFieldType(sectionLabel);
    }
    if (sectionType === FIELD_TYPE.EDUCATION) {
      const educationRules = await extractRecordRules(section, FIELD_TYPE.EDUCATION, sectionLabel, options);
      return educationRules.length ? educationRules : [buildGroupRule(FIELD_TYPE.EDUCATION, sectionLabel, [], false)];
    }
    if (sectionType !== FIELD_TYPE.EMPLOYMENT) return await extractSectionRule(section, sectionLabel, options);
    {
      const employmentRules = await extractRecordRules(section, FIELD_TYPE.EMPLOYMENT, sectionLabel, options);
      return employmentRules.length ? employmentRules : [buildGroupRule(FIELD_TYPE.EMPLOYMENT, sectionLabel, [], false)];
    }
  } catch (error) {
    console.error("[extractFieldRuleType1] Error extracting field rule:", error);
    return null;
  }
}
async function extractRecordRules(section, recordType, sectionLabel, options: Record<string, any> = {}) {
  const records = [];
  const recordLabel = sectionLabel?.trim() || (recordType === FIELD_TYPE.EDUCATION ? "Education" : "Experience");
  const rows = section.querySelectorAll('div[class="row"]');
  for (const row of rows) options.optionSession?.registerRecordScope(row);
  for (const recordRow of rows) {
    const children = [];
    const fields = recordRow.querySelectorAll(FORM_FIELD_SELECTOR);
    for (const field of fields) {
      const rule = await extractFieldRule(field, {
        ...options,
        recordScope: recordRow
      });
      if (rule) children.push(rule);
    }
    if (children.length > 0) records.push(buildGroupRule(recordType, recordLabel, children, true));
  }
  return records;
}
async function extractSectionRule(section, sectionLabel = "", options = {}) {
  const children = [];
  const fields = section.querySelectorAll(FORM_FIELD_SELECTOR);
  for (const field of fields) {
    const rule = await extractFieldRule(field, options);
    if (rule) children.push(rule);
  }
  return children.length > 0 ? buildGroupRule(FIELD_TYPE.SECTION, isQualificationSectionLabel(sectionLabel) ? sectionLabel : "General", children, false) : isQualificationSectionLabel(sectionLabel) ? buildGroupRule(FIELD_TYPE.SECTION, sectionLabel, [], false) : null;
}
async function extractFieldRuleFromTableRowEnhanced(row, options = {}) {
  try {
    const cells = row.children;
    if (cells.length < 2) return null;
    const labelCell = cells[0];
    const labelElement = labelCell.querySelector("label");
    if (!labelElement) {
      console.warn("[extractFieldRuleFromTableRow3] Label not found in first child");
      return null;
    }
    const rawLabel = labelElement.textContent?.trim().toLowerCase() || "";
    const label = getSuccessFactorsTableQuestionLabel(row, rawLabel);
    const normalizedLabel = label.replace(/\s+/g, " ").trim();
    if (normalizedLabel === "resume" || normalizedLabel === "resume/cv" || normalizedLabel === "resume / cv" || normalizedLabel === "coverletter" || normalizedLabel === "cover letter") return null;
    const isRequired = labelElement.getAttribute("title") === "Required" || !!labelElement.querySelector(".required, .requiredAccessible");
    const inputCell = cells[1];
    let input = null;
    const radioGroup = inputCell.querySelector('[role="radiogroup"]');
    if (radioGroup) {
      const radioOptions = getRadioGroupOptions(radioGroup);
      return {
        type: FIELD_TYPE.RADIOGROUP,
        label,
        required: isRequired || radioGroup.getAttribute("aria-required") === "true" || Array.from(radioGroup.querySelectorAll('input[type="radio"]')).some(radio => radio.required),
        options: radioOptions,
        $radioParent: radioGroup
      };
    }
    const select = inputCell.querySelector("select");
    if (select) {
      const selectOptions = getSuccessFactorsNativeSelectOptions(select).map(getSuccessFactorsNativeOptionText);
      return {
        type: FIELD_TYPE.SELECT,
        label,
        required: isRequired,
        $input: select,
        options: selectOptions
      };
    }
    if (!(input = inputCell.querySelector("input"))) input = inputCell.querySelector("textarea");
    if (!input || input.getAttribute("type") === "hidden") {
      const datePickerInput = findUI5DatePickerInput(inputCell);
      if (datePickerInput) return {
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $input: datePickerInput
      };
      if (input && input.getAttribute("type") === "hidden") input = input.nextElementSibling;
    }
    if (!input) {
      console.warn("[extractFieldRuleFromTableRowEnhanced] Input element not found in second child for:", label);
      return null;
    }
    const inputType = (input.getAttribute("type") || "text").toUpperCase();
    const role = input.getAttribute("role") || input.getAttribute("type") || "";
    if (inputType === "CHECKBOX") return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $input: input
    };
    if (inputType === "TEXT" && isComboboxInput(input, role)) {
      const ownedListId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
      const comboboxOptions = ownedListId ? await readComboboxOptions(input, options) : [];
      return {
        type: FIELD_TYPE.SELECT,
        label,
        required: isRequired,
        $input: input,
        options: comboboxOptions
      };
    }
    if (inputType === "TEXT") return {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: input
    };
    return null;
  } catch (error) {
    console.error("[extractFieldRuleFromTableRowEnhanced] Error:", error);
    return null;
  }
}
function parseQuestionLabel(item, labelElement) {
  const labelText = (labelElement.textContent || "").replace(/^\s*\*\s*/, "").trim();
  const radios = Array.from(item.querySelectorAll('input[type="radio"]'));
  const fieldset = radios[0]?.closest("fieldset");
  if (!fieldset || fieldset.closest("li") !== item || radios.some(radio => radio.closest("li") !== item || radio.closest("fieldset") !== fieldset)) return {
    label: labelText
  };
  const legends = Array.from(fieldset.children).filter(child => child.tagName === "LEGEND");
  const legendText = legends.length === 1 && legends[0].textContent?.trim() || "";
  if (!legendText || !labelText.startsWith(legendText)) return {
    label: labelText
  };
  const description = labelText.slice(legendText.length).trim();
  return {
    label: legendText,
    ...(description ? {
      description
    } : {})
  };
}
async function extractRulesFromQuestionSelection(questionsList) {
  const rules = [];
  const items = questionsList.querySelectorAll("li");
  for (const item of items) try {
    const labelElement = item.querySelector('span[class="questionFieldLabel"]');
    if (!labelElement) {
      console.warn("[extractRulesFromQuestionSelection] Label not found in item");
      continue;
    }
    const questionLabel = parseQuestionLabel(item, labelElement);
    let label = questionLabel.label;
    if (!label) {
      console.warn("[extractRulesFromQuestionSelection] Empty label text");
      continue;
    }
    const isRequired = labelElement.querySelector('span[class="required"]') !== null || (labelElement.textContent || "").includes("*");
    if (label.startsWith("*")) label = label.substring(1).trim();
    const checkboxColumns = item.querySelectorAll('div[class="checkbox_column"]');
    const checkboxWrapper = item.querySelector('div[class="checkbox_column_wrapper "]');
    if (checkboxColumns.length > 0 && checkboxWrapper) {
      const options = [];
      for (const column of checkboxColumns) {
        const optionLabel = column.querySelector("label")?.textContent?.trim();
        if (optionLabel) options.push(optionLabel);
      }
      rules.push({
        type: FIELD_TYPE.RADIOGROUP,
        label,
        ...(questionLabel.description ? {
          description: questionLabel.description
        } : {}),
        required: isRequired,
        options,
        $radioParent: checkboxWrapper
      });
      continue;
    }
    const textarea = item.querySelector("textarea");
    if (textarea) {
      rules.push({
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $input: textarea
      });
      continue;
    }
    const input = Array.from(item.querySelectorAll("input")).find(candidateInput => candidateInput.getAttribute("type") !== "hidden");
    if (input) {
      rules.push({
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $input: input
      });
      continue;
    }
    console.warn("[extractRulesFromQuestionSelection] No radio/textarea/input found for:", label);
  } catch (error) {
    console.error("[extractRulesFromQuestionSelection] Error processing item:", error);
  }
  return rules;
}
function isComboboxInput(input, role) {
  return role === "combobox" || !!input.closest?.(".sfCascadingPicklist");
}
async function readComboboxOptions(input, options) {
  if (options.discoverOnly) return [];
  const ariaLabel = input.getAttribute("aria-label")?.replace(/[*:]/g, "").trim() || "";
  const readOptions = () => readSuccessFactorsComboboxOptions(input, isSuccessFactorsCountryCatalogLabel(ariaLabel) ? readSuccessFactorsCountryOptions : undefined);
  return options.optionSession ? options.optionSession.read(input, readOptions, options.recordScope) : readOptions();
}
function getSectionFieldType(label) {
  const normalizedLabel = normalizeText(label);
  return isEducationLabel(normalizedLabel) ? FIELD_TYPE.EDUCATION : isEmploymentLabel(normalizedLabel) ? FIELD_TYPE.EMPLOYMENT : (normalizedLabel.includes("certification") || normalizedLabel.includes("license") || normalizedLabel.includes("language") || normalizedLabel.includes("relocate") || normalizedLabel.includes("information"), FIELD_TYPE.SECTION);
}
async function extractFieldRuleFromTableRow(row, options = {}) {
  try {
    const cells = row.querySelectorAll("td");
    const labelCell = cells[0];
    let label = getSuccessFactorsTableQuestionLabel(row, labelCell.textContent?.trim() || "");
    if (!label) return null;
    if (label.startsWith("*")) label = label.substring(1).trim();
    const requiredMarker = labelCell.querySelector('span[class="required"]');
    const isRequired = !!requiredMarker;
    const inputCell = cells[1];
    let input = null;
    if (!(input = inputCell.querySelector("input"))) input = inputCell.querySelector("textarea");
    if (!input) {
      const datePickerInput = findUI5DatePickerInput(inputCell);
      if (datePickerInput) return {
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $input: datePickerInput
      };
    }
    if (!input) {
      console.warn("[extractFieldRuleFromTableRow] Input element not found in second td for:", label);
      return null;
    }
    const inputType = (input.getAttribute("type") || "text").toUpperCase();
    const role = input.getAttribute("role") || "";
    if (inputType === "CHECKBOX") return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $input: input
    };
    if (inputType === "TEXT" && isComboboxInput(input, role)) {
      const ownedListId = input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
      const comboboxOptions = ownedListId ? await readComboboxOptions(input, options) : [];
      return {
        type: FIELD_TYPE.SELECT,
        label,
        required: isRequired,
        $input: input,
        options: comboboxOptions
      };
    }
    if (inputType === "TEXT") return {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: input
    };
    return null;
  } catch (error) {
    console.warn("[extractFieldRuleFromTableRow] Error:", error);
    return null;
  }
}
async function extractProfileLowerLayoutRules(container, isSinglePanel = false, options: Record<string, any> = {}) {
  const rules = [];
  const panels = isSinglePanel ? [container] : container.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]');
  for (const panel of panels) {
    const panelLabel = panel.getAttribute("aria-label") || "";
    const tables = panel.querySelectorAll('table[role="presentation"][class="axial"]');
    if (isRecordFieldType(getSectionFieldType(panelLabel))) for (const table of tables) options.optionSession?.registerRecordScope(table);
    for (const recordTable of tables) {
      const tableOptions = isRecordFieldType(getSectionFieldType(panelLabel)) ? {
        ...options,
        recordScope: recordTable
      } : options;
      const rows = recordTable.querySelectorAll("tr");
      const children = [];
      for (const row of rows) {
        const rule = await extractFieldRuleFromTableRow(row, tableOptions);
        if (rule) children.push(rule);
      }
      if (children.length > 0) {
        if (panelLabel.toLowerCase().includes("more information")) rules.push(...children);else {
          const panelType = getSectionFieldType(panelLabel);
          const groupRule = {
            label: panelLabel,
            required: true,
            type: panelType,
            children,
            options: children.map(child => ({
              type: child.type,
              label: child.label,
              required: child.required === true,
              ...(child.options?.length ? {
                options: child.options
              } : {})
            }))
          };
          rules.push(groupRule);
        }
      }
    }
  }
  return rules;
}
function getProfileLowerLayoutSnapshot(lowerLayout) {
  const snapshot: Record<string, any> = {};
  const panels = lowerLayout.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]');
  for (const panel of panels) {
    const panelLabel = panel.getAttribute("aria-label") || "";
    const lowerLabel = panelLabel.toLowerCase();
    if (isEducationLabel(lowerLabel)) snapshot.education = extractPanelRecords(panel);else if (isEmploymentLabel(lowerLabel)) snapshot.employment = extractPanelRecords(panel);
  }
  return snapshot;
}
function getType3RecordSnapshot(container) {
  const snapshot: Record<string, any> = {};
  const sections = getFormSections(container);
  for (const section of sections) {
    const topBarButton = section.querySelector('button[class*="rcmFormSectionTopBar"]');
    if (!topBarButton) continue;
    const sectionLabel = topBarButton.textContent?.trim().toLowerCase() || "";
    const records = [];
    const rows = section.querySelectorAll('div[class="row"]');
    for (const row of rows) {
      const record = {};
      const fields = row.querySelectorAll(FORM_FIELD_SELECTOR);
      for (const field of fields) {
        const labelElement = field.querySelector("label");
        if (!labelElement) continue;
        let label = labelElement.textContent?.trim() || "";
        if (label.startsWith("*")) label = label.substring(1).trim();
        if (!label) continue;
        const radioGroup = field.querySelector('[role="radiogroup"]');
        if (radioGroup) {
          record[label] = getSuccessFactorsRadioGroupValue(radioGroup);
          continue;
        }
        const input = findUI5DatePickerInput(field) || field.querySelector("input, textarea, select");
        if (!input) continue;
        let value: any = "";
        if (input instanceof HTMLInputElement && input.type === "checkbox") value = input.checked;else {
          HTMLSelectElement;
          value = input.value || "";
        }
        record[label] = value;
      }
      if (Object.keys(record).length > 0) records.push(record);
    }
    if (isEducationLabel(sectionLabel)) snapshot.education = records;else if (isEmploymentLabel(sectionLabel)) snapshot.employment = records;
  }
  return snapshot;
}
export function getAdditionalFormSnapshotData() {
  const profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]');
  const profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
  if (profileUpperLayout && profileLowerLayout) return getProfileLowerLayoutSnapshot(profileLowerLayout);
  const type3Container = findType3Container();
  return type3Container ? getType3RecordSnapshot(type3Container) : {};
}
export function getFormSnapshot() {
  const ui5Snapshot = getSuccessFactorsUI5Snapshot();
  if (Object.keys(ui5Snapshot).length) return ui5Snapshot;
  const snapshot = {};
  const passwordInputs = getSuccessFactorsRegistrationPasswordInputs();
  const profileUpperLayout = document.querySelector('div[class="profileUpperLayout"]');
  const profileLowerLayout = document.querySelector('div[class="profileLowerLayout yui-gd"]');
  if (profileUpperLayout && profileLowerLayout) {
    const upperLabels = profileUpperLayout.querySelectorAll("label");
    for (const upperLabel of upperLabels) {
      const upperLabelText = upperLabel.textContent?.trim() || "";
      if (!upperLabelText) continue;
      const labelWrapper = upperLabel.parentElement;
      if (!labelWrapper) continue;
      const inputContainer = labelWrapper.nextElementSibling;
      if (!inputContainer) continue;
      const upperInput = inputContainer.querySelector("input");
      if (upperInput) {
        if (passwordInputs.has(upperInput)) continue;
        snapshot[upperLabelText] = upperInput.type === "checkbox" ? upperInput.checked : upperInput.value || "";
      }
    }
    const attachmentFields = profileUpperLayout.querySelectorAll(".RCMFormField.attachmentField");
    for (const attachmentField of attachmentFields) {
      const attachmentLabel = cleanLabelText(attachmentField.querySelector(".rcmFormFieldLabel")?.textContent);
      if (attachmentLabel) snapshot[attachmentLabel] = getAttachmentFieldValue(attachmentField) ?? "";
    }
    const panels = profileLowerLayout.querySelectorAll('div[class="sfCollapse fd-panel fd-panel--compact"]');
    for (const panel of panels) {
      const panelLabel = panel.getAttribute("aria-label") || "";
      const lowerPanelLabel = panelLabel.toLowerCase();
      if (!(lowerPanelLabel.includes("education") || lowerPanelLabel.includes("work experience") || lowerPanelLabel.includes("employment")) && normalizeText(panelLabel) !== "career" && panelLabel) {
        const panelRecords = extractPanelRecords(panel);
        if (normalizeText(panelLabel).includes("more information")) for (const record of panelRecords) Object.assign(snapshot, record);else snapshot[panelLabel] = panelRecords;
      }
    }
    return snapshot;
  }
  const tables = document.querySelectorAll('table[role="presentation"], table#fieldsContainer');
  if (tables.length > 0) {
    for (const table of tables) {
      if (table.querySelector(FORM_SECTION_SELECTOR) || table.closest?.(FORM_SECTION_SELECTOR)) continue;
      const rows = table.querySelectorAll("tr");
      for (const row of rows) {
        const cells = row.children;
        if (cells.length < 2) continue;
        const labelCell = cells[0];
        const rowLabelElement = labelCell.querySelector("label");
        if (!rowLabelElement) continue;
        let rowLabel = rowLabelElement.textContent?.trim() || "";
        if (rowLabel.startsWith("*")) rowLabel = rowLabel.substring(1).trim();
        if (!rowLabel) continue;
        const inputCell = cells[1];
        const attachmentValue = getAttachmentFieldValue(inputCell);
        if (attachmentValue !== null) {
          snapshot[rowLabel] = attachmentValue;
          continue;
        }
        let rowValue = "";
        const rowRadioGroup = inputCell.querySelector('[role="radiogroup"]');
        if (rowRadioGroup) rowValue = getSuccessFactorsRadioGroupValue(rowRadioGroup);else {
          const rowInput = findUI5DatePickerInput(inputCell) || inputCell.querySelector("input, textarea");
          if (rowInput) {
            if (passwordInputs.has(rowInput)) continue;
            rowValue = rowInput.type === "checkbox" ? rowInput.checked : rowInput.value || "";
          }
        }
        snapshot[rowLabel] = rowValue;
      }
    }
    const questionsSection = document.querySelector('ol[id="questions"][class="questionsSection"]');
    if (questionsSection) {
      const questionItems = questionsSection.querySelectorAll("li");
      for (const questionItem of questionItems) {
        const questionLabelElement = questionItem.querySelector('span[class="questionFieldLabel"]');
        if (!questionLabelElement) continue;
        let questionLabel = parseQuestionLabel(questionItem, questionLabelElement).label;
        if (questionLabel.startsWith("*")) questionLabel = questionLabel.substring(1).trim();
        if (!questionLabel) continue;
        const checkboxColumns = questionItem.querySelectorAll('div[class="checkbox_column"]');
        const checkboxWrapper = questionItem.querySelector('div[class="checkbox_column_wrapper "]');
        if (checkboxColumns.length > 0 && checkboxWrapper) {
          const checkedRadio = questionItem.querySelector('input[type="radio"]:checked');
          if (checkedRadio) {
            const checkedColumn = checkedRadio.closest('div[class="checkbox_column"]');
            const checkedLabel = checkedColumn?.querySelector("label") ?? checkedRadio.nextElementSibling;
            snapshot[questionLabel] = checkedLabel?.textContent?.trim() || "";
          }
          continue;
        }
        const textarea = questionItem.querySelector("textarea");
        if (textarea) {
          snapshot[questionLabel] = textarea.value || "";
          continue;
        }
        const questionInput = Array.from(questionItem.querySelectorAll("input")).find(candidateInput => candidateInput.getAttribute("type") !== "hidden");
        if (questionInput) snapshot[questionLabel] = questionInput.type === "checkbox" ? questionInput.checked : questionInput.value || "";
      }
    }
    if (!findType3Container()?.querySelector(FORM_SECTION_SELECTOR)) return snapshot;
  }
  const type3Container = findType3Container();
  if (type3Container) {
    const sections = getFormSections(type3Container);
    for (const section of sections) {
      const topBarButton = section.querySelector('button[class*="rcmFormSectionTopBar"]');
      if (topBarButton) {
        const sectionLabel = topBarButton.textContent || "";
        if (isEducationLabel(sectionLabel) || isEmploymentLabel(sectionLabel)) continue;
      }
      const fields = section.querySelectorAll(".RCMFormField");
      for (const field of fields) {
        const fieldLabelElement = field.querySelector("label");
        if (!fieldLabelElement) continue;
        let fieldLabel = fieldLabelElement.textContent?.trim() || "";
        if (fieldLabel.startsWith("*")) fieldLabel = fieldLabel.substring(1).trim();
        if (!fieldLabel || Object.prototype.hasOwnProperty.call(snapshot, fieldLabel)) continue;
        const fieldAttachmentValue = getAttachmentFieldValue(field);
        if (fieldAttachmentValue !== null) {
          snapshot[fieldLabel] = fieldAttachmentValue;
          continue;
        }
        const fieldRadioGroup = field.querySelector('[role="radiogroup"]');
        if (fieldRadioGroup) {
          snapshot[fieldLabel] = getSuccessFactorsRadioGroupValue(fieldRadioGroup);
          continue;
        }
        const fieldInput = findUI5DatePickerInput(field) || field.querySelector("input, textarea, select");
        if (!fieldInput || passwordInputs.has(fieldInput)) continue;
        let fieldValue: any = "";
        if (fieldInput instanceof HTMLInputElement && fieldInput.type === "checkbox") fieldValue = fieldInput.checked;else {
          HTMLSelectElement;
          fieldValue = fieldInput.value || "";
        }
        snapshot[fieldLabel] = fieldValue;
      }
    }
  }
  return snapshot;
}
function extractPanelRecords(panel) {
  const records = [];
  const tables = panel.querySelectorAll('table[role="presentation"]');
  for (const table of tables) {
    const record = {};
    const rows = table.querySelectorAll("tr");
    for (const row of rows) {
      const cells = row.querySelectorAll("td");
      if (cells.length < 2) continue;
      const labelCell = cells[0];
      let label = labelCell.textContent?.trim() || "";
      if (label.startsWith("*")) label = label.substring(1).trim();
      if (!label) continue;
      const valueCell = cells[1];
      let value = "";
      const input = findUI5DatePickerInput(valueCell) || valueCell.querySelector("input, textarea");
      if (input) value = input.type === "checkbox" ? input.checked : input.value || "";else {
        const titledElement = valueCell.querySelector("[title]");
        if (titledElement) value = titledElement.getAttribute("title") || "";
      }
      record[label] = value;
    }
    if (Object.keys(record).length > 0) records.push(record);
  }
  return records;
}
