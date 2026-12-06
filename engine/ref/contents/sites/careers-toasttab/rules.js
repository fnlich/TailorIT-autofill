var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let PHONE_NUMBER_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.";
async function extractRules() {
  let rules = [],
    form = document.querySelector("form[action*='/form_submissions']");
  if (!form) return rules;
  let labels = form.querySelectorAll("label.form-template-field-label");
  for (let labelNode of labels) {
    let labelElement = labelNode;
    if (labelElement.closest(".check-box-inline")) continue;
    let labelText = getLabelText(labelElement);
    if (!labelText) continue;
    let isRequired = isLabelRequired(labelElement),
      formGroup = labelElement.closest(".form-group");
    if (formGroup
      && (formGroup.classList.contains("check-box-set") || "check_box_set" === formGroup.getAttribute("data-kind"))) {
      let checkboxRule = buildCheckboxRule(formGroup, labelElement, labelText, isRequired);
      checkboxRule && rules.push(checkboxRule);
      continue
    }
    let forId = labelElement.getAttribute("for")?.trim(),
      input = null;
    if (forId && (input = document.getElementById(forId)),
      !input && formGroup && (input = findInputInGroup(formGroup)),
      !input) continue;
    let tagName = input.tagName;
    if ("INPUT" !== tagName || "file" !== input.type) {
      if ("SELECT" === tagName) rules.push(buildSelectRule(labelElement, labelText, isRequired, input));
      else if ("INPUT" === tagName || "TEXTAREA" === tagName) {
        let textRule = {
            label: labelText,
            $label: labelElement,
            required: isRequired,
            type: _enums.FIELD_TYPE.TEXT,
            $input: input
          },
          phoneRules = splitPhoneRule(textRule);
        rules.push(...phoneRules ?? [textRule])
      }
    }
  }
  return dedupeRules(rules)
}
function getCountryOptionLabel(countryItem) {
  let countryName = countryItem.querySelector(".iti__country-name")?.textContent?.replace(
      /\s*\(\+\d+\)\s*$/,
      ""
    ).trim() || "",
    dialCodeText = countryItem.querySelector(".iti__dial-code")?.textContent?.trim()
      || countryItem.getAttribute("data-dial-code")
      || "",
    dialCode = dialCodeText ? `+${dialCodeText.replace(/\D/g, "")}` : "";
  return countryName && dialCode ? `${countryName} ${dialCode}` : countryItem.textContent?.replace(/\s+/g, " ").trim() || ""
}
function splitPhoneRule(rule) {
  let input = rule.$input;
  if ("tel" !== input.type) return null;
  let itiContainer = input.closest(".iti"),
    selectedCountryButton = itiContainer?.querySelector("button.iti__selected-country"),
    countryOptions = Array
      .from(itiContainer?.querySelectorAll("li.iti__country") || [])
      .map(getCountryOptionLabel)
      .filter(Boolean);
  return selectedCountryButton && 0 !== countryOptions.length
    ? [
      {
        label: "Phone Country Code",
        $label: rule.$label,
        required: rule.required,
        type: _enums.FIELD_TYPE.SELECT,
        $input: selectedCountryButton,
        options: countryOptions
      },
      { ...rule, description: PHONE_NUMBER_DESCRIPTION }
    ]
    : null
}
function buildCheckboxRule(formGroup, labelElement, labelText, isRequired) {
  let checkboxes = Array.from(formGroup.querySelectorAll('input[type="checkbox"]'));
  if (0 === checkboxes.length) return null;
  let options = checkboxes.map(checkbox => {
    let checkboxLabel = checkbox.closest("label");
    if (checkboxLabel) {
      let labelClone = checkboxLabel.cloneNode(true),
        clonedInput = labelClone.querySelector("input");
      return clonedInput && clonedInput.remove(),
        labelClone.textContent?.trim() || checkbox.value || ""
    }
    return checkbox.value || ""
  });
  return {
    label: labelText,
    $label: labelElement,
    required: isRequired,
    type: _enums.FIELD_TYPE.CHECKBOX,
    $checkboxs: checkboxes,
    options: options,
    $input: checkboxes[0]
  }
}
function buildSelectRule(labelElement, labelText, isRequired, select) {
  let optionElements = Array.from(select.querySelectorAll("option"));
  return {
    label: labelText,
    $label: labelElement,
    required: isRequired,
    type: _enums.FIELD_TYPE.SELECT,
    $input: select,
    options: optionElements.map(option => option.textContent?.trim() ?? "")
      .filter(optionText => !["", "--", "please select", "select", "select one"].includes(optionText.toLowerCase()))
  }
}
function findInputInGroup(formGroup) {
  let select = formGroup.querySelector("select");
  if (select) return select;
  let textarea = formGroup.querySelector("textarea");
  if (textarea) return textarea;
  let input = formGroup.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="search"]):not(.iti__search-input)');
  return input || null
}
function getLabelText(labelElement) {
  let text;
  let labelTextSpan = labelElement.querySelector("span.ada-label-text");
  if (labelTextSpan) {
    let spanClone = labelTextSpan.cloneNode(true),
      spanSmall = spanClone.querySelector("small");
    spanSmall && spanSmall.remove(), text = spanClone.textContent || ""
  } else {
    let labelClone = labelElement.cloneNode(true),
      uniqueContent = labelClone.querySelector(".ada-unique-content");
    uniqueContent && uniqueContent.remove();
    let labelSmall = labelClone.querySelector("small");
    labelSmall && labelSmall.remove(),
      text = labelClone.textContent || ""
  }
  return cleanLabelText(text)
}
function cleanLabelText(text) {
  return text.replace(/\(required\)/gi, "").replace(/[*\uff0a]\s*$/, "").replace(/\s+/g, " ").trim()  // \uff0a = full-width *
}
function isLabelRequired(labelElement) {
  if (labelElement.querySelector("small.question-label-required")) return true;
  let labelText = labelElement.textContent || "";
  if (/\(required\)/i.test(labelText) || /[*\uff0a]/.test(labelText)) return true;  // \uff0a = full-width *
  let forId = labelElement.getAttribute("for");
  if (forId) {
    let input = document.getElementById(forId);
    if (input && input.hasAttribute("required")) return true
  }
  return false
}
function dedupeRules(rules) {
  let seenKeys = new Set;
  return rules.filter(rule => {
    let input = rule.$input,
      identifier = input?.id || input?.getAttribute("name") || rule.label,
      key = `${rule.type}:${identifier}`;
    return !seenKeys.has(key) && (seenKeys.add(key), true)
  })
}
async function getFormSnapshot() {
  let snapshot = {}, rules = await extractRules();
  for (let rule of rules)
    if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
      let checkboxRule = rule,
        checkedOptions = checkboxRule.$checkboxs.map((checkbox, index) => checkbox.checked ? checkboxRule.options[index] : "")
          .filter(Boolean);
      snapshot[rule.label] = checkedOptions.join(", ")
    } else if (rule.type === _enums.FIELD_TYPE.SELECT) {
      let selectRule = rule;
      if ("Phone Country Code" === rule.label) {
        let countryButton = selectRule.$input,
          itiContainer = countryButton.closest(".iti"),
          selectedCountryItem = itiContainer?.querySelector('li.iti__country[aria-selected="true"], li.iti__country.iti__active');
        snapshot[rule.label] = selectedCountryItem
          ? getCountryOptionLabel(selectedCountryItem)
          : countryButton.getAttribute("aria-label")?.match(/selected\s+(.+)$/i)?.[1] || ""
      } else {
        let select = selectRule.$input;
        snapshot[rule.label] = select.options[select.selectedIndex]?.textContent?.trim() || ""
      }
    } else {
      let textRule = rule;
      snapshot[rule.label] = textRule.$input.value || ""
    }
  return snapshot
}
