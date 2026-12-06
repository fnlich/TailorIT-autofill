var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "KULA_MONTH_YEAR_DATE_DESCRIPTION",
    () => KULA_MONTH_YEAR_DATE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _phoneCountryCode = require("./phone-country-code");
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function isGenericLabel(text) {
  let normalized = normalizeText(text).toLowerCase();
  return !normalized || /^(yes|no|select|select\.{0,3}|upload file|add|input|choose|option)$/i.test(normalized)
}
function getAriaLabelledByText(element) {
  let labelIds = (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
  if (0 === labelIds.length) return "";
  let labelTexts = labelIds.map(labelId => normalizeText(document.getElementById(labelId)?.textContent))
    .filter(text => text && !isGenericLabel(text));
  return normalizeText(labelTexts.join(" "))
}
function isAddressLabel(label) {
  return /^address$/i.test(label.trim())
}
let KULA_MONTH_YEAR_DATE_DESCRIPTION = "Return month and year only in MMM YYYY format, for example: Jul 2026. Do not include a day.";
function isKulaDateInput(input) {
  return input.classList.contains("kula-date-field-input-trigger")
    || null !== input.closest(".kula-date-field-shell")
    || null !== input.closest(".react-datepicker-wrapper")
}
function getDateDescription(label, input) {
  if (isKulaDateInput(input) && /^(start date|end date|graduation date)$/i.test(label.trim())) return KULA_MONTH_YEAR_DATE_DESCRIPTION
}
function isFieldRequired(field) {
  if (field.hasAttribute("required") || "true" === field.getAttribute("aria-required")) return true;
  let formControl = field.closest(".chakra-form-control, [class*='form-control']");
  if (formControl) {
    let labelElement = formControl.querySelector("label, p.chakra-text");
    if (labelElement && /\*/.test(labelElement.textContent || "")) return true
  }
  let testIdContainer = field.closest("[data-test-id]");
  if (testIdContainer) {
    let questionElement = testIdContainer.querySelector("p.chakra-text, p");
    if (questionElement && /\*/.test(questionElement.textContent || "")) return true
  }
  return false
}
function stripDropdownSuffix(text) {
  return text.replace(
      /\s*(No options available|Add and select\s*["'""][^"'"]*["'""]|Add and select\s*"[^"]*"|Type to search\.{0,3})$/i,
      ""
    )
    .trim()
}
function getAdditionalInfoHelperText(field) {
  if (!/^additional_info\./.test(field.getAttribute("name") || "")) return "";
  let formControl = field.closest(".chakra-form-control"),
    helperTexts = Array
      .from(formControl?.querySelectorAll(".chakra-form__helper-text") || [])
      .map(helperText => normalizeText(helperText.textContent))
      .filter(Boolean);
  return 1 === helperTexts.length ? helperTexts[0] : ""
}
function getFormControlLabel(field, fieldKind = "text") {
  let helperText = getAdditionalInfoHelperText(field);
  if (helperText) return helperText;
  let formControl = field.closest(".chakra-form-control, [class*='form-control']");
  if (!formControl) return "";
  let labelElement = formControl.querySelector("label, p.chakra-text");
  if (labelElement) {
    let labelClone = labelElement.cloneNode(true);
    labelClone.querySelectorAll('[aria-hidden="true"]').forEach(hiddenNode => hiddenNode.remove());
    let labelText = normalizeText(labelClone.textContent).replace(/\*+$/, "").trim();
    if (labelText && !isGenericLabel(labelText)) return labelText
  }
  let controlText = normalizeText(formControl.textContent);
  return controlText
    ? (controlText = stripDropdownSuffix(controlText),
      "radio" === fieldKind && (controlText = controlText.replace(/\*?\s*(yes\s*no)$/i, "")),
      "select" === fieldKind && (controlText = controlText.replace(/\s*select\.{0,3}$/i, "")),
      isGenericLabel(controlText = normalizeText(controlText).replace(/\*+$/g, "").trim()) ? "" : controlText)
    : ""
}
function getContainerLabel(field) {
  let container = field.closest("fieldset, section, li, div");
  if (!container) return "";
  let ariaLabel = normalizeText(field.getAttribute("aria-label"));
  if (ariaLabel && !isGenericLabel(ariaLabel)) return ariaLabel;
  let labelledByText = getAriaLabelledByText(field);
  if (labelledByText) return labelledByText;
  let formControlLabel = getFormControlLabel(field);
  if (formControlLabel) return formControlLabel;
  let legend = container.querySelector("legend");
  if (legend) {
    let legendText = normalizeText(legend.textContent);
    if (!isGenericLabel(legendText)) return legendText
  }
  let nearbyText = Array
    .from(container.querySelectorAll("label, h1, h2, h3, h4, h5, h6, p, span, div"))
    .map(node => normalizeText(node.textContent))
    .find(text => text.length > 3 && text.length < 180 && !isGenericLabel(text));
  return nearbyText || ""
}
function getFieldLabel(field) {
  let helperText = getAdditionalInfoHelperText(field);
  if (helperText) return helperText;
  let fieldId = field.id;
  if (fieldId) {
    let forLabel = document.querySelector(`label[for="${fieldId}"]`),
      forLabelText = normalizeText(forLabel?.textContent);
    if (forLabelText && !isGenericLabel(forLabelText)) return forLabelText
  }
  let ariaLabel = normalizeText(field.getAttribute("aria-label"));
  if (ariaLabel && !isGenericLabel(ariaLabel)) return ariaLabel;
  let labelledByText = getAriaLabelledByText(field);
  if (labelledByText) return labelledByText;
  let wrappingLabel = field.closest("label"),
    wrappingLabelText = normalizeText(wrappingLabel?.textContent);
  if (wrappingLabelText && !isGenericLabel(wrappingLabelText)) return wrappingLabelText;
  let container = field.closest("div, li, fieldset, section"),
    containerLabel = container?.querySelector("label"),
    containerLabelText = normalizeText(containerLabel?.textContent);
  return containerLabelText && !isGenericLabel(containerLabelText) ? containerLabelText : getContainerLabel(field)
}
function isHidden(element) {
  let style = getComputedStyle(element);
  return "none" === style.display || "hidden" === style.visibility || 0 === element.getClientRects().length
}
async function extractReactSelectOptions(input) {
  input.focus(),
    await (0, _delay.delay)(100),
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", keyCode: 40, bubbles: true })),
    await (0, _delay.delay)(300);
  let selectContainer = input.closest('[class*="-container"]'),
    menu = selectContainer?.querySelector('[class*="-menu"]');
  menu || (menu = document.querySelector('[class*="-menu"]'));
  let options = [];
  return menu
    && menu.querySelectorAll('[class*="-option"]')
      .forEach(optionElement => {
        let optionText = normalizeText(optionElement.textContent);
        optionText && options.push(optionText)
      }),
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })),
    await (0, _delay.delay)(100),
    options
}
function isInsideRepeatableSection(element) {
  return !!element.closest('div[data-test-id="education"], div[data-test-id="experience"]')
}
async function collectFieldRules(root, seenKeys, skipRepeatableSections = false) {
  let seen = seenKeys ?? new Set,
    rules = [],
    fields = Array.from(root.querySelectorAll("input, textarea, select"))
      .filter(candidate => !("textarea" === candidate.tagName.toLowerCase() && "g-recaptcha-response" === candidate.getAttribute("name")
          || "hidden" === candidate.type
          || skipRepeatableSections && isInsideRepeatableSection(candidate))
        && !isHidden(candidate));
  for (let field of fields) {
    let label = getFieldLabel(field),
      fieldKey = `${label}::${field.getAttribute("name") || field.id || field.tagName}`;
    if (seen.has(fieldKey)) continue;
    let isRequired = isFieldRequired(field);
    if ("textarea" === field.tagName.toLowerCase()) {
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: label.replace(/\*/g, "").trim(),
        required: isRequired,
        $input: field,
        $label: null
      }),
        seen.add(fieldKey);
      continue
    }
    if ("select" === field.tagName.toLowerCase()) {
      let nativeOptions = Array.from(field.options).map(option => normalizeText(option.textContent)).filter(Boolean);
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: label.replace(/\*/g, "").trim(),
        required: isRequired,
        $input: field,
        $label: null,
        options: nativeOptions
      }),
        seen.add(fieldKey);
      continue
    }
    let input = field,
      inputType = (input.type || "text").toLowerCase();
    if ("file" === inputType) continue;
    if ("number" === inputType || /^additional_info\./.test(input.name) && input.closest('[data-test-id="number"]')) {
      rules.push({
        type: _enums.FIELD_TYPE.NUMBER,
        label: label.replace(/\*/g, "").trim(),
        required: isRequired,
        $input: input,
        $label: null,
        description: "Return only a numeric value accepted by this number field; do not return explanatory prose."
      }),
        seen.add(fieldKey);
      continue
    }
    let countryButton = (0, _phoneCountryCode.getKulaPhoneCountryButton)(input);
    if (countryButton) {
      let countryKey = `kula-phone-country::${input.id}`;
      seen.has(countryKey)
        || (rules.push({
          type: _enums.FIELD_TYPE.SELECT,
          label: _phoneCountryCode.KULA_PHONE_COUNTRY_CODE_LABEL,
          required: isRequired,
          $input: countryButton,
          $label: null,
          options: await (0, _phoneCountryCode.extractKulaPhoneCountryOptions)(countryButton)
        }),
          seen.add(countryKey)),
        rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: _phoneCountryCode.KULA_PHONE_LABEL,
          required: isRequired,
          $input: input,
          $label: null,
          description: _phoneCountryCode.KULA_LOCAL_PHONE_DESCRIPTION
        }),
        seen.add(fieldKey);
      continue
    }
    if ("radio" === inputType) {
      let groupName = input.name;
      if (!groupName) continue;
      let radios = Array.from(document.querySelectorAll(`input[type="radio"][name="${groupName}"]`)),
        radioOptions = radios.map(radio => normalizeText(radio.closest("label")?.textContent || radio.value || ""))
          .filter(Boolean),
        radioGroup = input.closest("fieldset, [role='radiogroup'], div, section"),
        legendText = normalizeText(radioGroup?.querySelector("legend, h1, h2, h3, h4, h5, h6, [data-testid*='question'], [class*='question']")?.textContent),
        radioControlLabel = getFormControlLabel(input, "radio"),
        radioFallbackLabel = getContainerLabel(input),
        groupLabel = normalizeText(legendText || radioControlLabel || radioFallbackLabel || label);
      if (isGenericLabel(groupLabel)) {
        let siblingText = normalizeText(radioGroup?.previousElementSibling?.textContent
          || radioGroup?.parentElement?.querySelector("label, p, h3, h4")?.textContent);
        siblingText && !isGenericLabel(siblingText) && (groupLabel = siblingText)
      }
      let radioKey = `radio::${groupName}`;
      seen.has(radioKey)
        || (rules.push({
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: groupLabel.replace(/\*/g, "").trim() || groupName,
          required: isRequired,
          $input: input,
          $radioParent: radioGroup,
          $label: null,
          options: radioOptions
        }),
          seen.add(radioKey));
      continue
    }
    if ("checkbox" === inputType) {
      let checkboxContainer = input.closest("fieldset, div, section"),
        checkboxes = Array.from(checkboxContainer?.querySelectorAll('input[type="checkbox"]') || [input]),
        checkboxOptions = checkboxes.map(checkbox => normalizeText(checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label") || ""))
          .filter(Boolean),
        checkboxKey = `checkbox::${input.name || label}`;
      seen.has(checkboxKey)
        || (rules.push({
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: label.replace(/\*/g, "").trim() || "Checkbox",
          required: isRequired,
          $checkboxs: checkboxes,
          $input: checkboxes[0],
          $label: null,
          options: checkboxOptions
        }),
          seen.add(checkboxKey));
      continue
    }
    if ("text" === inputType) {
      let placeholder = normalizeText(input.getAttribute("placeholder"));
      if (placeholder && /search/i.test(placeholder)) {
        let searchLabel = label.replace(/\*/g, "").trim() || placeholder || input.name || "Search",
          searchKey = `search::${searchLabel}`;
        seen.has(searchKey)
          || (rules.push({
            type: _enums.FIELD_TYPE.SEARCH,
            label: searchLabel,
            required: isRequired,
            $input: input,
            $label: null,
            ...isAddressLabel(searchLabel)
              && {
                description: "Format: City, State/Province, Country (e.g. Angus, Ontario, Canada)"
              }
          }),
            seen.add(searchKey));
        continue
      }
    }
    if (input.id.includes("react-select") || "combobox" === input.getAttribute("role")) {
      let formControl = input.closest(".chakra-form-control, [class*='form-control']"),
        questionText = "",
        testIdContainer = input.closest("[data-test-id]");
      if (testIdContainer) {
        let questionElement = testIdContainer.querySelector("p.chakra-text, p");
        if (questionElement) {
          let questionClone = questionElement.cloneNode(true);
          questionClone.querySelectorAll("span, div").forEach(child => child.remove()),
            questionText = stripDropdownSuffix(normalizeText(questionClone.textContent))
        }
      }
      let directLabelText = normalizeText(formControl?.querySelector("label")?.textContent),
        ariaLabel = normalizeText(input.getAttribute("aria-label")),
        labelledByText = getAriaLabelledByText(input),
        selectControlLabel = getFormControlLabel(input, "select"),
        selectLabel = "";
      if (questionText && !isGenericLabel(questionText)
        ? selectLabel = questionText.replace(/\*/g, "").trim()
        : directLabelText && !isGenericLabel(directLabelText)
          ? selectLabel = directLabelText.replace(/\*/g, "").trim()
          : ariaLabel && !isGenericLabel(ariaLabel)
            ? selectLabel = ariaLabel.replace(/\*/g, "").trim()
            : labelledByText && !isGenericLabel(labelledByText)
              ? selectLabel = labelledByText.replace(/\*/g, "").trim()
              : selectControlLabel && !isGenericLabel(selectControlLabel)
                ? selectLabel = selectControlLabel.replace(/\*/g, "").trim()
                : label && !isGenericLabel(label) && (selectLabel = label.replace(/\*/g, "").trim()),
        !selectLabel) {
        let nearbyLabel = stripDropdownSuffix(normalizeText(input.closest("div, li, section")?.querySelector("label, p, h3, h4")?.textContent));
        nearbyLabel && !isGenericLabel(nearbyLabel) && (selectLabel = nearbyLabel.replace(/\*/g, "").trim())
      }
      if (!selectLabel) {
        let fallbackLabel = stripDropdownSuffix(getContainerLabel(input));
        selectLabel = fallbackLabel && !isGenericLabel(fallbackLabel) ? fallbackLabel : input.name || "Select"
      }
      let isSelectRequired = isFieldRequired(input);
      selectLabel && /preferred location/i.test(selectLabel) && (isSelectRequired = true);
      let isReadOnly = "true" === input.getAttribute("aria-readonly") || "none" === input.inputMode;
      if (isReadOnly) {
        let reactSelectKey = `react-select::${selectLabel || input.id.split("-input")[0]}`;
        if (!seen.has(reactSelectKey)) {
          let menuOptions = await extractReactSelectOptions(input);
          rules.push({
            type: _enums.FIELD_TYPE.SELECT,
            label: selectLabel,
            required: isSelectRequired,
            $input: input,
            $label: null,
            options: menuOptions
          }),
            seen.add(reactSelectKey)
        }
      } else {
        let reactSearchKey = `react-search::${selectLabel || input.id.split("-input")[0]}`;
        seen.has(reactSearchKey)
          || (rules.push({
            type: _enums.FIELD_TYPE.SEARCH,
            label: selectLabel,
            required: isSelectRequired,
            $input: input,
            $label: null,
            ...isAddressLabel(selectLabel)
              && {
                description: "Format: City, State/Province, Country (e.g. Angus, Ontario, Canada)"
              }
          }),
            seen.add(reactSearchKey))
      }
      continue
    }
    let textLabel = label.replace(/\*/g, "").trim() || input.name || "Text",
      dateDescription = getDateDescription(textLabel, input);
    dateDescription
      ? rules.push({
        type: _enums.FIELD_TYPE.DATE,
        label: textLabel,
        required: isRequired,
        $input: input,
        $label: null,
        description: dateDescription
      })
      : rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: textLabel,
        required: isRequired,
        $input: input,
        $label: null
      }),
      seen.add(fieldKey)
  }
  return rules
}
async function getEducationRules() {
  let educationSections = Array.from(document.querySelectorAll('div[data-test-id="education"]')),
    educationRules = [];
  for (let section of educationSections) {
    let childRules = await collectFieldRules(section);
    educationRules.push({
      type: _enums.FIELD_TYPE.EDUCATION,
      label: "Education",
      required: false,
      children: childRules,
      options: childRules.map(child => ({
        label: child.label,
        type: child.type,
        options: child.options,
        ...child.description ? { description: child.description } : {}
      }))
    })
  }
  return educationRules
}
async function getExperienceRules() {
  let experienceSections = Array.from(document.querySelectorAll('div[data-test-id="experience"]')),
    experienceRules = [];
  for (let section of experienceSections) {
    let childRules = await collectFieldRules(section);
    experienceRules.push({
      type: _enums.FIELD_TYPE.EMPLOYMENT,
      label: "Experience",
      required: false,
      children: childRules,
      options: childRules.map(child => ({
        label: child.label,
        type: child.type,
        options: child.options,
        ...child.description ? { description: child.description } : {}
      }))
    })
  }
  return experienceRules
}
async function getRules() {
  let seenKeys = new Set,
    rules = await collectFieldRules(document.body, seenKeys, true),
    educationRules = await getEducationRules();
  educationRules.length > 0 && rules.push(educationRules[0]);
  let experienceRules = await getExperienceRules();
  return experienceRules.length > 0 && rules.push(experienceRules[0]),
    rules
}
function collectFieldValues(root, skipRepeatableSections = false) {
  let snapshot = {},
    seenKeys = new Set,
    cleanLabel = label => label.replace(/\*/g, "").trim(),
    fields = Array.from(root.querySelectorAll("input, textarea, select"))
      .filter(candidate => !("hidden" === candidate.type || skipRepeatableSections && isInsideRepeatableSection(candidate))
        && !isHidden(candidate));
  for (let field of fields) {
    if ("select" === field.tagName.toLowerCase()) {
      let select = field,
        selectLabel = cleanLabel(getFieldLabel(select));
      if (!selectLabel || seenKeys.has(selectLabel)) continue;
      seenKeys.add(selectLabel),
        snapshot[selectLabel] = select.options[select.selectedIndex]?.textContent?.trim() ?? "";
      continue
    }
    let input = field,
      inputType = (input.type || "text").toLowerCase();
    if ("file" === inputType) continue;
    let phoneContainer = (0, _phoneCountryCode.getKulaPhoneContainer)(input);
    if (phoneContainer) {
      let countryButton = (0, _phoneCountryCode.getKulaPhoneCountryButton)(input);
      countryButton
        && !seenKeys.has(_phoneCountryCode.KULA_PHONE_COUNTRY_CODE_LABEL)
        && (seenKeys.add(_phoneCountryCode.KULA_PHONE_COUNTRY_CODE_LABEL),
          snapshot[_phoneCountryCode.KULA_PHONE_COUNTRY_CODE_LABEL] = (0, _phoneCountryCode.getKulaSelectedPhoneCountry)(countryButton)),
        seenKeys.has(_phoneCountryCode.KULA_PHONE_LABEL)
          || (seenKeys.add(_phoneCountryCode.KULA_PHONE_LABEL),
            snapshot[_phoneCountryCode.KULA_PHONE_LABEL] = input.value.trim());
      continue
    }
    if (input.id.includes("react-select") || "combobox" === input.getAttribute("role")) {
      let selectContainer = input.closest('[class*="-container"]'),
        singleValue = selectContainer?.querySelector('[class*="-singleValue"], [class*="singleValue"], [class*="single-value"]'),
        comboboxLabel = cleanLabel(getFieldLabel(input));
      if (!comboboxLabel || seenKeys.has(comboboxLabel)) continue;
      seenKeys.add(comboboxLabel),
        snapshot[comboboxLabel] = singleValue?.textContent?.trim() ?? "";
      continue
    }
    if ("radio" === inputType) {
      let groupName = input.name;
      if (!groupName) continue;
      let radioKey = `radio::${groupName}`;
      if (seenKeys.has(radioKey)) continue;
      seenKeys.add(radioKey);
      let checkedRadio = root.querySelector(`input[type="radio"][name="${CSS.escape(groupName)}"]:checked`),
        radioLabel = cleanLabel(getFieldLabel(input));
      if (!radioLabel) continue;
      snapshot[radioLabel] = (checkedRadio?.closest("label")?.textContent ?? "").replace(/\s+/g, " ").trim();
      continue
    }
    if ("checkbox" === inputType) {
      let checkboxLabel = cleanLabel(getFieldLabel(input)),
        checkboxKey = `checkbox::${input.name || checkboxLabel}`;
      if (!checkboxLabel || seenKeys.has(checkboxKey)) continue;
      seenKeys.add(checkboxKey);
      let checkboxContainer = input.closest("fieldset, div, section"),
        checkboxes = Array.from(checkboxContainer?.querySelectorAll('input[type="checkbox"]') ?? [input]);
      snapshot[checkboxLabel] = checkboxes.filter(checkbox => checkbox.checked)
        .map(checkbox => (checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label") || "").replace(
            /\s+/g,
            " "
          )
          .trim());
      continue
    }
    let textLabel = cleanLabel(getFieldLabel(input));
    !textLabel || seenKeys.has(textLabel) || (seenKeys.add(textLabel),
      snapshot[textLabel] = input.value.trim())
  }
  return snapshot
}
function getFormSnapshot() {
  let pageValues = collectFieldValues(document.body, true),
    educationSections = Array.from(document.querySelectorAll('div[data-test-id="education"]')),
    educationValues = educationSections.map(section => collectFieldValues(section, false)),
    experienceSections = Array.from(document.querySelectorAll('div[data-test-id="experience"]')),
    experienceValues = experienceSections.map(section => collectFieldValues(section, false));
  return {
    url: window.location.href,
    ...pageValues,
    ...educationValues.length > 0 ? { education: educationValues } : {},
    ...experienceValues.length > 0 ? { experience: experienceValues } : {}
  }
}
