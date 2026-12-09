import { FIELD_TYPE } from "../../constants/core-enums";
import { readSuccessFactorsComboboxOptions } from "./combobox-readiness";
import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
import { getSuccessFactorsRegularControl, getSuccessFactorsBoundAnswerRecord } from "./regular-answer-bindings";
import { getSuccessFactorsNativeOptionText, getSuccessFactorsNativeSelectOptions, getSuccessFactorsOwnedComboboxList, getSuccessFactorsComboboxItems, getSuccessFactorsComboboxOptionText } from "./select-options";
const isStandaloneRule = rule => ![FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT, FIELD_TYPE.SECTION].includes(rule.type);
const isChoiceRule = rule => [FIELD_TYPE.SELECT, FIELD_TYPE.SELECT_ORIGINAL, FIELD_TYPE.RADIOGROUP, FIELD_TYPE.RADIO].includes(rule.type);
function isControlInteractable(control) {
  if (!control.isConnected || control.disabled || control.readOnly || control.matches?.(":disabled") || control.getAttribute("aria-disabled") === "true" || !control.getClientRects().length) return false;
  for (let node = control; node; node = node.parentElement) {
    const style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (node.getAttribute("hidden") !== null || node.getAttribute("aria-hidden") === "true" || style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
  }
  return true;
}
function isUsableOriginalValue(value) {
  return Array.isArray(value) ? value.length === 1 && isUsableOriginalValue(value[0]) : typeof value === "string" ? !!value.trim() : typeof value === "boolean" || typeof value === "number" && Number.isFinite(value);
}
function getSelectedControlText(control) {
  if (control.tagName === "SELECT") return Array.from(control.selectedOptions || []).map(getSuccessFactorsNativeOptionText).join("; ");
  const checkedRadios = Array.from(control.querySelectorAll?.('input[type="radio"]:checked') || []);
  return checkedRadios.length ? checkedRadios.map(radio => radio.getAttribute("aria-label") || Array.from(radio.labels || []).map(label => label.textContent?.trim()).join(" ") || radio.value).join("; ") : control.value?.trim() || "";
}
function hasUniqueId(element) {
  return !element.id || element.ownerDocument.getElementById(element.id) === element && Array.from(element.ownerDocument.querySelectorAll("[id]")).filter(candidate => candidate.id === element.id).length === 1;
}
function getControlIdentityStamp(control) {
  return JSON.stringify([control.id, control.tagName, control.type, control.disabled, control.readOnly, control.getAttribute("aria-label"), control.getAttribute("aria-disabled"), control.getAttribute("aria-owns"), control.getAttribute("aria-controls"), control.getAttribute("role")]);
}
function getControlStateStamp(control) {
  return JSON.stringify([getControlIdentityStamp(control), control.value ?? "", control.getAttribute("title"), Array.from(control.querySelectorAll?.('input[type="radio"]') || []).map(radio => [radio, radio.checked].map((part, index) => index ? part : part.id))]);
}
export async function collectSuccessFactorsLateSelectDomains(rules, answerBindings, hooks: Record<string, any> = {}) {
  const eligibleRules = rules.filter(rule => {
    const control = getSuccessFactorsRegularControl(rule);
    const answerBinding = control && answerBindings.get(control);
    const requestRule = answerBinding?.requestRule;
    return isStandaloneRule(rule) && !!control && !!answerBinding && !!requestRule && [FIELD_TYPE.SELECT, FIELD_TYPE.TEXT].includes(requestRule.type) && !requestRule.options?.length && [FIELD_TYPE.SELECT, FIELD_TYPE.TEXT, FIELD_TYPE.SELECT_ORIGINAL].includes(rule.type) && (control.tagName === "SELECT" || control.tagName === "INPUT" && control.getAttribute("role") === "combobox") && rules.filter(otherRule => getSuccessFactorsRegularControl(otherRule) === control).length === 1 && getSuccessFactorsBoundAnswerRecord(rule, answerBindings) !== null && isUsableOriginalValue(answerBinding.originalValue) && isControlInteractable(control) && (hooks.needsRecovery?.(rule) ?? !getSelectedControlText(control));
  });
  const domains = [];
  for (const rule of eligibleRules) {
    let optionTexts;
    const control = getSuccessFactorsRegularControl(rule);
    const doc = control.ownerDocument;
    const form = getSuccessFactorsControlForm(control);
    const owner = getSuccessFactorsControlOwner(control);
    const pageHref = doc.location?.href;
    const controlId = control.id;
    const controlStateStamp = getControlStateStamp(control);
    const controlIdentityStamp = getControlIdentityStamp(control);
    const relatedChoiceRules = rules.filter(candidateRule => isStandaloneRule(candidateRule) && isChoiceRule(candidateRule) && candidateRule !== rule);
    const relatedControls = relatedChoiceRules.map(candidateRule => ({
      rule: candidateRule,
      input: getSuccessFactorsRegularControl(candidateRule)
    })).filter(entry => !!entry.input && getSuccessFactorsControlForm(entry.input) === form).map(entry => ({
      ...entry,
      owner: getSuccessFactorsControlOwner(entry.input),
      stamp: getControlStateStamp(entry.input),
      selected: getSelectedControlText(entry.input)
    }));
    let hasRelatedChange = false;
    let isDisposed = false;
    let hasControlInteraction = false;
    const observers = [];
    let optionsObserver = null;
    const isRelevantMutation = mutation => !(mutation.target === control && mutation.type === "attributes" && ["value", "title", "selected"].includes(mutation.attributeName || ""));
    const handleMutations = mutations => {
      if (mutations.some(isRelevantMutation)) hasRelatedChange = true;
    };
    const handleFormEvent = event => {
      if (event.target === control || control.contains(event.target)) hasControlInteraction = true;
      if (relatedControls.some(related => event.target === related.input || related.input.contains(event.target))) hasRelatedChange = true;
    };
    form.addEventListener("input", handleFormEvent, true);
    form.addEventListener("change", handleFormEvent, true);
    const MutationObserverClass = doc.defaultView?.MutationObserver;
    if (MutationObserverClass) for (const relatedEntry of relatedControls) {
      const observer = new MutationObserverClass(handleMutations);
      observer.observe(relatedEntry.input, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["id", "type", "role", "readonly", "value", "title", "checked", "selected", "aria-checked", "aria-label", "aria-disabled", "aria-owns", "aria-controls", "disabled"]
      });
      observers.push(observer);
    }
    const dispose = () => {
      for (const observer of (isDisposed = true, form.removeEventListener("input", handleFormEvent, true), form.removeEventListener("change", handleFormEvent, true), observers)) observer.disconnect();
      optionsObserver?.disconnect();
    };
    const flushObservers = () => {
      for (const observer of observers) handleMutations(observer.takeRecords());
      return !hasRelatedChange;
    };
    const isControlStateCurrent = (identityOnly = false) => !isDisposed && flushObservers() && (hooks.isPageCurrent?.() ?? true) && doc.location?.href === pageHref && control.ownerDocument === doc && form.isConnected === true && owner.isConnected === true && isControlInteractable(control) && ![control, owner, form, control.closest(".sfCascadingPicklist, .RCMFormField")].some(element => element?.getAttribute("aria-busy") === "true") && control.id === controlId && hasUniqueId(control) && getSuccessFactorsControlForm(control) === form && getSuccessFactorsControlOwner(control) === owner && (identityOnly ? getControlIdentityStamp(control) === controlIdentityStamp : getControlStateStamp(control) === controlStateStamp) && getSuccessFactorsBoundAnswerRecord(rule, answerBindings) !== null && relatedControls.every(related => related.input.isConnected === true && related.input.ownerDocument === doc && hasUniqueId(related.input) && getSuccessFactorsControlForm(related.input) === form && getSuccessFactorsControlOwner(related.input) === related.owner && getControlStateStamp(related.input) === related.stamp);
    if (MutationObserverClass) {
      const controlObserver = new MutationObserverClass(handleMutations);
      controlObserver.observe(control, {
        attributes: true,
        attributeFilter: ["id", "type", "role", "readonly", "disabled", "aria-disabled", "aria-label", "aria-owns", "aria-controls"]
      });
      observers.push(controlObserver);
    }
    try {
      optionTexts = control.tagName === "SELECT" ? getSuccessFactorsNativeSelectOptions(control).map(getSuccessFactorsNativeOptionText) : await (hooks.readOptions || readSuccessFactorsComboboxOptions)(control);
    } catch {
      dispose();
      continue;
    }
    optionTexts = [...optionTexts];
    if (!isControlStateCurrent() || !optionTexts.length || optionTexts.some(optionText => typeof optionText !== "string" || !optionText.trim())) {
      dispose();
      continue;
    }
    const comboboxList = control.tagName === "INPUT" ? getSuccessFactorsOwnedComboboxList(control) : null;
    if (control.tagName === "INPUT" && !comboboxList) {
      dispose();
      continue;
    }
    const optionsContainer = comboboxList?.closest(".sf-combo-listselect") || comboboxList;
    const optionNodes = comboboxList ? getSuccessFactorsComboboxItems(comboboxList) : getSuccessFactorsNativeSelectOptions(control);
    const readCurrentOptionTexts = () => control.tagName === "INPUT" ? getSuccessFactorsComboboxItems(getSuccessFactorsOwnedComboboxList(control)).map(getSuccessFactorsComboboxOptionText) : getSuccessFactorsNativeSelectOptions(control).map(getSuccessFactorsNativeOptionText);
    if (JSON.stringify(readCurrentOptionTexts()) !== JSON.stringify(optionTexts)) {
      dispose();
      continue;
    }
    let hasOptionsMutation = false;
    let hasNonRemovalMutation = false;
    const handleOptionsMutations = mutations => {
      for (const mutation of mutations.filter(isRelevantMutation)) {
        hasOptionsMutation = true;
        const removedNodes = Array.from(mutation.removedNodes || []);
        const isOptionsRemovalOnly = mutation.type === "childList" && !mutation.addedNodes?.length && removedNodes.length > 0 && removedNodes.every(removedNode => removedNode === comboboxList || removedNode === optionsContainer || optionNodes.some(optionNode => optionNode === removedNode || optionNode.contains(removedNode)));
        if (!isOptionsRemovalOnly) hasNonRemovalMutation = true;
      }
    };
    const flushOptionsObserver = () => {
      if (optionsObserver) handleOptionsMutations(optionsObserver.takeRecords());
    };
    if (MutationObserverClass) (optionsObserver = new MutationObserverClass(handleOptionsMutations)).observe(optionsContainer || control, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "value"]
    });
    const areOptionsCurrent = () => {
      flushOptionsObserver();
      return !hasOptionsMutation && (control.tagName !== "INPUT" || getSuccessFactorsOwnedComboboxList(control) === comboboxList && (comboboxList?.closest(".sf-combo-listselect") || comboboxList) === optionsContainer) && JSON.stringify(readCurrentOptionTexts()) === JSON.stringify(optionTexts) && (control.tagName === "INPUT" ? getSuccessFactorsComboboxItems(getSuccessFactorsOwnedComboboxList(control)) : getSuccessFactorsNativeSelectOptions(control)).every((item, index) => item === optionNodes[index]);
    };
    const wasListDetachedAfterSelection = () => {
      flushOptionsObserver();
      if (control.tagName !== "INPUT" || !comboboxList || comboboxList.isConnected !== false || hasNonRemovalMutation) return false;
      const listId = control.getAttribute("aria-owns") || control.getAttribute("aria-controls");
      if (!listId || Array.from(doc.querySelectorAll("[id]")).some(element => element.id === listId)) return false;
      const owningInputs = Array.from(doc.querySelectorAll("input[aria-owns], input[aria-controls]")).filter(input => (input.getAttribute("aria-owns") || input.getAttribute("aria-controls")) === listId);
      return owningInputs.length === 1 && owningInputs[0] === control;
    };
    const isCurrent = () => !hasControlInteraction && isControlStateCurrent() && areOptionsCurrent();
    const isContextCurrent = phase => isControlStateCurrent(true) && (areOptionsCurrent() || phase === "after-selection" && wasListDetachedAfterSelection());
    const relatedAnswerLines = relatedControls.filter(related => related.owner === owner && related.selected && isControlInteractable(related.input)).map(related => `${related.rule.label.replace(/\s+/g, " ").trim()}: ${related.selected.replace(/\s+/g, " ")}`);
    const description = [rule.description, relatedAnswerLines.length ? `Selected related answers in this section:
${relatedAnswerLines.join("\n")}` : ""].filter(Boolean).join("\n");
    domains.push({
      rule: {
        ...rule,
        type: FIELD_TYPE.SELECT,
        options: [...optionTexts],
        ...(description ? {
          description
        } : {})
      },
      isCurrent,
      isContextCurrent,
      dispose
    });
  }
  return domains;
}
