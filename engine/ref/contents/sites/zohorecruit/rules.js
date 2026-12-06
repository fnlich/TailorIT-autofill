var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(
    exports,
    "appendZohoPhoneRulesForTests",
    () => appendZohoPhoneRulesForTests
  ),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(
    exports,
    "getAdditionalFormSnapshotData",
    () => getAdditionalFormSnapshotData
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
function getDropdownOptions(dropdown, zcqaKey) {
  let dropButton = dropdown.querySelector("lyte-drop-button");
  dropButton
    && (dropButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      dropButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      dropButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
  let options = [],
    dropItems = document.querySelectorAll(`lyte-drop-item[data-zcqa*="${zcqaKey}"]`);
  return dropItems.forEach(dropItem => {
    let optionText = dropItem.textContent?.trim();
    optionText && "-None-" !== optionText && options.push(optionText)
  }),
    options
}
function findVisibleTextInput(dropdown) {
  let textInputs = Array.from(dropdown.querySelectorAll("input[type='text']")),
    visibleInput = textInputs.find(input => {
        let hiddenContainer = input.closest("lyte-yield[style*='display: none'], .lyteDropdownHidden, .lyteSearchInput");
        if (hiddenContainer) return false;
        let computedStyle = window.getComputedStyle(input);
        return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
      })
      || null;
  return visibleInput || textInputs[textInputs.length - 1] || null
}
function getPrimaryElement(rule) {
  return rule?.$input instanceof HTMLElement
    ? rule.$input
    : Array.isArray(rule?.$input) && rule.$input[0] instanceof HTMLElement
      ? rule.$input[0]
      : Array.isArray(rule?.$checkboxs) && rule.$checkboxs[0] instanceof HTMLElement ? rule.$checkboxs[0] : null
}
function normalizeLabelText(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}
function getZohoSemanticType(rule) {
  let labelText = normalizeLabelText(`${rule?.label || ""} ${rule?.name || ""}`);
  return rule?.isPhone || labelText.includes("mobile") || labelText.includes("phone")
    ? "contact.mobile"
    : labelText.includes("email")
      ? "contact.email"
      : labelText.includes("zip/postal code")
        || labelText.includes("zip code")
        || labelText.includes("postal code")
        || labelText.includes("zip_code")
        || /\bzip\b/.test(labelText)
        ? "address.zip"
        : labelText.includes("state/province")
          || labelText.includes("state")
          || labelText.includes("province")
          || labelText.includes("etat")
          ? "address.state"
          : labelText.includes("city") || labelText.includes("ville")
            ? "address.city"
            : labelText.includes("country") || labelText.includes("pays")
              ? "address.country"
              : labelText.includes("street") ? "address.street" : ""
}
function enrichZohoRule(rule) {
  let primaryElement = getPrimaryElement(rule),
    fieldRow = primaryElement?.closest(".crc-form-row, .crc-form-tabularrow") || null,
    clusterRoot = fieldRow?.closest(".wbf-doublewrapper, .wdb-doublewrapper")
      || fieldRow?.closest(".crc-form-sec")
      || fieldRow
      || primaryElement;
  return {
    ...rule,
    $fieldRow: fieldRow,
    __zohoClusterRoot: clusterRoot,
    __zohoSemanticType: getZohoSemanticType(rule)
  }
}
async function getRules() {
  let rules = [],
    formRows = document.querySelectorAll(".crc-form-row");
  for (let formRow of formRows) {
    let tabularComponent = formRow.querySelector("rec-tabular-component"),
      addRowButton = formRow.querySelector("button.tabular-group-add");
    if (tabularComponent && addRowButton) {
      formRow.getAttribute("aria-label") || formRow.querySelector(".cw-section-title")?.textContent?.trim();
      let sectionType = "additional_info",
        rowClassName = formRow.className.toLowerCase();
      if (rowClassName.includes("education")) {
        sectionType = "education";
        let educationRules = await getTabularRules(formRow, "Education");
        educationRules && rules.push(...educationRules)
      } else if (rowClassName.includes("experience")) {
        sectionType = "workExperience";
        let experienceRules = await getTabularRules(formRow, "Experience");
        experienceRules && rules.push(...experienceRules)
      }
      continue
    }
    if (formRow.querySelector(".wbf-doublewrapper")
      || formRow.querySelector(".wdb-doublewrapper")
      || formRow.classList.contains("crc-form-sec"))
      continue;
    let labelElement = formRow.querySelector("label.crm-from-label");
    if (!labelElement) continue;
    let labelText = labelElement.textContent?.replace("*", "").trim() || "",
      isRequired = !!formRow.querySelector(".crc-form-mandatory");
    if (formRow.querySelector("rec-captcha-component") || /captcha/i.test(labelText)) continue;
    let fieldComponent = formRow.querySelector(`crux-phone-component, crux-email-component, crux-text-component, 
       crux-number-component, crux-website-component, crux-picklist-component,
       crux-text-area-component, crux-radio-component, crux-inline-radio-component,
       rec-multi-radio-component, rec-multi-checkbox-component, rec-skills-component`),
      fieldLabel = fieldComponent?.getAttribute("cx-prop-label") || labelText,
      fieldName = fieldComponent?.getAttribute("cx-prop-zcqa") || "",
      radioInputs = Array.from(formRow.querySelectorAll("input[type='radio']"));
    if (radioInputs.length > 0) {
      let radioButtons = Array.from(formRow.querySelectorAll("lyte-radiobutton"));
      radioButtons.length > 0
        && radioButtons.forEach(radioButton => {
          let radioInput = radioButton.querySelector("input"),
            radioLabel = radioButton.getAttribute("lt-prop-label");
          radioInput && radioLabel && radioInput.setAttribute("data-label", radioLabel)
        }),
        rules.push({
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: fieldLabel,
          name: fieldName,
          $input: fieldComponent,
          $checkboxs: radioInputs,
          $label: labelElement,
          required: isRequired,
          options: radioButtons.length > 0
            ? radioButtons.map(radioOption => radioOption.getAttribute("lt-prop-label")).filter(Boolean)
            : undefined
        });
      continue
    }
    let checkboxInputs = Array.from(formRow.querySelectorAll("input[type='checkbox']"));
    if (checkboxInputs.length > 0) {
      let checkboxComponents = Array.from(formRow.querySelectorAll("lyte-checkbox"));
      checkboxComponents.length > 0
        && checkboxComponents.forEach(checkboxComponent => {
          let checkboxInput = checkboxComponent.querySelector("input"),
            checkboxLabel = checkboxComponent.getAttribute("lt-prop-label");
          checkboxInput && checkboxLabel && checkboxInput.setAttribute("data-label", checkboxLabel)
        }),
        rules.push({
          type: _enums.FIELD_TYPE.MULTI_SELECT,
          label: fieldLabel,
          name: fieldName,
          $input: fieldComponent,
          $checkboxs: checkboxInputs,
          $label: labelElement,
          required: isRequired,
          options: checkboxComponents.length > 0
            ? checkboxComponents.map(checkboxOption => checkboxOption.getAttribute("lt-prop-label")).filter(Boolean)
            : undefined
        });
      continue
    }
    if (formRow.querySelector(".cnl-firstname-row")) {
      let nameComponents = formRow.querySelectorAll("crux-picklist-component, crux-text-component");
      nameComponents.forEach((nameComponent, _index) => {
        let componentLabel = nameComponent.getAttribute("cx-prop-label") || labelText,
          componentName = nameComponent.getAttribute("cx-prop-zcqa") || "";
        if ("CRUX-PICKLIST-COMPONENT" === nameComponent.tagName) {
          let pickListDropdown = nameComponent.querySelector("lyte-dropdown");
          if (pickListDropdown) {
            let pickListOptions = getDropdownOptions(pickListDropdown, componentLabel);
            rules.push({
              type: _enums.FIELD_TYPE.SELECT,
              label: componentLabel,
              name: componentName,
              $input: pickListDropdown,
              $label: labelElement,
              required: false,
              options: pickListOptions
            })
          }
        } else if ("CRUX-TEXT-COMPONENT" === nameComponent.tagName) {
          let nameInput = nameComponent.querySelector("lyte-input input");
          nameInput
            && rules.push({
              type: _enums.FIELD_TYPE.TEXT,
              label: componentLabel,
              name: componentName,
              $input: nameInput,
              $label: labelElement,
              required: isRequired
            })
        }
      });
      continue
    }
    let dropdown = formRow.querySelector("lyte-dropdown");
    if (dropdown) {
      let phoneComponent = formRow.querySelector("crux-phone-component");
      if (phoneComponent) {
        let phoneInput = formRow.querySelector(".cxElementValue > lyte-input input")
          || formRow.querySelector("lyte-input:not([is-search]) input");
        appendPhoneRules(rules, dropdown, phoneInput, labelElement, fieldLabel, fieldName, isRequired)
      } else {
        let visibleTextInput = findVisibleTextInput(dropdown);
        if (visibleTextInput) {
          rules.push({
            type: _enums.FIELD_TYPE.TEXT,
            label: fieldLabel,
            name: fieldName,
            $input: visibleTextInput,
            $label: labelElement,
            required: isRequired
          });
          continue
        }
        let dropButton = dropdown.querySelector("lyte-drop-button");
        dropButton
          && (dropButton.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
            dropButton.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
            dropButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
        let dropdownOptions = getDropdownOptions(dropdown, fieldLabel);
        rules.push({
          type: _enums.FIELD_TYPE.SELECT,
          label: fieldLabel,
          name: fieldName,
          $input: dropdown,
          $label: labelElement,
          required: isRequired,
          options: dropdownOptions.length > 0 ? dropdownOptions : undefined
        })
      }
      continue
    }
    let textarea = formRow.querySelector("textarea");
    if (textarea) {
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: fieldLabel,
        name: fieldName,
        $input: textarea,
        $label: labelElement,
        required: isRequired
      });
      continue
    }
    let skillInput = formRow.querySelector("rec-skills-component input.skillset-input, skills-tag #addSkills");
    if (skillInput) {
      rules.push({
        label: fieldLabel || "Skill Set",
        type: "SKILL_SET",
        $input: skillInput,
        required: isRequired || !!formRow.querySelector(".crm-star"),
        name: skillInput.getAttribute("name") || ""
      });
      continue
    }
    let textInput = formRow.querySelector("lyte-input input");
    if (textInput) {
      let placeholder = textInput.getAttribute("placeholder");
      "MM/DD/YYYY" === placeholder
        ? rules.push({
          type: _enums.FIELD_TYPE.DATE,
          label: fieldLabel,
          name: fieldName,
          $input: textInput,
          $label: labelElement,
          required: isRequired
        })
        : rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: fieldLabel,
          name: fieldName,
          $input: textInput,
          $label: labelElement,
          required: isRequired
        });
      continue
    }
  }
  return rules.filter(rule => rule.$input || rule.type === _enums.FIELD_TYPE.SELECT)
    .map(filteredRule => enrichZohoRule(filteredRule))
}
function appendPhoneRules(rules, countryDropdown, phoneInput, labelElement, label, name, isRequired) {
  rules.push({
    type: _enums.FIELD_TYPE.SELECT,
    label: "Phone Country Code",
    name: `${name || label}-phone-country-code`,
    $input: countryDropdown,
    $label: labelElement,
    required: isRequired,
    options: getDropdownOptions(countryDropdown, "Phone Country Code")
  }),
    phoneInput
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        name: name,
        $input: phoneInput,
        $countryCode: countryDropdown,
        $label: labelElement,
        isPhone: true,
        required: isRequired
      })
}
let appendZohoPhoneRulesForTests = appendPhoneRules;
async function getTabularRules(section, sectionName) {
  let groupRules = [],
    tabularRows = Array.from(section.querySelectorAll(".tabular-main-div"));
  if (0 === tabularRows.length) return null;
  for (let i = 0; i < tabularRows.length; i++) {
    let tabularRow = tabularRows[i],
      fieldRows = tabularRow.querySelectorAll(".crc-form-tabularrow"),
      childRules = [];
    fieldRows.forEach(fieldRow => {
      let labelElement = fieldRow.querySelector("label"),
        labelText = labelElement?.textContent?.replace(/\s+/g, " ").trim() || "";
      if (labelText.includes("Duration")) {
        let durationDropdowns = Array.from(fieldRow.querySelectorAll("lyte-dropdown")),
          datePartLabels = ["Start Month", "Start Year", "End Month", "End Year"];
        durationDropdowns.forEach((dropdown, partIndex) => {
          let partLabel = datePartLabels[partIndex] || `Date Part ${partIndex + 1}`;
          childRules.push({
            type: _enums.FIELD_TYPE.SELECT,
            label: partLabel,
            name: dropdown.id || `${labelText}_${partIndex}`,
            $input: dropdown,
            $label: labelElement,
            required: false
          })
        })
      } else if (labelText.includes("Currently")) {
        let currentlyCheckbox = fieldRow.querySelector('input[type="checkbox"]');
        currentlyCheckbox
          && childRules.push({
            type: _enums.FIELD_TYPE.CHECKBOX,
            label: labelText,
            name: currentlyCheckbox.getAttribute("name") || labelText,
            $input: currentlyCheckbox,
            $label: labelElement,
            required: false,
            options: ["Yes"]
          })
      } else {
        let fieldInput = fieldRow.querySelector("input, textarea, lyte-dropdown");
        labelText
          && fieldInput
          && childRules.push({
            type: "LYTE-DROPDOWN" === fieldInput.tagName ? _enums.FIELD_TYPE.SELECT : _enums.FIELD_TYPE.TEXT,
            label: labelText,
            name: fieldInput.getAttribute("name") || labelText,
            $input: fieldInput,
            $label: labelElement,
            required: false
          })
      }
    }),
      childRules.length > 0
        && groupRules.push({
          type: "Education" === sectionName ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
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
        })
  }
  return groupRules.length > 0 ? groupRules : null
}
async function getRulesByType(fieldType) {
  let rules = await getRules();
  return rules.filter(rule => rule.type === fieldType)
}
async function getEduRules() {
  return getRulesByType(_enums.FIELD_TYPE.EDUCATION)
}
async function getExpRules() {
  return getRulesByType(_enums.FIELD_TYPE.EMPLOYMENT)
}
function getGroupSnapshot(groupRule) {
  let snapshot = {};
  return groupRule.children?.forEach(childRule => {
    snapshot[childRule.label] = getElementValue(childRule.$input, childRule.type)
  }),
    snapshot
}
async function getAdditionalFormSnapshotData(rules) {
  let snapshotData = {};
  for (let rule of rules)
    (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT)
      && (snapshotData[rule.type] || (snapshotData[rule.type] = []),
        snapshotData[rule.type].push(getGroupSnapshot(rule)));
  return snapshotData
}
async function getFormSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules) {
    let label = rule.label;
    if (rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT) {
      if ("SKILL_SET" === rule.type) {
        let selectedSkills = Array.from(document.querySelectorAll(".skl-selected-skill li .skl-tag-name"))
          .map(skillTag => skillTag.textContent?.trim());
        snapshot[label] = selectedSkills;
        continue
      }
      if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
        let checkedRadio = rule.$checkboxs?.find(radio => radio.checked);
        snapshot[label] = checkedRadio ? checkedRadio.nextElementSibling?.textContent?.trim() || checkedRadio.value : "";
        continue
      }
      snapshot[label] = getElementValue(rule.$input, rule.type)
    }
  }
  return snapshot
}
function getElementValue(element, fieldType) {
  if (!element) return "";
  if ("LYTE-DROPDOWN" === element.tagName) {
    let selectedText = element.querySelector(".lyteMarginRight.lyteOption")?.textContent?.trim()
      || element.querySelector(".lyteDropButton span")?.textContent?.trim();
    return "-None-" === selectedText ? "" : selectedText
  }
  return fieldType === _enums.FIELD_TYPE.CHECKBOX
    ? element.checked
    : element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
      ? element.value
      : element.textContent?.trim() || ""
}
