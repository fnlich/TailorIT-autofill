var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getContinueButton", () => getContinueButton),
  parcelHelpers.export(exports, "getNavigationButton", () => getNavigationButton);
var _rules = require("~contents/sites/native-questionnaire/rules"),
  _enums = require("~core/enums"),
  _route = require("./route");
let PRESCREENING_FIELD_LABELS = {
  first_name: "First Name",
  last_name: "Last Name",
  appssn: "Social Security Number",
  address: "Address",
  address2: "Address Line 2",
  city: "City",
  state: "State/Province",
  zip: "Zip/Postal Code",
  email: "Email Address",
  phone: "Phone Number",
  appdob: "Date of Birth"
};
function extractRules(targetDocument = document) {
  if (!(0, _route.isWaltonQuestionnaire)(targetDocument.URL)) return [];
  let prescreeningForm = targetDocument.querySelector("form#prescreening_form");
  return prescreeningForm
    ? Object.entries(PRESCREENING_FIELD_LABELS)
      .flatMap(([fieldId, label]) => {
        let field = prescreeningForm.querySelector(`#${fieldId}`);
        if (!field || !(0, _rules.visible)(field) || field.disabled || field.matches(":disabled")) return [];
        let fieldContainer = field.closest("p");
        return [
          {
            label: label,
            type: "SELECT" === field.tagName ? _enums.FIELD_TYPE.SELECT : _enums.FIELD_TYPE.TEXT,
            required: field.required || !!fieldContainer?.querySelector(".required"),
            $input: field,
            $label: fieldContainer?.querySelector("strong") || fieldContainer,
            manualOnly: "appssn" === fieldId || field.readOnly,
            description: "appdob" === fieldId
              ? "Applicant date of birth. Use only an explicitly provided complete birth date (YYYY-MM-DD or MM/DD/YYYY). Never use today's date or infer it from age, education or employment. Leave empty if unknown."
              : "Use only explicitly provided applicant information. Leave unknown answers empty.",
            ..."SELECT" === field.tagName
              ? {
                options: Array.from(field.options).filter(option => option.value && !option.disabled).map(option => option.text)
              }
              : {}
          }
        ]
      })
    : extractQuestionnaireRules(targetDocument)
}
function getContinueButton(targetDocument = document) {
  if (!(0, _route.isWaltonQuestionnaire)(targetDocument.URL)) return null;
  let continueButton = targetDocument.querySelector('form#prescreening_form input#demographics_submit[type="button"]');
  return continueButton
    && (0, _rules.visible)(continueButton)
    && !continueButton.disabled
    && !continueButton.matches(":disabled")
    && "Continue To Questionnaire" === continueButton.value.trim()
    ? continueButton
    : null
}
function extractQuestionnaireRules(targetDocument) {
  let questionnaireForm = targetDocument.querySelector("form#questionnaire");
  if (!questionnaireForm) return [];
  let radiosByName = new Map;
  for (let radio of Array.from(questionnaireForm.querySelectorAll('input[type="radio"][name^="question_"]')))
    (0, _rules.visible)(radio)
      && !radio.disabled
      && radiosByName.set(radio.name, [...radiosByName.get(radio.name) || [], radio]);
  return Array.from(radiosByName, ([questionName, radios]) => {
      let ancestor = radios[0].parentElement, questionLabel = null;
      for (; ancestor && ancestor !== questionnaireForm && !(questionLabel = ancestor.querySelector("label:not([for])"));)
        ancestor = ancestor.parentElement;
      return questionLabel
        ? {
          label: questionLabel.textContent?.replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim() || questionName,
          type: _enums.FIELD_TYPE.RADIOGROUP,
          required: !!questionLabel.querySelector(".required"),
          $input: radios[0],
          $label: questionLabel,
          $checkboxs: radios,
          options: radios.map(radioOption => radioOption.labels?.[0]?.textContent?.trim() || ""),
          manualOnly: "question_jurat" === questionName,
          description: "Use only explicitly provided answers. Leave unknown answers empty."
        }
        : null
    })
    .filter(rule => !!rule)
}
function getNavigationButton(targetDocument = document) {
  let continueButton = getContinueButton(targetDocument);
  if (continueButton) return { element: continueButton, type: "continue" };
  if (!(0, _route.isWaltonQuestionnaire)(targetDocument.URL)) return null;
  let submitButton = targetDocument.querySelector('form#questionnaire input#questionnaire_submit[type="button"]');
  return submitButton
    && (0, _rules.visible)(submitButton)
    && !submitButton.disabled
    && "Finish Questionnaire" === submitButton.value.trim()
    ? { element: submitButton, type: "submit" }
    : null
}
