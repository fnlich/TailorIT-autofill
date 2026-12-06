var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createSuccessFactorsRecordLocationContext",
    () => createSuccessFactorsRecordLocationContext
  );
var _enums = require("~core/enums"),
  _cancellation = require("~contents/methods/cancellation"),
  _controlOwner = require("./control-owner"),
  _fieldValidation = require("./field-validation"),
  _comboboxReadiness = require("./combobox-readiness"),
  _operations = require("./operations"),
  _usStateCandidates = require("../us-state-candidates");
let isStateLabel = label => /^(?:(?:employer|employment|education|school|institution)\s+)?(?:state|province)(?:\s*\/\s*(?:state|province|region|territory|county))*$/i.test(label.trim()),
  isCountryLabel = label => /^(?:(?:employer|employment|education|school|institution)\s+)?country(?:\s*\/\s*(?:region|territory))?$/i.test(label.trim()),
  normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase(),
  getOwnedListId = input => input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "",
  getFieldOwner = input => input.closest(".sfCascadingPicklist, .RCMFormField") || input.parentElement,
  isComboboxInput = input => input?.tagName === "INPUT"
    && ("combobox" === input.getAttribute("role") || !!getOwnedListId(input) || !!input.closest(".sfCascadingPicklist"));
function hasUniqueId(element) {
  return !element.id
    || element.ownerDocument.getElementById(element.id) === element
      && 1 === Array.from(element.ownerDocument.querySelectorAll("[id]")).filter(candidate => candidate.id === element.id).length
}
function isInteractable(input) {
  return input.isConnected
    && !input.disabled
    && !input.matches(":disabled")
    && !input.readOnly
    && "true" !== input.getAttribute("aria-disabled")
    && "true" !== input.getAttribute("aria-readonly")
    && input.getClientRects().length > 0
}
function getCountrySelectionSignature(input) {
  if (!isInteractable(input)
    || !hasUniqueId(input)
    || "true" === input.getAttribute("aria-busy")
    || input.validity?.valid === false
    || !input.checkValidity()
    || (0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input))
    return null;
  let value = input.value?.trim() || "";
  if (!value || "no selection" === normalizeText(value)) return null;
  if ("SELECT" === input.tagName) {
    let selectedOptions = input.selectedOptions,
      selectedOption = selectedOptions?.[0],
      optionText = selectedOption?.textContent?.trim() || selectedOption?.text?.trim() || "";
    return selectedOptions?.length !== 1
      || !selectedOption?.value
      || selectedOption.value !== value
      || selectedOption.disabled
      || !optionText
      || "no selection" === normalizeText(optionText)
      || selectedOption.closest?.("optgroup[disabled]")
      ? null
      : JSON.stringify([value, optionText, selectedOption.value])
  }
  let title = input.getAttribute("title")?.trim() || "";
  return "INPUT" === input.tagName
    && "text" === input.type
    && "combobox" === input.getAttribute("role")
    && getOwnedListId(input)
    && title
    && (normalizeText(value) === normalizeText(title)
      || (0, _usStateCandidates.isUSCountry)(value) && (0, _usStateCandidates.isUSCountry)(title))
    ? JSON.stringify([value, title, getOwnedListId(input), input.getAttribute("role")])
    : null
}
function createSuccessFactorsRecordLocationContext(rules, requestRules) {
  let contextsByInput = new Map, contextsByRule = new Map;
  for (let group of rules) {
    if (group.type !== _enums.FIELD_TYPE.EDUCATION && group.type !== _enums.FIELD_TYPE.EMPLOYMENT) continue;
    let children = group.children || [],
      countryRules = children.filter(child => isCountryLabel(child.label || ""));
    for (let stateRule of children.filter(child => isStateLabel(child.label || ""))) {
      let stateInput = stateRule.$input;
      if (!stateInput || !isComboboxInput(stateInput)) continue;
      let countryRule = 1 === countryRules.length ? countryRules[0] : undefined,
        countryInput = countryRule?.$input,
        doc = stateInput.ownerDocument,
        form = (0, _controlOwner.getSuccessFactorsControlForm)(stateInput),
        owner = (0, _controlOwner.getSuccessFactorsControlOwner)(stateInput),
        requestRule = stateRule;
      if (undefined !== requestRules) {
        let matchingGroups = requestRules.filter(requestGroup => requestGroup.type === group.type),
          matchingRules = 1 === matchingGroups.length && Array.isArray(matchingGroups[0].options)
            ? matchingGroups[0].options.filter(option => !!option
              && "object" == typeof option
              && "label" in option
              && normalizeText(String(option.label)) === normalizeText(stateRule.label))
            : [];
        requestRule = 1 === matchingRules.length ? matchingRules[0] : undefined
      }
      let originalOptions = requestRule?.type === _enums.FIELD_TYPE.SELECT
          && Array.isArray(requestRule.options)
          && requestRule.options.every(option => "string" == typeof option)
          ? requestRule.options
          : [],
        context = {
          rule: stateRule,
          label: stateRule.label,
          state: stateInput,
          country: countryRule,
          countryInput: countryInput,
          doc: doc,
          href: doc.location.href,
          form: form,
          owner: owner,
          stateOwner: getFieldOwner(stateInput),
          countryOwner: countryInput ? getFieldOwner(countryInput) : null,
          id: stateInput.id,
          countryId: countryInput?.id || "",
          originalOptions: Object.freeze([...originalOptions]),
          unsafe: !countryInput
            || !form
            || !owner
            || "INPUT" !== stateInput.tagName
            || "text" !== stateInput.type
            || countryInput.ownerDocument !== doc
            || (0, _controlOwner.getSuccessFactorsControlForm)(countryInput) !== form
            || (0, _controlOwner.getSuccessFactorsControlOwner)(countryInput) !== owner
        };
      contextsByInput.has(stateInput) && (contextsByInput.get(stateInput).unsafe = true,
        context.unsafe = true),
        contextsByInput.set(stateInput, context),
        contextsByRule.set(stateRule, context)
    }
  }
  return {
    async fill(rule, answer) {
      if (!isStateLabel(rule.label || "")) return null;
      let context = contextsByRule.get(rule) || (rule.$input ? contextsByInput.get(rule.$input) : undefined);
      if (!context) return !isComboboxInput(rule.$input) && null;
      let{
        state: stateInput,
        countryInput: countryInput,
        country: countryRule,
        doc: doc,
        form: form,
        owner: owner
      } = context;
      if (context.unsafe || !countryInput || !countryRule || rule.$input !== stateInput || rule.label !== context.label) return false;
      let isContextValid = () => stateInput.ownerDocument === doc
        && countryInput.ownerDocument === doc
        && doc.location.href === context.href
        && stateInput.id === context.id
        && countryInput.id === context.countryId
        && hasUniqueId(stateInput)
        && hasUniqueId(countryInput)
        && isInteractable(stateInput)
        && isInteractable(countryInput)
        && "combobox" === stateInput.getAttribute("role")
        && !!getOwnedListId(stateInput)
        && getFieldOwner(stateInput) === context.stateOwner
        && getFieldOwner(countryInput) === context.countryOwner
        && (0, _controlOwner.getSuccessFactorsControlForm)(stateInput) === form
        && (0, _controlOwner.getSuccessFactorsControlForm)(countryInput) === form
        && (0, _controlOwner.getSuccessFactorsControlOwner)(stateInput) === owner
        && (0, _controlOwner.getSuccessFactorsControlOwner)(countryInput) === owner;
      if (!isContextValid()) return false;
      let countrySignature = getCountrySelectionSignature(countryInput);
      if (!countrySignature) return false;
      let liveOptions = await (0, _comboboxReadiness.readSuccessFactorsComboboxOptions)(stateInput);
      if ((0, _cancellation.checkpoint)(),
        !isContextValid() || getCountrySelectionSignature(countryInput) !== countrySignature || !liveOptions.length) return false;
      let stateRequestRule = {
        ...rule,
        type: _enums.FIELD_TYPE.SELECT,
        label: "State",
        options: [...context.originalOptions],
        $input: stateInput
      };
      if (!(0, _usStateCandidates.hasSelectedUSCountry)({ ...countryRule, $input: countryInput })) {
        if (Array.isArray(answer) && 1 !== answer.length) return false;
        let target = (0, _operations.resolveSelectTarget)(
          stateRequestRule,
          Array.isArray(answer) ? answer[0] : answer,
          false
        );
        if (!target
          || target.useLiveOptionIndex
          || 1 !== liveOptions.filter(option => normalizeText(option) === normalizeText(String(target.value))).length) return false
      }
      let isFilled = await (0, _operations.fillSelectField)({
        ...rule,
        type: _enums.FIELD_TYPE.SELECT,
        label: "State",
        options: liveOptions,
        $input: stateInput
      }, answer, {
        requestRule: stateRequestRule,
        addressCountry: {
          ...countryRule,
          type: _enums.FIELD_TYPE.SELECT,
          label: "Country",
          $input: countryInput
        }
      }) === true;
      return isFilled
        && isContextValid()
        && getCountrySelectionSignature(countryInput) === countrySignature
        && !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(stateInput)
    }
  }
}
