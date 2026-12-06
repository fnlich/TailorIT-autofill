var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getContinueButton", () => getContinueButton),
  parcelHelpers.export(exports, "getNavigationButton", () => getNavigationButton);
var _rules = require("~contents/sites/native-questionnaire/rules"),
  _enums = require("~core/enums"),
  _route = require("./route");
let getElementText = element => {
    let clone = element.cloneNode(true);
    return clone.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith(" ")),
      (clone.textContent || "").replace(/\s+/g, " ").trim()
  },
  MANUAL_ONLY_PATTERN = /social security|\bssn\b|signature|certif|consent|authoriz|under penalties/i;
function extractRules(root = document) {
  if (!(0, _route.isTaxCreditCoUrl)(root.URL)) return [];
  let rules = [];
  for (let questionContainer of Array.from(root.querySelectorAll("form [data-question-id-text]"))) {
    if (!(0, _rules.visible)(questionContainer)) continue;
    let textInputs = Array.from(questionContainer.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea'))
      .filter(input => input.closest("[data-question-id-text]") === questionContainer && !input.disabled && (0, _rules.visible)(input));
    for (let textInput of textInputs) {
      let ownLabel = textInput.labels?.[0],
        fallbackLabel = questionContainer.querySelector("label:not([for]),legend"),
        labelElement = ownLabel || (1 === textInputs.length ? fallbackLabel : null);
      if (!labelElement) continue;
      let labelClone = labelElement.cloneNode(true);
      labelClone.querySelectorAll("div,p,section,aside,table,fieldset,input,select,textarea")
        .forEach(nestedElement => nestedElement.remove());
      let labelText = getElementText(labelClone) || getElementText(labelElement);
      labelText
        && rules.push({
          label: labelText,
          required: true,
          type: _enums.FIELD_TYPE.TEXT,
          $input: textInput,
          $label: labelElement,
          manualOnly: textInput.readOnly || MANUAL_ONLY_PATTERN.test(labelText),
          description: "Use explicitly provided applicant information only. Preserve existing values. Leave unknown answers empty."
        })
    }
    let groupLabels = Array.from(questionContainer.querySelectorAll("label:not([for]),legend"))
        .filter(labelNode => labelNode.closest("[data-question-id-text]") === questionContainer && !labelNode.querySelector("input")),
      groupLabelText = groupLabels.map(getElementText).filter(Boolean).join(" ");
    if (!groupLabelText) continue;
    let radios = Array.from(questionContainer.querySelectorAll('input[type="radio"]'))
      .filter(radio => radio.closest("[data-question-id-text]") === questionContainer && !radio.disabled && (0, _rules.visible)(radio));
    if (!radios.length || 1 !== new Set(radios.map(radio => radio.name)).size) continue;
    let radioOptions = radios.map(radio => radio.labels?.[0] ? getElementText(radio.labels[0]) : "");
    radioOptions.some(optionText => !optionText)
      || new Set(radioOptions).size !== radioOptions.length
      || rules.push({
        label: groupLabelText,
        required: true,
        type: _enums.FIELD_TYPE.RADIOGROUP,
        $input: radios[0],
        $label: groupLabels[0],
        $radioParent: questionContainer,
        $checkboxs: radios,
        options: radioOptions,
        manualOnly: MANUAL_ONLY_PATTERN.test(groupLabelText),
        description: "Use only explicitly provided applicant information. Preserve the full scope and time period of every question, including household members and spouses. Do not infer benefits, disability, military history, ethnicity or unemployment from unrelated facts. Leave unknown answers empty."
      })
  }
  return rules
}
function getContinueButton(root = document) {
  if (!(0, _route.isTaxCreditCoUrl)(root.URL)) return null;
  let nextButtons = Array.from(root.querySelectorAll('form input[type="submit"]'))
    .filter(button => !button.disabled && (0, _rules.visible)(button) && /^next$/i.test(button.value.trim()));
  return 1 !== nextButtons.length
    || /under penalties|electronic signature|i certify/i.test(nextButtons[0].form?.textContent || "")
    ? null
    : nextButtons[0]
}
function getNavigationButton(root = document) {
  if (!(0, _route.isTaxCreditCoUrl)(root.URL)) return null;
  let submitButtons = Array.from(root.querySelectorAll('form input[type="submit"]'))
    .filter(button => (0, _rules.visible)(button)
      && !button.disabled
      && !button.matches(":disabled")
      && "true" !== button.getAttribute("aria-disabled")
      && /^submit(?: form| application)?$/i.test(button.value.trim()));
  if (1 === submitButtons.length) return { element: submitButtons[0], type: "submit" };
  if (submitButtons.length > 1) return null;
  let continueButton = getContinueButton(root);
  return continueButton ? { element: continueButton, type: "continue" } : null
}
