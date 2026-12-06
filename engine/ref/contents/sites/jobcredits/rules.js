var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "visible", () => _rules.visible),
  parcelHelpers.export(exports, "hasValue", () => _rules.hasValue),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getContinueButton", () => getContinueButton);
var _enums = require("~core/enums"),
  _route = require("./route"),
  _rules = require("~contents/sites/native-questionnaire/rules");
let LABEL_OVERRIDES = {
    FirstName: "First Name",
    MiddleInitial: "Middle Initial",
    LastName: "Last Name"
  },
  MANUAL_ONLY_PATTERN = /social security|\bssn\b|signature|under penalties|certify|consent|authorize/i;
function extractRules(root = document) {
  if (!(0, _route.isJobCreditsQuestionnaire)(root.URL)) return [];
  let form = root.querySelector("form#form1");
  if (!form) return [];
  let rules = [], seenGroupNames = new Set;
  for (let input of Array.from(form.querySelectorAll("input, select, textarea"))) {
    if (!(0, _rules.visible)(input)
      || input.disabled
      || input.readOnly
      || ["hidden", "submit", "button", "image", "reset", "file", "password"].includes(input.type))
      continue;
    let isChoiceInput = "radio" === input.type || "checkbox" === input.type,
      groupContainer = isChoiceInput && input.name
        ? root.getElementById(input.name) || root.getElementById(input.name.replace(/\$/g, "_"))
        : null;
    if (isChoiceInput && (!groupContainer || seenGroupNames.has(input.name))) continue;
    let fieldId = groupContainer?.id || input.id,
      labelElement = Array.from(form.querySelectorAll("label[for]"))
        .find(candidateLabel => candidateLabel.htmlFor === fieldId),
      label = LABEL_OVERRIDES[fieldId]
        || labelElement?.textContent?.trim()
        || input.getAttribute("aria-label")?.replace(/^(?:Enter|Reenter)\s+/i, "")
        || input.title?.replace(/^Enter\s+/i, "");
    if (!label) continue;
    let isRequired = input.required
        || !!root.getElementById(fieldId + "RequiredFieldValidator")
        || isChoiceInput
          && !!root.getElementById(fieldId.replace(/_Control_RadioButtonList_Answer$/, "RadioRequiredFieldValidator"))
        || ["SSN", "SSNConfirm", "UnderFortyRadioButtonList"].includes(fieldId),
      baseRule = {
        label: label,
        required: isRequired,
        $input: input,
        $label: labelElement,
        manualOnly: MANUAL_ONLY_PATTERN.test(label + " " + fieldId),
        description: "Use only explicitly provided applicant information. Never infer age, benefit eligibility, disability, or military history from education, employment, name, or other unrelated facts. Leave unknown answers empty."
      };
    if (isChoiceInput && groupContainer) {
      seenGroupNames.add(input.name);
      let choiceInputs = Array.from(groupContainer.querySelectorAll(`input[type="${input.type}"]`)).filter(_rules.visible),
        options = choiceInputs.map(choiceInput => choiceInput.labels?.[0]?.textContent?.trim() || "");
      if (!options.length || options.some(optionLabel => !optionLabel)) continue;
      rules.push({
        ...baseRule,
        type: "radio" === input.type ? _enums.FIELD_TYPE.RADIOGROUP : _enums.FIELD_TYPE.CHECKBOX,
        $radioParent: groupContainer,
        $checkboxs: choiceInputs,
        options: options
      })
    } else
      "SELECT" === input.tagName
        ? rules.push({
          ...baseRule,
          type: _enums.FIELD_TYPE.SELECT,
          options: Array.from(input.options).map(option => option.textContent?.trim() || "").filter(Boolean)
        })
        : rules.push({ ...baseRule, type: _enums.FIELD_TYPE.TEXT })
  }
  return rules.sort((ruleA, ruleB) => Number(ruleA.type === _enums.FIELD_TYPE.RADIOGROUP) - Number(ruleB.type === _enums.FIELD_TYPE.RADIOGROUP))
}
function getContinueButton(root = document) {
  if (!(0, _route.isJobCreditsQuestionnaire)(root.URL)) return null;
  let continueButton = root.querySelector('form#form1 input#SubmitButton[type="submit"]');
  return !continueButton
    || continueButton.disabled
    || !(0, _rules.visible)(continueButton)
    || !/^next$/i.test(continueButton.value.trim())
    || /under penalties of perjury|electronic signature|i certify/i.test(root.querySelector("form#form1")?.textContent || "")
    ? null
    : continueButton
}
