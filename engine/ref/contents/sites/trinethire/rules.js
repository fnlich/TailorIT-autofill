var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getRule", () => getRule);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
function extractRules() {
  let rules = [],
    formGroups = (0, _xpath.getOrderedNodesSafe)(
      '//div[contains(@class, "form-group") and not(contains(@class, "row"))]',
      document.body
    );
  for (let formGroup of formGroups) {
    let label = (0, _xpath.getFirstOrderedNodeSafe)(".//label[@for]", formGroup);
    if (!label) continue;
    let labelText = getLabelText(label),
      salaryInput = formGroup.querySelector('input[name="applicant[desired_salary]"]');
    if (salaryInput) {
      let perHourCheckbox = formGroup.querySelector('input[type="checkbox"][name="applicant[is_per_hour]"]');
      perHourCheckbox
        && rules.push({
          label: `${labelText} - per hour`,
          type: _enums.FIELD_TYPE.CHECKBOX,
          required: false,
          $input: perHourCheckbox,
          $checkboxs: [perHourCheckbox],
          options: ["Yes", "No"],
          description: "Is the supplied salary amount an hourly rate? Use the candidate's explicit compensation period; leave unanswered if unknown."
        }),
        rules.push({
          label: labelText,
          type: _enums.FIELD_TYPE.NUMBER,
          required: label.classList.contains("required"),
          $input: salaryInput,
          $label: label,
          description: "Return one salary amount from 0 through 999999999 without currency symbols or a range. Hourly rates support up to two decimal places; other amounts must be whole numbers. The per-hour checkbox is a separate field."
        });
      continue
    }
    if (isSkillsGroup(formGroup)) {
      let skillRules = extractSkillRules(formGroup);
      if (skillRules.length > 0) {
        rules.push(...skillRules);
        continue
      }
    }
    if (labelText.toLowerCase().trim().includes("location")) {
      let locationRules = extractLocationRules(formGroup, label);
      rules.push(...locationRules);
      continue
    }
    if (labelText.toLowerCase().trim().includes("resume")) continue;
    let workHourRules = extractWorkHourRules(formGroup, label, labelText);
    if (workHourRules.length > 0) {
      rules.push(...workHourRules);
      continue
    }
    let rule = getRule(formGroup, label, labelText);
    rule && rules.push(rule)
  }
  return rules
}
async function getFormSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules) {
    let label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label))
      && !rule.__machineOnly
      && rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT)
      try {
        let perHourInput = rule.$input;
        if (perHourInput?.name === "applicant[is_per_hour]" && isReadableInput(perHourInput)) {
          snapshot[label] = perHourInput.checked ? "Yes" : "No";
          continue
        }
        if (rule.type === _enums.FIELD_TYPE.CHECKBOX || rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
          let choiceInputs = getChoiceInputs(rule);
          if (choiceInputs.length > 0) {
            snapshot[label] = choiceInputs
              .filter(choiceInput => isReadableInput(choiceInput) && choiceInput.checked)
              .map(getChoiceLabel)
              .filter(Boolean)
              .join(", ");
            continue
          }
        }
        let input = rule.$input;
        if (!isReadableInput(input)) continue;
        snapshot[label] = readInputValue(input)
      } catch (error) {
        console.warn(`[trinethire] Failed to read snapshot field "${label}"`, error)
      }
  }
  return snapshot
}
function getChoiceInputs(rule) {
  let checkboxes = rule.$checkboxs || [];
  return checkboxes.length > 0
    ? checkboxes
    : rule.type === _enums.FIELD_TYPE.RADIOGROUP
      ? Array.from(rule.$radioParent?.querySelectorAll('input[type="radio"]') || [])
      : []
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label")
      || input.getAttribute("aria-label")
      || input.nextElementSibling?.textContent
      || input.value
      || "")
    .trim()
}
function isReadableInput(input) {
  if (!input) return false;
  let inputType = String(input.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType)
    && !input.hidden
    && !input.closest?.('[hidden], [aria-hidden="true"]')
    && !isHiddenByStyle(input)
}
function isHiddenByStyle(element) {
  let current = element;
  for (; current;) {
    let style = getComputedStyleSafe(element, current);
    if (style) {
      let display = String(style.display || "").trim().toLowerCase(),
        visibility = String(style.visibility || "").trim().toLowerCase();
      if ("none" === display || "hidden" === visibility || "collapse" === visibility) return true
    }
    current = current.parentElement
  }
  return false
}
function getComputedStyleSafe(element, target) {
  let ownerWindow = null;
  try {
    ownerWindow = element.ownerDocument?.defaultView || null
  } catch {}
  let globalWindow = "undefined" != typeof window ? window : null,
    candidateWindows = [ownerWindow, globalWindow];
  for (let view of candidateWindows)
    if (view && "function" == typeof view.getComputedStyle) try {
      return view.getComputedStyle(target)
    } catch {}
  return null
}
function readInputValue(input) {
  return input instanceof HTMLSelectElement
    ? String(input.selectedOptions?.[0]?.textContent || input.value || "").trim()
    : input instanceof HTMLInputElement && "checkbox" === input.type ? String(input.checked) : String(input.value || "")
}
function isSkillsGroup(formGroup) {
  return formGroup.classList?.contains("applicant-skills") || !!formGroup.querySelector(".skill-name")
}
function extractSkillRules(formGroup) {
  let rules = [],
    skillItems = Array.from(formGroup.querySelectorAll("li"));
  for (let skillItem of skillItems) {
    let skillName = skillItem.querySelector(".skill-name");
    if (!skillName) continue;
    let label = getLabelText(skillName);
    if (!label) continue;
    let radioGroup = skillItem.querySelector(".thire-radio-group") || skillItem,
      radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (0 === radios.length) continue;
    let options = radios.map(getRadioLabelText).filter(option => option.length > 0);
    0 !== options.length
      && rules.push({
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: false,
        $input: radios[0],
        $label: skillName,
        $radioParent: skillItem,
        options: options
      })
  }
  return rules
}
function getRadioLabelText(radio) {
  let dataLabel = radio.getAttribute("data-label")?.trim();
  if (dataLabel) return dataLabel;
  let label = radio.closest("label");
  if (label) {
    let labelClone = label.cloneNode(true),
      radioInput = labelClone.querySelector('input[type="radio"]');
    return radioInput && radioInput.remove(),
      labelClone.textContent?.trim() || ""
  }
  return radio.value || ""
}
function getRule(formGroup, label, labelText) {
  let requiredLabel = (0, _xpath.getFirstOrderedNodeSafe)('.//label[contains(@class, "required")]', formGroup),
    isRequired = !!requiredLabel,
    radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', formGroup);
  if (radios.length > 0) {
    let radioParent = formGroup,
      radioOptions = radios.map(getRadioLabelText).filter(option => option.length > 0);
    if (radioOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: labelText,
        required: isRequired,
        $input: radios[0],
        $label: label,
        $radioParent: radioParent,
        options: radioOptions
      }
  }
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", formGroup);
  if (select) {
    let optionNodes = (0, _xpath.getOrderedNodesSafe)(".//option", select),
      selectOptions = optionNodes.map(optionNode => optionNode.textContent.trim());
    if (selectOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: isRequired,
        $input: select,
        $label: label,
        options: selectOptions.filter(optionText => "" !== optionText)
      }
  }
  let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', formGroup);
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => {
        let ariaLabel = checkbox.getAttribute("aria-label");
        if (ariaLabel) return ariaLabel.trim();
        let wrapperLabel = checkbox.closest("label");
        if (wrapperLabel) {
          let labelClone = wrapperLabel.cloneNode(true),
            nestedCheckbox = labelClone.querySelector('input[type="checkbox"]');
          return nestedCheckbox && nestedCheckbox.remove(),
            labelClone.textContent?.trim() || ""
        }
        return checkbox.value || checkbox.textContent?.trim() || ""
      })
      .filter(option => null !== option && option.length > 0);
    if (checkboxOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: isRequired,
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: label,
        options: checkboxOptions
      }
  }
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    './/input[contains(@type, "text")] | .//input[contains(@type, "email")] | .//input[contains(@type, "tel")] ',
    formGroup
  );
  if (textInput) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $input: textInput,
    $label: label
  };
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", formGroup);
  return textarea ? {
    type: _enums.FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $input: textarea,
    $label: label
  } : null
}
function extractWorkHourRules(formGroup, label, labelText) {
  let workHourInputs = Array.from(formGroup.querySelectorAll("input.work-hour-text"));
  if (workHourInputs.length < 2) return [];
  let requiredLabel = (0, _xpath.getFirstOrderedNodeSafe)('.//label[contains(@class, "required")]', formGroup),
    isRequired = !!requiredLabel,
    rules = [];
  for (let input of workHourInputs) {
    let dayLabel = input.closest("tr")?.querySelector(".display")?.textContent?.trim() || input.name?.match(/\[(\w+)\]/)?.[1] || "";
    dayLabel
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: `${labelText} - ${dayLabel}`,
        required: isRequired,
        $input: input,
        $label: label
      })
  }
  return rules
}
function getLabelText(label) {
  let hasNestedControl = null !== label.querySelector("select, input, textarea");
  if (!hasNestedControl) return label.textContent?.trim().replace("*", "") || "";
  {
    let text = Array
      .from(label.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent.trim())
      .join(" ");
    return text
  }
}
function extractLocationRules(formGroup, label) {
  let rules = [],
    addressInput = formGroup.querySelector('input[type="text"]');
  addressInput
    && rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: "Address Line",
      required: !!addressInput.required,
      $input: addressInput,
      $label: label
    });
  let nextRow = formGroup.nextElementSibling;
  if (nextRow?.matches(".row.form-group")) {
    let inputs = Array.from(nextRow.querySelectorAll('input[type="text"]'));
    for (let input of inputs) {
      let placeholder = input.getAttribute("placeholder") || "";
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: placeholder,
        required: !!input.required,
        $input: input,
        $label: label
      })
    }
  }
  return rules
}
