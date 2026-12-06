var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "TEAMTAILOR_APPLICATION_FORM_SELECTOR",
    () => TEAMTAILOR_APPLICATION_FORM_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR",
    () => TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR
  ),
  parcelHelpers.export(exports, "getRequiredConsentRules", () => getRequiredConsentRules),
  parcelHelpers.export(
    exports,
    "waitForApplicationFormReady",
    () => waitForApplicationFormReady
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getCoverLetterStatus", () => getCoverLetterStatus),
  parcelHelpers.export(exports, "getTeamtailorRuleForTests", () => getTeamtailorRuleForTests),
  parcelHelpers.export(
    exports,
    "getTeamtailorPhoneSnapshotForTests",
    () => getTeamtailorPhoneSnapshotForTests
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _location = require("./location"),
  _enums = require("~core/enums"),
  _observer = require("~contents/methods/observer"),
  _xpath = require("~core/xpath"),
  _phoneCountryCode = require("./phone-country-code");
let TEAMTAILOR_APPLICATION_FORM_SELECTOR = "dd-frame#application_form",
  TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR = 'textarea[name="candidate[job_applications_attributes][0][cover_letter]"], textarea[id="candidate_job_applications_attributes_0_cover_letter"]',
  CONSENT_CHECKBOX_SELECTOR = 'input[type="checkbox"][name="candidate[consent_given]"], input[type="checkbox"][name="candidate[consent_given_future_jobs]"]';
function getRequiredConsentRules() {
  let formRoot = getApplicationForm() || document;
  return Array.from(formRoot.querySelectorAll(CONSENT_CHECKBOX_SELECTOR))
    .flatMap(checkbox => {
      let checkboxLabel = checkbox.labels?.[0];
      return !checkboxLabel
        || checkbox.matches(":disabled")
        || !(checkbox.required || "true" === checkbox.getAttribute("aria-required") || isRequiredLabel(checkboxLabel))
        ? []
        : [
          {
            label: "candidate[consent_given]" === checkbox.name ? "Application consent" : "Future opportunities consent",
            type: _enums.FIELD_TYPE.CHECKBOX,
            required: true,
            options: [],
            $input: checkbox,
            $label: checkboxLabel,
            $checkboxs: [checkbox]
          }
        ]
    })
}
function getApplicationForm() {
  return document.querySelector(TEAMTAILOR_APPLICATION_FORM_SELECTOR)
}
function isApplicationFormReady() {
  let applicationForm = getApplicationForm();
  return !applicationForm
    || !!applicationForm.querySelector(`[data-controller*="forms--inputs"], .z-phone-input-flag, ${TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR}`)
}
async function waitForApplicationFormReady() {
  let applicationForm = getApplicationForm();
  !applicationForm
    || isApplicationFormReady()
    || (applicationForm.scrollIntoView({ block: "center", inline: "nearest" }),
      await (0, _observer.waitForCondition)(
        () => isApplicationFormReady(),
        { timeout: 8e3, interval: 100, observeTarget: applicationForm }
      ))
}
async function extractRules() {
  await waitForApplicationFormReady();
  let rules = [],
    fieldContainers = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class,"z-phone-input-flag") or contains(@data-controller,"forms--inputs") or (input[@data-controller="phone-input"] and not(ancestor::div[contains(@class,"z-phone-input-flag")]))]');
  for (let container of fieldContainers) {
    let rule = await extractFieldRule(container);
    rule && (Array.isArray(rule) ? rules.push(...rule) : rules.push(rule))
  }
  return rules
}
function getCoverLetterStatus() {
  let coverLetterTextarea = document.querySelector(TEAMTAILOR_COVER_LETTER_TEXTAREA_SELECTOR);
  if (!coverLetterTextarea) return "";
  let textInputWrapper = coverLetterTextarea.closest('[data-controller*="forms--inputs--text"]');
  if (!textInputWrapper) return "";
  let coverLetterLabel = findFieldLabel(textInputWrapper);
  return coverLetterLabel ? isRequiredLabel(coverLetterLabel) ? "required" : "optional" : ""
}
async function extractFieldRule(container) {
  let labelElement = findFieldLabel(container);
  if (!labelElement) return null;
  let labelText = labelElement.textContent?.trim().split("*")[0];
  if (!labelText) return null;
  let isPhoneField = container.classList.contains("z-phone-input-flag")
    || !!container.querySelector('input[data-controller="phone-input"]');
  if (isPhoneField) {
    let phoneInput = container.querySelector('input[data-controller="phone-input"]');
    if (!phoneInput) return null;
    let isPhoneRequired = isRequiredLabel(labelElement),
      countryButton = findPhoneCountryButton(container, phoneInput),
      phoneRule = {
        label: labelText || "Phone",
        type: _enums.FIELD_TYPE.TEXT,
        required: isPhoneRequired,
        $input: phoneInput,
        $label: labelElement
      };
    return countryButton
      ? [
        {
          label: "Phone Country Code",
          type: _enums.FIELD_TYPE.SELECT,
          required: isPhoneRequired,
          options: getPhoneCountryOptions(countryButton),
          $input: countryButton,
          $label: labelElement
        },
        phoneRule
      ]
      : phoneRule
  }
  let controllerName = container.getAttribute("data-controller") || "",
    inputKind = "",
    inputKindMatch = controllerName.match(/forms--inputs--(\w+)/);
  inputKindMatch && (inputKind = inputKindMatch[1]);
  let fieldType = null;
  switch (inputKind) {
    case "range": {
      let rangeInput = container.querySelector('input[type="range"]');
      if (!rangeInput || rangeInput.disabled) return null;
      let stepHint = "any" === rangeInput.step ? "" : `, in increments of ${rangeInput.step || "1"}`,
        unitHint = rangeInput.dataset.unit ? `. Unit: ${rangeInput.dataset.unit}` : "";
      return {
        label: labelText.trim(),
        type: _enums.FIELD_TYPE.TEXT,
        required: rangeInput.required || isRequiredLabel(labelElement),
        description: `Enter a number from ${rangeInput.min || "0"} to ${rangeInput.max || "100"}${stepHint}${unitHint}. Leave blank if the answer cannot be represented exactly.`,
        $input: rangeInput,
        $label: labelElement
      }
    }
    case "location": {
      let locationInput = container.querySelector('[data-forms--inputs--location-target="input"]');
      if (!locationInput) return null;
      return {
        label: labelText,
        type: _enums.FIELD_TYPE.TEXT,
        required: isRequiredLabel(labelElement),
        $input: locationInput,
        $label: labelElement
      }
    }
    case "text":
      fieldType = _enums.FIELD_TYPE.TEXT;
      break;
    case "boolean":
      fieldType = _enums.FIELD_TYPE.RADIOGROUP;
      break;
    case "choice":
      fieldType = container.querySelector("button")
        ? _enums.FIELD_TYPE.SELECT
        : container.querySelector('input[type="radio"]') ? _enums.FIELD_TYPE.RADIOGROUP : _enums.FIELD_TYPE.CHECKBOX;
      break;
    case "upload":
      return null
  }
  if (!fieldType) return null;
  let input = null;
  if (fieldType === _enums.FIELD_TYPE.TEXT
    ? input = container.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="number"],input[type="date"],textarea')
    : fieldType === _enums.FIELD_TYPE.RADIOGROUP
      ? input = container.querySelector('input[type="radio"]')
      : fieldType === _enums.FIELD_TYPE.CHECKBOX
        ? input = container.querySelector('input[type="checkbox"]')
        : fieldType === _enums.FIELD_TYPE.SELECT && (input = container.querySelector('button[role="button"]')),
    !input || fieldType === _enums.FIELD_TYPE.CHECKBOX && input.matches(CONSENT_CHECKBOX_SELECTOR))
    return null;
  let isRequired = isRequiredLabel(labelElement), options = [];
  if (fieldType === _enums.FIELD_TYPE.SELECT) options = await getSelectOptions(input);
  else if (fieldType === _enums.FIELD_TYPE.RADIOGROUP) {
    let radios = getRadioInputs(container);
    options = getRadioOptionLabels(radios)
  } else if (fieldType === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxes = container.querySelectorAll('input[type="checkbox"]');
    checkboxes.length >= 1
      && (options = Array
        .from(checkboxes)
        .map(checkbox => {
          let checkboxLabel = findNextLabel(checkbox);
          return checkboxLabel?.textContent?.trim() || checkbox.value || ""
        })
        .filter(optionLabel => optionLabel))
  }
  return {
    label: labelText,
    type: fieldType,
    required: isRequired,
    options: options,
    $input: input,
    $radioParent: container
  }
}
function findPhoneCountryButton(container, phoneInput) {
  let phoneInputPrefix = phoneInput?.previousElementSibling,
    prefixButton = phoneInputPrefix?.querySelector("button");
  return prefixButton || container.querySelector("button")
}
function getSelectedPhoneCountryLabel(countryButton) {
  return countryButton ? (0, _phoneCountryCode.getSelectedTeamtailorPhoneCountryLabel)(countryButton) : ""
}
function getPhoneCountryOptions(countryButton) {
  return (0, _phoneCountryCode.getTeamtailorPhoneCountryOptions)(countryButton.nextElementSibling)
}
let getTeamtailorRuleForTests = extractFieldRule;
function getPhoneSnapshot(container, phoneLabel) {
  let phoneInput = container.querySelector('[data-controller="phone-input"]'),
    snapshot = {},
    countryButton = findPhoneCountryButton(container, phoneInput);
  return countryButton && (snapshot["Phone Country Code"] = getSelectedPhoneCountryLabel(countryButton)),
    phoneInput && (snapshot[phoneLabel] = phoneInput.value || ""),
    Object.keys(snapshot).length > 0 ? snapshot : null
}
let getTeamtailorPhoneSnapshotForTests = getPhoneSnapshot;
function findFieldLabel(container) {
  let rangeLabel = container.querySelector(':scope[data-controller~="forms--inputs--range"] input[type="range"]')?.labels?.[0];
  if (rangeLabel) return rangeLabel;
  let previousSibling = container.previousElementSibling;
  if (previousSibling && ("LABEL" === previousSibling.tagName || "LEGEND" === previousSibling.tagName)) return previousSibling;
  if (container) {
    let innerLabel = container.querySelector("label") || container.querySelector("legend");
    if (innerLabel) return innerLabel
  }
  let containerId = container.id;
  if (containerId) {
    let linkedLabel = document.querySelector(`label[for="${containerId}"]`) || document.querySelector(`legend[for="${containerId}"]`);
    if (linkedLabel) return linkedLabel
  }
  return null
}
function findNextLabel(input) {
  let sibling = input.nextElementSibling;
  for (; sibling;) {
    if ("LABEL" === sibling.tagName) return sibling;
    sibling = sibling.nextElementSibling
  }
  return null
}
function isRequiredLabel(label) {
  if (label) {
    let requiredSpan = label.querySelector("span");
    if (requiredSpan && requiredSpan.textContent?.trim().toLowerCase() === "required") return true
  }
  return !!(label && label.textContent?.includes("*"))
}
function getRadioInputs(container) {
  let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', container);
  return radios
}
function getRadioOptionLabels(radios) {
  let optionLabels = [];
  for (let radio of radios) {
    let radioLabel = findNextLabel(radio),
      labelText = radioLabel?.textContent?.trim() || radio.value || "";
    labelText && optionLabels.push(labelText)
  }
  return optionLabels
}
async function getSelectOptions(selectTrigger) {
  let options = [];
  if ("SELECT" === selectTrigger.tagName)
    return Array.from(selectTrigger.options)
      .forEach(option => {
        option.value && "" !== option.value && options.push(option.textContent?.trim() || option.value)
      }),
      options;
  let dropdown = selectTrigger.nextElementSibling;
  if (dropdown && "DIV" === dropdown.tagName) {
    let optionButtons = dropdown.querySelectorAll("button");
    optionButtons.forEach(button => {
      let textDiv = button.querySelector("div");
      if (textDiv) {
        let optionText = textDiv.textContent?.trim();
        optionText && options.push(optionText)
      }
    })
  }
  return options
}
function getFormSnapshot() {
  let snapshot = {},
    fieldContainers = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class,"z-phone-input-flag") or contains(@data-controller,"forms--inputs") or (input[@data-controller="phone-input"] and not(ancestor::div[contains(@class,"z-phone-input-flag")]))]');
  for (let container of fieldContainers) {
    let labelElement = findFieldLabel(container);
    if (!labelElement) continue;
    let labelText = labelElement.textContent?.trim().split("*")[0]?.trim();
    if (!labelText) continue;
    let fieldValue = "",
      isPhoneField = container.classList.contains("z-phone-input-flag")
        || !!container.querySelector('input[data-controller="phone-input"]');
    if (isPhoneField) {
      Object.assign(snapshot, getPhoneSnapshot(container, labelText) || {});
      continue
    }
    {
      let controllerName = container.getAttribute("data-controller") || "",
        inputKindMatch = controllerName.match(/forms--inputs--(\w+)/),
        inputKind = inputKindMatch ? inputKindMatch[1] : "";
      switch (inputKind) {
        case "range": {
          let rangeInput = container.querySelector('input[type="range"]');
          "false" !== container.getAttribute("data-forms--inputs--range-changed-value")
            && (fieldValue = rangeInput?.value || "");
          break
        }
        case "location": {
          let locationInput = container.querySelector('[data-forms--inputs--location-target="input"]');
          fieldValue = locationInput ? (0, _location.readTeamtailorLocationValue)(locationInput) : "";
          break
        }
        case "text": {
          let textInput = container.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="date"], textarea');
          textInput && (fieldValue = textInput.value || "");
          break
        }
        case "boolean": {
          let checkedBooleanRadio = container.querySelector('input[type="radio"]:checked');
          if (checkedBooleanRadio) {
            let booleanLabel = document.querySelector(`label[for="${checkedBooleanRadio.id}"]`);
            fieldValue = booleanLabel?.textContent?.trim() || checkedBooleanRadio.value || ""
          }
          break
        }
        case "choice":
          if (container.querySelector("button")) {
            let selectButton = container.querySelector("button"),
              dropdown = selectButton.nextElementSibling;
            if (dropdown && "DIV" === dropdown.tagName) {
              let selectedButton = dropdown.querySelector('button[aria-selected="true"], button.selected');
              if (selectedButton) {
                let selectedTextDiv = selectedButton.querySelector("div");
                fieldValue = selectedTextDiv?.textContent?.trim() || ""
              }
            }
          } else if (container.querySelector('input[type="radio"]')) {
            let checkedChoiceRadio = container.querySelector('input[type="radio"]:checked');
            if (checkedChoiceRadio) {
              let choiceLabel = document.querySelector(`label[for="${checkedChoiceRadio.id}"]`);
              fieldValue = choiceLabel?.textContent?.trim() || checkedChoiceRadio.value || ""
            }
          } else {
            let checkedCheckboxes = container.querySelectorAll('input[type="checkbox"]:checked'),
              checkedLabels = [];
            checkedCheckboxes.forEach(checkbox => {
              let checkboxLabel = findNextLabel(checkbox),
                optionText = checkboxLabel?.textContent?.trim() || checkbox.value || "";
              optionText && checkedLabels.push(optionText)
            }),
              fieldValue = checkedLabels.join(", ")
          }
          break;
        case "upload":
          continue;
        default: {
          let field = container.querySelector("input, select, textarea");
          if (field) {
            if ("INPUT" === field.tagName) {
              let inputElement = field;
              if ("checkbox" === inputElement.type) fieldValue = inputElement.checked ? "Yes" : "No";
              else if ("radio" === inputElement.type) {
                let checkedRadio = container.querySelector('input[type="radio"]:checked');
                if (checkedRadio) {
                  let radioLabel = document.querySelector(`label[for="${checkedRadio.id}"]`);
                  fieldValue = radioLabel?.textContent?.trim() || checkedRadio.value || ""
                }
              } else fieldValue = inputElement.value || ""
            } else if ("SELECT" === field.tagName) {
              let selectElement = field;
              fieldValue = selectElement.options[selectElement.selectedIndex]?.textContent?.trim() || ""
            } else if ("TEXTAREA" === field.tagName) {
              let textareaElement = field;
              fieldValue = textareaElement.value || ""
            }
          }
        }
      }
    }
    labelText && (snapshot[labelText] = fieldValue)
  }
  return snapshot
}
