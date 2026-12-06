var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getFillingLabels", () => getFillingLabels),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _salary = require("./salary"),
  _callTime = require("./call-time"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
let TEXT_INPUT_TYPES = ["text", "email", "tel", "number", "url", "password", "date"],
  TEXT_INPUT_SELECTOR = 'input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="url"], input[type="password"], input[type="date"], textarea',
  DEFAULT_DATE_FORMAT = "MM-DD-YYYY",
  SNAPSHOT_IGNORED_TYPES = new Set(["hidden", "file", "button", "submit", "reset"]),
  CAPTCHA_RESPONSE_REGEX = /(?:^|[-_])(?:g-)?recaptcha-response|(?:^|[-_])h-captcha-response|(?:^|[-_])captcha-response/,
  cleanLabelText = text => {
    let cleaned = (text || "").replace(/\s*\*\s*/g, " ").trim();
    return cleaned = (cleaned = (cleaned = (cleaned = cleaned.replace(/\s*\*\s*$/, "").trim()).replace(/\s*\(required\)\s*$/i, "").trim()).replace(
          /\s*\(mandatory\)\s*$/i,
          ""
        )
        .trim()).replace(
        /\s+/g,
        " "
      )
      .trim(),
      /[\p{L}\p{N}]/u.test(cleaned) && cleaned || null
  };
function isCaptchaField(element) {
  return [element.id, element.name].some(identifier => CAPTCHA_RESPONSE_REGEX.test((identifier || "").toLowerCase()))
}
let getFillingLabels = () => {
    let labels = [],
      labelNodes = (0, _xpath.getOrderedNodesSafe)('//label[not(contains(concat(" ", normalize-space(@class), " "), " form-check-label ")) and not(contains(concat(" ", normalize-space(@class), " "), " form-option "))] | //fieldset[contains(concat(" ", normalize-space(@class), " "), " form-group ")]/legend[contains(concat(" ", normalize-space(@class), " "), " form-label ")]');
    labels.push(...labelNodes);
    let formTextNodes = (0, _xpath.getOrderedNodesSafe)('//p[contains(@class, "form-text") and not(contains(@class, "form-field-error")) and *]');
    return labels.push(...formTextNodes), labels
  },
  extractRules = async() => {
    let labels = getFillingLabels(), rules = [];
    for (let label of labels) {
      let rule = extractRule(label);
      Array.isArray(rule) && rules.push(...rule),
        rule && !Array.isArray(rule) && rules.push(rule)
    }
    return rules
  },
  extractRule = label => {
    if (label.classList.contains("form-option")) return null;
    let radioRule = extractRadioRule(label);
    if (radioRule) return radioRule;
    let checkboxRule = extractCheckboxRule(label);
    if (checkboxRule) return checkboxRule;
    let selectRule = extractSelectRule(label);
    if (selectRule) return selectRule;
    let multiSelectRule = extractMultiSelectRule(label);
    if (multiSelectRule) return multiSelectRule;
    let dateRule = extractDateRule(label);
    if (dateRule) return dateRule;
    let textRule = extractTextRule(label);
    return textRule || null
  },
  extractTextRule = labelElement => {
    let labelText = getLabelText(labelElement);
    if (!labelText) return null;
    let required = isRequired(labelElement),
      input = findTextInput(labelElement);
    return input && isDateField(labelText, input)
      ? null
      : labelText && input
        ? {
          type: (0, _salary.isCatsoneSalaryLabel)(labelText) ? _enums.FIELD_TYPE.NUMBER : _enums.FIELD_TYPE.TEXT,
          ...(0, _salary.isCatsoneSalaryLabel)(labelText)
            ? {
              description: "Return one explicit non-negative salary amount, using digits and a decimal point only. Do not choose an endpoint or average from a range, and do not convert pay periods or currencies. Leave empty if no single amount is provided."
            }
            : {},
          label: labelText,
          required: required,
          ...(0, _callTime.isCatsoneCallTimeLabel)(labelText) ? { description: _callTime.CATSONE_CALL_TIME_DESCRIPTION } : {},
          $input: input,
          $label: labelElement
        }
        : null
  },
  extractDateRule = labelElement => {
    let labelText = getLabelText(labelElement);
    if (!labelText) return null;
    let input = findTextInput(labelElement);
    return input && isDateField(labelText, input)
      ? {
        type: _enums.FIELD_TYPE.DATE,
        label: labelText,
        required: isRequired(labelElement),
        description: getDateFormat(labelElement, input),
        $input: input,
        $label: labelElement
      }
      : null
  },
  isDateField = (labelText, input) => {
    let lowerLabel = labelText.toLowerCase(),
      hasDateLabel = /\bdate\b/.test(lowerLabel),
      isDateInput = input instanceof HTMLInputElement && "date" === input.type,
      inputHints = [
          input.id,
          input.getAttribute("name"),
          input.getAttribute("aria-label"),
          input.getAttribute("placeholder"),
          input.getAttribute("autocomplete"),
          String(input.className || "")
        ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
      hasDateHint = /\bdate\b|datepicker|date-picker/.test(inputHints),
      isInDatepicker = null !== input.closest(".react-datepicker-wrapper") || null !== input.closest(".react-datepicker__input-container");
    return isDateInput || isInDatepicker || hasDateHint || hasDateLabel
  },
  getDateFormat = (labelElement, input) => {
    let candidates = [
      input.value,
      input.getAttribute("placeholder"),
      input.getAttribute("aria-label"),
      input.getAttribute("title"),
      getDescribedByText(input),
      labelElement.parentElement?.textContent
    ];
    for (let candidate of candidates) {
      let format = detectDateFormat(candidate || "");
      if (format) return format
    }
    return DEFAULT_DATE_FORMAT
  },
  getDescribedByText = input => {
    let describedBy = input.getAttribute("aria-describedby");
    return describedBy
      ? describedBy
        .split(/\s+/)
        .map(id => document.getElementById(id)?.textContent?.trim() || "")
        .filter(Boolean)
        .join(" ")
      : ""
  },
  detectDateFormat = text => {
    let trimmed = text.trim();
    return trimmed
      ? /\bMM-DD-YYYY\b/i.test(trimmed) || /\bM-D-YYYY\b/i.test(trimmed)
        ? "MM-DD-YYYY"
        : /\bMM\/DD\/YYYY\b/i.test(trimmed) || /\bM\/D\/YYYY\b/i.test(trimmed)
          ? "MM/DD/YYYY"
          : /\bYYYY-MM-DD\b/i.test(trimmed)
            ? "YYYY-MM-DD"
            : /\bYYYY\/MM\/DD\b/i.test(trimmed)
              ? "YYYY/MM/DD"
              : /\b\d{1,2}-\d{1,2}-\d{4}\b/.test(trimmed)
                ? "MM-DD-YYYY"
                : /\b\d{1,2}\/\d{1,2}\/\d{4}\b/.test(trimmed)
                  ? "MM/DD/YYYY"
                  : /\b\d{4}-\d{1,2}-\d{1,2}\b/.test(trimmed)
                    ? "YYYY-MM-DD"
                    : /\b\d{4}\/\d{1,2}\/\d{1,2}\b/.test(trimmed) ? "YYYY/MM/DD" : null
      : null
  },
  extractRadioRule = labelElement => {
    let labelText = getLabelText(labelElement);
    if (!labelText) return null;
    let required = isRequired(labelElement),
      radioParent = null,
      options = [];
    radioParent = labelElement.nextElementSibling;
    let radios = Array.from((0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioParent));
    return 0 === radios.length
      ? null
      : (options = radios.map(radio => getOptionLabel(radio)).filter(option => !!option),
        radioParent && options.length > 0)
        ? {
          type: _enums.FIELD_TYPE.RADIO,
          label: labelText,
          required: required,
          options: options,
          $input: radios,
          $label: labelElement,
          $radioParent: radioParent
        }
        : null
  },
  extractCheckboxRule = labelElement => {
    let labelText = getLabelText(labelElement),
      required = isRequired(labelElement),
      checkboxParent = labelElement.nextElementSibling,
      checkboxes = Array.from((0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', checkboxParent));
    if (0 === checkboxes.length
      && (checkboxes = Array.from((0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', labelElement))).length > 0
      && (checkboxParent = labelElement),
      0 === checkboxes.length)
      return null;
    let options = checkboxes.map(checkbox => getCheckboxLabel(checkbox)).filter(option => !!option);
    return (0 === options.length && 1 === checkboxes.length && (options = ["yes", "no"]),
      labelText || (labelText = options.find(option => !!option) || null),
      labelText && checkboxParent)
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: required,
        options: options,
        $label: labelElement,
        $checkboxs: checkboxes
      }
      : null
  },
  getCheckboxLabel = checkbox => getOptionLabel(checkbox),
  getOptionLabel = input => {
    let siblingText = cleanLabelText(input.nextElementSibling?.textContent);
    if (siblingText) return siblingText;
    let parentLabel = input.closest("label"),
      parentLabelText = cleanLabelText(parentLabel?.textContent);
    if (parentLabelText) return parentLabelText;
    if (input instanceof HTMLInputElement && input.id) {
      let forLabel = document.querySelector(`label[for="${input.id}"]`),
        forLabelText = cleanLabelText(forLabel?.textContent);
      if (forLabelText) return forLabelText
    }
    return null
  },
  extractSelectRule = labelElement => {
    let labelText = getLabelText(labelElement);
    if (!labelText) return null;
    let required = isRequired(labelElement), select = null;
    if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
      let target = document.getElementById(labelElement.htmlFor);
      target && "SELECT" === target.tagName && !target.multiple && (select = target)
    }
    if (!select) {
      let sibling = labelElement.nextElementSibling;
      sibling && "SELECT" === sibling.tagName && !sibling.multiple && (select = sibling)
    }
    if (!select) {
      let parent = labelElement.parentElement;
      parent && (select = parent.querySelector("select:not([multiple])"))
    }
    if (select) {
      let options = Array
        .from(select.options)
        .map(option => option.textContent?.trim() || "")
        .filter(optionText => "" !== optionText);
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: required,
        options: options,
        $input: select,
        $label: labelElement
      }
    }
    return null
  },
  extractMultiSelectRule = labelElement => {
    let labelText = getLabelText(labelElement);
    if (!labelText) return null;
    let required = isRequired(labelElement), select = null;
    if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
      let target = document.getElementById(labelElement.htmlFor);
      target && "SELECT" === target.tagName && target.multiple && (select = target)
    }
    if (!select) {
      let sibling = labelElement.nextElementSibling;
      sibling && "SELECT" === sibling.tagName && sibling.multiple && (select = sibling)
    }
    if (!select) {
      let parent = labelElement.parentElement;
      parent && (select = parent.querySelector("select[multiple]"))
    }
    if (select) {
      let options = Array
        .from(select.options)
        .map(option => option.textContent?.trim() || "")
        .filter(optionText => "" !== optionText);
      return {
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        label: labelText,
        required: required,
        options: options,
        $input: select,
        $label: labelElement
      }
    }
    return null
  },
  isRequired = labelElement => {
    let text = labelElement.textContent || "";
    if (text.includes("*")
      || labelElement.classList.contains("required")
      || labelElement.classList.contains("mandatory")
      || labelElement.classList.contains("must-fill"))
      return true;
    if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
      let target = document.getElementById(labelElement.htmlFor);
      if (target && target.required) return true
    }
    let requiredAncestor = labelElement.closest(".required, .mandatory, .must-fill");
    return !!requiredAncestor
  },
  getLabelText = labelElement => cleanLabelText(labelElement.textContent),
  findTextInput = labelElement => {
    let input = null;
    if (labelElement instanceof HTMLLabelElement && labelElement.htmlFor) {
      let target = document.getElementById(labelElement.htmlFor);
      if (target && ("INPUT" === target.tagName || "TEXTAREA" === target.tagName)) {
        let targetField = target;
        ("TEXTAREA" === targetField.tagName || "INPUT" === targetField.tagName && TEXT_INPUT_TYPES.includes(targetField.type))
          && (input = targetField)
      }
    }
    if (input || (input = labelElement.querySelector(TEXT_INPUT_SELECTOR)),
      !input) {
      let sibling = labelElement.nextElementSibling;
      if (sibling && ("INPUT" === sibling.tagName || "TEXTAREA" === sibling.tagName)) {
        let siblingField = sibling;
        ("TEXTAREA" === siblingField.tagName
            || "INPUT" === siblingField.tagName && TEXT_INPUT_TYPES.includes(siblingField.type))
          && (input = siblingField)
      }
    }
    if (!input) {
      let parent = labelElement.parentElement;
      parent && (input = parent.querySelector(TEXT_INPUT_SELECTOR))
    }
    return input
  };
async function getFormSnapshot() {
  let snapshot = {},
    fields = document.querySelectorAll("input, textarea, select");
  for (let field of fields) {
    let type = field.type?.toLowerCase() || "";
    if (SNAPSHOT_IGNORED_TYPES.has(type) || isCaptchaField(field)) continue;
    let labelText = "", key = "";
    if (field.id) {
      let label = document.querySelector(`label[for="${field.id}"]`);
      label && (key = labelText = cleanLabelText(label.textContent) || "")
    }
    if (!key && "radio" === type && field.name && (key = cleanLabelText(field.name) || ""),
      key || "radio" !== type || (key = cleanLabelText(field.value) || ""),
      key) {
      if ("checkbox" === type) snapshot[key] = field.checked ? "Yes" : "No";
      else if ("radio" === type) field.checked && (snapshot[key] = labelText || field.value || "");
      else if ("SELECT" === field.tagName) {
        let select = field;
        if (select.multiple) {
          let selectedTexts = Array
            .from(select.selectedOptions)
            .map(option => option.textContent?.trim() || option.value)
            .filter(Boolean);
          snapshot[key] = selectedTexts.join(", ")
        } else {
          let selectedOption = select.selectedOptions[0];
          snapshot[key] = selectedOption ? selectedOption.textContent?.trim() || selectedOption.value : ""
        }
      } else snapshot[key] = field.value
    }
  }
  return snapshot
}
