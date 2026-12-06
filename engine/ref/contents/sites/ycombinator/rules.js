var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "extractYCombinatorPhoneCountryCodeOptions",
    () => extractYCombinatorPhoneCountryCodeOptions
  ),
  parcelHelpers.export(exports, "buildYCombinatorPhoneRules", () => buildYCombinatorPhoneRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(
    exports,
    "getYCombinatorFormSnapshotFromRules",
    () => getYCombinatorFormSnapshotFromRules
  ),
  parcelHelpers.export(
    exports,
    "buildYCombinatorPhoneRulesForTests",
    () => buildYCombinatorPhoneRulesForTests
  ),
  parcelHelpers.export(
    exports,
    "extractYCombinatorPhoneCountryCodeOptionsForTests",
    () => extractYCombinatorPhoneCountryCodeOptionsForTests
  ),
  parcelHelpers.export(
    exports,
    "getYCombinatorFormSnapshotFromRulesForTests",
    () => getYCombinatorFormSnapshotFromRulesForTests
  );
var _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
async function extractRules() {
  let rules = [],
    containers = (0, _xpath.getOrderedNodesSafe)(
      './/div[(starts-with(@class, "mb-") or starts-with(@class, "my-")) and not(contains(@class, " "))]',
      document.body
    );
  for (let container of containers) {
    let rule = await getRule(container);
    rule && (Array.isArray(rule) ? rules.push(...rule) : rules.push(rule))
  }
  return rules
}
function cleanLabel(text) {
  return text.replace(/\*/g, "").replace(/\s+/g, " ").trim()
}
function normalizeOptionText(text) {
  return text.replace(/\((\+\s*\d{1,4})\)/g, "$1").replace(/\s+/g, " ").trim()
}
function getPhoneCountryOptionLabel(optionEl) {
  let textParts = [
        optionEl.textContent || "",
        optionEl.getAttribute("aria-label") || "",
        optionEl.getAttribute("title") || "",
        optionEl.getAttribute("data-label") || "",
        optionEl.getAttribute("data-country") || "",
        optionEl.getAttribute("value") || "",
        optionEl.getAttribute("data-value") || ""
      ].map(normalizeOptionText)
      .filter(Boolean),
    combinedText = normalizeOptionText(textParts.join(" ")),
    dialCodeMatch = combinedText.match(/\+\s*\d{1,4}(?!\d)/);
  if (!dialCodeMatch) return "";
  let countryName = textParts.map(part => normalizeOptionText(part.replace(/\+\s*\d{1,4}(?!\d)/g, "").replace(/\b\d{1,4}\b/g, "")))
        .find(part => /[A-Za-z]/.test(part))
      || "",
    dialCode = dialCodeMatch[0].replace(/\s+/g, "");
  return normalizeOptionText(countryName && !countryName.includes(dialCode)
    ? `${countryName} ${dialCode}`
    : combinedText.replace(/\+\s*(\d{1,4})(?!\d)/g, "+$1"))
}
function extractYCombinatorPhoneCountryCodeOptions(optionElements) {
  let options = [];
  for (let optionEl of optionElements) {
    let label = getPhoneCountryOptionLabel(optionEl);
    label && !options.includes(label) && options.push(label)
  }
  return options
}
function queryPhoneCountryOptionElements(root) {
  return Array.from(root.querySelectorAll('option,[role="option"],li,button,[data-country],[data-country-code],[data-value]'))
}
async function loadPhoneCountryCodeOptions(phoneContainer, countryCodeInput) {
  let options = extractYCombinatorPhoneCountryCodeOptions(queryPhoneCountryOptionElements(phoneContainer));
  return options.length
    ? options
    : (countryCodeInput?.focus(),
      countryCodeInput?.click(),
      countryCodeInput?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      countryCodeInput?.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(300),
      extractYCombinatorPhoneCountryCodeOptions(queryPhoneCountryOptionElements(document)))
}
function buildYCombinatorPhoneRules(inputs, labelEl, label, required, countryCodeOptions = []) {
  if (inputs.length < 2) return null;
  let countryCodeInput = inputs[0],
    phoneInput = inputs[1],
    phoneLabel = cleanLabel(label || phoneInput.getAttribute("placeholder") || phoneInput.getAttribute("aria-label") || "") || "Phone";
  return [
    countryCodeOptions.length
      ? {
        type: _enums.FIELD_TYPE.SELECT,
        label: "Phone Country Code",
        required: required,
        options: countryCodeOptions,
        $input: countryCodeInput,
        $label: labelEl || countryCodeInput
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: "Phone Country Code",
        required: required,
        description: _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION,
        $input: countryCodeInput,
        $label: labelEl || countryCodeInput
      },
    {
      type: _enums.FIELD_TYPE.TEXT,
      label: phoneLabel,
      required: required,
      description: _phoneCountryCode.LOCAL_PHONE_DESCRIPTION,
      $input: phoneInput,
      $label: labelEl || phoneInput
    }
  ]
}
async function getRule(container) {
  let label = "", labelEl = null;
  labelEl = (0, _xpath.getFirstOrderedNodeSafe)(".//p[contains(@class, 'text-sm')]", container);
  let phoneContainer = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//div[contains(@class, 'phone-field-container')]",
    container
  );
  if (labelEl) label = labelEl?.textContent?.trim() || "";
  else {
    if (phoneContainer) {
      let phoneInputs = (0, _xpath.getOrderedNodesSafe)(".//input", phoneContainer);
      labelEl = phoneInputs.length > 1 ? phoneInputs[1] : null
    } else
      labelEl = (0, _xpath.getFirstOrderedNodeSafe)(
        ".//input[not(@type='file') and not(@type='hidden')] | .//textarea",
        container
      );
    label = labelEl?.getAttribute("placeholder")?.trim() || ""
  }
  let required = !!label.includes("*");
  if (label = cleanLabel(label), phoneContainer) {
    let phoneFieldInputs = (0, _xpath.getOrderedNodesSafe)(".//input", phoneContainer),
      phoneRules = buildYCombinatorPhoneRules(
        phoneFieldInputs,
        labelEl,
        label,
        required,
        await loadPhoneCountryCodeOptions(phoneContainer, phoneFieldInputs[0] || null)
      );
    if (phoneRules) return phoneRules
  }
  if ("" === label.trim()) return null;
  let radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", container);
  if (radios.length > 0) {
    let radioOptions = radios.map(radio => {
      let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`.//label[@for="${radio.id}"]`, container);
      return radioLabel && radioLabel.textContent?.trim() || radio.value
    });
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: required,
      $input: radios[0],
      $label: labelEl,
      $radioParent: container,
      options: radioOptions
    }
  }
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", container);
  if (select) {
    let optionNodes = (0, _xpath.getOrderedNodesSafe)("./option", select),
      selectOptions = optionNodes.filter(option => option.value && "blank" !== option.value)
        .map(option => option.textContent?.trim() || "");
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: required,
      $input: select,
      $label: labelEl,
      options: selectOptions
    }
  }
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", container);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $input: textarea,
    $label: labelEl
  };
  let input = null;
  return (input = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//input[not(@type='radio') and not(@type='file') and not(@type='hidden')]",
    container
  ))
    ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: required,
      $input: input,
      $label: labelEl
    }
    : null
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}
function getChoiceLabel(root, input, fallbackLabel = "") {
  let wrappingLabelText = input.closest?.("label")?.textContent;
  if (wrappingLabelText) return normalizeText(wrappingLabelText);
  if (input.id && "function" == typeof root?.querySelector) {
    let forLabel = root.querySelector(`label[for="${input.id}"]`);
    if (forLabel?.textContent) return normalizeText(forLabel.textContent)
  }
  return normalizeText(fallbackLabel || input.value)
}
function getPhoneCountryCodeValue(rule) {
  let input = rule.$input,
    phoneContainer = input?.closest?.(".phone-field-container"),
    singleValueEl = phoneContainer?.querySelector(".react-select__single-value, [class*='single-value'], [class*='singleValue']");
  return normalizeText(singleValueEl?.textContent || input?.value)
}
function readRuleValue(rule) {
  if ("phone country code" === cleanLabel(rule.label).toLowerCase()) return getPhoneCountryCodeValue(rule);
  if (rule.type === _enums.FIELD_TYPE.SELECT) {
    let selectInput = rule.$input;
    if (selectInput?.tagName?.toLowerCase() === "select") {
      let select = selectInput;
      return normalizeText(select.selectedOptions?.[0]?.textContent || select.value)
    }
    return normalizeText(selectInput?.value)
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let checkedRadio = rule.$radioParent?.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceLabel(rule.$radioParent, checkedRadio) : ""
  }
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX)
    return (rule.$checkboxs || [])
      .map((checkbox, index) => checkbox.checked
        ? getChoiceLabel(
          checkbox.closest?.("fieldset, div, section, form") || null,
          checkbox,
          rule.options?.[index] || ""
        )
        : "")
      .filter(Boolean)
      .join(", ");
  let input = rule.$input;
  return normalizeText(input?.value)
}
function getYCombinatorFormSnapshotFromRules(rules) {
  return Object.fromEntries(rules.map(rule => {
    try {
      return [rule.label, readRuleValue(rule)]
    } catch (error) {
      return console.warn(`[YCombinator] Failed to read snapshot field: ${rule.label}`, error),
        [rule.label, ""]
    }
  }))
}
let buildYCombinatorPhoneRulesForTests = buildYCombinatorPhoneRules,
  extractYCombinatorPhoneCountryCodeOptionsForTests = extractYCombinatorPhoneCountryCodeOptions,
  getYCombinatorFormSnapshotFromRulesForTests = getYCombinatorFormSnapshotFromRules
