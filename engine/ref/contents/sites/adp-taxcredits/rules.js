var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "visible", () => visible),
  parcelHelpers.export(exports, "enabled", () => enabled),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "isObfuscatedSsn", () => isObfuscatedSsn),
  parcelHelpers.export(exports, "hasValue", () => hasValue),
  parcelHelpers.export(exports, "getContinueButton", () => getContinueButton),
  parcelHelpers.export(exports, "isChoiceSelected", () => isChoiceSelected),
  parcelHelpers.export(exports, "getNavigationButton", () => getNavigationButton);
var _radioOptions = require("~contents/sites/adp-myjobs/radio-options"),
  _enums = require("~core/enums"),
  _date = require("./date"),
  _route = require("./route");
function visible(element) {
  return element.isConnected
    && !!element.getClientRects().length
    && "hidden" !== getComputedStyle(element).visibility
    && !element.closest("[hidden], [inert]")
    && !Array.from(element.ownerDocument.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open], mat-dialog-container, sdf-dialog, sdf-modal, sdf-focus-pane[data-sdf-modal]'))
      .some(dialog => !dialog.contains(element)
        && !!dialog.getClientRects().length
        && "none" !== getComputedStyle(dialog).display
        && "hidden" !== getComputedStyle(dialog).visibility)
    && !hasAriaHiddenAncestor(element)
}
function hasAriaHiddenAncestor(element) {
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement)
    if ("true" === ancestor.getAttribute("aria-hidden") && "SDF-WIZARD-LAYOUT" !== ancestor.tagName) return true;
  return false
}
function enabled(element) {
  return visible(element)
    && !element.hasAttribute("disabled")
    && "true" !== element.getAttribute("aria-disabled")
    && !element.disabled
}
function querySelectorDeep(root, selector) {
  let match = root.querySelector(selector);
  if (match) return match;
  for (let node of root.querySelectorAll("*"))
    if (node.shadowRoot) {
      let shadowMatch = querySelectorDeep(node.shadowRoot, selector);
      if (shadowMatch) return shadowMatch
    }
  return null
}
function getQuestionLabel(questionElement) {
  let labelElement = questionElement.shadowRoot && querySelectorDeep(questionElement.shadowRoot, 'label, [part="label"]')
      || questionElement.querySelector(".sdf-form-control-wrapper--label, label"),
    labelClone = labelElement?.cloneNode(true);
  return labelClone?.querySelectorAll(".sdf-form-control-wrapper--required-hint, .sdf-form-control-wrapper--sr-only, .sr-only")
    .forEach(hint => hint.remove()),
    (labelClone?.textContent || questionElement.getAttribute("aria-label") || "")
      .replace(
        /\s+/g,
        " "
      )
      .replace(
        /\s*\*\s*$/,
        ""
      )
      .trim()
}
function extractRules(doc = document) {
  if (!(0, _route.isAdpTaxCreditsUrl)(doc.URL)) return [];
  let rules = extractScreeningRules(doc);
  for (let questionElement of doc.querySelectorAll("form [data-questionid]")) {
    if (!enabled(questionElement)) continue;
    let questionId = questionElement.getAttribute("data-questionid"),
      label = getQuestionLabel(questionElement);
    if (!label) continue;
    let baseRule = {
      label: label,
      questionId: questionId,
      $fieldRow: questionElement,
      required: questionElement.hasAttribute("required") || "true" === questionElement.getAttribute("aria-required"),
      manualOnly: /social security|\bssn\b|signature|\bi\s+certify\b|consent|authorize|attest/i.test(label + " " + questionId),
      description: "Use only explicitly supplied applicant information. Never infer age, disability, benefit eligibility, or military history from name, education, employment, or unrelated facts. Leave unknown and non-applicable optional answers empty."
    };
    if ("SDF-RADIO-GROUP" === questionElement.tagName) {
      let radios = Array.from(questionElement.querySelectorAll("sdf-radio-button")).filter(enabled),
        options = radios.map(_radioOptions.getSdfRadioButtonText);
      if (!options.length || options.some(option => !option) || new Set(options).size !== options.length) continue;
      rules.push({
        ...baseRule,
        type: _enums.FIELD_TYPE.RADIOGROUP,
        $input: questionElement,
        $radioParent: questionElement,
        $radios: radios,
        options: options
      })
    } else if (["SDF-INPUT", "SDF-TEXTAREA", "SDF-DATE-PICKER"].includes(questionElement.tagName)) {
      let input = questionElement.shadowRoot && querySelectorDeep(questionElement.shadowRoot, "input,textarea");
      if (!input
        || input.disabled
        || input.readOnly && !/^(SSN|ConfirmSSN)$/.test(questionId)
        || ["hidden", "file"].includes(input.type)
        || "password" === input.type && !/^(SSN|ConfirmSSN)$/.test(questionId))
        continue;
      rules.push({
        ...baseRule,
        required: baseRule.required || input.required,
        type: "SDF-DATE-PICKER" === questionElement.tagName ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT,
        description: baseRule.description
          + ("SDF-DATE-PICKER" === questionElement.tagName
            ? " Use the explicitly supplied full date in mm/dd/yyyy format. Never infer a date of birth from age."
            : ""),
        $input: input
      })
    }
  }
  return rules
}
function isObfuscatedSsn(rule) {
  let input = rule.$input;
  return /^(SSN|ConfirmSSN)$/.test(rule.questionId)
    && rule.$fieldRow.hasAttribute("obfuscation")
    && rule.$fieldRow.classList.contains("ng-valid")
    && !rule.$fieldRow.classList.contains("ng-invalid")
    && input?.isConnected
    && "password" === input.type
    && input.readOnly
    && !!input.value
}
function hasValue(rule) {
  if (!enabled(rule.$fieldRow)) return false;
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP)
    return rule.$radios?.filter(radio => enabled(radio) && isChoiceSelected(radio)).length === 1
      && !rule.$fieldRow.classList.contains("ng-invalid");
  let input = rule.$input;
  if (!input?.isConnected
    || !input.value.trim()
    || !input.validity.valid
    || rule.$fieldRow.classList.contains("ng-invalid")
    || "true" === input.getAttribute("aria-invalid"))
    return false;
  if (rule.type === _enums.FIELD_TYPE.DATE) return null !== (0, _date.normalizeDate)(input.value);
  if (/^(SSN|ConfirmSSN)$/.test(rule.questionId)) {
    if (isObfuscatedSsn(rule)) return true;
    let ssnDigits = input.value.replace(/[\s-]/g, "");
    if (!/^\d{9}$/.test(ssnDigits)) return false;
    let otherSsnRule = extractRules(input.ownerDocument)
      .find(candidateRule => /^(SSN|ConfirmSSN)$/.test(candidateRule.questionId) && candidateRule.questionId !== rule.questionId);
    if ("ConfirmSSN" === rule.questionId && (!otherSsnRule || !otherSsnRule.$input.value)) return false;
    if (otherSsnRule && !isObfuscatedSsn(otherSsnRule)) {
      let otherSsnDigits = otherSsnRule.$input.value.replace(/[\s-]/g, "");
      if (otherSsnDigits && otherSsnDigits !== ssnDigits) return false
    }
  }
  return true
}
function getContinueButton(doc = document) {
  if (!(0, _route.isAdpTaxCreditsUrl)(doc.URL)) return null;
  if (/\/screening\/?$/.test(new URL(doc.URL).pathname)) {
    let dialog = doc.querySelector("mat-dialog-container");
    if (dialog && dialog.getClientRects().length) {
      let dialogContinueButton = dialog.querySelector('button[data-component="Continue-component"]');
      return dialogContinueButton && enabled(dialogContinueButton) ? dialogContinueButton : null
    }
    let makeSelectionsButton = doc.querySelector('button[data-component="selectgroup-component"]');
    return makeSelectionsButton
      && enabled(makeSelectionsButton)
      && /^make selections$/i.test(makeSelectionsButton.textContent?.trim() || "")
      ? makeSelectionsButton
      : null
  }
  let nextButton = doc.querySelector("sdf-button#next-button");
  if (!nextButton
    || !enabled(nextButton)
    || !/^next$/i.test((nextButton.getAttribute("aria-label") || nextButton.textContent || "").trim()))
    return null;
  let form = doc.querySelector("form");
  return !form
    || /under penalties of perjury|electronic signature|i certify|i authorize|i attest/i.test(form.textContent || "")
    || extractRules(doc)
      .some(rule => rule.manualOnly && !/ssn|social security/i.test(rule.label + " " + rule.questionId))
    ? null
    : nextButton
}
function isChoiceSelected(choice) {
  return "true" === choice.getAttribute("aria-checked")
    || choice.matches("button.screen-button--action") && choice.classList.contains("isSelected")
}
function extractScreeningRules(doc) {
  if (!/\/screening\/?$/.test(new URL(doc.URL).pathname)) return [];
  let rules = [];
  for (let input of doc.querySelectorAll("input.mat-input-element")) {
    if (!enabled(input) || input.readOnly || /hidden|password|file/.test(input.type)) continue;
    let inputSection = input.closest('section[class*="screen-input__"]'),
      labelElement = inputSection?.querySelector(":scope > label"),
      isDate = !!input.closest("mat-form-field")?.querySelector("mat-datepicker"),
      label = (labelElement?.textContent || input.getAttribute("aria-label") || input.getAttribute("placeholder") || "").trim();
    label
      && rules.push({
        type: isDate ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT,
        label: label,
        questionId: labelElement?.htmlFor || input.id,
        $input: input,
        $fieldRow: input,
        required: input.required
          || "true" === input.getAttribute("aria-required")
          || !!labelElement?.matches(".required, .screen-input__label--required"),
        description: isDate
          ? "Use the explicitly supplied full date in MM/DD/YYYY format. Never infer a date of birth from age."
          : undefined,
        screening: true,
        manualOnly: /\bssn\b|social security|signature|\bi\s+certify\b/i.test(label + input.id)
      })
  }
  for (let questionParent of doc.querySelectorAll("[screenmain], .screen-section__question-parent")) {
    let choiceButtons = Array.from(questionParent.querySelectorAll("button.screen-button--action")).filter(enabled);
    if (choiceButtons.length < 2 || !enabled(questionParent)) continue;
    let label = questionParent.querySelector("label, .screen-input__label--required")?.textContent?.trim();
    label
      && rules.push({
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        questionId: choiceButtons[0].getAttribute("data-component") || label,
        $input: questionParent,
        $fieldRow: questionParent,
        $radioParent: questionParent,
        $radios: choiceButtons,
        options: choiceButtons.map(_radioOptions.getSdfRadioButtonText),
        required: !!questionParent.querySelector(".required, .screen-input__label--required"),
        screening: true,
        description: "Use only explicitly supplied applicant information. Never infer age, disability, benefit eligibility, or military history from unrelated facts. Leave unknown answers empty.",
        manualOnly: /signature|\bi\s+certify\b|consent|authorize|attest/i.test(label)
      })
  }
  return rules
}
function getNavigationButton(doc = document) {
  let continueButton = getContinueButton(doc);
  if (continueButton) return { element: continueButton, type: "continue" };
  if (!(0, _route.isAdpTaxCreditsUrl)(doc.URL) || !/\/screening\/?$/.test(new URL(doc.URL).pathname))
    return null;
  let submitButton = doc.querySelector('button[data-component="submit-component"]');
  return submitButton && enabled(submitButton) ? { element: submitButton, type: "submit" } : null
}
