var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillPaycomMissingMiddleName",
    () => fillPaycomMissingMiddleName
  );
var _checkbox = require("~contents/crawler/utils/checkbox"),
  _answer = require("~contents/methods/answer"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _contactDialog = require("./contact-dialog");
function queryAllIncludingRoot(root, selector) {
  let rootElement = root;
  return [...rootElement.matches?.(selector) ? [rootElement] : [], ...Array.from(root.querySelectorAll(selector))]
}
function isMiddleNameAnswerEmpty(label, regularAnswers) {
  let answerValue;
  if (null == regularAnswers) return true;
  if ("object" != typeof regularAnswers || Array.isArray(regularAnswers)) return false;
  let answerMap = regularAnswers;
  if (Object.prototype.hasOwnProperty.call(answerMap, label)) answerValue = answerMap[label];
  else {
    let matchedKeys = Object.keys(answerMap).filter(key => (0, _answer.isMatched)(label, key));
    if (matchedKeys.length > 1) return false;
    answerValue = matchedKeys.length ? answerMap[matchedKeys[0]] : undefined
  }
  return null == answerValue
    || "string" == typeof answerValue && "" === answerValue.trim()
    || Array.isArray(answerValue) && answerValue.every(item => "string" == typeof item && "" === item.trim())
}
function isElementInactive(element, allowDisabled = false) {
  if (!element.isConnected
    || element.closest("fieldset[disabled]")
    || element.readOnly
    || !allowDisabled && element.matches(":disabled"))
    return true;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if (ancestor.hasAttribute("inert")
      || "true" === ancestor.getAttribute("aria-disabled")
      || "true" === ancestor.getAttribute("aria-readonly"))
      return true;
  return false
}
async function fillPaycomMissingMiddleName(rules, regularAnswers, root = document) {
  let personalSections = queryAllIncludingRoot(root, "#personal-information-section"),
    middleNameInputs = queryAllIncludingRoot(root, "input#personal-information-legal-middle-name-field"),
    noMiddleNameCheckboxes = queryAllIncludingRoot(root, 'input#i-do-not-have-a-middle-name[type="checkbox"]'),
    noMiddleNameLabels = queryAllIncludingRoot(root, 'label[for="i-do-not-have-a-middle-name"]');
  if (1 !== personalSections.length
    || 1 !== middleNameInputs.length
    || 1 !== noMiddleNameCheckboxes.length
    || 1 !== noMiddleNameLabels.length) return null;
  let[personalSection] = personalSections,
    [middleNameInput] = middleNameInputs,
    [noMiddleNameCheckbox] = noMiddleNameCheckboxes,
    [noMiddleNameLabel] = noMiddleNameLabels;
  if ("text" !== middleNameInput.type
    || middleNameInput.form !== noMiddleNameCheckbox.form
    || middleNameInput.closest("#personal-information-section") !== personalSection
    || noMiddleNameCheckbox.closest("#personal-information-section") !== personalSection
    || !personalSection.contains(noMiddleNameLabel)
    || noMiddleNameLabel.control !== noMiddleNameCheckbox
    || isElementInactive(noMiddleNameCheckbox)
    || isElementInactive(noMiddleNameLabel)
    || !(0, _contactDialog.isRenderedPaycomElement)(noMiddleNameLabel)
    || isElementInactive(middleNameInput, noMiddleNameCheckbox.checked)
    || !noMiddleNameCheckbox.checked && !(0, _contactDialog.isRenderedPaycomElement)(middleNameInput)
    || middleNameInput.value.trim())
    return null;
  let middleNameRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.TEXT && rule.$input === middleNameInput),
    noMiddleNameRules = rules.filter(rule => {
      if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return false;
      let checkboxes = rule.$checkboxs;
      return Array.isArray(checkboxes) && 1 === checkboxes.length && checkboxes[0] === noMiddleNameCheckbox
    });
  if (1 !== middleNameRules.length
    || 1 !== noMiddleNameRules.length
    || !middleNameRules[0].label.trim()
    || !noMiddleNameRules[0].label.trim()
    || !isMiddleNameAnswerEmpty(middleNameRules[0].label, regularAnswers))
    return null;
  let middleNameInputName = middleNameInput.name,
    checkboxName = noMiddleNameCheckbox.name,
    parentForm = middleNameInput.form,
    isStructureIntact = () => 1 === queryAllIncludingRoot(root, "#personal-information-section").length
      && 1 === queryAllIncludingRoot(root, "#personal-information-legal-middle-name-field").length
      && 1 === queryAllIncludingRoot(root, "#i-do-not-have-a-middle-name").length
      && 1 === queryAllIncludingRoot(root, 'label[for="i-do-not-have-a-middle-name"]').length
      && "personal-information-legal-middle-name-field" === middleNameInput.id
      && "text" === middleNameInput.type
      && "i-do-not-have-a-middle-name" === noMiddleNameCheckbox.id
      && "checkbox" === noMiddleNameCheckbox.type
      && middleNameInput.name === middleNameInputName
      && noMiddleNameCheckbox.name === checkboxName
      && middleNameInput.form === parentForm
      && noMiddleNameCheckbox.form === parentForm
      && middleNameInput.closest("#personal-information-section") === personalSection
      && noMiddleNameCheckbox.closest("#personal-information-section") === personalSection
      && personalSection.contains(noMiddleNameLabel)
      && noMiddleNameLabel.control === noMiddleNameCheckbox;
  noMiddleNameCheckbox.checked || await (0, _checkbox.fillCheckbox)(noMiddleNameCheckbox);
  for (let attempt = 0; attempt <= 10
    && !(!isStructureIntact()
      || isElementInactive(noMiddleNameCheckbox)
      || isElementInactive(noMiddleNameLabel)
      || isElementInactive(middleNameInput, noMiddleNameCheckbox.checked)
      || middleNameInput.value.trim()); attempt++) {
    if (noMiddleNameCheckbox.checked
      && (middleNameInput.disabled || !middleNameInput.required)
      && middleNameInput.checkValidity()
      && "true" !== middleNameInput.getAttribute("aria-invalid"))
      return {
        middleNameRule: middleNameRules[0],
        noMiddleNameRule: noMiddleNameRules[0]
      };
    attempt < 10 && await (0, _delay.delay)(50)
  }
  return null
}
