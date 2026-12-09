import { FIELD_TYPE } from "../../constants/core-enums";
import { checkpoint } from "../../fill/methods/cancellation";
import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
import { hasSuccessFactorsFieldValidationError } from "./field-validation";
import { readSuccessFactorsComboboxOptions } from "./combobox-readiness";
import { resolveSelectTarget, fillSelectField } from "./operations";
import { isUSCountry, hasSelectedUSCountry } from "../us-state-candidates";
const isStateLabel = label => /^(?:(?:employer|employment|education|school|institution)\s+)?(?:state|province)(?:\s*\/\s*(?:state|province|region|territory|county))*$/i.test(label.trim());
const isCountryLabel = label => /^(?:(?:employer|employment|education|school|institution)\s+)?country(?:\s*\/\s*(?:region|territory))?$/i.test(label.trim());
const normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
const getOwnedListId = input => input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || "";
const getFieldOwner = input => input.closest(".sfCascadingPicklist, .RCMFormField") || input.parentElement;
const isComboboxInput = input => input?.tagName === "INPUT" && (input.getAttribute("role") === "combobox" || !!getOwnedListId(input) || !!input.closest(".sfCascadingPicklist"));
function hasUniqueId(element) {
  return !element.id || element.ownerDocument.getElementById(element.id) === element && Array.from(element.ownerDocument.querySelectorAll("[id]")).filter(candidate => candidate.id === element.id).length === 1;
}
function isInteractable(input) {
  return input.isConnected && !input.disabled && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-readonly") !== "true" && input.getClientRects().length > 0;
}
function getCountrySelectionSignature(input) {
  if (!isInteractable(input) || !hasUniqueId(input) || input.getAttribute("aria-busy") === "true" || input.validity?.valid === false || !input.checkValidity() || hasSuccessFactorsFieldValidationError(input)) return null;
  const value = input.value?.trim() || "";
  if (!value || normalizeText(value) === "no selection") return null;
  if (input.tagName === "SELECT") {
    const selectedOptions = input.selectedOptions;
    const selectedOption = selectedOptions?.[0];
    const optionText = selectedOption?.textContent?.trim() || selectedOption?.text?.trim() || "";
    return selectedOptions?.length !== 1 || !selectedOption?.value || selectedOption.value !== value || selectedOption.disabled || !optionText || normalizeText(optionText) === "no selection" || selectedOption.closest?.("optgroup[disabled]") ? null : JSON.stringify([value, optionText, selectedOption.value]);
  }
  const title = input.getAttribute("title")?.trim() || "";
  return input.tagName === "INPUT" && input.type === "text" && input.getAttribute("role") === "combobox" && getOwnedListId(input) && title && (normalizeText(value) === normalizeText(title) || isUSCountry(value) && isUSCountry(title)) ? JSON.stringify([value, title, getOwnedListId(input), input.getAttribute("role")]) : null;
}
export function createSuccessFactorsRecordLocationContext(rules, requestRules) {
  const contextsByInput = new Map();
  const contextsByRule = new Map();
  for (const group of rules) {
    if (group.type !== FIELD_TYPE.EDUCATION && group.type !== FIELD_TYPE.EMPLOYMENT) continue;
    const children = group.children || [];
    const countryRules = children.filter(child => isCountryLabel(child.label || ""));
    for (const stateRule of children.filter(child => isStateLabel(child.label || ""))) {
      const stateInput = stateRule.$input;
      if (!stateInput || !isComboboxInput(stateInput)) continue;
      const countryRule = countryRules.length === 1 ? countryRules[0] : undefined;
      const countryInput = countryRule?.$input;
      const doc = stateInput.ownerDocument;
      const form = getSuccessFactorsControlForm(stateInput);
      const owner = getSuccessFactorsControlOwner(stateInput);
      let requestRule = stateRule;
      if (requestRules !== undefined) {
        const matchingGroups = requestRules.filter(requestGroup => requestGroup.type === group.type);
        const matchingRules = matchingGroups.length === 1 && Array.isArray(matchingGroups[0].options) ? matchingGroups[0].options.filter(option => !!option && typeof option === "object" && "label" in option && normalizeText(String(option.label)) === normalizeText(stateRule.label)) : [];
        requestRule = matchingRules.length === 1 ? matchingRules[0] : undefined;
      }
      const originalOptions = requestRule?.type === FIELD_TYPE.SELECT && Array.isArray(requestRule.options) && requestRule.options.every(option => typeof option === "string") ? requestRule.options : [];
      const context = {
        rule: stateRule,
        label: stateRule.label,
        state: stateInput,
        country: countryRule,
        countryInput,
        doc,
        href: doc.location.href,
        form,
        owner,
        stateOwner: getFieldOwner(stateInput),
        countryOwner: countryInput ? getFieldOwner(countryInput) : null,
        id: stateInput.id,
        countryId: countryInput?.id || "",
        originalOptions: Object.freeze([...originalOptions]),
        unsafe: !countryInput || !form || !owner || stateInput.tagName !== "INPUT" || stateInput.type !== "text" || countryInput.ownerDocument !== doc || getSuccessFactorsControlForm(countryInput) !== form || getSuccessFactorsControlOwner(countryInput) !== owner
      };
      if (contextsByInput.has(stateInput)) {
        contextsByInput.get(stateInput).unsafe = true;
        context.unsafe = true;
      }
      contextsByInput.set(stateInput, context);
      contextsByRule.set(stateRule, context);
    }
  }
  return {
    async fill(rule, answer) {
      if (!isStateLabel(rule.label || "")) return null;
      const context = contextsByRule.get(rule) || (rule.$input ? contextsByInput.get(rule.$input) : undefined);
      if (!context) return !isComboboxInput(rule.$input) && null;
      const {
        state: stateInput,
        countryInput,
        country: countryRule,
        doc,
        form,
        owner
      } = context;
      if (context.unsafe || !countryInput || !countryRule || rule.$input !== stateInput || rule.label !== context.label) return false;
      const isContextValid = () => stateInput.ownerDocument === doc && countryInput.ownerDocument === doc && doc.location.href === context.href && stateInput.id === context.id && countryInput.id === context.countryId && hasUniqueId(stateInput) && hasUniqueId(countryInput) && isInteractable(stateInput) && isInteractable(countryInput) && stateInput.getAttribute("role") === "combobox" && !!getOwnedListId(stateInput) && getFieldOwner(stateInput) === context.stateOwner && getFieldOwner(countryInput) === context.countryOwner && getSuccessFactorsControlForm(stateInput) === form && getSuccessFactorsControlForm(countryInput) === form && getSuccessFactorsControlOwner(stateInput) === owner && getSuccessFactorsControlOwner(countryInput) === owner;
      if (!isContextValid()) return false;
      const countrySignature = getCountrySelectionSignature(countryInput);
      if (!countrySignature) return false;
      const liveOptions = await readSuccessFactorsComboboxOptions(stateInput);
      checkpoint();
      if (!isContextValid() || getCountrySelectionSignature(countryInput) !== countrySignature || !liveOptions.length) return false;
      const stateRequestRule = {
        ...rule,
        type: FIELD_TYPE.SELECT,
        label: "State",
        options: [...context.originalOptions],
        $input: stateInput
      };
      if (!hasSelectedUSCountry({
        ...countryRule,
        $input: countryInput
      })) {
        if (Array.isArray(answer) && answer.length !== 1) return false;
        const target = resolveSelectTarget(stateRequestRule, Array.isArray(answer) ? answer[0] : answer, false);
        if (!target || target.useLiveOptionIndex || liveOptions.filter(option => normalizeText(option) === normalizeText(String(target.value))).length !== 1) return false;
      }
      const isFilled = (await fillSelectField({
        ...rule,
        type: FIELD_TYPE.SELECT,
        label: "State",
        options: liveOptions,
        $input: stateInput
      }, answer, {
        requestRule: stateRequestRule,
        addressCountry: {
          ...countryRule,
          type: FIELD_TYPE.SELECT,
          label: "Country",
          $input: countryInput
        }
      })) === true;
      return isFilled && isContextValid() && getCountrySelectionSignature(countryInput) === countrySignature && !hasSuccessFactorsFieldValidationError(stateInput);
    }
  };
}
