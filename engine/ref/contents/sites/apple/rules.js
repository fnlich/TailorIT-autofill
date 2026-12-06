var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getDisabilityModalRules", () => getDisabilityModalRules),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay");
async function getRules(isRetry = false) {
  let rules = [], eduRules = await getEduRules();
  rules.push(...eduRules);
  let expRules = await getExpRules();
  rules.push(...expRules);
  let formContainer = document.getElementById("apply-profileInformation-form");
  return (formContainer || (formContainer = document.querySelector("main") || document.body),
    formContainer && rules.push(...collectFieldRules(formContainer)),
    0 !== rules.length || isRetry)
    ? rules
    : (await (0, _delay.delay)(1500), await getRules(true))
}
async function getDisabilityModalRules() {
  let disabilityModal = document.getElementById("selfdisclosure-disabilitymodal-modal");
  if (!disabilityModal) return [];
  let rules = [],
    disabilityForm = disabilityModal.querySelector("#disabilityform");
  if (!disabilityForm) return rules;
  let nameInput = disabilityForm.querySelector('input[name="disabilityAckName"]:not([disabled])');
  if (nameInput) {
    let nameLabel = disabilityForm.querySelector('label[for="disabilityAckName"]');
    rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: "Name",
      required: true,
      $input: nameInput,
      $label: nameLabel || nameInput
    })
  }
  let optionsContainer = disabilityForm.querySelector("#disability_options");
  if (optionsContainer) {
    let radios = Array.from(optionsContainer.querySelectorAll('input[type="radio"][name="disabilityStatusCd"]')),
      optionLabels = radios.map(radio => {
          let radioLabel = optionsContainer.querySelector(`label[for="${radio.id}"]`);
          return radioLabel?.textContent?.trim() || ""
        })
        .filter(Boolean);
    radios.length > 0
      && rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: "Disability Status",
        required: true,
        $checkboxs: radios,
        $label: optionsContainer,
        options: optionLabels
      })
  }
  return rules
}
function collectFieldRules(container, processedElements = new Set) {
  let rules = [],
    educationSection = document.getElementById("parsedmodal-review-education-title"),
    employmentSection = document.getElementById("parsedmodal-review-employments-title"),
    isInOtherSection = element => !!(educationSection
        && educationSection.contains(element)
        && !educationSection.contains(container)
        && educationSection !== container
      || employmentSection
        && employmentSection.contains(element)
        && !employmentSection.contains(container)
        && employmentSection !== container),
    selects = container.querySelectorAll("select");
  selects.forEach(select => {
    if (processedElements.has(select) || isInOtherSection(select)) return;
    let selectLabel = getFieldLabel(select);
    selectLabel
      && (rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: selectLabel,
        $input: select,
        $label: select.parentElement,
        required: isFieldRequired(select),
        options: Array
          .from(select.options)
          .map(option => option.text)
          .filter(optionText => optionText
            && !optionText.includes("Month")
            && !optionText.includes("Year")
            && !optionText.includes("Country/Region"))
      }),
        processedElements.add(select))
  });
  let dropdowns = container.querySelectorAll(".form-dropdown");
  dropdowns.forEach(dropdown => {
    if (processedElements.has(dropdown) || isInOtherSection(dropdown) || dropdown.querySelector("select")) return;
    let dropdownLabel = dropdown.querySelector(".form-dropdown-label");
    if (!dropdownLabel) return;
    let optionInputs = dropdown.querySelectorAll("ul li input");
    0 !== optionInputs.length
      && (rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: cleanLabelText(dropdownLabel.textContent || ""),
        $input: dropdown,
        $label: dropdownLabel,
        required: isFieldRequired(dropdown),
        options: Array.from(optionInputs).map(optionInput => optionInput.value)
      }),
        processedElements.add(dropdown))
  });
  let textInputs = container.querySelectorAll('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea');
  textInputs.forEach(input => {
    if (processedElements.has(input) || isInOtherSection(input)) return;
    let inputLabel = getFieldLabel(input);
    if ("apply-skills-typeahead-suggestion-textbox" === input.id && (inputLabel = "Skills"),
      !inputLabel) return;
    let isListbox = "listbox" === input.getAttribute("aria-haspopup");
    rules.push({
      type: isListbox ? _enums.FIELD_TYPE.LISTBOX : _enums.FIELD_TYPE.TEXT,
      label: inputLabel,
      $input: input,
      $label: input.parentElement,
      required: isFieldRequired(input)
    }),
      processedElements.add(input)
  });
  let fieldsets = container.querySelectorAll("fieldset");
  return fieldsets.forEach(fieldset => {
    if (isInOtherSection(fieldset)) return;
    let radios = fieldset.querySelectorAll('input[type="radio"]');
    if (0 === radios.length) return;
    let legend = fieldset.querySelector("legend"),
      legendText = legend ? legend.textContent?.trim() : "";
    legendText
      && (rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: legendText,
        $checkboxs: Array.from(radios),
        $label: legend,
        required: isFieldRequired(radios[0]),
        options: Array
          .from(radios)
          .map(radio => {
            let radioId = radio.id,
              radioLabel = fieldset.querySelector(`label[for="${radioId}"]`);
            return radioLabel && radioLabel.textContent?.trim() || ""
          })
          .filter(Boolean)
      }),
        radios.forEach(radioInput => processedElements.add(radioInput)))
  }),
    rules
}
function getFieldLabel(element) {
  let labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    let labelledByElement = document.getElementById(labelledBy);
    if (labelledByElement) return cleanLabelText(labelledByElement.textContent || "")
  }
  if (element.parentElement?.classList.contains("form-textbox")
    || element.parentElement?.classList.contains("form-dropdown")) {
    let wrapperLabel = element.parentElement.querySelector(".form-textbox-label, .form-dropdown-label");
    if (wrapperLabel) return cleanLabelText(wrapperLabel.textContent || "")
  }
  let typeaheadContainer = element.closest(".typeahead-container");
  if (typeaheadContainer) {
    let typeaheadLabel = typeaheadContainer.querySelector(".form-textbox-label");
    if (typeaheadLabel) return cleanLabelText(typeaheadLabel.textContent || "")
  }
  let placeholder = element.getAttribute("placeholder");
  if (placeholder) return cleanLabelText(placeholder);
  if (element.id) {
    let escapedId = escapeAttributeValue(element.id),
      forLabel = document.querySelector(`label[for="${escapedId}"]`);
    if (forLabel) return cleanLabelText(forLabel.textContent || "")
  }
  return ""
}
function escapeAttributeValue(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}
function cleanLabelText(text) {
  return text.replace(/\(optional\)/gi, "").replace(/\*/g, "").trim()
}
function isFieldRequired(element) {
  return !!element.hasAttribute("required") || "true" === element.getAttribute("aria-required")
}
async function getEduRules() {
  let rules = [],
    educationSection = document.getElementById("parsedmodal-review-education-title");
  if (!educationSection) return rules;
  let eduForms = educationSection.querySelectorAll('[id^="parsedmodal-edu-form-"]');
  return eduForms.forEach(eduForm => {
    let children = collectFieldRules(eduForm);
    children.length > 0
      && rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "Education",
        required: true,
        children: children,
        options: children.map(child => ({ type: child.type, label: child.label, options: child.options }))
      })
  }),
    rules
}
async function getExpRules() {
  let rules = [],
    employmentSection = document.getElementById("parsedmodal-review-employments-title");
  if (!employmentSection) return rules;
  let employmentGroup = employmentSection.querySelector('[role="group"][aria-label="Edit Employment Summary"]');
  if (employmentGroup) {
    let fieldsets = employmentGroup.querySelectorAll("fieldset");
    fieldsets.forEach(fieldset => {
      let legend = fieldset.querySelector("legend");
      if (legend && legend.textContent?.includes("Edit Employment")) {
        let fieldRules = collectFieldRules(fieldset),
          children = mergeDateRules(fieldRules, fieldset);
        children.length > 0
          && rules.push({
            type: _enums.FIELD_TYPE.EMPLOYMENT,
            label: "Employment",
            required: true,
            children: children,
            options: children.map(child => ({ type: child.type, label: child.label, options: child.options }))
          })
      }
    })
  }
  return rules
}
function mergeDateRules(rules, container) {
  let mergedRules = [],
    consumedIndexes = new Set,
    indexedRules = rules.map((rule, index) => ({ rule: rule, index: index, element: rule.$input })),
    getEntriesInFieldset = legendText => {
      let fieldsets = Array.from(container.querySelectorAll("fieldset")),
        matchedFieldset = fieldsets.find(fieldset => fieldset.querySelector("legend")?.textContent?.trim() === legendText);
      return matchedFieldset ? indexedRules.filter(entry => matchedFieldset.contains(entry.element)) : []
    },
    startDateEntries = getEntriesInFieldset("Start Date"),
    endDateEntries = getEntriesInFieldset("End Date");
  if (startDateEntries.length >= 2) {
    let startMonth = startDateEntries.find(entry => "Month" === entry.rule.label),
      startYear = startDateEntries.find(entry => "Year" === entry.rule.label);
    startMonth
      && startYear
      && (mergedRules.push({
        type: _enums.FIELD_TYPE.DATE,
        label: "Start Date",
        required: startMonth.rule.required,
        $input: startMonth.element,
        description: "MM/YYYY"
      }),
        consumedIndexes.add(startMonth.index),
        consumedIndexes.add(startYear.index))
  }
  if (endDateEntries.length >= 2) {
    let endMonth = endDateEntries.find(entry => "Month" === entry.rule.label),
      endYear = endDateEntries.find(entry => "Year" === entry.rule.label);
    endMonth
      && endYear
      && (mergedRules.push({
        type: _enums.FIELD_TYPE.DATE,
        label: "End Date",
        required: endMonth.rule.required,
        $input: endMonth.element,
        description: "MM/YYYY"
      }),
        consumedIndexes.add(endMonth.index),
        consumedIndexes.add(endYear.index))
  }
  return rules.forEach((rule, index) => {
    consumedIndexes.has(index) || mergedRules.push(rule)
  }),
    mergedRules
}
function getSubmitButtonText() {
  let continueButton = document.getElementById("apply-step-continue-button");
  return continueButton && continueButton.textContent?.trim() || ""
}
function normalizeSnapshotLabel(text) {
  return cleanLabelText(text).replace(/:\s*$/, "")
}
function getApplicationRegion() {
  return document.querySelector("main")
}
function getChoiceLabel(input) {
  let labelledBy = input.getAttribute("aria-labelledby");
  if (labelledBy) {
    let labelledByElement = document.getElementById(labelledBy),
      labelledByText = cleanLabelText(labelledByElement?.textContent || "");
    if (labelledByText) return labelledByText
  }
  if (input.id) {
    let escapedId = escapeAttributeValue(input.id),
      forLabel = document.querySelector(`label[for="${escapedId}"]`),
      forLabelText = cleanLabelText(forLabel?.textContent || "");
    if (forLabelText) return forLabelText
  }
  let ariaLabel = cleanLabelText(input.getAttribute("aria-label") || "");
  return ariaLabel || input.value || ""
}
function getChoiceGroup(input) {
  let fieldset = input.closest("fieldset");
  return fieldset || input.closest('[role="group"]')
}
function getGroupLabel(group) {
  let legend = group.querySelector("legend"),
    legendText = normalizeSnapshotLabel(legend?.textContent || "");
  if (legendText) return legendText;
  let labelledBy = group.getAttribute("aria-labelledby");
  if (labelledBy) {
    let labelledByElement = document.getElementById(labelledBy),
      labelledByText = normalizeSnapshotLabel(labelledByElement?.textContent || "");
    if (labelledByText) return labelledByText
  }
  return normalizeSnapshotLabel(group.getAttribute("aria-label") || "")
}
function collectDropdownSnapshot(snapshot, container) {
  let dropdowns = container.querySelectorAll(".form-dropdown");
  dropdowns.forEach(dropdown => {
    let dropdownLabel = dropdown.querySelector(".form-dropdown-label"),
      dropdownTitle = dropdown.querySelector(".form-dropdown-title"),
      label = normalizeSnapshotLabel(dropdownLabel?.textContent || ""),
      selectedText = cleanLabelText(dropdownTitle?.textContent || "");
    label && dropdownTitle && (snapshot[label] = selectedText)
  })
}
function collectDisabilitySnapshot(snapshot, container) {
  let headings = Array.from(container.querySelectorAll("h1, h2, h3, h4")),
    disabilityHeading = headings.find(heading => "Disability Status" === normalizeSnapshotLabel(heading.textContent || ""));
  if (!disabilityHeading?.parentElement) return;
  let paragraphs = Array.from(disabilityHeading.parentElement.querySelectorAll("p")),
    statusParagraph = paragraphs.find(paragraph => {
      let paragraphText = cleanLabelText(paragraph.textContent || "");
      return !!paragraphText && !paragraphText.toLowerCase().startsWith("completed:")
    }),
    statusText = cleanLabelText(statusParagraph?.textContent || "");
  statusText && (snapshot["Disability Status"] = statusText)
}
function getFormSnapshot() {
  let snapshot = {}, applicationRegion = getApplicationRegion();
  if (!applicationRegion) return console.warn("[Apple][Snapshot] skipped: application region is missing"),
    snapshot;
  collectDropdownSnapshot(snapshot, applicationRegion),
    collectDisabilitySnapshot(snapshot, applicationRegion);
  let seenGroups = new Set,
    controls = applicationRegion.querySelectorAll("input, select, textarea");
  return controls.forEach(control => {
    let input = control,
      skippedTypes = ["hidden", "submit", "file", "button", "reset", "password"];
    if (skippedTypes.includes(input.type)) return;
    let dropdown = input.closest(".form-dropdown");
    if (dropdown && dropdown.querySelector(".form-dropdown-title")) return;
    if ("checkbox" === input.type || "radio" === input.type) {
      let choiceInput = input,
        choiceGroup = getChoiceGroup(choiceInput);
      if (choiceGroup) {
        if (seenGroups.has(choiceGroup)) return;
        seenGroups.add(choiceGroup);
        let groupLabel = getGroupLabel(choiceGroup);
        if (!groupLabel) return;
        let groupInputs = Array.from(choiceGroup.querySelectorAll('input[type="radio"], input[type="checkbox"]')),
          checkedLabels = groupInputs.filter(groupInput => groupInput.checked).map(getChoiceLabel).filter(Boolean);
        snapshot[groupLabel] = checkedLabels.join(", ");
        return
      }
      if (!choiceInput.checked) return;
      let choiceLabel = getFieldLabel(choiceInput);
      if (!choiceLabel) return;
      snapshot[normalizeSnapshotLabel(choiceLabel)] = getChoiceLabel(choiceInput);
      return
    }
    let label = normalizeSnapshotLabel(getFieldLabel(input));
    label && (snapshot[label] = input.value || "")
  }),
    snapshot
}
