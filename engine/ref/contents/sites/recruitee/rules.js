var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _fiber = require("./fiber"),
  _salary = require("./salary"),
  _phoneCountryCode = require("./phone-country-code");
async function extractRules() {
  let rules = [],
    applyButton = (0, _xpath.getFirstOrderedNodeSafe)(
      './/button[@data-cy="apply-button-nav" or @data-cy="apply-button"]',
      document.body
    );
  applyButton && (applyButton.click(), await (0, _delay.delay)(500));
  let fieldContainers = (0, _xpath.getOrderedNodesSafe)(
    ".//fieldset[not(ancestor::fieldset)]/div | .//fieldset[not(ancestor::fieldset)]/section",
    document.body
  );
  for (let fieldContainer of fieldContainers) {
    let labelSections = [],
      seenLabels = new Set,
      candidateLabel = (0, _xpath.getFirstOrderedNodeSafe)("./label[@for]", fieldContainer);
    if (candidateLabel) {
      let fieldSection = (0, _xpath.getFirstOrderedNodeSafe)("./div", fieldContainer);
      fieldSection && labelSections.push({ labelElement: candidateLabel, section: fieldSection }),
        seenLabels.add(candidateLabel)
    }
    let subSections = (0, _xpath.getOrderedNodesSafe)("./div | .//section", fieldContainer);
    if (subSections.length > 0)
      for (let subSection of subSections) {
        let choiceFieldset = (0, _xpath.getFirstOrderedNodeSafe)(
          './/fieldset[.//input[@type="radio"] or .//input[@type="checkbox"]][not(.//fieldset[.//input[@type="radio"] or .//input[@type="checkbox"]])]',
          subSection
        );
        if (choiceFieldset)
          (candidateLabel = (0, _xpath.getFirstOrderedNodeSafe)("./legend", choiceFieldset))
            && !seenLabels.has(candidateLabel)
            && (labelSections.push({ labelElement: candidateLabel, section: subSection }),
              seenLabels.add(candidateLabel));
        else {
          let forLabels = (0, _xpath.getOrderedNodesSafe)(".//label[@for]", subSection);
          for (let forLabel of forLabels) {
            if (seenLabels.has(forLabel)) continue;
            let labelWrapper = forLabel.closest("div");
            labelWrapper
              && subSection.contains(labelWrapper)
              && (labelSections.push({ labelElement: forLabel, section: labelWrapper }),
                seenLabels.add(forLabel))
          }
        }
      }
    for (let{ labelElement: labelElement, section: section }of labelSections) {
      let isRequired = false,
        requiredMarker = (0, _xpath.getFirstOrderedNodeSafe)(
          './/span[contains(@title, "This field is required and can not be left empty.")]',
          labelElement
        );
      requiredMarker && (isRequired = true);
      let labelText = labelElement.textContent?.trim().replace("*", "") || "";
      if ("" === labelText.trim()) continue;
      let fieldRules = await getRule(section, labelText.trim(), isRequired, labelElement);
      fieldRules && rules.push(...fieldRules)
    }
  }
  return rules
}
function isElementVisible(element) {
  if (!element.isConnected || element.matches(":disabled")) return false;
  let currentElement = element;
  for (; currentElement;) {
    let computedStyle = window.getComputedStyle(currentElement);
    if (currentElement.hidden
      || "none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "collapse" === computedStyle.visibility)
      return false;
    currentElement = currentElement.parentElement
  }
  return true
}
async function getRule(section, label, isRequired, labelElement) {
  if (!isElementVisible(section)) return null;
  let select = section.querySelector("select");
  if (select)
    return !isElementVisible(select) || select.multiple
      ? null
      : [
        {
          type: _enums.FIELD_TYPE.SELECT,
          label: label,
          required: isRequired,
          options: Array
            .from(select.options)
            .filter(option => !option.disabled && !option.closest("optgroup")?.disabled)
            .map(option => option.textContent?.trim() || option.value),
          $input: select,
          $label: labelElement
        }
      ];
  let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', section);
  if (radios.length > 0) {
    let radioOptions = radios.map(radio => {
        let radioLabel = section.querySelector(`label[for="${radio.id}"]`),
          labelSpan = radioLabel?.querySelector("span:last-child");
        return labelSpan?.textContent?.trim() || ""
      })
      .filter(Boolean);
    return radioOptions.length > 0
      ? [
        {
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: label,
          required: isRequired,
          options: radioOptions,
          $input: radios[0],
          $label: labelElement,
          $radioParent: section
        }
      ]
      : null
  }
  let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', section);
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => {
        let checkboxLabel = section.querySelector(`label[for="${checkbox.id}"]`),
          labelSpan = checkboxLabel?.querySelector("span:last-child");
        return labelSpan?.textContent?.trim() || ""
      })
      .filter(Boolean);
    if (checkboxOptions.length > 0)
      return [
        {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: label,
          required: isRequired,
          $checkboxs: checkboxes,
          $input: checkboxes[0],
          $label: labelElement,
          options: checkboxOptions
        }
      ]
  }
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    './/input[not(@type="hidden") and not(@type="radio") and not(@type="checkbox") and not(@type="file")] | .//textarea',
    section
  );
  if (!textInput || !isElementVisible(textInput)) return null;
  let phoneRules = await getPhoneRules(textInput, label, isRequired, labelElement);
  return phoneRules
    || [
      {
        label: label,
        required: isRequired,
        type: _enums.FIELD_TYPE.TEXT,
        $input: textInput,
        $label: labelElement,
        description: (0, _salary.getRecruiteeSalaryDescription)(label)
      }
    ]
}
async function getPhoneRules(input, label, isRequired, labelElement) {
  let phoneInput = input;
  if ("tel" !== String(phoneInput.type || "").toLowerCase() || "candidate.phone" !== phoneInput.name || !phoneInput.id)
    return null;
  let phoneInputContainer = phoneInput.closest(".PhoneInput");
  if (!phoneInputContainer) return null;
  let countryButtonId = `country-select-${phoneInput.id}`,
    countryButton = phoneInputContainer.querySelector(`#${escapeCssIdentifier(countryButtonId)}`);
  if (!countryButton || countryButton.id !== countryButtonId || "BUTTON" !== countryButton.tagName.toUpperCase()) return null;
  let countries = [];
  try {
    let fiberResult = await (0, _fiber.getRecruiteePhoneCountriesViaFiber)(countryButton);
    fiberResult.success && Array.isArray(fiberResult.options) && (countries = fiberResult.options)
  } catch (error) {
    console.warn("[recruitee] Failed to read phone countries via Fiber", error)
  }
  let phoneState = {};
  return [
    {
      type: _enums.FIELD_TYPE.SELECT,
      label: _phoneCountryCode.RECRUITEE_PHONE_COUNTRY_CODE_LABEL,
      required: isRequired,
      options: countries.map(_phoneCountryCode.formatRecruiteePhoneCountryOption),
      $input: countryButton,
      $label: labelElement,
      __recruiteePhoneField: "country",
      __recruiteePhoneCountries: countries,
      __recruiteePhoneState: phoneState
    },
    {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      description: _phoneCountryCode.RECRUITEE_LOCAL_PHONE_DESCRIPTION,
      $input: phoneInput,
      $label: labelElement,
      __recruiteePhoneField: "number",
      __recruiteePhoneState: phoneState
    }
  ]
}
function escapeCssIdentifier(value) {
  return "undefined" != typeof CSS && "function" == typeof CSS.escape
    ? CSS.escape(value)
    : value.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1")
}
function getFormSnapshot(rules) {
  let snapshot = {}, dialCodeByState = new Map;
  for (let rule of rules) {
    let label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label))
      && !rule.__machineOnly
      && rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT)
      try {
        let phoneRule = rule;
        if (phoneRule.__recruiteePhoneField) {
          if (!isPhoneRuleReadable(phoneRule)) continue;
          snapshot[label] = getPhoneSnapshotValue(phoneRule, dialCodeByState);
          continue
        }
        let choiceInputs = getChoiceInputs(rule);
        if (choiceInputs) {
          snapshot[label] = choiceInputs
            .filter(isReadableInput)
            .filter(choice => choice.checked)
            .map(getChoiceLabel)
            .filter(Boolean)
            .join(", ");
          continue
        }
        let input = rule.$input;
        if (!isReadableInput(input)) continue;
        snapshot[label] = readInputValue(input)
      } catch (error) {
        console.warn(`[recruitee] Failed to read snapshot field "${label}"`, error)
      }
  }
  return snapshot
}
function getPhoneSnapshotValue(rule, dialCodeByState) {
  if ("country" === rule.__recruiteePhoneField) {
    let{ accessibleCountry: accessibleCountry, matchedCountry: matchedCountry } = resolveAccessibleCountry(rule.$input, rule.__recruiteePhoneCountries || []),
      countryDialCode = matchedCountry
        ? (0, _phoneCountryCode.getRecruiteeDialCode)(matchedCountry.dialCode)
        : getExplicitDialCode(rule.__recruiteePhoneState);
    return rule.__recruiteePhoneState && countryDialCode && dialCodeByState.set(rule.__recruiteePhoneState, countryDialCode),
      matchedCountry ? (0, _phoneCountryCode.formatRecruiteePhoneCountryOption)(matchedCountry) : accessibleCountry
  }
  let phoneValue = String(rule.$input?.value || ""),
    dialCode = rule.__recruiteePhoneState ? dialCodeByState.get(rule.__recruiteePhoneState) : undefined;
  return dialCode && hasDialCodePrefix(phoneValue, dialCode)
    ? (0, _phoneCountryCode.readRecruiteeNationalNumber)(phoneValue, dialCode)
    : phoneValue
}
function getExplicitDialCode(phoneState) {
  return phoneState?.explicitCountryAttempted && phoneState.explicitCountryResolved && phoneState.dialCode
    ? (0, _phoneCountryCode.getRecruiteeDialCode)(phoneState.dialCode)
    : ""
}
function resolveAccessibleCountry(countryButton, countries) {
  if (!countryButton) return { accessibleCountry: "", matchedCountry: null };
  let candidateTexts = [
      countryButton.getAttribute?.("aria-label"),
      countryButton.getAttribute?.("title"),
      countryButton.textContent
    ].map(normalizeCountryButtonText)
    .filter(Boolean);
  for (let text of candidateTexts) {
    let matchedCountry = matchCountryOption(text, countries);
    if (matchedCountry) return { accessibleCountry: text, matchedCountry: matchedCountry }
  }
  return { accessibleCountry: candidateTexts[0] || "", matchedCountry: null }
}
function normalizeCountryButtonText(text) {
  return normalizeWhitespace(text).replace(/^Select country calling code:\s*/i, "")
}
function normalizeWhitespace(value) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()
}
function matchCountryOption(text, countries) {
  let normalizedText = (0, _phoneCountryCode.normalizeRecruiteePhoneText)(text);
  return normalizedText
    ? countries.find(country => (0, _phoneCountryCode.normalizeRecruiteePhoneText)(country.countryName) === normalizedText
        || (0, _phoneCountryCode.normalizeRecruiteePhoneText)(country.iso2) === normalizedText)
      || countries.find(country => {
        let normalizedName = (0, _phoneCountryCode.normalizeRecruiteePhoneText)(country.countryName);
        return !!(normalizedName && normalizedText === `${normalizedName}${normalizedName}`)
      })
      || (0, _phoneCountryCode.findRecruiteePhoneCountryOption)(text, countries)
    : null
}
function hasDialCodePrefix(phoneValue, dialCode) {
  return RegExp(`^\\s*\\+\\s*${dialCode}`).test(phoneValue)
}
function getChoiceInputs(rule) {
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) return Array.from(rule.$checkboxs || []);
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radioParent = rule.$radioParent,
      radios = radioParent?.querySelectorAll?.('input[type="radio"]') || [];
    return Array.from(radios)
  }
  return null
}
function isReadableInput(input) {
  if (!input) return false;
  let inputType = String(input.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType) && isElementShown(input)
}
function isPhoneRuleReadable(rule) {
  let input = rule.$input;
  return "country" === rule.__recruiteePhoneField
    ? "button" === String(input?.type || "").toLowerCase() && isElementShown(input)
    : isReadableInput(input)
}
function isElementShown(element) {
  return !!(element && !element.hidden && !element.closest?.('[hidden], [aria-hidden="true"]') && !isHiddenByStyle(element))
}
function isHiddenByStyle(element) {
  let ownerWindow = element.ownerDocument?.defaultView,
    getStyle = ownerWindow?.getComputedStyle
      ? node => ownerWindow.getComputedStyle(node)
      : "undefined" != typeof window && "function" == typeof window.getComputedStyle
        ? node => window.getComputedStyle(node)
        : null;
  if (!getStyle) return false;
  let currentElement = element;
  for (; currentElement;) {
    try {
      let computedStyle = getStyle(currentElement),
        display = String(computedStyle.display || "").toLowerCase(),
        visibility = String(computedStyle.visibility || "").toLowerCase();
      if ("none" === display || "hidden" === visibility || "collapse" === visibility) return true
    } catch {}
    currentElement = currentElement.parentElement
  }
  return false
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label")
      || input.getAttribute("aria-label")
      || input.labels?.[0]?.textContent
      || input.nextElementSibling?.textContent
      || input.value
      || "")
    .trim()
}
function readInputValue(input) {
  return input instanceof HTMLSelectElement
    ? String(input.selectedOptions?.[0]?.textContent || input.value || "").trim()
    : String(input.value || "")
}
