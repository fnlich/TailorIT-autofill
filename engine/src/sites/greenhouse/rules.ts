import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { getEducationTraceForRow, EDUCATION_TRACE_KEY } from "../education-item-trace";
import { normalizeGreenhouseFieldLabel } from "./field-labels";
import { isGreenhouseRaceLabel } from "./race";
import { buildGreenhouseEducationOptionDescriptors } from "./rule-options";
import { normalizeGreenhouseSelectRuleLabel } from "./select-labels";
import { collectGreenhouseSelectOptions } from "./select-options";
import { reactSelect, isPlanBHost, extraction, synth, optionLists, sections, answerRules, select2, locationField, phone, snapshot as snapshotFromRulesContract } from "./rules-contract";
import { GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES, GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY } from "./snapshot-alignment";
const followUpParentInputs = new WeakMap();
export function canFillGreenhouseFollowUp(rule) {
  const parentInput = followUpParentInputs.get(rule);
  return !parentInput || parentInput.isConnected && parentInput.querySelector(reactSelect.singleValue())?.textContent?.trim().toLowerCase() === "yes";
}
function collectOktaFollowUpRules(textRules, selectRules) {
  const url = new URL(window.location.href);
  if (url.pathname !== "/embed/job_app" || url.searchParams.get("for") !== "okta") return [];
  const yesNoRuleByWrapper = new Map();
  for (const selectRule of selectRules) {
    if (selectRule.type !== FIELD_TYPE.SEARCH || !selectRule.$label || !selectRule.$input) continue;
    const fieldWrapper = selectRule.$label.closest(".application--questions > .field-wrapper");
    const normalizedOptions = selectRule.options?.map(option => option.trim().toLowerCase());
    if (fieldWrapper && normalizedOptions?.length === 2 && normalizedOptions.includes("yes") && normalizedOptions.includes("no")) yesNoRuleByWrapper.set(fieldWrapper, selectRule);
  }
  const followUpRules = [];
  for (const textRule of textRules) {
    if (textRule.type !== FIELD_TYPE.TEXT || !/^if yes\b/i.test(textRule.label)) continue;
    const previousWrapper = textRule.$label?.closest(".application--questions > .field-wrapper")?.previousElementSibling;
    const parentRule = previousWrapper instanceof HTMLElement ? yesNoRuleByWrapper.get(previousWrapper) : undefined;
    if (parentRule) {
      textRule.description = `Follow-up to this Yes/No question: ${parentRule.label} Answer only if that question is answered Yes.`;
      followUpParentInputs.set(textRule, parentRule.$input);
      followUpRules.push(textRule);
    }
  }
  return followUpRules;
}
export async function getRules() {
  const url = new URL(window.location.href);
  const hostname = url.hostname;
  if (!isPlanBHost(hostname)) return await getPlanARules();
  {
    const planBRules = await getPlanBRules(document.body);
    return planBRules;
  }
}
async function getPlanARules() {
  const rules = [];
  const labelNodes = getOrderedNodesSafe(extraction.planAFieldLabelXp());
  for (const labelNode of labelNodes) {
    const rule = getRuleFromLabel(labelNode);
    if (rule) rules.push(rule);
  }
  const demographicContainers = getOrderedNodesSafe(extraction.demographicContainerXp());
  for (const demographicContainer of demographicContainers) {
    const demographicRule = getDemographicRule(demographicContainer);
    if (demographicRule) rules.push(demographicRule);
  }
  const hasHispanicSelect = rules.some(rule => rule.type === FIELD_TYPE.SELECT && rule.label.toLowerCase().includes(synth.hispanicKeyword()));
  if (hasHispanicSelect) {
    const hasRaceRule = rules.some(rule => isGreenhouseRaceLabel(rule.label));
    if (!hasRaceRule) {
      const raceContainer = getFirstOrderedNodeSafe(extraction.raceContainerFallbackXp(), document);
      if (raceContainer) {
        const raceLabel = getFirstOrderedNodeSafe(extraction.visibleLabelXp(), raceContainer);
        const raceSelect = getFirstOrderedNodeSafe(".//select", raceContainer) as HTMLSelectElement;
        if (raceLabel && raceSelect) {
          const optionNodes = getOrderedNodesSafe("./option", raceSelect);
          const ignoredOptionTexts = optionLists.ignoredOptionTexts();
          rules.push({
            label: getLabelText(raceLabel),
            $label: raceLabel,
            required: raceSelect.getAttribute("aria-required") === "true",
            type: FIELD_TYPE.SELECT,
            $input: raceSelect,
            options: optionNodes.map(optionNode => optionNode.textContent?.trim() ?? "").filter(optionText => !ignoredOptionTexts.includes(optionText.toLowerCase()))
          });
        }
      }
    }
  }
  const educationRules = await getEducationRules();
  rules.push(...educationRules);
  const experienceRules = await getExperienceRules();
  rules.push(...experienceRules);
  return rules;
}
export function getEducationRules() {
  const educationSection = getFirstOrderedNodeSafe(sections.educationScopedXp(), document);
  const educationRules = [];
  if (!educationSection) return educationRules;
  const nestedForms = getOrderedNodesSafe(extraction.educationFormNestedXp(), educationSection);
  const educationForms = nestedForms && nestedForms.length > 0 ? nestedForms : [educationSection];
  for (let i = 0; i < educationForms.length; i++) {
    const educationForm = educationForms[i];
    const labelNodes = getOrderedNodesSafe(extraction.sectionLabelXp(), educationForm);
    const childRules = [];
    if (labelNodes.length > 0) for (const labelNode of labelNodes) {
      const childRule = getRuleFromLabel(labelNode);
      if (childRule) childRules.push(childRule);
    }
    const startMonthInput = getFirstOrderedNodeSafe(extraction.dateInputStartMonthXp(), educationForm) as HTMLInputElement;
    let startMonthLabel = null;
    if (startMonthInput) {
      const startMonthFieldset = startMonthInput.closest("fieldset");
      if (startMonthFieldset) startMonthLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), startMonthFieldset);
      if (!startMonthLabel) startMonthLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackStartXp(), startMonthInput);
    }
    if (startMonthInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("start-month").toLowerCase()))) {
      const startMonthSelectContainer = startMonthInput.closest(reactSelect.container());
      if (startMonthSelectContainer) childRules.push({
        type: FIELD_TYPE.SEARCH,
        label: synth.dateLabel("start-month"),
        $label: startMonthLabel || startMonthInput,
        $input: startMonthSelectContainer,
        required: startMonthInput.getAttribute("aria-required") === "true"
      });else childRules.push({
        type: FIELD_TYPE.TEXT,
        label: synth.dateLabel("start-month"),
        $label: startMonthLabel || startMonthInput,
        $input: startMonthInput,
        required: startMonthInput.getAttribute("aria-required") === "true"
      });
    }
    const startYearInput = getFirstOrderedNodeSafe(extraction.dateInputStartYearXp(), educationForm) as HTMLInputElement;
    let startYearLabel = null;
    if (startYearInput) {
      const startYearFieldset = startYearInput.closest("fieldset");
      if (startYearFieldset) startYearLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), startYearFieldset);
      if (!startYearLabel) startYearLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackStartXp(), startYearInput);
    }
    if (startYearInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("start-year").toLowerCase()))) childRules.push({
      type: FIELD_TYPE.TEXT,
      label: synth.dateLabel("start-year"),
      $label: startYearLabel || startYearInput,
      $input: startYearInput,
      required: startYearInput.getAttribute("aria-required") === "true"
    });
    const endMonthInput = getFirstOrderedNodeSafe(extraction.dateInputEndMonthXp(), educationForm) as HTMLInputElement;
    let endMonthLabel = null;
    if (endMonthInput) {
      const endMonthFieldset = endMonthInput.closest("fieldset");
      if (endMonthFieldset) endMonthLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), endMonthFieldset);
      if (!endMonthLabel) endMonthLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackEndXp(), endMonthInput);
    }
    if (endMonthInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("end-month").toLowerCase()))) {
      const endMonthSelectContainer = endMonthInput.closest(reactSelect.container());
      if (endMonthSelectContainer) childRules.push({
        type: FIELD_TYPE.SEARCH,
        label: synth.dateLabel("end-month"),
        $label: endMonthLabel || endMonthInput,
        $input: endMonthSelectContainer,
        required: endMonthInput.getAttribute("aria-required") === "true"
      });else childRules.push({
        type: FIELD_TYPE.TEXT,
        label: synth.dateLabel("end-month"),
        $label: endMonthLabel || endMonthInput,
        $input: endMonthInput,
        required: endMonthInput.getAttribute("aria-required") === "true"
      });
    }
    const endYearInput = getFirstOrderedNodeSafe(extraction.dateInputEndYearXp(), educationForm) as HTMLInputElement;
    let endYearLabel = null;
    if (endYearInput) {
      const endYearFieldset = endYearInput.closest("fieldset");
      if (endYearFieldset) endYearLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), endYearFieldset);
      if (!endYearLabel) endYearLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackEndXp(), endYearInput);
    }
    if (endYearInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("end-year").toLowerCase()))) childRules.push({
      type: FIELD_TYPE.TEXT,
      label: synth.dateLabel("end-year"),
      $label: endYearLabel || endYearInput,
      $input: endYearInput,
      required: endYearInput.getAttribute("aria-required") === "true"
    });
    if (childRules.length > 0) {
      const educationRule = {
        type: FIELD_TYPE.EDUCATION,
        label: synth.educationAggregateLabel(),
        children: childRules,
        options: buildGreenhouseEducationOptionDescriptors(childRules),
        required: false
      };
      educationRules.push(educationRule);
    }
  }
  return educationRules;
}
export function getExperienceRules() {
  const employmentSection = getFirstOrderedNodeSafe(sections.employmentScopedXp(), document);
  const experienceRules = [];
  if (!employmentSection) return experienceRules;
  const flatForms = getOrderedNodesSafe(extraction.employmentFormFlatXp(), employmentSection);
  const employmentForms = flatForms && flatForms.length > 0 ? flatForms : [employmentSection];
  for (const employmentForm of employmentForms) {
    const labelNodes = getOrderedNodesSafe(extraction.sectionLabelXp(), employmentForm);
    const childRules = [];
    if (labelNodes.length > 0) for (const labelNode of labelNodes) {
      const childRule = getRuleFromLabel(labelNode);
      if (childRule) childRules.push(childRule);
    }
    const startMonthInput = getFirstOrderedNodeSafe(extraction.dateInputStartMonthXp(), employmentForm) as HTMLInputElement;
    let startMonthLabel = null;
    if (startMonthInput) {
      const startMonthFieldset = startMonthInput.closest("fieldset");
      if (startMonthFieldset) startMonthLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), startMonthFieldset);
      if (!startMonthLabel) startMonthLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackStartXp(), startMonthInput);
    }
    if (startMonthInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("start-month").toLowerCase()))) childRules.push({
      type: FIELD_TYPE.TEXT,
      label: synth.dateLabel("start-month"),
      $label: startMonthLabel || startMonthInput,
      $input: startMonthInput,
      required: true
    });
    const startYearInput = getFirstOrderedNodeSafe(extraction.dateInputStartYearXp(), employmentForm) as HTMLInputElement;
    let startYearLabel = null;
    if (startYearInput) {
      const startYearFieldset = startYearInput.closest("fieldset");
      if (startYearFieldset) startYearLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), startYearFieldset);
      if (!startYearLabel) startYearLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackStartXp(), startYearInput);
    }
    if (startYearInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("start-year").toLowerCase()))) childRules.push({
      type: FIELD_TYPE.TEXT,
      label: synth.dateLabel("start-year"),
      $label: startYearLabel || startYearInput,
      $input: startYearInput,
      required: true
    });
    const endMonthInput = getFirstOrderedNodeSafe(extraction.dateInputEndMonthXp(), employmentForm) as HTMLInputElement;
    let endMonthLabel = null;
    if (endMonthInput) {
      const endMonthFieldset = endMonthInput.closest("fieldset");
      if (endMonthFieldset) endMonthLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), endMonthFieldset);
      if (!endMonthLabel) endMonthLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackEndXp(), endMonthInput);
    }
    if (endMonthInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("end-month").toLowerCase()))) childRules.push({
      type: FIELD_TYPE.TEXT,
      label: synth.dateLabel("end-month"),
      $label: endMonthLabel || endMonthInput,
      $input: endMonthInput,
      required: true
    });
    const endYearInput = getFirstOrderedNodeSafe(extraction.dateInputEndYearXp(), employmentForm) as HTMLInputElement;
    let endYearLabel = null;
    if (endYearInput) {
      const endYearFieldset = endYearInput.closest("fieldset");
      if (endYearFieldset) endYearLabel = getFirstOrderedNodeSafe(extraction.legendLabelXp(), endYearFieldset);
      if (!endYearLabel) endYearLabel = getFirstOrderedNodeSafe(extraction.dateLabelFallbackEndXp(), endYearInput);
    }
    if (endYearInput && !childRules.some(child => child.label.toLowerCase().includes(synth.dateLabel("end-year").toLowerCase()))) childRules.push({
      type: FIELD_TYPE.TEXT,
      label: synth.dateLabel("end-year"),
      $label: endYearLabel || endYearInput,
      $input: endYearInput,
      required: true
    });
    const currentRoleLabel = getFirstOrderedNodeSafe(extraction.currentRoleLabelXp(), employmentForm);
    let currentRoleCheckbox = null;
    if (currentRoleLabel) currentRoleCheckbox = getFirstOrderedNodeSafe(".//input[@type='checkbox']", currentRoleLabel);
    if (!currentRoleCheckbox) currentRoleCheckbox = getFirstOrderedNodeSafe(extraction.currentRoleCheckboxFallbackXp(), employmentForm);
    if (currentRoleCheckbox && !childRules.some(child => child.label.toLowerCase().includes(synth.currentKeyword()))) childRules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: answerRules.currentRoleAnswerLabel(),
      $label: currentRoleLabel || currentRoleCheckbox,
      $input: currentRoleCheckbox,
      $checkboxs: [currentRoleCheckbox],
      options: [...answerRules.booleanOptionTexts()],
      required: false
    });
    if (childRules.length > 0) {
      const employmentRule = {
        type: FIELD_TYPE.EMPLOYMENT,
        label: synth.employmentAggregateLabelClassic(),
        children: childRules,
        options: [...childRules.map(child => ({
          type: child.type,
          label: child.label,
          options: child.options || []
        }))],
        required: false
      };
      experienceRules.push(employmentRule);
    }
  }
  return experienceRules;
}
function getRuleFromLabel(labelNode) {
  const ruleBuilders = [getCheckboxRule, getSelectRule, getAutocompleteRule, getTextRule];
  for (const buildRule of ruleBuilders) {
    const rule = buildRule(labelNode);
    if (rule) return rule;
  }
  return null;
}
function hasRequiredAsterisk(labelNode) {
  return getFirstOrderedNodeSafe(extraction.requiredAsteriskXp(), labelNode) != null;
}
function getCheckboxRule(labelNode) {
  const groupContainer = labelNode.tagName === "LEGEND" ? labelNode.parentElement : labelNode.closest(extraction.checkboxGroupContainerCss()) || labelNode.parentElement;
  if (!groupContainer) return null;
  const checkboxes = getOrderedNodesSafe(".//input[@type='checkbox']", groupContainer);
  const isFieldsetLegend = labelNode.tagName === "LEGEND" && groupContainer.tagName === "FIELDSET";
  const isCheckboxGroup = groupContainer.contains(labelNode) && (checkboxes.length > 1 || isFieldsetLegend && checkboxes.length === 1);
  const wrappedCheckbox = getFirstOrderedNodeSafe(".//input[@type='checkbox']", labelNode) as HTMLInputElement;
  console.debug("[Greenhouse][Checkbox] candidate structure", {
    tag: labelNode.tagName,
    checkboxCount: checkboxes.length,
    branch: isCheckboxGroup ? "group" : wrappedCheckbox ? "label-wrapped" : "no-associated-checkbox"
  });
  if (isCheckboxGroup) {
    const optionTexts = [];
    const labeledCheckboxes = [];
    for (const checkbox of checkboxes) {
      const optionLabel = getFirstOrderedNodeSafe(extraction.optionLabelByInputXp(checkbox.id), checkbox);
      if (optionLabel && optionLabel.textContent) {
        optionTexts.push(optionLabel.textContent.trim());
        labeledCheckboxes.push(checkbox);
      }
    }
    if (optionTexts.length > 0) return {
      label: getLabelText(labelNode),
      $label: labelNode,
      type: FIELD_TYPE.CHECKBOX,
      required: hasRequiredAsterisk(labelNode),
      $checkboxs: labeledCheckboxes,
      options: optionTexts,
      $input: labeledCheckboxes[0]
    };
  }
  if (wrappedCheckbox) {
    let wrappedOptionText = getLabelText(labelNode);
    const wrappedOptionLabel = getFirstOrderedNodeSafe(extraction.optionLabelByInputXp(wrappedCheckbox.id), wrappedCheckbox);
    if (wrappedOptionLabel && wrappedOptionLabel.textContent) wrappedOptionText = wrappedOptionLabel.textContent.trim();
    return {
      label: getLabelText(labelNode),
      $label: labelNode,
      type: FIELD_TYPE.CHECKBOX,
      required: hasRequiredAsterisk(labelNode),
      $checkboxs: [wrappedCheckbox],
      options: [wrappedOptionText],
      $input: wrappedCheckbox
    };
  }
  return null;
}
function getSelectRule(labelNode) {
  let selectElement = getFirstOrderedNodeSafe(extraction.selectLocatePrimaryXp(), labelNode);
  if (!selectElement) {
    const fieldContainer = labelNode.closest(extraction.fieldContainerCss()) || labelNode.parentElement;
    if (fieldContainer) selectElement = getFirstOrderedNodeSafe(extraction.selectLocateScopedXp(), fieldContainer);
  }
  if (!selectElement) selectElement = getFirstOrderedNodeSafe(extraction.selectLocateWideXp(), labelNode);
  if (selectElement) {
    const optionNodes = getOrderedNodesSafe("./option", selectElement);
    const ignoredOptionTexts = optionLists.ignoredOptionTexts();
    return {
      label: getLabelText(labelNode),
      $label: labelNode,
      required: hasRequiredAsterisk(labelNode),
      type: FIELD_TYPE.SELECT,
      $input: selectElement,
      options: optionNodes.map(optionNode => optionNode.textContent?.trim() ?? "").filter(optionText => !ignoredOptionTexts.includes(optionText.toLowerCase()))
    };
  }
  const radioGroupContainer = labelNode.closest(extraction.radioGroupContainerCss()) || labelNode.parentElement;
  const radios = getOrderedNodesSafe(".//input[@type='radio']", radioGroupContainer);
  if (radioGroupContainer.contains(labelNode) && radios.length > 1) {
    const radioOptionTexts = [];
    const labeledRadios = [];
    for (const radio of radios) {
      const radioLabel = getFirstOrderedNodeSafe(extraction.optionLabelByInputXp(radio.id), radio);
      if (radioLabel && radioLabel.textContent) {
        radioOptionTexts.push(radioLabel.textContent.trim());
        labeledRadios.push(radio);
      }
    }
    if (radioOptionTexts.length > 0) return {
      label: getLabelText(labelNode),
      $label: labelNode,
      required: hasRequiredAsterisk(labelNode),
      type: FIELD_TYPE.SELECT,
      $input: labeledRadios[0],
      $radios: labeledRadios,
      options: radioOptionTexts
    };
  }
  const select2Container = getFirstOrderedNodeSafe(select2.containerXp(), labelNode);
  if (select2Container) {
    let nativeSelect = getFirstOrderedNodeSafe("following-sibling::select", select2Container);
    if (!nativeSelect) nativeSelect = getFirstOrderedNodeSafe(".//select", labelNode);
    if (!nativeSelect) {
      const select2FieldContainer = labelNode.closest(extraction.fieldContainerCss()) || labelNode.parentElement;
      if (select2FieldContainer) nativeSelect = getFirstOrderedNodeSafe(".//select", select2FieldContainer);
    }
    if (nativeSelect) {
      const nativeOptionNodes = getOrderedNodesSafe("./option", nativeSelect);
      const ignoredNativeOptionTexts = optionLists.ignoredOptionTexts();
      return {
        label: getLabelText(labelNode),
        $label: labelNode,
        required: hasRequiredAsterisk(labelNode),
        type: FIELD_TYPE.SELECT,
        $input: nativeSelect,
        options: nativeOptionNodes.map(optionNode => optionNode.textContent?.trim() ?? "").filter(optionText => !ignoredNativeOptionTexts.includes(optionText.toLowerCase()))
      };
    }
    return {
      label: getLabelText(labelNode),
      $label: labelNode,
      required: hasRequiredAsterisk(labelNode),
      type: FIELD_TYPE.SELECT,
      $input: select2Container,
      options: []
    };
  }
  return null;
}
function getTextRule(labelNode) {
  const textInputXpath = extraction.textInputXp();
  const textInput = getFirstOrderedNodeSafe(textInputXpath, labelNode);
  return textInput ? {
    label: getLabelText(labelNode),
    $label: labelNode,
    required: hasRequiredAsterisk(labelNode),
    type: FIELD_TYPE.TEXT,
    $input: textInput
  } : null;
}
export function getAutocompleteRule(labelNode) {
  const labelText = labelNode.innerText.trim().toLowerCase();
  const excludedLabelTexts = optionLists.autocompleteExcludeTexts();
  if (excludedLabelTexts.includes(getLabelText(labelNode).toLowerCase())) return null;
  const isLocationLabel = labelText.includes(synth.locationKeyword());
  if (isLocationLabel) {
    const nextSibling = getFirstOrderedNodeSafe("following-sibling::*", labelNode) as HTMLElement;
    const isAutocomplete = nextSibling && (nextSibling.querySelector(reactSelect.autocompleteProbe()) || nextSibling.classList.contains(reactSelect.containerClass()) || nextSibling.classList.contains(select2.containerClass()) || nextSibling.getAttribute("role") === "combobox");
    return isAutocomplete ? {
      label: getLabelText(labelNode),
      $label: labelNode,
      type: FIELD_TYPE.SEARCH,
      required: hasRequiredAsterisk(labelNode),
      $input: nextSibling
    } : null;
  }
  return null;
}
function getDemographicRule(container) {
  const questionText = Array.from(container.childNodes).filter(childNode => childNode.nodeType === Node.TEXT_NODE && childNode.textContent?.trim()).map(textNode => textNode.textContent?.trim()).join(" ").replace(/\*$/, "").trim();
  if (!questionText) return null;
  const optionLabels = getOrderedNodesSafe(".//label", container);
  const optionTexts = optionLabels.map(optionLabel => optionLabel.innerText.trim()).filter(Boolean);
  if (optionTexts.length === 0) return null;
  const firstInput = getFirstOrderedNodeSafe(".//input[@type='radio' or @type='checkbox']", container) as HTMLInputElement;
  if (!firstInput) return null;
  const fieldType = firstInput.type === "radio" ? FIELD_TYPE.SELECT : FIELD_TYPE.CHECKBOX;
  return {
    label: questionText,
    $label: container,
    type: fieldType,
    required: hasRequiredAsterisk(container),
    options: optionTexts,
    $checkboxs: optionLabels.map(optionLabel => getFirstOrderedNodeSafe(".//input[@type='checkbox']", optionLabel)) || [],
    $input: firstInput
  };
}
function getLabelText(labelNode) {
  let text = "";
  for (const childNode of labelNode.childNodes) if (childNode.nodeType === Node.TEXT_NODE) text += childNode.textContent?.trim() ?? "";
  return text || labelNode.innerText.trim();
}
async function getPlanBRules(root) {
  const rules = [];
  const textWrappers = getOrderedNodesSafe(extraction.v2TextWrapperScopedXp(), root);
  const textRules = getTextRules(textWrappers);
  const checkboxRules = getV2CheckboxRules(root);
  const selectContainers = getOrderedNodesSafe(extraction.v2SelectContainerScopedXp(), root);
  const selectRules = await getSelectRules(selectContainers, false, true);
  const followUpRules = collectOktaFollowUpRules(textRules, selectRules);
  rules.push(...textRules.filter(textRule => !followUpParentInputs.has(textRule)), ...checkboxRules, ...selectRules, ...followUpRules);
  const hispanicLabel = getFirstOrderedNodeSafe(extraction.hispanicLabelXp(), root);
  if (hispanicLabel) {
    const raceRule = rules.find(rule => isGreenhouseRaceLabel(rule.label));
    if (raceRule) {
      const raceSearchRule = raceRule;
      if (!(raceSearchRule.options && raceSearchRule.options.length !== 0)) raceRule.options = optionLists.raceFallbackOptions();
    } else rules.push({
      label: synth.raceLabel(),
      required: false,
      type: FIELD_TYPE.SEARCH,
      options: optionLists.raceFallbackOptions()
    });
  }
  const educationRules = await getEduRule(false, true);
  if (educationRules.length > 0) rules.push(...educationRules);
  const employmentRules = await getEmploymentRule(false, true);
  if (employmentRules.length > 0) rules.push(...employmentRules);
  return rules;
}
function getV2CheckboxRules(root) {
  const checkboxRules = [];
  const seenCheckboxIds = new Set();
  const candidates = getOrderedNodesSafe(extraction.v2CheckboxCandidateXp(), root);
  for (const candidate of candidates) {
    const checkboxRule = getCheckboxRule(candidate);
    if (checkboxRule) {
      const checkboxIds = (checkboxRule.$checkboxs || []).map(checkbox => checkbox.id).filter(Boolean);
      const hasSeenCheckbox = checkboxIds.some(checkboxId => seenCheckboxIds.has(checkboxId));
      if (!(hasSeenCheckbox || checkboxRules.some(existingRule => existingRule.label === checkboxRule.label))) {
        checkboxRules.push(checkboxRule);
        checkboxIds.forEach(checkboxId => seenCheckboxIds.add(checkboxId));
      }
    }
  }
  return checkboxRules;
}
export async function getEduRule(isLoading = false, needOptions = false) {
  const educationContainer = getFirstOrderedNodeSafe(sections.educationContainerV2Xp(), document);
  if (educationContainer) {
    let educationForms = getOrderedNodesSafe(sections.educationFormV2Xp(), educationContainer);
    if (needOptions) educationForms = educationForms?.slice(0, 1) || [];
    const educationRules = [];
    for (const educationForm of educationForms) {
      const childRules = [];
      const textWrappers = getOrderedNodesSafe(sections.textInputWrapperXp(), educationForm);
      const textRules = getTextRules(textWrappers);
      if (textRules.length > 0) childRules.push(...textRules);
      const selectContainers = getOrderedNodesSafe(reactSelect.containerXp(), educationForm);
      const selectRules = await getSelectRules(selectContainers, isLoading, needOptions);
      if (selectRules.length > 0) childRules.push(...selectRules);
      if (childRules.length > 0) {
        const educationRule = {
          type: FIELD_TYPE.EDUCATION,
          label: synth.educationAggregateLabel(),
          children: childRules,
          options: buildGreenhouseEducationOptionDescriptors(childRules),
          required: false
        };
        educationRules.push(educationRule);
      }
    }
    return educationRules;
  }
  return [];
}
export async function getEmploymentRule(isLoading = false, needOptions = false) {
  const employmentContainer = getFirstOrderedNodeSafe(sections.employmentContainerV2Xp(), document);
  if (employmentContainer) {
    let employmentForms = getOrderedNodesSafe(sections.employmentFormV2Xp(), employmentContainer);
    if (needOptions) employmentForms = employmentForms?.slice(0, 1) || [];
    const employmentRules = [];
    for (const employmentForm of employmentForms) {
      const childRules = [];
      const textWrappers = getOrderedNodesSafe(sections.textInputWrapperXp(), employmentForm);
      const textRules = getTextRules(textWrappers);
      if (textRules.length > 0) childRules.push(...textRules);
      const selectContainers = getOrderedNodesSafe(reactSelect.containerXp(), employmentForm);
      const selectRules = await getSelectRules(selectContainers, isLoading, needOptions);
      if (selectRules.length > 0) childRules.push(...selectRules);
      const currentRoleLabel = getFirstOrderedNodeSafe(extraction.currentRoleLabelXp(), employmentForm);
      let currentRoleCheckbox = null;
      if (currentRoleLabel) currentRoleCheckbox = getFirstOrderedNodeSafe(".//input[@type='checkbox']", currentRoleLabel);
      if (!currentRoleCheckbox) currentRoleCheckbox = getFirstOrderedNodeSafe(extraction.currentRoleCheckboxFallbackXp(), employmentForm);
      if (currentRoleCheckbox && !childRules.some(child => child.label.toLowerCase().includes(synth.currentKeyword()))) childRules.push({
        type: FIELD_TYPE.CHECKBOX,
        label: answerRules.currentRoleAnswerLabel(),
        $label: currentRoleLabel || currentRoleCheckbox,
        $input: currentRoleCheckbox,
        $checkboxs: [currentRoleCheckbox],
        options: [...answerRules.booleanOptionTexts()],
        required: false
      });
      const checkboxContainers = getOrderedNodesSafe(sections.v2CheckboxContainerXp(), employmentForm);
      if (checkboxContainers && checkboxContainers.length > 0) for (const checkboxContainer of checkboxContainers) {
        const checkboxLabel = getFirstOrderedNodeSafe(".//label", checkboxContainer);
        if (checkboxLabel) {
          const checkboxLabelText = checkboxLabel.textContent?.toLowerCase().trim() || "";
          if (checkboxLabelText.includes(synth.currentKeyword())) continue;
          const checkboxRule = getCheckboxRule(checkboxLabel);
          if (checkboxRule) childRules.push(checkboxRule);
        }
      }
      if (childRules.length > 0) {
        const employmentRule = {
          type: FIELD_TYPE.EMPLOYMENT,
          label: synth.employmentAggregateLabelV2(),
          children: childRules,
          options: [...childRules.map(child => ({
            type: child.type,
            label: child.label,
            options: child.options || []
          }))],
          required: false
        };
        employmentRules.push(employmentRule);
      }
    }
    return employmentRules;
  }
  return [];
}
function getTextRules(wrappers) {
  const textRules = [];
  for (const wrapper of wrappers) {
    const labelElement = getFirstOrderedNodeSafe(".//label", wrapper);
    const rawLabel = labelElement?.textContent?.trim() ?? "";
    const isRequired = /[*\uff0a]\s*$/.test(rawLabel); // \uff0a = full-width *
    rawLabel.replace(/[*\uff0a]\s*$/, "").trim(); // \uff0a = full-width *
    const input = getFirstOrderedNodeSafe(".//input | .//textarea", wrapper) as HTMLInputElement | HTMLTextAreaElement;
    if (input) {
      const normalizedLabel = normalizeGreenhouseFieldLabel({
        rawLabel,
        inputId: input.getAttribute("id"),
        inputAriaLabel: input.getAttribute("aria-label")
      });
      textRules.push({
        label: normalizedLabel || "",
        $label: labelElement,
        required: isRequired,
        type: FIELD_TYPE.TEXT,
        $input: input
      });
    }
  }
  return textRules;
}
async function getSelectRules(containers, isLoading = false, needOptions = true) {
  const selectRules = [];
  for (const container of containers) {
    const labelElement = getFirstOrderedNodeSafe(".//label", container) as HTMLLabelElement;
    const labelFor = labelElement?.getAttribute("for");
    const rawLabel = labelElement?.textContent?.trim() ?? "";
    const isRequired = /[*\uff0a]\s*$/.test(rawLabel);
    const
    // \uff0a = full-width *
    cleanedLabel = rawLabel.replace(/[*\uff0a]\s*$/, "").trim();
    const
    // \uff0a = full-width *
    ruleLabel = normalizeGreenhouseSelectRuleLabel(cleanedLabel, container);
    if (ruleLabel === null) continue;
    if (!needOptions) {
      selectRules.push({
        label: ruleLabel || "",
        $label: labelElement,
        required: isRequired,
        type: FIELD_TYPE.SEARCH,
        $input: container,
        options: []
      });
      continue;
    }
    const listboxId = labelFor ? `react-select-${labelFor}-listbox` : "";
    const input = getFirstOrderedNodeSafe(reactSelect.inputXp(), container);
    const isExactMatchField = optionLists.exactMatchFieldLabels().includes(ruleLabel.toLowerCase());
    if (input && !isExactMatchField) {
      const options = await collectGreenhouseSelectOptions({
        container,
        input,
        label: labelElement,
        listboxId,
        isLoading,
        retryEmpty: !locationField.fieldLabels().includes(ruleLabel.toLowerCase())
      });
      selectRules.push({
        label: ruleLabel || "",
        $label: labelElement,
        required: isRequired,
        type: FIELD_TYPE.SEARCH,
        $input: container,
        options
      });
    } else if (input) selectRules.push({
      label: ruleLabel || "",
      $label: labelElement,
      required: isRequired,
      type: FIELD_TYPE.SEARCH,
      $input: container,
      options: []
    });
  }
  return selectRules;
}
export async function getFormSnapshot(rules, _options) {
  const snapshot = {};
  for (const rule of rules) if (rule && rule.type) {
    if (rule.type === FIELD_TYPE.TEXT) {
      let textInput = rule.$input;
      if (!textInput) continue;
      if (textInput.classList.contains(phone.itiSearchInputClass())) {
        const itiContainer = textInput.closest(phone.itiContainer());
        const realPhoneInput = itiContainer?.querySelector(phone.itiRealInputStrict());
        if (realPhoneInput) textInput = realPhoneInput;
      }
      snapshot[rule.label] = textInput.value.trim();
    }
    if (rule.type === FIELD_TYPE.SELECT) {
      const selectInput = rule.$input;
      if (!selectInput) continue;
      if (selectInput.tagName === "SELECT") {
        const selectElement = selectInput;
        snapshot[rule.label] = selectElement.options[selectElement.selectedIndex]?.text?.trim() || "";
      } else {
        const reactSelectValue = selectInput.querySelector(reactSelect.singleValue())?.textContent;
        const select2Value = selectInput.querySelector(select2.chosen())?.textContent;
        snapshot[rule.label] = (reactSelectValue || select2Value || "").trim();
      }
    }
    if (rule.type === FIELD_TYPE.CHECKBOX) {
      const checkboxRule = rule;
      if (!checkboxRule.$checkboxs || checkboxRule.$checkboxs.length === 0) continue;
      const checkedLabels = [];
      for (const checkbox of checkboxRule.$checkboxs) if (checkbox.checked) {
        const optionLabel = getFirstOrderedNodeSafe(extraction.optionLabelByInputXp(checkbox.id), checkbox);
        if (optionLabel && optionLabel.textContent) checkedLabels.push(optionLabel.textContent.trim());
      }
      snapshot[rule.label] = checkedLabels;
    }
    if (rule.type === FIELD_TYPE.SEARCH) {
      const searchRule = rule;
      if (!searchRule.$input) continue;
      const singleValue = getFirstOrderedNodeSafe(reactSelect.singleValueXp(), searchRule.$input);
      if (singleValue) {
        snapshot[rule.label] = (singleValue?.textContent?.trim() || "").replace(/\s+/g, " ");
        continue;
      }
      const multiValueLabels = getOrderedNodesSafe(reactSelect.multiValueLabelXp(), searchRule.$input);
      if (multiValueLabels && multiValueLabels.length > 0) {
        snapshot[rule.label] = multiValueLabels.map(valueLabel => valueLabel?.textContent?.trim()).filter(valueText => !!valueText);
        continue;
      }
    }
  }
  return snapshot;
}
function cleanLabelText(text) {
  return text ? text.replace(/\*/g, "").trim().replace(/\s+/g, " ") : "";
}
function resolveEducationSnapshotIndex(row, rowIndex, options) {
  if (!options.markEducationRows && !options.includeEducationSnapshotIndex) return null;
  let indexAttribute = row.getAttribute(GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE);
  if (options.markEducationRows) {
    indexAttribute = String(rowIndex);
    row.setAttribute(GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE, indexAttribute);
  }
  if (!options.includeEducationSnapshotIndex || !indexAttribute) return null;
  const snapshotIndex = Number(indexAttribute);
  return Number.isInteger(snapshotIndex) && snapshotIndex >= 0 ? snapshotIndex : null;
}
export function getEduSnapshot(options: Record<string, any> = {}) {
  const educationSnapshots = [];
  const educationSection = document.querySelector(sections.educationCss());
  if (educationSection) {
    const educationRows = educationSection.querySelectorAll(sections.educationRowCss());
    educationRows.forEach((row, rowIndex) => {
      const rowSnapshot = {};
      const snapshotIndex = resolveEducationSnapshotIndex(row, rowIndex, options);
      const educationTrace = getEducationTraceForRow(row, {
        attributes: GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES,
        includeEducationTrace: options.includeEducationTrace,
        markEducationRows: options.markEducationRows,
        runId: options.educationTraceRunId,
        snapshotIndex: rowIndex
      });
      const readSelectField = selector => {
        const fieldElement = row.querySelector(selector);
        if (fieldElement) {
          let fieldId = fieldElement.getAttribute("id") || "";
          if (fieldId.startsWith(snapshotFromRulesContract.select2IdPrefix())) fieldId = fieldId.slice(snapshotFromRulesContract.select2IdPrefix().length);
          const fieldLabel = row.querySelector(`label[for="${fieldId}"]`);
          const labelText = cleanLabelText(fieldLabel?.textContent);
          if (labelText) {
            const chosenElement = fieldElement.querySelector(select2.chosen());
            let fieldValue = "";
            if (chosenElement) {
              fieldValue = chosenElement.textContent?.trim() || "";
              if (synth.placeholderValuePrefixes().some(prefix => fieldValue.startsWith(prefix))) fieldValue = "";
            } else if (fieldElement instanceof HTMLInputElement) fieldValue = fieldElement.value;
            rowSnapshot[labelText] = fieldValue;
          }
        }
      };
      readSelectField(snapshotFromRulesContract.schoolCss());
      readSelectField(snapshotFromRulesContract.degreeCss());
      readSelectField(snapshotFromRulesContract.disciplineCss());
      const startLegend = row.querySelector(snapshotFromRulesContract.startLegendCss());
      if (startLegend) {
        const startLabel = cleanLabelText(startLegend.textContent);
        if (startLabel) {
          const startMonthInput = row.querySelector(snapshotFromRulesContract.dateStartMonthCss());
          const startYearInput = row.querySelector(snapshotFromRulesContract.dateStartYearCss());
          let startDate = "";
          if ((startMonthInput || startYearInput) && (startDate = `${startMonthInput?.value || ""}/${startYearInput?.value || ""}`) == "/") startDate = "";
          rowSnapshot[startLabel] = startDate;
        }
      }
      const endLegend = row.querySelector(snapshotFromRulesContract.endLegendCss());
      if (endLegend) {
        const endLabel = cleanLabelText(endLegend.textContent);
        if (endLabel) {
          const endMonthInput = row.querySelector(snapshotFromRulesContract.dateEndMonthCss());
          const endYearInput = row.querySelector(snapshotFromRulesContract.dateEndYearCss());
          let endDate = "";
          if ((endMonthInput || endYearInput) && (endDate = `${endMonthInput?.value || ""}/${endYearInput?.value || ""}`) == "/") endDate = "";
          rowSnapshot[endLabel] = endDate;
        }
      }
      if (Object.keys(rowSnapshot).length > 0) {
        if (snapshotIndex !== null) rowSnapshot[GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY] = snapshotIndex;
        if (educationTrace) rowSnapshot[EDUCATION_TRACE_KEY] = educationTrace;
        educationSnapshots.push(rowSnapshot);
      }
    });
  }
  const educationContainerV2 = document.querySelector(sections.educationContainerV2Css());
  if (educationContainerV2) {
    const educationForms = educationContainerV2.querySelectorAll(sections.educationFormV2Css());
    educationForms.forEach((form, formIndex) => {
      const formSnapshot = {};
      const snapshotIndex = resolveEducationSnapshotIndex(form, formIndex, options);
      const educationTrace = getEducationTraceForRow(form, {
        attributes: GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES,
        includeEducationTrace: options.includeEducationTrace,
        markEducationRows: options.markEducationRows,
        runId: options.educationTraceRunId,
        snapshotIndex: formIndex
      });
      const readFieldByIdPrefix = idPrefix => {
        const fieldLabel = form.querySelector(snapshotFromRulesContract.labelByIdPrefix(idPrefix));
        if (!fieldLabel) return;
        const labelText = cleanLabelText(fieldLabel?.textContent);
        if (!labelText) return;
        let fieldValue = "";
        const selectContainer = fieldLabel.closest(reactSelect.container());
        if (selectContainer) fieldValue = selectContainer.querySelector(reactSelect.singleValue())?.textContent?.trim() || "";else {
          const inputId = fieldLabel.getAttribute("for");
          if (inputId) {
            const input = form.querySelector(`#${CSS.escape(inputId)}`);
            if (input) fieldValue = input.value || "";
          }
        }
        if (labelText) formSnapshot[labelText] = fieldValue;
      };
      for (const eduIdPrefix of snapshotFromRulesContract.v2EduIdPrefixes()) readFieldByIdPrefix(eduIdPrefix);
      if (Object.keys(formSnapshot).length > 0) {
        if (snapshotIndex !== null) formSnapshot[GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY] = snapshotIndex;
        if (educationTrace) formSnapshot[EDUCATION_TRACE_KEY] = educationTrace;
        educationSnapshots.push(formSnapshot);
      }
    });
  }
  return educationSnapshots;
}
export function getEmploymentSnapshot() {
  const employmentSnapshots = [];
  const employmentSection = document.querySelector(sections.employmentCss());
  if (employmentSection) {
    const employmentRows = employmentSection.querySelectorAll(sections.employmentRowCss());
    employmentRows.forEach(row => {
      const rowSnapshot = {};
      const readInputField = (idSubstring, fallbackLabel) => {
        const input = row.querySelector(snapshotFromRulesContract.inputByIdSubstr(idSubstring));
        if (input) {
          const inputId = input.id;
          const inputLabel = row.querySelector(`label[for="${inputId}"]`);
          const labelText = cleanLabelText(inputLabel?.textContent) || fallbackLabel;
          rowSnapshot[labelText] = input.value;
        }
      };
      for (const [inputIdKey, defaultLabel] of Object.entries(snapshotFromRulesContract.employmentInputLabels())) readInputField(inputIdKey, defaultLabel);
      const startMonthInput = row.querySelector(snapshotFromRulesContract.dateStartMonthCss());
      const startYearInput = row.querySelector(snapshotFromRulesContract.dateStartYearCss());
      if (startMonthInput || startYearInput) {
        let startLabel = "Start Date";
        const startLegendLabel = startMonthInput?.parentElement?.querySelector("legend label") || startYearInput?.parentElement?.querySelector("legend label");
        if (startLegendLabel) startLabel = cleanLabelText(startLegendLabel.textContent) || startLabel;
        rowSnapshot[startLabel] = `${startMonthInput?.value || ""}/${startYearInput?.value || ""}`;
      }
      const endMonthInput = row.querySelector(snapshotFromRulesContract.dateEndMonthCss());
      const endYearInput = row.querySelector(snapshotFromRulesContract.dateEndYearCss());
      if (endMonthInput || endYearInput) {
        let endLabel = "End Date";
        const endLegendLabel = endMonthInput?.parentElement?.querySelector("legend label") || endYearInput?.parentElement?.querySelector("legend label");
        if (endLegendLabel) endLabel = cleanLabelText(endLegendLabel.textContent) || endLabel;
        rowSnapshot[endLabel] = `${endMonthInput?.value || ""}/${endYearInput?.value || ""}`;
      }
      const currentInput = row.querySelector(snapshotFromRulesContract.employmentCurrentInput());
      if (currentInput) {
        const currentInputId = currentInput.id;
        const currentLabel = row.querySelector(snapshotFromRulesContract.labelCurrentFor(currentInputId)) || row.querySelector(`label[for="${currentInputId}"]`);
        const currentLabelText = cleanLabelText(currentLabel?.textContent) || "Current Role";
        const currentKey = currentLabelText === "End Date" ? "Current Role" : currentLabelText;
        rowSnapshot[currentKey] = currentInput.checked;
      }
      if (Object.keys(rowSnapshot).length > 0) employmentSnapshots.push(rowSnapshot);
    });
  }
  const employmentContainerV2 = document.querySelector(sections.employmentContainerV2Css());
  if (employmentContainerV2) {
    const employmentForms = employmentContainerV2.querySelectorAll(sections.employmentFormV2Css());
    employmentForms.forEach(form => {
      const formSnapshot = {};
      const readField = (idPrefix, fallbackLabel) => {
        const fieldLabel = form.querySelector(snapshotFromRulesContract.labelByIdPrefix(idPrefix));
        const labelText = cleanLabelText(fieldLabel?.textContent) || fallbackLabel;
        if (fieldLabel || fallbackLabel) {
          let fieldValue = "";
          if (idPrefix.includes(snapshotFromRulesContract.currentRoleIdToken())) {
            const currentCheckbox = form.querySelector(snapshotFromRulesContract.inputByIdPrefix(idPrefix));
            if (currentCheckbox && (fieldValue = currentCheckbox.checked, !fieldLabel)) {
              const checkboxLabel = form.querySelector(`label[for="${currentCheckbox.id}"]`);
              if (checkboxLabel) {
                formSnapshot[cleanLabelText(checkboxLabel.textContent) || fallbackLabel] = fieldValue;
                return;
              }
            }
          } else if (fieldLabel) {
            const selectContainer = fieldLabel.closest(reactSelect.container());
            if (selectContainer) {
              fieldValue = selectContainer.querySelector(reactSelect.singleValue())?.textContent?.trim() || "";
              if (synth.placeholderValuePrefixes().some(prefix => fieldValue.startsWith(prefix))) fieldValue = "";
            } else {
              const inputId = fieldLabel.getAttribute("for");
              if (inputId) {
                const input = form.querySelector(`#${inputId}`);
                fieldValue = input?.value || "";
              }
            }
          }
          formSnapshot[labelText] = fieldValue;
        }
      };
      for (const [fieldIdPrefix, defaultLabel] of Object.entries(snapshotFromRulesContract.v2EmploymentInputLabels())) readField(fieldIdPrefix, defaultLabel);
      const startMonthLabel = form.querySelector(snapshotFromRulesContract.labelByIdPrefix("start-date-month"));
      const startMonth = startMonthLabel?.closest(reactSelect.container())?.querySelector(reactSelect.singleValue())?.textContent?.trim() || "";
      const startYearLabel = form.querySelector(snapshotFromRulesContract.labelByIdPrefix("start-date-year"));
      const startYearInput = startYearLabel ? form.querySelector(`#${startYearLabel.getAttribute("for")}`) : null;
      const startYear = startYearInput?.value || "";
      if (startMonthLabel || startYearLabel) formSnapshot["Start Date"] = `${startMonth}/${startYear}`;
      const endMonthLabel = form.querySelector(snapshotFromRulesContract.labelByIdPrefix("end-date-month"));
      const endMonth = endMonthLabel?.closest(reactSelect.container())?.querySelector(reactSelect.singleValue())?.textContent?.trim() || "";
      const endYearLabel = form.querySelector(snapshotFromRulesContract.labelByIdPrefix("end-date-year"));
      const endYearInput = endYearLabel ? form.querySelector(`#${endYearLabel.getAttribute("for")}`) : null;
      const endYear = endYearInput?.value || "";
      if (endMonthLabel || endYearLabel) formSnapshot["End Date"] = `${endMonth}/${endYear}`;
      const currentRoleCheckbox = form.querySelector(snapshotFromRulesContract.currentRoleCheckboxV2());
      if (currentRoleCheckbox) {
        const currentRoleLabel = cleanLabelText(form.querySelector(`label[for="${currentRoleCheckbox.id}"]`)?.textContent) || "Current Role";
        formSnapshot[currentRoleLabel] = currentRoleCheckbox.checked;
      }
      if (Object.keys(formSnapshot).length > 0) employmentSnapshots.push(formSnapshot);
    });
  }
  return employmentSnapshots;
}
export function getEduAndEmploymentSnapshot(options = {}) {
  const educationSnapshot = getEduSnapshot(options);
  const employmentSnapshot = getEmploymentSnapshot();
  const snapshot: Record<string, any> = {};
  return (educationSnapshot && educationSnapshot.length > 0 && (snapshot.education = educationSnapshot), employmentSnapshot && employmentSnapshot.length > 0 && (snapshot.employment = employmentSnapshot), Object.keys(snapshot).length === 0) ? null : snapshot;
}
