import { FIELD_TYPE } from "../../constants/core-enums";
import { DATE_PART_LABELS } from "../../constants/sites/zohorecruit";
function getDropdownOptions(dropdown, zcqaKey) {
  const dropButton = dropdown.querySelector("lyte-drop-button");
  if (dropButton) {
    dropButton.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    dropButton.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    dropButton.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
  }
  const options = [];
  const dropItems = document.querySelectorAll(`lyte-drop-item[data-zcqa*="${zcqaKey}"]`);
  dropItems.forEach(dropItem => {
    const optionText = dropItem.textContent?.trim();
    if (optionText && optionText !== "-None-") options.push(optionText);
  });
  return options;
}
function findVisibleTextInput(dropdown) {
  const textInputs = Array.from(dropdown.querySelectorAll("input[type='text']"));
  const visibleInput = textInputs.find(input => {
    const hiddenContainer = input.closest("lyte-yield[style*='display: none'], .lyteDropdownHidden, .lyteSearchInput");
    if (hiddenContainer) return false;
    const computedStyle = window.getComputedStyle(input);
    return computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
  }) || null;
  return visibleInput || textInputs[textInputs.length - 1] || null;
}
function getPrimaryElement(rule) {
  return rule?.$input instanceof HTMLElement ? rule.$input : Array.isArray(rule?.$input) && rule.$input[0] instanceof HTMLElement ? rule.$input[0] : Array.isArray(rule?.$checkboxs) && rule.$checkboxs[0] instanceof HTMLElement ? rule.$checkboxs[0] : null;
}
function normalizeLabelText(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function getZohoSemanticType(rule) {
  const labelText = normalizeLabelText(`${rule?.label || ""} ${rule?.name || ""}`);
  return rule?.isPhone || labelText.includes("mobile") || labelText.includes("phone") ? "contact.mobile" : labelText.includes("email") ? "contact.email" : labelText.includes("zip/postal code") || labelText.includes("zip code") || labelText.includes("postal code") || labelText.includes("zip_code") || /\bzip\b/.test(labelText) ? "address.zip" : labelText.includes("state/province") || labelText.includes("state") || labelText.includes("province") || labelText.includes("etat") ? "address.state" : labelText.includes("city") || labelText.includes("ville") ? "address.city" : labelText.includes("country") || labelText.includes("pays") ? "address.country" : labelText.includes("street") ? "address.street" : "";
}
function enrichZohoRule(rule) {
  const primaryElement = getPrimaryElement(rule);
  const fieldRow = primaryElement?.closest(".crc-form-row, .crc-form-tabularrow") || null;
  const clusterRoot = fieldRow?.closest(".wbf-doublewrapper, .wdb-doublewrapper") || fieldRow?.closest(".crc-form-sec") || fieldRow || primaryElement;
  return {
    ...rule,
    $fieldRow: fieldRow,
    __zohoClusterRoot: clusterRoot,
    __zohoSemanticType: getZohoSemanticType(rule)
  };
}
export async function getRules() {
  const rules = [];
  const formRows = document.querySelectorAll(".crc-form-row");
  for (const formRow of formRows) {
    const tabularComponent = formRow.querySelector("rec-tabular-component");
    const addRowButton = formRow.querySelector("button.tabular-group-add");
    if (tabularComponent && addRowButton) {
      if (!formRow.getAttribute("aria-label")) formRow.querySelector(".cw-section-title")?.textContent?.trim();
      let sectionType = "additional_info";
      const rowClassName = formRow.className.toLowerCase();
      if (rowClassName.includes("education")) {
        sectionType = "education";
        const educationRules = await getTabularRules(formRow, "Education");
        if (educationRules) rules.push(...educationRules);
      } else if (rowClassName.includes("experience")) {
        sectionType = "workExperience";
        const experienceRules = await getTabularRules(formRow, "Experience");
        if (experienceRules) rules.push(...experienceRules);
      }
      continue;
    }
    if (formRow.querySelector(".wbf-doublewrapper") || formRow.querySelector(".wdb-doublewrapper") || formRow.classList.contains("crc-form-sec")) continue;
    const labelElement = formRow.querySelector("label.crm-from-label");
    if (!labelElement) continue;
    const labelText = labelElement.textContent?.replace("*", "").trim() || "";
    const isRequired = !!formRow.querySelector(".crc-form-mandatory");
    if (formRow.querySelector("rec-captcha-component") || /captcha/i.test(labelText)) continue;
    const fieldComponent = formRow.querySelector(`crux-phone-component, crux-email-component, crux-text-component, 
       crux-number-component, crux-website-component, crux-picklist-component,
       crux-text-area-component, crux-radio-component, crux-inline-radio-component,
       rec-multi-radio-component, rec-multi-checkbox-component, rec-skills-component`);
    const fieldLabel = fieldComponent?.getAttribute("cx-prop-label") || labelText;
    const fieldName = fieldComponent?.getAttribute("cx-prop-zcqa") || "";
    const radioInputs = Array.from(formRow.querySelectorAll("input[type='radio']"));
    if (radioInputs.length > 0) {
      const radioButtons = Array.from(formRow.querySelectorAll("lyte-radiobutton"));
      if (radioButtons.length > 0) radioButtons.forEach(radioButton => {
        const radioInput = radioButton.querySelector("input");
        const radioLabel = radioButton.getAttribute("lt-prop-label");
        if (radioInput && radioLabel) radioInput.setAttribute("data-label", radioLabel);
      });
      rules.push({
        type: FIELD_TYPE.RADIOGROUP,
        label: fieldLabel,
        name: fieldName,
        $input: fieldComponent,
        $checkboxs: radioInputs,
        $label: labelElement,
        required: isRequired,
        options: radioButtons.length > 0 ? radioButtons.map(radioOption => radioOption.getAttribute("lt-prop-label")).filter(Boolean) : undefined
      });
      continue;
    }
    const checkboxInputs = Array.from(formRow.querySelectorAll("input[type='checkbox']"));
    if (checkboxInputs.length > 0) {
      const checkboxComponents = Array.from(formRow.querySelectorAll("lyte-checkbox"));
      if (checkboxComponents.length > 0) checkboxComponents.forEach(checkboxComponent => {
        const checkboxInput = checkboxComponent.querySelector("input");
        const checkboxLabel = checkboxComponent.getAttribute("lt-prop-label");
        if (checkboxInput && checkboxLabel) checkboxInput.setAttribute("data-label", checkboxLabel);
      });
      rules.push({
        type: FIELD_TYPE.MULTI_SELECT,
        label: fieldLabel,
        name: fieldName,
        $input: fieldComponent,
        $checkboxs: checkboxInputs,
        $label: labelElement,
        required: isRequired,
        options: checkboxComponents.length > 0 ? checkboxComponents.map(checkboxOption => checkboxOption.getAttribute("lt-prop-label")).filter(Boolean) : undefined
      });
      continue;
    }
    if (formRow.querySelector(".cnl-firstname-row")) {
      const nameComponents = formRow.querySelectorAll("crux-picklist-component, crux-text-component");
      nameComponents.forEach((nameComponent, _index) => {
        const componentLabel = nameComponent.getAttribute("cx-prop-label") || labelText;
        const componentName = nameComponent.getAttribute("cx-prop-zcqa") || "";
        if (nameComponent.tagName === "CRUX-PICKLIST-COMPONENT") {
          const pickListDropdown = nameComponent.querySelector("lyte-dropdown");
          if (pickListDropdown) {
            const pickListOptions = getDropdownOptions(pickListDropdown, componentLabel);
            rules.push({
              type: FIELD_TYPE.SELECT,
              label: componentLabel,
              name: componentName,
              $input: pickListDropdown,
              $label: labelElement,
              required: false,
              options: pickListOptions
            });
          }
        } else if (nameComponent.tagName === "CRUX-TEXT-COMPONENT") {
          const nameInput = nameComponent.querySelector("lyte-input input");
          if (nameInput) rules.push({
            type: FIELD_TYPE.TEXT,
            label: componentLabel,
            name: componentName,
            $input: nameInput,
            $label: labelElement,
            required: isRequired
          });
        }
      });
      continue;
    }
    const dropdown = formRow.querySelector("lyte-dropdown");
    if (dropdown) {
      const phoneComponent = formRow.querySelector("crux-phone-component");
      if (phoneComponent) {
        const phoneInput = formRow.querySelector(".cxElementValue > lyte-input input") || formRow.querySelector("lyte-input:not([is-search]) input");
        appendPhoneRules(rules, dropdown, phoneInput, labelElement, fieldLabel, fieldName, isRequired);
      } else {
        const visibleTextInput = findVisibleTextInput(dropdown);
        if (visibleTextInput) {
          rules.push({
            type: FIELD_TYPE.TEXT,
            label: fieldLabel,
            name: fieldName,
            $input: visibleTextInput,
            $label: labelElement,
            required: isRequired
          });
          continue;
        }
        const dropButton = dropdown.querySelector("lyte-drop-button");
        if (dropButton) {
          dropButton.dispatchEvent(new MouseEvent("mousedown", {
            bubbles: true,
            cancelable: true
          }));
          dropButton.dispatchEvent(new MouseEvent("mouseup", {
            bubbles: true,
            cancelable: true
          }));
          dropButton.dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true
          }));
        }
        const dropdownOptions = getDropdownOptions(dropdown, fieldLabel);
        rules.push({
          type: FIELD_TYPE.SELECT,
          label: fieldLabel,
          name: fieldName,
          $input: dropdown,
          $label: labelElement,
          required: isRequired,
          options: dropdownOptions.length > 0 ? dropdownOptions : undefined
        });
      }
      continue;
    }
    const textarea = formRow.querySelector("textarea");
    if (textarea) {
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: fieldLabel,
        name: fieldName,
        $input: textarea,
        $label: labelElement,
        required: isRequired
      });
      continue;
    }
    const skillInput = formRow.querySelector("rec-skills-component input.skillset-input, skills-tag #addSkills");
    if (skillInput) {
      rules.push({
        label: fieldLabel || "Skill Set",
        type: "SKILL_SET",
        $input: skillInput,
        required: isRequired || !!formRow.querySelector(".crm-star"),
        name: skillInput.getAttribute("name") || ""
      });
      continue;
    }
    const textInput = formRow.querySelector("lyte-input input");
    if (textInput) {
      const placeholder = textInput.getAttribute("placeholder");
      if (placeholder === "MM/DD/YYYY") rules.push({
        type: FIELD_TYPE.DATE,
        label: fieldLabel,
        name: fieldName,
        $input: textInput,
        $label: labelElement,
        required: isRequired
      });else rules.push({
        type: FIELD_TYPE.TEXT,
        label: fieldLabel,
        name: fieldName,
        $input: textInput,
        $label: labelElement,
        required: isRequired
      });
      continue;
    }
  }
  return rules.filter(rule => rule.$input || rule.type === FIELD_TYPE.SELECT).map(filteredRule => enrichZohoRule(filteredRule));
}
function appendPhoneRules(rules, countryDropdown, phoneInput, labelElement, label, name, isRequired) {
  rules.push({
    type: FIELD_TYPE.SELECT,
    label: "Phone Country Code",
    name: `${name || label}-phone-country-code`,
    $input: countryDropdown,
    $label: labelElement,
    required: isRequired,
    options: getDropdownOptions(countryDropdown, "Phone Country Code")
  });
  if (phoneInput) rules.push({
    type: FIELD_TYPE.TEXT,
    label,
    name,
    $input: phoneInput,
    $countryCode: countryDropdown,
    $label: labelElement,
    isPhone: true,
    required: isRequired
  });
}
export const appendZohoPhoneRulesForTests = appendPhoneRules;
async function getTabularRules(section, sectionName) {
  const groupRules = [];
  const tabularRows = Array.from(section.querySelectorAll(".tabular-main-div"));
  if (tabularRows.length === 0) return null;
  for (let i = 0; i < tabularRows.length; i++) {
    const tabularRow = tabularRows[i];
    const fieldRows = tabularRow.querySelectorAll(".crc-form-tabularrow");
    const childRules = [];
    fieldRows.forEach(fieldRow => {
      const labelElement = fieldRow.querySelector("label");
      const labelText = labelElement?.textContent?.replace(/\s+/g, " ").trim() || "";
      if (labelText.includes("Duration")) {
        const durationDropdowns = Array.from(fieldRow.querySelectorAll("lyte-dropdown"));
        durationDropdowns.forEach((dropdown, partIndex) => {
          const partLabel = DATE_PART_LABELS[partIndex] || `Date Part ${partIndex + 1}`;
          childRules.push({
            type: FIELD_TYPE.SELECT,
            label: partLabel,
            name: dropdown.id || `${labelText}_${partIndex}`,
            $input: dropdown,
            $label: labelElement,
            required: false
          });
        });
      } else if (labelText.includes("Currently")) {
        const currentlyCheckbox = fieldRow.querySelector('input[type="checkbox"]');
        if (currentlyCheckbox) childRules.push({
          type: FIELD_TYPE.CHECKBOX,
          label: labelText,
          name: currentlyCheckbox.getAttribute("name") || labelText,
          $input: currentlyCheckbox,
          $label: labelElement,
          required: false,
          options: ["Yes"]
        });
      } else {
        const fieldInput = fieldRow.querySelector("input, textarea, lyte-dropdown");
        if (labelText && fieldInput) childRules.push({
          type: fieldInput.tagName === "LYTE-DROPDOWN" ? FIELD_TYPE.SELECT : FIELD_TYPE.TEXT,
          label: labelText,
          name: fieldInput.getAttribute("name") || labelText,
          $input: fieldInput,
          $label: labelElement,
          required: false
        });
      }
    });
    if (childRules.length > 0) groupRules.push({
      type: sectionName === "Education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT,
      label: sectionName.toLowerCase(),
      $input: tabularRow,
      $label: tabularRow,
      required: false,
      children: childRules,
      options: childRules.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        options: childRule.options || []
      }))
    });
  }
  return groupRules.length > 0 ? groupRules : null;
}
async function getRulesByType(fieldType) {
  const rules = await getRules();
  return rules.filter(rule => rule.type === fieldType);
}
export async function getEduRules() {
  return getRulesByType(FIELD_TYPE.EDUCATION);
}
export async function getExpRules() {
  return getRulesByType(FIELD_TYPE.EMPLOYMENT);
}
function getGroupSnapshot(groupRule) {
  const snapshot = {};
  groupRule.children?.forEach(childRule => {
    snapshot[childRule.label] = getElementValue(childRule.$input, childRule.type);
  });
  return snapshot;
}
export async function getAdditionalFormSnapshotData(rules) {
  const snapshotData = {};
  for (const rule of rules) if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
    if (!snapshotData[rule.type]) snapshotData[rule.type] = [];
    snapshotData[rule.type].push(getGroupSnapshot(rule));
  }
  return snapshotData;
}
export async function getFormSnapshot(rules) {
  const snapshot = {};
  for (const rule of rules) {
    const label = rule.label;
    if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) {
      if (rule.type === "SKILL_SET") {
        const selectedSkills = Array.from(document.querySelectorAll(".skl-selected-skill li .skl-tag-name")).map(skillTag => skillTag.textContent?.trim());
        snapshot[label] = selectedSkills;
        continue;
      }
      if (rule.type === FIELD_TYPE.RADIOGROUP) {
        const checkedRadio = rule.$checkboxs?.find(radio => radio.checked);
        snapshot[label] = checkedRadio ? checkedRadio.nextElementSibling?.textContent?.trim() || checkedRadio.value : "";
        continue;
      }
      snapshot[label] = getElementValue(rule.$input, rule.type);
    }
  }
  return snapshot;
}
function getElementValue(element, fieldType) {
  if (!element) return "";
  if (element.tagName === "LYTE-DROPDOWN") {
    const selectedText = element.querySelector(".lyteMarginRight.lyteOption")?.textContent?.trim() || element.querySelector(".lyteDropButton span")?.textContent?.trim();
    return selectedText === "-None-" ? "" : selectedText;
  }
  return fieldType === FIELD_TYPE.CHECKBOX ? element.checked : element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element.value : element.textContent?.trim() || "";
}
