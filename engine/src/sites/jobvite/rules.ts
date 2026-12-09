import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { WORK_HISTORY_TITLE, PREVIOUS_EMPLOYMENT_TITLE_REGEX, EMPLOYER_LABEL_PREFIXES, SECTION_TITLE_SELECTORS, UNSUPPORTED_REFERENCE_TITLES, LABEL_XPATH, REQUIRED_XPATH } from "../../constants/sites/jobvite";
const getFieldLabels = () => {
  const labels = getOrderedNodes(LABEL_XPATH);
  return labels;
};
const normalizeText = text => text?.replaceAll("*", "").replace(/\s+/g, " ").trim().toLowerCase() || "";
export const getJobvitePrescreenSectionTitle = section => {
  for (const selector of SECTION_TITLE_SELECTORS) {
    const title = section.querySelector(selector)?.textContent;
    if (title) return title;
  }
  return "";
};
export const isInsideUnsupportedJobviteReferenceSection = element => {
  const section = element.closest(".jv-prescreen-section");
  return UNSUPPORTED_REFERENCE_TITLES.has(normalizeText(section ? getJobvitePrescreenSectionTitle(section) : ""));
};
const isHorizontalLine = element => element.classList.contains("jv-prescreen-element-horizontalline");
const isEmployerHeading = element => element.classList.contains("jv-prescreen-element-rightcolumntext") && /\bemployer\b/.test(normalizeText(element.textContent));
const hasEmployerField = elements => elements.some(element => EMPLOYER_LABEL_PREFIXES.some(prefix => normalizeText(element.textContent).startsWith(prefix)));
export const groupWorkHistoryElements = elements => {
  const headingIndexes = elements.flatMap((element, index) => isEmployerHeading(element) ? [index] : []);
  if (headingIndexes.length > 0) {
    const groupSize = headingIndexes.length > 1 ? headingIndexes[1] - headingIndexes[0] : undefined;
    return headingIndexes.map((startIndex, position) => {
      const nextStartIndex = headingIndexes[position + 1];
      const endIndex = nextStartIndex ?? (groupSize ? startIndex + groupSize : elements.length);
      return elements.slice(startIndex, endIndex);
    }).filter(hasEmployerField);
  }
  const groups = [];
  let currentGroup = [];
  const flushGroup = () => {
    if (hasEmployerField(currentGroup)) groups.push(currentGroup);
    currentGroup = [];
  };
  for (const element of elements) {
    if (isHorizontalLine(element)) {
      flushGroup();
      continue;
    }
    currentGroup.push(element);
  }
  flushGroup();
  return groups;
};
export const groupJobviteEmploymentSections = sections => sections.flatMap(({
  title,
  elements
}) => {
  const normalizedTitle = normalizeText(title);
  return normalizedTitle === WORK_HISTORY_TITLE ? groupWorkHistoryElements(elements) : (PREVIOUS_EMPLOYMENT_TITLE_REGEX.test(normalizedTitle) || normalizedTitle === "employment") && hasEmployerField(elements) ? [elements] : [];
});
const getEmploymentElementGroups = () => {
  const sections = Array.from(document.querySelectorAll(".jv-prescreen-section")).map(section => ({
    title: getJobvitePrescreenSectionTitle(section),
    elements: Array.from(section.children).filter(child => child.classList.contains("jv-prescreen-element"))
  }));
  const employmentGroups = groupJobviteEmploymentSections(sections);
  if (sections.length > 0) console.info("[Jobvite][Employment] inspected prescreen sections", {
    sectionCount: sections.length,
    recognizedRowCount: employmentGroups.length
  });
  return employmentGroups;
};
const getFromToRules = element => {
  if (!element.classList.contains("jv-prescreen-element-fromto")) return [];
  const labelText = element.querySelector("p .ng-binding")?.textContent || "";
  const labels = labelText.split("/").map(label => label.trim()).filter(Boolean);
  const inputs = Array.from(element.querySelectorAll('input[type="text"]'));
  return inputs.slice(0, labels.length).map((input, index) => ({
    type: FIELD_TYPE.TEXT,
    label: labels[index],
    required: input.required,
    $input: input,
    $label: element
  }));
};
const getEmploymentRules = () => {
  const employmentGroups = getEmploymentElementGroups();
  const employmentRules = employmentGroups.flatMap(group => {
    const childRules = [];
    for (const element of group) {
      const fromToRules = getFromToRules(element);
      if (fromToRules.length > 0) {
        childRules.push(...fromToRules);
        continue;
      }
      const labels = Array.from(element.querySelectorAll("label.jv-form-field-label, legend.jv-form-field-legend"));
      for (const label of labels) {
        const rule = getRuleFromLabel(label);
        if (rule) childRules.push(rule);
      }
    }
    return childRules.length === 0 ? [] : [{
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: childRules.some(childRule => childRule.required),
      $input: group[0],
      $label: group[0],
      children: childRules,
      options: childRules.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        options: childRule.options || []
      }))
    }];
  });
  if (employmentRules.length > 0) console.info("[Jobvite][Employment] extracted structured Work History", {
    rowCount: employmentRules.length,
    childCounts: employmentRules.map(rule => rule.children?.length ?? 0)
  });
  return employmentRules;
};
const getRuleFromLabel = label => {
  const textRule = getTextRule(label);
  if (textRule) return textRule;
  const selectRule = getSelectRule(label);
  if (selectRule) return selectRule;
  const checkboxRule = getCheckboxRule(label);
  if (checkboxRule) return checkboxRule;
  const radioRule = getRadioRule(label);
  if (radioRule) return radioRule;
  const dateRule = getDateRule(label);
  return dateRule || null;
};
export const getRules = async () => {
  const labels = getFieldLabels();
  const employmentElements = new Set(getEmploymentElementGroups().flat());
  const rules = [];
  for (const label of labels) {
    if (isInsideUnsupportedJobviteReferenceSection(label)) continue;
    const prescreenElement = label.closest?.(".jv-prescreen-element");
    if (prescreenElement && employmentElements.has(prescreenElement)) continue;
    const rule = getRuleFromLabel(label);
    if (rule) rules.push(rule);
  }
  rules.push(...getEmploymentRules());
  return rules;
};
const getTextRule = label => {
  const labelText = getLabelText(label);
  const input = getFirstOrderedNode('./following-sibling::div[1]//input[@type="text" or @type="email" or @type="tel" or @type="number"] | ./following-sibling::div[1]//textarea', label);
  return input ? {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired(label),
    $input: input,
    $label: label
  } : null;
};
const getRadioRule = label => {
  const labelText = getLabelText(label);
  const radios = getOrderedNodes('./following-sibling::label//input[@type="radio"]', label);
  if (radios.length > 0) {
    const options = radios.map(node => {
      const radio = node;
      const optionLabel = radio.closest("label") || radio.nextElementSibling;
      return optionLabel?.textContent?.trim() || "";
    });
    return {
      type: FIELD_TYPE.RADIO,
      label: labelText,
      required: isRequired(label),
      $label: label,
      options,
      $radioParent: label,
      $input: radios
    };
  }
  return null;
};
const getSelectRule = label => {
  const labelText = getLabelText(label);
  const selectNode = getFirstOrderedNode("./following-sibling::div//select | ../following-sibling::select", label);
  if (selectNode) {
    const select = selectNode;
    const options = getSelectOptions(select);
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired(label),
      $input: select,
      options,
      $label: label
    };
  }
  return null;
};
const getCheckboxRule = label => {
  const labelText = getLabelText(label);
  const checkboxes = getOrderedNodes('./following-sibling::label//input[@type="checkbox"]', label);
  if (checkboxes.length > 0) {
    const options = checkboxes.map(node => {
      const checkbox = node;
      const optionLabel = checkbox.closest("label") || checkbox.nextElementSibling;
      return optionLabel?.textContent?.trim() || "";
    });
    return {
      type: FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: isRequired(label),
      $label: label,
      options,
      $checkboxs: checkboxes
    };
  }
  return null;
};
const getDateRule = label => {
  const labelText = getLabelText(label);
  const input = getFirstOrderedNode('./following-sibling::div[1]//input[@type="date"]', label);
  return input ? {
    type: FIELD_TYPE.DATE,
    label: labelText,
    required: isRequired(label),
    $input: input,
    $label: label
  } : null;
};
const getLabelText = label => label?.textContent?.replaceAll("*", "").trim() || "";
const isRequired = label => {
  const requiredMark = getFirstOrderedNode(REQUIRED_XPATH, label);
  return !!requiredMark;
};
const getSelectOptions = select => Array.from(select.options).map(option => option.text.trim());
export const getFormSnapshot = async () => {
  const labels = getFieldLabels();
  const snapshot = {};
  for (const node of labels) {
    const label = node;
    if (isInsideUnsupportedJobviteReferenceSection(label)) continue;
    const labelText = getLabelText(label);
    if (!labelText) continue;
    const textInput = getFirstOrderedNode('./following-sibling::div[1]//input[@type="text" or @type="email" or @type="tel" or @type="number"] | ./following-sibling::div[1]//textarea', label) as HTMLInputElement | HTMLTextAreaElement;
    if (textInput) {
      snapshot[labelText] = textInput.value || "";
      continue;
    }
    const select = getFirstOrderedNode("./following-sibling::div//select | ../following-sibling::select", label) as HTMLSelectElement;
    if (select) {
      const selectedOption = select.options[select.selectedIndex];
      snapshot[labelText] = selectedOption?.text?.trim() || "";
      continue;
    }
    const radios = getOrderedNodes('./following-sibling::label//input[@type="radio"]', label);
    if (radios.length > 0) {
      const checkedRadio = radios.find(radio => radio.checked);
      if (checkedRadio) {
        const optionLabel = checkedRadio.closest("label") || checkedRadio.nextElementSibling;
        snapshot[labelText] = optionLabel?.textContent?.trim() || "";
      } else snapshot[labelText] = "";
      continue;
    }
    const checkboxes = getOrderedNodes('./following-sibling::label//input[@type="checkbox"]', label);
    if (checkboxes.length > 0) {
      const checkedLabels = checkboxes.filter(checkbox => checkbox.checked).map(checkbox => {
        const optionLabel = checkbox.closest("label") || checkbox.nextElementSibling;
        return optionLabel?.textContent?.trim() || "";
      });
      snapshot[labelText] = checkedLabels.join(", ");
      continue;
    }
    const dateInput = getFirstOrderedNode('./following-sibling::div[1]//input[@type="date"]', label) as HTMLInputElement;
    if (dateInput) {
      snapshot[labelText] = dateInput.value || "";
      continue;
    }
  }
  return Object.keys(snapshot).length > 0 ? snapshot : null;
};
