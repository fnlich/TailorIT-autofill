var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "UBER_DATE_MONTH_DESCRIPTION",
    () => UBER_DATE_MONTH_DESCRIPTION
  ),
  parcelHelpers.export(exports, "UBER_DATE_YEAR_DESCRIPTION", () => UBER_DATE_YEAR_DESCRIPTION),
  parcelHelpers.export(
    exports,
    "UBER_PHONE_CODE_DESCRIPTION",
    () => UBER_PHONE_CODE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "findMainForm", () => findMainForm),
  parcelHelpers.export(exports, "buildUberSectionOptions", () => buildUberSectionOptions),
  parcelHelpers.export(exports, "getUberPhoneCodeOptionText", () => getUberPhoneCodeOptionText),
  parcelHelpers.export(exports, "buildUberPhoneRules", () => buildUberPhoneRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getEduAndEmploymentSnapshot",
    () => getEduAndEmploymentSnapshot
  ),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getEmploymentRules", () => getEmploymentRules),
  parcelHelpers.export(exports, "sortEducationFields", () => sortEducationFields),
  parcelHelpers.export(exports, "sortEmploymentFields", () => sortEmploymentFields),
  parcelHelpers.export(exports, "getFormSnapshotFromRules", () => getFormSnapshotFromRules),
  parcelHelpers.export(
    exports,
    "getFormSnapshotWithEducationAndEmployment",
    () => getFormSnapshotWithEducationAndEmployment
  );
var _enums = require("~core/enums"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout);
let UBER_DATE_MONTH_DESCRIPTION = "Return only the month in MM format, from 01 to 12.",
  UBER_DATE_YEAR_DESCRIPTION = "Return only the year in YYYY format.",
  UBER_PHONE_CODE_DESCRIPTION = "Return the country name shown in the phone country selector, such as United States. Do not return only the dial code because multiple countries can share the same code.";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function findMainForm() {
  let forms = Array.from(document.querySelectorAll("form"));
  if (0 === forms.length) return null;
  let scoreForm = form => {
      let namedInputCount = form.querySelectorAll('input[name]:not([type="file"]), textarea[name]').length,
        comboboxCount = form.querySelectorAll('input[role="combobox"]').length,
        submitButtonCount = form.querySelectorAll('button[type="submit"]').length,
        hasSubmitApplicationButton = Array.from(form.querySelectorAll("button"))
          .some(button => /submit application/i.test((button.textContent || "").trim()));
      return namedInputCount + comboboxCount + 50 * submitButtonCount + (hasSubmitApplicationButton ? 50 : 0)
    },
    bestForm = forms[0],
    bestScore = scoreForm(bestForm);
  for (let candidateForm of forms.slice(1)) {
    let candidateScore = scoreForm(candidateForm);
    candidateScore > bestScore && (bestForm = candidateForm, bestScore = candidateScore)
  }
  return bestForm
}
function findFieldContainer(label) {
  let flexGridItem = label.closest('[data-baseweb="flex-grid-item"]');
  if (flexGridItem) return flexGridItem;
  let baseWebControl = label.closest('[data-baseweb*="form"], [data-baseweb*="control"]');
  if (baseWebControl) return baseWebControl;
  let classControl = label.closest('[class*="form-control"], [class*="field"]');
  if (classControl) return classControl;
  let labelSpan = label.closest("span"),
    nextSibling = labelSpan?.nextElementSibling;
  if (nextSibling) return nextSibling;
  let parent = label.parentElement;
  return parent && parent.querySelector('input, textarea, select, [role="combobox"], [role="radiogroup"]'),
    parent
}
function isPairedDateMonthCombobox(combobox, label, labelText, form, sectionPrefix, index) {
  let comboboxId = combobox.id || "",
    labelFor = label.getAttribute("for") || "",
    isStartMonthById = "start-date-month" === comboboxId || comboboxId.includes("start") && comboboxId.includes("month"),
    isEndMonthById = "end-date-month" === comboboxId || comboboxId.includes("end") && comboboxId.includes("month"),
    isStartMonthByLabelFor = "start-date-month" === labelFor || labelFor.includes("start") && labelFor.includes("month"),
    isEndMonthByLabelFor = "end-date-month" === labelFor || labelFor.includes("end") && labelFor.includes("month"),
    isStartDateLabel = /start.*date/i.test(labelText),
    isEndDateLabel = /end.*date/i.test(labelText);
  if (!isStartMonthById
    && !isEndMonthById
    && !isStartMonthByLabelFor
    && !isEndMonthByLabelFor
    && !isStartDateLabel
    && !isEndDateLabel) return false;
  let dateKind = isStartMonthById || isStartMonthByLabelFor || isStartDateLabel ? "start" : "end",
    yearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.${dateKind}Date.year"]`);
  if (!yearInput) return false;
  let pairedMonthCombobox = findMonthComboboxForYear(yearInput, dateKind);
  return pairedMonthCombobox === combobox
}
function findRadioGroup(label, container) {
  let radioGroup = container.querySelector('[role="radiogroup"]');
  if (radioGroup) return radioGroup;
  let labelParent = label.parentElement;
  if (labelParent && (radioGroup = labelParent.querySelector('[role="radiogroup"]'))) return radioGroup;
  let labelSpan = label.closest("span");
  if (labelSpan) {
    let nextSibling = labelSpan.nextElementSibling;
    if (nextSibling && (radioGroup = nextSibling.querySelector('[role="radiogroup"]'))) return radioGroup
  }
  let block = label.closest('[data-baseweb="block"]');
  return block && (radioGroup = block.querySelector('[role="radiogroup"]')) ? radioGroup : null
}
function getSectionLabelPrefix(fieldName) {
  return fieldName
    ? fieldName.startsWith("experiences.") ? "Experience" : fieldName.startsWith("educations.") ? "Education" : ""
    : ""
}
function getSectionIndex(fieldName) {
  if (!fieldName) return null;
  let match = fieldName.match(/^(educations|experiences)\.(\d+)\./);
  if (!match) return null;
  let index = Number(match[2]);
  return Number.isFinite(index) ? index : null
}
function buildSectionLabel(sectionPrefix, label, fieldName) {
  let normalizedLabel = normalizeText(label),
    sectionIndex = getSectionIndex(fieldName);
  return sectionPrefix && null !== sectionIndex
    ? `${sectionPrefix} ${sectionIndex + 1} ${normalizedLabel}`
    : sectionPrefix ? `${sectionPrefix} ${normalizedLabel}` : normalizedLabel
}
function isInputDisabled(input) {
  return input.disabled || input.hasAttribute("disabled") || input.hasAttribute("readonly")
}
function buildDateLabel(dateLabel, datePart, fieldName) {
  let sectionPrefix = getSectionLabelPrefix(fieldName);
  return buildSectionLabel(sectionPrefix,`${dateLabel} - ${datePart}`, fieldName)
}
function getRectDistance(rectA, rectB) {
  let dx = rectA.left - rectB.left, dy = rectA.top - rectB.top;
  return Math.hypot(dx, dy)
}
function isElementVisible(element) {
  if (!element.isConnected) return false;
  let style = window.getComputedStyle(element);
  if ("none" === style.display || "hidden" === style.visibility) return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function findNearestElement(anchor, container, selector) {
  let anchorRect = anchor.getBoundingClientRect(),
    candidates = Array.from(container.querySelectorAll(selector)),
    visibleCandidates = candidates.filter(candidate => {
      let candidateElement = candidate;
      return !!isElementVisible(candidateElement)
        && (!(candidate instanceof HTMLInputElement
            || candidate instanceof HTMLTextAreaElement
            || candidate instanceof HTMLSelectElement)
          || !isInputDisabled(candidate))
    });
  if (0 === visibleCandidates.length) return null;
  let nearest = null;
  for (let visibleCandidate of visibleCandidates) {
    let distance = getRectDistance(visibleCandidate.getBoundingClientRect(), anchorRect);
    (!nearest || distance < nearest.score) && (nearest = { element: visibleCandidate, score: distance })
  }
  return nearest?.element || null
}
function findNearestDateYearInput(element) {
  let scope = element.closest('[data-baseweb="flex-grid-item"]')
      || element.closest('[data-baseweb="flex-grid"]')
      || element.closest('[data-baseweb="block"]')
      || element.closest("form")
      || document.body,
    yearInputs = Array.from(scope.querySelectorAll('input[name$=".startDate.year"], input[name$=".endDate.year"]'));
  if (0 === yearInputs.length) return null;
  let elementRect = element.getBoundingClientRect(),
    nearest = null;
  for (let yearInput of yearInputs) {
    let distance = getRectDistance(yearInput.getBoundingClientRect(), elementRect);
    (!nearest || distance < nearest.score) && (nearest = { element: yearInput, score: distance })
  }
  return nearest?.element || null
}
function getIndexFromName(name, prefix) {
  let match = name.match(RegExp(`^${prefix}\\.(\\d+)\\.`));
  if (!match) return null;
  let index = Number(match[1]);
  return Number.isFinite(index) ? index : null
}
function findMonthComboboxForYear(yearInput, dateKind) {
  let block = yearInput.closest('[data-baseweb="block"]'),
    scope = block
      || yearInput.closest('[data-baseweb="flex-grid-item"]')
      || yearInput.closest('[data-baseweb="flex-grid"]')
      || yearInput.closest("form")
      || document.body,
    yearRect = yearInput.getBoundingClientRect(),
    yearName = yearInput.name || "",
    isEndYearName = yearName.includes(".endDate.year"),
    isStartYearName = yearName.includes(".startDate.year"),
    isEnd = "end" === dateKind || isEndYearName,
    isStart = "start" === dateKind || isStartYearName,
    monthSelectors = "start" === dateKind
      ? ['input[role="combobox"]#start-date-month', 'input[role="combobox"][id*="start"][id*="month"]']
      : ['input[role="combobox"]#end-date-month', 'input[role="combobox"][id*="end"][id*="month"]'],
    candidates = [];
  for (let selector of monthSelectors) {
    let matches = Array.from(scope.querySelectorAll(selector));
    if (matches.length > 0) {
      candidates = matches;
      break
    }
  }
  if (0 === candidates.length) {
    let comboboxes = Array.from(scope.querySelectorAll('input[role="combobox"]'));
    for (let combobox of comboboxes) {
      if (combobox.closest('[data-baseweb="phone-input"]')) continue;
      let comboboxRect = combobox.getBoundingClientRect(),
        isNearby = 50 > Math.abs(comboboxRect.top - yearRect.top) && 200 > Math.abs(comboboxRect.left - yearRect.left);
      if (!isNearby) continue;
      let isLeftOfYear = comboboxRect.right < yearRect.left,
        matchesDateKind = isEnd && isEndYearName || isStart && isStartYearName;
      isLeftOfYear && matchesDateKind && candidates.push(combobox)
    }
  }
  if (0 === candidates.length) return null;
  let nearest = null;
  for (let candidate of candidates) {
    let distance = getRectDistance(candidate.getBoundingClientRect(), yearRect);
    (!nearest || distance < nearest.score) && (nearest = { element: candidate, score: distance })
  }
  return nearest?.element || null
}
function getDateFieldDescription(label) {
  return /^(Start|End) Date - Month$/i.test(label)
    ? UBER_DATE_MONTH_DESCRIPTION
    : /^(Start|End) Date - Year$/i.test(label) ? UBER_DATE_YEAR_DESCRIPTION : undefined
}
function getDateFieldOrder(label) {
  let dateFieldOrder = {
    "start date - month": 1,
    "start date - year": 2,
    "end date - month": 3,
    "end date - year": 4
  };
  return dateFieldOrder[label.toLowerCase()] ?? null
}
function buildUberSectionOptions(fields) {
  return fields
    .map((field, index) => ({
      type: field.type,
      label: field.label,
      options: field.options || [],
      description: field.description || getDateFieldDescription(field.label),
      __index: index
    }))
    .sort((fieldA, fieldB) => {
      let orderA = getDateFieldOrder(fieldA.label),
        orderB = getDateFieldOrder(fieldB.label);
      return null !== orderA && null !== orderB ? orderA - orderB : fieldA.__index - fieldB.__index
    })
    .map(({ __index: _index, description: description, ...fieldProps }) => ({ ...fieldProps, ...description ? { description: description } : {} }))
}
function createFieldRule(input, label, type) {
  let rule = {
    type: type,
    label: label,
    required: "true" === input.getAttribute("aria-required"),
    $input: input,
    $label: input
  };
  return type === _enums.FIELD_TYPE.SELECT
    ? rule.options = []
    : type === _enums.FIELD_TYPE.CHECKBOX && (rule.options = ["Yes", "No"], rule.$checkboxs = [input]),
    rule
}
function createTextRule(input, label) {
  return createFieldRule(input, label, _enums.FIELD_TYPE.TEXT)
}
function createSelectRule(input, label) {
  return createFieldRule(input, label, _enums.FIELD_TYPE.SELECT)
}
function createCheckboxRule(input, label) {
  return createFieldRule(input, label, _enums.FIELD_TYPE.CHECKBOX)
}
function mergeChildOptions(items) {
  let mergedOptions = [];
  for (let item of items) {
    let itemOptions = item.options || [];
    for (let option of itemOptions) {
      let existingOption = mergedOptions.find(mergedOption => mergedOption.label === option.label);
      existingOption
        || mergedOptions.push({
          type: option.type || "text",
          label: option.label,
          options: option.options || [],
          ...option.description ? { description: option.description } : {}
        })
    }
  }
  return mergedOptions
}
function pushUniqueRule(rules, rule) {
  rule?.label && (rules.some(existingRule => existingRule.label === rule.label) || rules.push(rule))
}
function buildDefaultSectionRule(type, label) {
  let isEducation = type === _enums.FIELD_TYPE.EDUCATION,
    children = isEducation
      ? [
        { type: _enums.FIELD_TYPE.TEXT, label: "School", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "Degree", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "Major", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "Start Date - Month", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "Start Date - Year", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "End Date - Month", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "End Date - Year", required: false },
        {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: "Current",
          required: false,
          options: ["Yes", "No"]
        }
      ]
      : [
        { type: _enums.FIELD_TYPE.TEXT, label: "Company", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "Position", required: false },
        {
          type: _enums.FIELD_TYPE.TEXT,
          label: "Description (optional)",
          required: false
        },
        { type: _enums.FIELD_TYPE.TEXT, label: "Start Date - Month", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "Start Date - Year", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "End Date - Month", required: false },
        { type: _enums.FIELD_TYPE.TEXT, label: "End Date - Year", required: false },
        {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: "Current",
          required: false,
          options: ["Yes", "No"]
        }
      ];
  return { type: type, label: label, required: false, options: [], children: children }
}
function addFallbackSectionRules(rules) {
  pushUniqueRule(rules, buildDefaultSectionRule(_enums.FIELD_TYPE.EDUCATION, "Education")),
    pushUniqueRule(rules, buildDefaultSectionRule(_enums.FIELD_TYPE.EDUCATION, "education")),
    pushUniqueRule(rules, buildDefaultSectionRule(_enums.FIELD_TYPE.EMPLOYMENT, "Employment")),
    pushUniqueRule(rules, buildDefaultSectionRule(_enums.FIELD_TYPE.EMPLOYMENT, "employment"))
}
function getSectionIndices(form) {
  let collectIndices = prefix => Array.from(new Set(Array
      .from(form.querySelectorAll(`input[name^="${prefix}."]`))
      .map(input => getIndexFromName(input.name || "", prefix))
      .filter(index => null !== index)))
    .sort((indexA, indexB) => indexA - indexB);
  return {
    educationIndices: collectIndices("educations"),
    experienceIndices: collectIndices("experiences")
  }
}
async function waitForSectionsStable(form) {
  let previousIndices = getSectionIndices(form),
    stableCount = 0,
    requiredStableCount = 4;
  await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let currentIndices = getSectionIndices(form);
      return currentIndices.educationIndices.join(",") === previousIndices.educationIndices.join(",")
        && currentIndices.experienceIndices.join(",") === previousIndices.experienceIndices.join(",")
        ? stableCount++
        : stableCount = 0,
        previousIndices = currentIndices,
        stableCount >= requiredStableCount || null
    },
    () => false,
    30
  )
}
async function expandConditionalFields(form) {
  let labels = Array.from(form.querySelectorAll('label[data-baseweb="form-control-label"]')),
    residenceQuestion = "Do you reside in the United States?",
    residenceLabel = labels.find(formLabel => (formLabel.textContent || "").trim() === residenceQuestion);
  if (residenceLabel) {
    let residenceContainer = residenceLabel.closest('[data-baseweb="flex-grid-item"]')
        || residenceLabel.closest('[data-baseweb="block"]')
        || residenceLabel.parentElement,
      residenceRadioGroup = residenceContainer?.querySelector('[role="radiogroup"]');
    if (residenceRadioGroup) {
      let residenceRadios = Array.from(residenceRadioGroup.querySelectorAll('input[type="radio"]')),
        yesRadio = residenceRadios.find(residenceRadio => {
          let residenceRadioLabel = residenceRadio.closest('label[data-baseweb="radio"]'),
            residenceRadioText = (residenceRadioLabel?.textContent || "").trim().toLowerCase();
          return "yes" === residenceRadioText || "yes" === residenceRadio.value.toLowerCase()
        });
      if (yesRadio?.checked) {
        let zipCodeInput = form.querySelector('input[name="zipCode"]');
        !zipCodeInput
          && yesRadio
          && (yesRadio.click(),
            await (0, _getTargetOrTimeoutDefault.default)(
              () => {
                let revealedZipInput = form.querySelector('input[name="zipCode"]');
                return revealedZipInput || null
              },
              () => false,
              30
            ))
      } else
        yesRadio
          && !yesRadio.checked
          && (yesRadio.click(),
            await (0, _getTargetOrTimeoutDefault.default)(
              () => {
                let zipInputAfterClick = form.querySelector('input[name="zipCode"]');
                return zipInputAfterClick || null
              },
              () => false,
              30
            ))
    }
  }
  let checkBoxesPrompt = "Please check one of the boxes below",
    checkBoxesLabel = labels.find(candidateLabel => (candidateLabel.textContent || "").trim() === checkBoxesPrompt);
  if (checkBoxesLabel) {
    let disabilityContainer = checkBoxesLabel.closest('[data-baseweb="flex-grid-item"]')
        || checkBoxesLabel.closest('[data-baseweb="block"]')
        || checkBoxesLabel.parentElement,
      disabilityRadioGroup = disabilityContainer?.querySelector('[role="radiogroup"]');
    if (disabilityRadioGroup) {
      let disabilityRadios = Array.from(disabilityRadioGroup.querySelectorAll('input[type="radio"]')),
        disclosureRadio = disabilityRadios.find(disabilityOption => {
          let optionLabel = disabilityOption.closest('label[data-baseweb="radio"]'),
            optionText = (optionLabel?.textContent || "").trim().toLowerCase(),
            optionValue = (disabilityOption.value || "").trim().toLowerCase();
          return optionText.includes("yes") && optionText.includes("disability")
            || optionText.includes("prefer not to say")
            || optionValue.includes("yes") && optionValue.includes("disability")
            || optionValue.includes("prefer")
        }),
        accommodationQuestion = "Do you need to request accommodations during the recruiting process due to disability?";
      labels.find(labelNode => (labelNode.textContent || "").trim() === accommodationQuestion);
      let accommodationInput = form.querySelector('input[name="disabilityAccomodation"]');
      accommodationInput
        || !disclosureRadio
        || disclosureRadio.checked
        || (disclosureRadio.click(),
          await (0, _getTargetOrTimeoutDefault.default)(
            () => {
              let revealedAccommodationInput = form.querySelector('input[name="disabilityAccomodation"]');
              return revealedAccommodationInput || null
            },
            () => false,
            30
          ))
    }
  }
}
function getUberPhoneCodeOptionText(option) {
  let divTexts = Array
      .from(option.querySelectorAll("div"))
      .map(div => normalizeText(div.textContent || ""))
      .filter(Boolean),
    countryName = divTexts.find(divText => !/^\+\d+$/.test(divText)
      && /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u4E00-\u9FFF]/.test(divText));  // \u4e00-\u9fff = CJK ideographs
  if (countryName) return countryName;
  let optionText = normalizeText(option.textContent || "");
  return optionText.replace(/\+\d+\s*$/, "").trim() || optionText
}
async function fetchComboboxOptions(combobox, config = {}) {
  try {
    combobox.focus(), combobox.click();
    let listbox = await (0, _getTargetOrTimeoutDefault.default)(
      () => {
        let listboxId = combobox.getAttribute("aria-controls"),
          candidateListbox = listboxId ? document.getElementById(listboxId) : null;
        return candidateListbox && "listbox" === candidateListbox.getAttribute("role") ? candidateListbox : null
      },
      () => false,
      2
    );
    if (listbox)
      return Array
        .from(listbox.querySelectorAll('[role="option"]'))
        .map(optionElement => config.phoneCodeOnly ? getUberPhoneCodeOptionText(optionElement) : normalizeText(optionElement.textContent || ""))
        .filter(Boolean)
  } catch {} finally {
    try {
      combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
        combobox.blur()
    } catch {}
  }
  return []
}
let PHONE_INPUT_SELECTOR = 'input[name="mobileNumber"], input[type="tel"]:not([role="combobox"]), input[inputmode="tel"]:not([role="combobox"]), input[autocomplete*="tel"]:not([role="combobox"]), input[autocomplete="tel-national"]:not([role="combobox"])';
function buildPhoneCodeLabel(phoneLabel) {
  return /\bnumber\b/i.test(phoneLabel)
    ? phoneLabel.replace(/\bnumber\b/i, "code")
    : `${phoneLabel} code`.replace(/\s+/g, " ").trim()
}
function getPhoneInputContainers(container, form) {
  let phoneInputs = [
    container.querySelector('[data-baseweb="phone-input"]'),
    form.querySelector('[data-baseweb="phone-input"]')
  ].filter(Boolean);
  return phoneInputs.filter((phoneInput, index) => phoneInputs.indexOf(phoneInput) === index)
}
function findPhoneCodeCombobox(container, form) {
  for (let phoneInput of getPhoneInputContainers(container, form)) {
    let combobox = phoneInput.querySelector('input[role="combobox"]');
    if (combobox && !isInputDisabled(combobox)) return combobox
  }
  return null
}
function findPhoneNumberInput(container, form) {
  let mobileInput = container.querySelector('input[name="mobileNumber"]');
  if (mobileInput && !isInputDisabled(mobileInput)) return mobileInput;
  let formMobileInput = form.querySelector('input[name="mobileNumber"]');
  if (formMobileInput && !isInputDisabled(formMobileInput)) return formMobileInput;
  let phoneLikeInputs = form.querySelectorAll('input[name*="mobile"], input[name*="phone"]');
  for (let phoneLikeInput of Array.from(phoneLikeInputs))
    if (!isInputDisabled(phoneLikeInput)
      && "hidden" !== phoneLikeInput.type
      && "combobox" !== phoneLikeInput.getAttribute("role")) return phoneLikeInput;
  for (let phoneInputContainer of getPhoneInputContainers(container, form)) {
    let telInputs = phoneInputContainer.querySelectorAll(PHONE_INPUT_SELECTOR);
    for (let telInput of Array.from(telInputs))
      if ((!telInput.name || "mobileNumber" === telInput.name) && !isInputDisabled(telInput)) return telInput
  }
  let nearestTelInput = findNearestElement(container, container, PHONE_INPUT_SELECTOR);
  if (nearestTelInput && !isInputDisabled(nearestTelInput)) return nearestTelInput;
  let formTelInputs = form.querySelectorAll(PHONE_INPUT_SELECTOR);
  for (let formTelInput of Array.from(formTelInputs))
    if (!isInputDisabled(formTelInput)) return formTelInput;
  return null
}
async function buildUberPhoneRules(label, container, form, labelElement) {
  let rules = [],
    phoneCodeCombobox = findPhoneCodeCombobox(container, form);
  if (phoneCodeCombobox) {
    let phoneCodeOptions = await fetchComboboxOptions(phoneCodeCombobox, { phoneCodeOnly: true });
    rules.push({
      type: _enums.FIELD_TYPE.SELECT,
      label: buildPhoneCodeLabel(label),
      required: true,
      options: phoneCodeOptions,
      description: UBER_PHONE_CODE_DESCRIPTION,
      $input: phoneCodeCombobox,
      $label: labelElement
    })
  }
  let phoneNumberInput = findPhoneNumberInput(container, form);
  return phoneNumberInput
    && rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: true,
      $input: phoneNumberInput,
      $label: labelElement
    }),
    rules
}
async function extractRules() {
  let rules = [], form = findMainForm();
  if (!form) return rules;
  await waitForSectionsStable(form),
    await expandConditionalFields(form);
  let labels = Array.from(form.querySelectorAll('label[data-baseweb="form-control-label"]'));
  for (let label of (0 === labels.length
    && 0 === (labels = Array.from(form.querySelectorAll('label:not([for=""])'))).length
    && (labels = Array.from(form.querySelectorAll('label[class*="label"], label[class*="Label"]'))),
    labels)) {
    let labelText = normalizeText(label.textContent || "");
    if (!labelText) continue;
    let hasRequiredMark = labelText.includes("*"),
      fieldLabel = labelText.replace(/\s*\*\s*$/, ""),
      container = findFieldContainer(label);
    if (!container) continue;
    let isZipCode = /^zip\s*code|zipcode|zip_code/i.test(fieldLabel);
    if (isZipCode) ;
    else {
      let radioGroup = findRadioGroup(label, container);
      if (radioGroup) {
        let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
        if (0 === radios.length) continue;
        let radioOptions = radios.map(radio => {
            let radioLabel = radio.closest('label[data-baseweb="radio"]');
            radioLabel || (radioLabel = radio.closest("label")),
              !radioLabel && radio.id && (radioLabel = form.querySelector(`label[for="${radio.id}"]`));
            let optionText = normalizeText(radioLabel?.textContent || "") || normalizeText(radio.value || "");
            return optionText
          })
          .filter(Boolean);
        rules.push({
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: fieldLabel,
          required: true,
          options: radioOptions,
          $input: radios[0],
          $label: label
        });
        continue
      }
    }
    let textarea = findNearestElement(label, container, "textarea[name]");
    if (textarea && !isInputDisabled(textarea)) {
      if (textarea.name?.startsWith("educations.") || textarea.name?.startsWith("experiences.")) continue;
      let sectionPrefix = getSectionLabelPrefix(textarea.name);
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: buildSectionLabel(sectionPrefix, fieldLabel, textarea.name),
        required: "true" === textarea.getAttribute("aria-required") || hasRequiredMark,
        $input: textarea,
        $label: label
      });
      continue
    }
    if (/phone/i.test(fieldLabel)) {
      let phoneRules = await buildUberPhoneRules(fieldLabel, container, form, label);
      if (phoneRules.length > 0) {
        rules.push(...phoneRules);
        continue
      }
    }
    let combobox = null, labelFor = label.getAttribute("for");
    if (labelFor) {
      let parentForm = label.closest("form");
      parentForm && (combobox = parentForm.querySelector(`input[role="combobox"]#${labelFor}`))
    }
    if ((!combobox || isInputDisabled(combobox))
      && (combobox = findNearestElement(label, container, 'input[role="combobox"]')),
      combobox && !isInputDisabled(combobox)) {
      if (/phone/i.test(fieldLabel)) {
        let phoneInputWrapper = combobox.closest('[data-baseweb="phone-input"]');
        if (phoneInputWrapper) continue
      }
      let isZipCombobox = /^zip\s*code|zipcode|zip_code/i.test(fieldLabel) || /^zip\s*code|zipcode|zip_code/i.test(combobox.name || "");
      if (isZipCombobox) continue;
      let comboboxId = combobox.id || "",
        comboboxName = combobox.name || "",
        lowerLabel = fieldLabel.toLowerCase(),
        isStartMonth = "start-date-month" === comboboxId || comboboxId.includes("start") && comboboxId.includes("month"),
        isEndMonth = "end-date-month" === comboboxId || comboboxId.includes("end") && comboboxId.includes("month");
      isStartMonth
        || isEndMonth
        || (isStartMonth = comboboxName.includes("startDate") && comboboxName.includes("month"),
          isEndMonth = comboboxName.includes("endDate") && comboboxName.includes("month")),
        isStartMonth
          || isEndMonth
          || (isStartMonth = /start.*date.*month|month.*start.*date/i.test(lowerLabel),
            isEndMonth = /end.*date.*month|month.*end.*date/i.test(lowerLabel));
      let nearestYearInput = findNearestDateYearInput(combobox),
        yearInputName = nearestYearInput?.name || null;
      if (isStartMonth
        || isEndMonth
        || !yearInputName
        || (isStartMonth = yearInputName.includes("startDate"),
          isEndMonth = yearInputName.includes("endDate")),
        yearInputName?.startsWith("educations.") || yearInputName?.startsWith("experiences."))
        continue;
      let relatedInput = findNearestElement(label, container, 'input[name]:not([type="file"]), textarea[name]') || nearestYearInput,
        relatedName = relatedInput?.name || yearInputName,
        selectLabel = isStartMonth || isEndMonth
          ? buildDateLabel(isStartMonth ? "Start Date" : "End Date", "Month", yearInputName)
          : buildSectionLabel(getSectionLabelPrefix(relatedName), fieldLabel, relatedName),
        selectOptions = await fetchComboboxOptions(combobox),
        caption = container.querySelector('[data-baseweb="form-control-caption"]');
      if (caption || (caption = container.querySelector('[role="alert"]')),
        !caption) {
        let containerParent = container.parentElement;
        containerParent && (caption = containerParent.querySelector('[data-baseweb="form-control-caption"]'))
      }
      if (!caption
        && !(caption = container.querySelector('[class*="error"], [class*="Error"], [class*="caption"], [class*="Caption"]'))) {
        let parentOfContainer = container.parentElement;
        parentOfContainer && (caption = parentOfContainer.querySelector('[class*="error"], [class*="Error"]'))
      }
      let hasRequiredCaption = caption?.textContent?.includes("Required field") || caption?.textContent?.includes("required") || false,
        isRequired = "true" === combobox.getAttribute("aria-required")
          || "true" === combobox.getAttribute("aria-invalid")
          || hasRequiredMark
          || hasRequiredCaption,
        isSubsidiaryQuestion = /currently.*employed.*subsidiaries?/i.test(selectLabel) || /subsidiaries?.*employed/i.test(selectLabel);
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: selectLabel,
        required: isRequired || isSubsidiaryQuestion,
        options: selectOptions,
        $input: combobox,
        $label: label
      });
      continue
    }
    let textInput = null, inputForId = label.getAttribute("for") || "";
    if (inputForId) {
      let forTarget = document.getElementById(inputForId);
      forTarget instanceof HTMLInputElement
        && (container.contains(forTarget) || form.contains(forTarget))
        && (textInput = forTarget)
    }
    if (textInput || (textInput = findNearestElement(label, container, 'input:not([type="file"]):not([role="combobox"])')),
      textInput && !isInputDisabled(textInput) && "combobox" !== textInput.getAttribute("role")) {
      if (textInput.name?.startsWith("educations.")
        || textInput.name?.startsWith("experiences.")
        || "mobileNumber" === textInput.name)
        continue;
      let isProfileUrlInput = /linkedInURL|githubURL|otherURL/i.test(textInput.name || "");
      if (isProfileUrlInput) continue;
      let textSectionPrefix = getSectionLabelPrefix(textInput.name),
        textLabel = buildSectionLabel(textSectionPrefix, fieldLabel, textInput.name),
        inputHint = (textInput.name || textInput.id || textInput.getAttribute("aria-label") || textInput.getAttribute("autocomplete") || "").toLowerCase(),
        isNameLabel = /first\s*name|last\s*name/i.test(textLabel);
      if (isNameLabel) {
        let isFirstNameHint = /firstname|first\s*name|given-name|givenname|given/i.test(inputHint),
          isLastNameHint = /lastname|last\s*name|family-name|familyname|family|surname/i.test(inputHint);
        isFirstNameHint && !isLastNameHint
          ? textLabel = "First Name"
          : isLastNameHint && !isFirstNameHint && (textLabel = "Last Name")
      }
      let isFirstName = /first\s*name/i.test(textLabel),
        isLastName = /last\s*name/i.test(textLabel),
        isZipCodeText = /^zip\s*code|zipcode|zip_code/i.test(textLabel) || /^zip\s*code|zipcode|zip_code/i.test(textInput.name || ""),
        isProfileLink = /linkedin|github|portfolio/i.test(textLabel);
      if (isZipCodeText) {
        rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: textLabel,
          required: true,
          $input: textInput,
          $label: label
        });
        continue
      }
      let isNameField = isFirstName || isLastName;
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: textLabel,
        required: isNameField || "true" === textInput.getAttribute("aria-required") && !isProfileLink || hasRequiredMark && !isProfileLink,
        $input: textInput,
        $label: label
      });
      continue
    }
  }
  let yearInputs = Array.from(form.querySelectorAll('input[name$=".startDate.year"], input[name$=".endDate.year"]'));
  for (let yearInput of yearInputs) {
    if (isInputDisabled(yearInput)
      || yearInput.name?.startsWith("educations.")
      || yearInput.name?.startsWith("experiences.")) continue;
    let dateLabel = yearInput.name.includes(".startDate.year") ? "Start Date" : "End Date",
      yearLabel = buildDateLabel(dateLabel, "Year", yearInput.name);
    rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: yearLabel,
      required: "true" === yearInput.getAttribute("aria-required"),
      $input: yearInput,
      $label: yearInput
    })
  }
  let checkboxLabels = Array.from(form.querySelectorAll('label[data-baseweb="checkbox"]'));
  for (let checkboxLabel of (0 === checkboxLabels.length
    && 0 === (checkboxLabels = Array.from(form.querySelectorAll('label:has(input[type="checkbox"])'))).length
    && (checkboxLabels = Array.from(form.querySelectorAll('label[class*="checkbox"]'))),
    checkboxLabels)) {
    let checkbox = checkboxLabel.querySelector('input[type="checkbox"]');
    if (!checkbox || isInputDisabled(checkbox)) continue;
    let checkboxText = normalizeText(checkboxLabel.textContent || "");
    if (!checkboxText || checkbox.name?.startsWith("educations.") || checkbox.name?.startsWith("experiences.")) continue;
    let checkboxSectionPrefix = getSectionLabelPrefix(checkbox.name);
    rules.push({
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: buildSectionLabel(checkboxSectionPrefix, checkboxText, checkbox.name),
      required: "true" === checkbox.getAttribute("aria-required"),
      options: ["Yes", "No"],
      $checkboxs: [checkbox],
      $input: checkbox,
      $label: checkboxLabel
    })
  }
  try {
    let educationRules = getEducationRules();
    educationRules.length > 0 ? rules.push(...educationRules) : addFallbackSectionRules(rules)
  } catch (error) {
    addFallbackSectionRules(rules)
  }
  try {
    let employmentRules = getEmploymentRules();
    employmentRules.length > 0 ? rules.push(...employmentRules) : addFallbackSectionRules(rules)
  } catch (error) {
    addFallbackSectionRules(rules)
  }
  for (let rule of rules) rule.type === _enums.FIELD_TYPE.RADIOGROUP && (rule.required = true);
  let urlFieldLabels = { linkedInURL: "LinkedIn", githubURL: "Github", otherURL: "Portfolio" };
  for (let[fieldName, defaultLabel]of Object.entries(urlFieldLabels)) {
    let urlInput = form.querySelector(`input[name="${fieldName}"][type="url"]:not([type="file"]):not([role="combobox"])`);
    if (!urlInput || isInputDisabled(urlInput)) continue;
    let alreadyAdded = rules.some(existingRule => {
      let existingInput = existingRule.$input;
      return existingInput?.name === fieldName
    });
    if (alreadyAdded) continue;
    let urlLabel = null,
      controlContainer = urlInput.closest('[data-baseweb="form-control-container"]');
    if (controlContainer) {
      let previousSibling = controlContainer.previousElementSibling;
      previousSibling && (urlLabel = previousSibling.querySelector?.('label[data-baseweb="form-control-label"]'))
    }
    if (!urlLabel) {
      let urlBlock = urlInput.closest('[data-baseweb="block"], [data-baseweb="flex-grid-item"]');
      if (urlBlock) {
        let blockLabels = Array.from(urlBlock.querySelectorAll('label[data-baseweb="form-control-label"]')),
          closestLabel = null,
          minNodeCount = 1 / 0;
        for (let blockLabel of blockLabels)
          if (urlInput.compareDocumentPosition(blockLabel) & Node.DOCUMENT_POSITION_PRECEDING) {
            let range = document.createRange();
            range.setStartAfter(blockLabel), range.setEndBefore(urlInput);
            let nodeCount = range.cloneContents().childNodes.length;
            nodeCount < minNodeCount && (minNodeCount = nodeCount, closestLabel = blockLabel)
          }
        closestLabel && (urlLabel = closestLabel)
      }
    }
    !urlLabel && urlInput.id && (urlLabel = form.querySelector(`label[for="${urlInput.id}"]`));
    let urlLabelText = defaultLabel;
    if (urlLabel) {
      let foundLabelText = urlLabel.textContent?.trim() || urlLabel.innerText?.trim();
      if (foundLabelText) {
        let lowerLabelText = foundLabelText.toLowerCase(),
          lowerFieldName = fieldName.toLowerCase(),
          isLinkedInMatch = lowerFieldName.includes("linkedin") && lowerLabelText.includes("linkedin"),
          isGithubMatch = lowerFieldName.includes("github") && lowerLabelText.includes("github"),
          isPortfolioMatch = (lowerFieldName.includes("other") || lowerFieldName.includes("portfolio")) && lowerLabelText.includes("portfolio");
        (isLinkedInMatch || isGithubMatch || isPortfolioMatch) && (urlLabelText = foundLabelText)
      }
    }
    rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: urlLabelText,
      required: false,
      $input: urlInput,
      $label: urlLabel
    })
  }
  let firstNameInput = form.querySelector('input[name="firstName"]'),
    lastNameInput = form.querySelector('input[name="lastName"]'),
    normalizeLabel = rawLabel => String(rawLabel ?? "").trim().replace(/\s*\*$/, ""),
    isFirstNameLabel = text => /^first\s*name$/i.test(normalizeLabel(text)),
    isLastNameLabel = text => /^last\s*name$/i.test(normalizeLabel(text));
  if (firstNameInput?.isConnected && lastNameInput?.isConnected) {
    for (let textRule of rules) {
      if (textRule.type !== _enums.FIELD_TYPE.TEXT) continue;
      let ruleLabel = textRule.label;
      isFirstNameLabel(ruleLabel)
        ? (textRule.$input = firstNameInput, textRule.label = "First Name")
        : isLastNameLabel(ruleLabel) && (textRule.$input = lastNameInput, textRule.label = "Last Name")
    }
    let hasFirstName = false, hasLastName = false, dedupedRules = [];
    for (let candidateRule of rules) {
      if (candidateRule.type !== _enums.FIELD_TYPE.TEXT) {
        dedupedRules.push(candidateRule);
        continue
      }
      let candidateLabel = candidateRule.label;
      if ("First Name" === candidateLabel) {
        if (hasFirstName) continue;
        hasFirstName = true
      } else if ("Last Name" === candidateLabel) {
        if (hasLastName) continue;
        hasLastName = true
      }
      dedupedRules.push(candidateRule)
    }
    rules.length = 0, rules.push(...dedupedRules)
  }
  return rules
}
async function getFormSnapshot() {
  let snapshot = {}, form = findMainForm();
  if (!form) return snapshot;
  let inputs = Array.from(form.querySelectorAll('input[name]:not([type="file"]), textarea[name]'));
  for (let input of inputs) {
    if (isInputDisabled(input)) continue;
    let fieldName = input.name || input.name;
    if (fieldName.startsWith("educations.") || fieldName.startsWith("experiences.")) continue;
    let sectionPrefix = getSectionLabelPrefix(fieldName),
      container = input.closest('[data-baseweb="flex-grid-item"]') || input.closest('[data-baseweb="block"]') || input.parentElement,
      labelElement = container?.querySelector('label[data-baseweb="form-control-label"]'),
      labelText = normalizeText(labelElement?.textContent || ""),
      key = labelText;
    key
      || (key = fieldName.endsWith(".startDate.year")
        ? "Start Date - Year"
        : fieldName.endsWith(".endDate.year") ? "End Date - Year" : fieldName),
      snapshot[key = buildSectionLabel(sectionPrefix, key, fieldName)] = input.value ?? ""
  }
  let checkboxLabels = Array.from(form.querySelectorAll('label[data-baseweb="checkbox"]'));
  for (let checkboxLabel of (0 === checkboxLabels.length
    && 0 === (checkboxLabels = Array.from(form.querySelectorAll('label:has(input[type="checkbox"])'))).length
    && (checkboxLabels = Array.from(form.querySelectorAll('label[class*="checkbox"]'))),
    checkboxLabels)) {
    let checkbox = checkboxLabel.querySelector('input[type="checkbox"]');
    if (!checkbox || checkbox.name?.startsWith("educations.") || checkbox.name?.startsWith("experiences.")) continue;
    let checkboxText = normalizeText(checkboxLabel.textContent || ""),
      checkboxSectionPrefix = getSectionLabelPrefix(checkbox.name),
      checkboxKey = buildSectionLabel(checkboxSectionPrefix, checkboxText || checkbox.name, checkbox.name);
    snapshot[checkboxKey] = checkbox.checked ? "Yes" : "No"
  }
  return snapshot
}
function getSectionItemSnapshot(form, index, sectionPrefix, fieldMap) {
  let item = {};
  for (let[fieldKey, fieldConfig]of Object.entries(fieldMap)) {
    let fieldInput = form.querySelector(`${fieldConfig.selector}[name="${sectionPrefix}.${index}.${fieldKey}"]`);
    fieldInput
      && ("checkbox" === fieldInput.type
        ? item[fieldConfig.key] = fieldInput.checked ? "Yes" : "No"
        : item[fieldConfig.key] = fieldInput.value || "")
  }
  let startYearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.startDate.year"]`),
    endYearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.endDate.year"]`),
    startMonthCombobox = startYearInput ? findMonthComboboxForYear(startYearInput, "start") : null,
    endMonthCombobox = endYearInput ? findMonthComboboxForYear(endYearInput, "end") : null,
    readMonthValue = monthInput => monthInput
      ? "combobox" === monthInput.getAttribute("role")
        ? getFieldValue(monthInput, _enums.FIELD_TYPE.SELECT)
        : monthInput.value || ""
      : "",
    startMonth = readMonthValue(startMonthCombobox),
    endMonth = readMonthValue(endMonthCombobox);
  return (startMonthCombobox || startYearInput)
    && (item.Start = `${startMonth || ""}/${startYearInput?.value || ""}`.replace(/^\/$/, "")),
    (endMonthCombobox || endYearInput) && (item.End = `${endMonth || ""}/${endYearInput?.value || ""}`.replace(/^\/$/, "")),
    Object.keys(item).length > 0 ? item : null
}
function getEducationItemSnapshot(form, index) {
  return getSectionItemSnapshot(form, index, "educations", {
    schoolName: { selector: "input", key: "School" },
    degree: { selector: "input", key: "Degree" },
    fieldOfStudy: { selector: "input", key: "Major" },
    isCurrent: { selector: 'input[type="checkbox"]', key: "Current" }
  })
}
function getEmploymentItemSnapshot(form, index) {
  let descriptionInput = form.querySelector(`textarea[name="experiences.${index}.description"], input[name="experiences.${index}.description"]`),
    employmentItem = getSectionItemSnapshot(form, index, "experiences", {
      companyName: { selector: "input", key: "Company" },
      title: { selector: "input", key: "Position" },
      isCurrent: { selector: 'input[type="checkbox"]', key: "Current" }
    });
  return descriptionInput && employmentItem && (employmentItem.Description = descriptionInput.value || ""),
    employmentItem
}
function getEduAndEmploymentSnapshot() {
  let form = findMainForm();
  if (!form) return null;
  let{ educationIndices: educationIndices, experienceIndices: experienceIndices } = getSectionIndices(form),
    educationItems = educationIndices.map(educationIndex => getEducationItemSnapshot(form, educationIndex))
      .filter(educationItem => !!educationItem),
    employmentItems = experienceIndices.map(experienceIndex => getEmploymentItemSnapshot(form, experienceIndex))
      .filter(employmentItem => !!employmentItem),
    snapshot = {};
  return educationItems.length > 0 && (snapshot.education = educationItems),
    employmentItems.length > 0 && (snapshot.employment = employmentItems),
    Object.keys(snapshot).length > 0 ? snapshot : null
}
function getSectionItemFields(form, index, sectionPrefix) {
  let fields = [],
    processedInputs = new Set,
    inputs = Array.from(form.querySelectorAll(`input[name^="${sectionPrefix}.${index}."], textarea[name^="${sectionPrefix}.${index}."]`));
  if (0 === inputs.length) return fields;
  let firstInput = inputs[0],
    sectionBlock = firstInput.closest('[data-baseweb="block"]');
  function findFieldLabel(element) {
    let container = element.closest('[data-baseweb="flex-grid-item"], [data-baseweb="block"], [data-baseweb="form-control-container"]');
    if (container) {
      let label = container.querySelector('label[data-baseweb="form-control-label"]');
      if (label) return label
    }
    if (element.id) {
      let forLabel = form.querySelector(`label[for="${element.id}"]`);
      if (forLabel) return forLabel
    }
    if (sectionBlock) {
      let blockLabels = Array.from(sectionBlock.querySelectorAll('label[data-baseweb="form-control-label"]'));
      for (let blockLabel of blockLabels) {
        let labelContainer = findFieldContainer(blockLabel);
        if (labelContainer && labelContainer.contains(element)) return blockLabel
      }
    }
    return null
  }
  function resolveFieldLabel(labelElement, fieldName) {
    if (labelElement) {
      let labelText = normalizeText(labelElement.textContent || ""),
        cleanedLabel = labelText.replace(/\s*\*\s*$/, "").trim();
      if (cleanedLabel) return cleanedLabel
    }
    return fieldName.includes("schoolName")
      ? "School"
      : fieldName.includes("degree")
        ? "Degree"
        : fieldName.includes("fieldOfStudy")
          ? "Major (optional)"
          : fieldName.includes("companyName")
            ? "Company"
            : fieldName.includes("title")
              ? "Position"
              : fieldName.includes("description") ? "Description (optional)" : fieldName.includes("isCurrent") ? "Current" : ""
  }
  function processInput(fieldInput) {
    if (processedInputs.has(fieldInput)
      || isInputDisabled(fieldInput)
      || fieldInput.name?.includes("Date.year")
      || fieldInput.name?.includes("Date.month")) return;
    let fieldLabelElement = findFieldLabel(fieldInput),
      fieldLabel = resolveFieldLabel(fieldLabelElement, fieldInput.name || "");
    if (fieldLabel) {
      if (fieldInput instanceof HTMLInputElement && "checkbox" === fieldInput.type) fields.push(createCheckboxRule(fieldInput, fieldLabel)),
        processedInputs.add(fieldInput);
      else if (fieldInput instanceof HTMLTextAreaElement) {
        let textareaRule = createTextRule(fieldInput, fieldLabel);
        textareaRule.required = "true" === fieldInput.getAttribute("aria-required"),
          fields.push(textareaRule),
          processedInputs.add(fieldInput)
      } else if (fieldInput instanceof HTMLInputElement && "combobox" === fieldInput.getAttribute("role")) {
        if (isPairedDateMonthCombobox(
          fieldInput,
          fieldLabelElement,
          fieldLabel,
          form,
          sectionPrefix,
          index
        )) return
      } else
        fieldInput instanceof HTMLInputElement
          && (fields.push(createTextRule(fieldInput, fieldLabel)),
            processedInputs.add(fieldInput))
    }
  }
  for (let input of inputs) processInput(input);
  let addDateFields = (dateKind, defaultLabel) => {
    let yearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.${dateKind}Date.year"]`);
    if (!yearInput || processedInputs.has(yearInput)) return;
    let monthCombobox = findMonthComboboxForYear(yearInput, dateKind),
      dateLabelElement = null,
      yearGridItem = yearInput.closest('[data-baseweb="flex-grid-item"]');
    if (yearGridItem && (dateLabelElement = yearGridItem.querySelector('label[data-baseweb="form-control-label"]')),
      !dateLabelElement && monthCombobox) {
      let monthGridItem = monthCombobox.closest('[data-baseweb="flex-grid-item"]');
      monthGridItem && (dateLabelElement = monthGridItem.querySelector('label[data-baseweb="form-control-label"]'))
    }
    let baseLabel = dateLabelElement ? normalizeText(dateLabelElement.textContent || "").replace(/\s*\*\s*$/, "").trim() : defaultLabel;
    baseLabel = baseLabel.replace(/\s*-\s*(Year|Month)\s*$/i, "").trim() || defaultLabel;
    let yearLabel = `${baseLabel} - Year`,
      monthLabel = `${baseLabel} - Month`;
    monthCombobox
      && !processedInputs.has(monthCombobox)
      && (fields.push(createSelectRule(monthCombobox, monthLabel)),
        processedInputs.add(monthCombobox)),
      fields.push(createTextRule(yearInput, yearLabel)),
      processedInputs.add(yearInput)
  };
  return addDateFields("start", "Start Date"),
    addDateFields("end", "End Date"),
    fields
}
function getSectionRules(type, sectionPrefix, label) {
  let form = findMainForm();
  if (!form) return [];
  let indices = type === _enums.FIELD_TYPE.EDUCATION
      ? getSectionIndices(form).educationIndices
      : getSectionIndices(form).experienceIndices,
    sectionItems = [];
  for (let index of indices) {
    let itemFields = getSectionItemFields(form, index, sectionPrefix);
    if (itemFields.length > 0) {
      let firstField = itemFields[0];
      sectionItems.push({
        type: type,
        label: label,
        children: itemFields,
        required: true,
        options: buildUberSectionOptions(itemFields),
        $input: firstField?.$input || form
      })
    }
  }
  if (0 === sectionItems.length) return sectionItems;
  let numberedItems = sectionItems.map((item, itemIndex) => ({
      label: `${label} ${itemIndex + 1}`,
      type: type,
      children: item.children || [],
      required: true,
      options: item.options || [],
      $input: item.$input
    })),
    mergedOptions = mergeChildOptions(numberedItems),
    sectionRule = {
      type: type,
      label: label,
      children: numberedItems,
      required: true,
      options: mergedOptions,
      $input: sectionItems[0]?.$input || form
    };
  return [sectionRule]
}
function getEducationRules() {
  return getSectionRules(_enums.FIELD_TYPE.EDUCATION, "educations", "Education")
}
function getEmploymentRules() {
  return getSectionRules(_enums.FIELD_TYPE.EMPLOYMENT, "experiences", "Employment")
}
function sortFieldsByOrder(fields, order) {
  return [...fields].sort((fieldA, fieldB) => {
    let orderA = order[fieldA.label] || 999,
      orderB = order[fieldB.label] || 999;
    return orderA - orderB
  })
}
function sortEducationFields(fields) {
  return sortFieldsByOrder(fields, {
    School: 1,
    Degree: 2,
    Major: 3,
    "Start Date - Month": 4,
    "Start Date - Year": 5,
    "End Date - Month": 6,
    "End Date - Year": 7,
    Current: 8
  })
}
function sortEmploymentFields(fields) {
  return sortFieldsByOrder(fields, {
    Company: 1,
    Position: 2,
    "Description (optional)": 3,
    "Start Date - Month": 4,
    "Start Date - Year": 5,
    "End Date - Month": 6,
    "End Date - Year": 7,
    Current: 8
  })
}
function getFieldValue(input, type) {
  if (type === _enums.FIELD_TYPE.TEXT) return (input.value || "").trim();
  if (type === _enums.FIELD_TYPE.CHECKBOX) return input.checked ? "Yes" : "No";
  if (type === _enums.FIELD_TYPE.SELECT) {
    let selectElement = input;
    if ("SELECT" === selectElement.tagName) return selectElement.value || "";
    let combobox = selectElement;
    if ("combobox" === combobox.getAttribute("role")) {
      let activeDescendantId = combobox.getAttribute("aria-activedescendant");
      if (activeDescendantId) {
        let activeOption = document.getElementById(activeDescendantId);
        if (activeOption) {
          let activeText = normalizeText(activeOption.textContent || "");
          if (activeText) return activeText
        }
      }
      let listboxId = combobox.getAttribute("aria-controls");
      if (listboxId) {
        let listbox = document.getElementById(listboxId);
        if (listbox) {
          let selectedOption = listbox.querySelector('[role="option"][aria-selected="true"]');
          if (selectedOption) {
            let selectedText = normalizeText(selectedOption.textContent || "");
            if (selectedText) return selectedText
          }
        }
      }
      let selectContainer = combobox.closest('[data-baseweb="select"]');
      if (selectContainer) {
        let valueElement = selectContainer.querySelector("[value]");
        if (valueElement) {
          let containerValue = valueElement.getAttribute("value") || normalizeText(valueElement.textContent || "");
          if (containerValue) return containerValue
        }
      }
      return combobox.value || ""
    }
    return selectElement.value || ""
  }
  if (type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radioGroup = input.closest('[role="radiogroup"]');
    if (!radioGroup) return "";
    let checkedRadio = radioGroup.querySelector('input[type="radio"]:checked');
    if (!checkedRadio) return "";
    let radioLabel = checkedRadio.closest('label[data-baseweb="radio"]');
    return radioLabel ? (radioLabel.textContent || "").trim() : checkedRadio.value || ""
  }
  return ""
}
async function getFormSnapshotFromRules(rules) {
  let snapshot = {},
    connectedRules = rules.filter(rule => {
      let ruleInput = rule.$input;
      return !!ruleInput && !!ruleInput.isConnected
    });
  for (let connectedRule of connectedRules) {
    if (connectedRule.type === _enums.FIELD_TYPE.EDUCATION || connectedRule.type === _enums.FIELD_TYPE.EMPLOYMENT) continue;
    let input = connectedRule.$input;
    if (!input
      || connectedRule.type !== _enums.FIELD_TYPE.RADIOGROUP
        && (input.disabled || input.hasAttribute("disabled") || input.hasAttribute("readonly")))
      continue;
    let value = getFieldValue(input, connectedRule.type);
    connectedRule.label && null !== value && (snapshot[connectedRule.label] = value)
  }
  let sectionSnapshot = getEduAndEmploymentSnapshot();
  return sectionSnapshot ? { ...snapshot, ...sectionSnapshot } : snapshot
}
async function getFormSnapshotWithEducationAndEmployment() {
  let formSnapshot = await getFormSnapshot(),
    sectionSnapshot = getEduAndEmploymentSnapshot();
  return sectionSnapshot ? { ...formSnapshot, ...sectionSnapshot } : formSnapshot
}
