var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "collectSuccessFactorsLateSelectDomains",
    () => collectSuccessFactorsLateSelectDomains
  );
var _enums = require("~core/enums"),
  _comboboxReadiness = require("./combobox-readiness"),
  _controlOwner = require("./control-owner"),
  _regularAnswerBindings = require("./regular-answer-bindings"),
  _selectOptions = require("./select-options");
let isStandaloneRule = rule => ![(0, _enums.FIELD_TYPE).EDUCATION, (0, _enums.FIELD_TYPE).EMPLOYMENT, (0, _enums.FIELD_TYPE).SECTION].includes(rule.type),
  isChoiceRule = rule => [
    (0, _enums.FIELD_TYPE).SELECT,
    (0, _enums.FIELD_TYPE).SELECT_ORIGINAL,
    (0, _enums.FIELD_TYPE).RADIOGROUP,
    (0, _enums.FIELD_TYPE).RADIO
  ].includes(rule.type);
function isControlInteractable(control) {
  if (!control.isConnected
    || control.disabled
    || control.readOnly
    || control.matches?.(":disabled")
    || "true" === control.getAttribute("aria-disabled")
    || !control.getClientRects().length)
    return false;
  for (let node = control; node; node = node.parentElement) {
    let style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (null !== node.getAttribute("hidden")
      || "true" === node.getAttribute("aria-hidden")
      || style?.display === "none"
      || style?.visibility === "hidden"
      || style?.visibility === "collapse")
      return false
  }
  return true
}
function isUsableOriginalValue(value) {
  return Array.isArray(value)
    ? 1 === value.length && isUsableOriginalValue(value[0])
    : "string" == typeof value ? !!value.trim() : "boolean" == typeof value || "number" == typeof value && Number.isFinite(value)
}
function getSelectedControlText(control) {
  if ("SELECT" === control.tagName)
    return Array
      .from(control.selectedOptions || [])
      .map(_selectOptions.getSuccessFactorsNativeOptionText)
      .join("; ");
  let checkedRadios = Array.from(control.querySelectorAll?.('input[type="radio"]:checked') || []);
  return checkedRadios.length
    ? checkedRadios.map(radio => radio.getAttribute("aria-label")
        || Array.from(radio.labels || []).map(label => label.textContent?.trim()).join(" ")
        || radio.value)
      .join("; ")
    : control.value?.trim() || ""
}
function hasUniqueId(element) {
  return !element.id
    || element.ownerDocument.getElementById(element.id) === element
      && 1 === Array.from(element.ownerDocument.querySelectorAll("[id]")).filter(candidate => candidate.id === element.id).length
}
function getControlIdentityStamp(control) {
  return JSON.stringify([
    control.id,
    control.tagName,
    control.type,
    control.disabled,
    control.readOnly,
    control.getAttribute("aria-label"),
    control.getAttribute("aria-disabled"),
    control.getAttribute("aria-owns"),
    control.getAttribute("aria-controls"),
    control.getAttribute("role")
  ])
}
function getControlStateStamp(control) {
  return JSON.stringify([
    getControlIdentityStamp(control),
    control.value ?? "",
    control.getAttribute("title"),
    Array.from(control.querySelectorAll?.('input[type="radio"]') || [])
      .map(radio => [radio, radio.checked].map((part, index) => index ? part : part.id))
  ])
}
async function collectSuccessFactorsLateSelectDomains(rules, answerBindings, hooks = {}) {
  let eligibleRules = rules.filter(rule => {
      let control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(rule),
        answerBinding = control && answerBindings.get(control),
        requestRule = answerBinding?.requestRule;
      return isStandaloneRule(rule)
        && !!control
        && !!answerBinding
        && !!requestRule
        && [(0, _enums.FIELD_TYPE).SELECT, (0, _enums.FIELD_TYPE).TEXT].includes(requestRule.type)
        && !requestRule.options?.length
        && [(0, _enums.FIELD_TYPE).SELECT, (0, _enums.FIELD_TYPE).TEXT, (0, _enums.FIELD_TYPE).SELECT_ORIGINAL].includes(rule.type)
        && ("SELECT" === control.tagName || "INPUT" === control.tagName && "combobox" === control.getAttribute("role"))
        && 1 === rules.filter(otherRule => (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(otherRule) === control).length
        && null !== (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(rule, answerBindings)
        && isUsableOriginalValue(answerBinding.originalValue)
        && isControlInteractable(control)
        && (hooks.needsRecovery?.(rule) ?? !getSelectedControlText(control))
    }),
    domains = [];
  for (let rule of eligibleRules) {
    let optionTexts;
    let control = (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(rule),
      doc = control.ownerDocument,
      form = (0, _controlOwner.getSuccessFactorsControlForm)(control),
      owner = (0, _controlOwner.getSuccessFactorsControlOwner)(control),
      pageHref = doc.location?.href,
      controlId = control.id,
      controlStateStamp = getControlStateStamp(control),
      controlIdentityStamp = getControlIdentityStamp(control),
      relatedChoiceRules = rules.filter(candidateRule => isStandaloneRule(candidateRule) && isChoiceRule(candidateRule) && candidateRule !== rule),
      relatedControls = relatedChoiceRules
        .map(candidateRule => ({
          rule: candidateRule,
          input: (0, _regularAnswerBindings.getSuccessFactorsRegularControl)(candidateRule)
        }))
        .filter(entry => !!entry.input && (0, _controlOwner.getSuccessFactorsControlForm)(entry.input) === form)
        .map(entry => ({
          ...entry,
          owner: (0, _controlOwner.getSuccessFactorsControlOwner)(entry.input),
          stamp: getControlStateStamp(entry.input),
          selected: getSelectedControlText(entry.input)
        })),
      hasRelatedChange = false,
      isDisposed = false,
      hasControlInteraction = false,
      observers = [],
      optionsObserver = null,
      isRelevantMutation = mutation => !(mutation.target === control
        && "attributes" === mutation.type
        && ["value", "title", "selected"].includes(mutation.attributeName || "")),
      handleMutations = mutations => {
        mutations.some(isRelevantMutation) && (hasRelatedChange = true)
      },
      handleFormEvent = event => {
        (event.target === control || control.contains(event.target)) && (hasControlInteraction = true),
          relatedControls.some(related => event.target === related.input || related.input.contains(event.target))
            && (hasRelatedChange = true)
      };
    form.addEventListener("input", handleFormEvent, true),
      form.addEventListener("change", handleFormEvent, true);
    let MutationObserverClass = doc.defaultView?.MutationObserver;
    if (MutationObserverClass)
      for (let relatedEntry of relatedControls) {
        let observer = new MutationObserverClass(handleMutations);
        observer.observe(relatedEntry.input, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: [
            "id", "type", "role", "readonly", "value", "title", "checked", "selected", "aria-checked",
            "aria-label", "aria-disabled", "aria-owns", "aria-controls", "disabled"
          ]
        }),
          observers.push(observer)
      }
    let dispose = () => {
        for (let observer of (isDisposed = true,
          form.removeEventListener("input", handleFormEvent, true),
          form.removeEventListener("change", handleFormEvent, true),
          observers))
          observer.disconnect();
        optionsObserver?.disconnect()
      },
      flushObservers = () => {
        for (let observer of observers) handleMutations(observer.takeRecords());
        return !hasRelatedChange
      },
      isControlStateCurrent = (identityOnly = false) => !isDisposed
        && flushObservers()
        && (hooks.isPageCurrent?.() ?? true)
        && doc.location?.href === pageHref
        && control.ownerDocument === doc
        && true === form.isConnected
        && true === owner.isConnected
        && isControlInteractable(control)
        && ![control, owner, form, control.closest(".sfCascadingPicklist, .RCMFormField")].some(element => element?.getAttribute("aria-busy") === "true")
        && control.id === controlId
        && hasUniqueId(control)
        && (0, _controlOwner.getSuccessFactorsControlForm)(control) === form
        && (0, _controlOwner.getSuccessFactorsControlOwner)(control) === owner
        && (identityOnly
          ? getControlIdentityStamp(control) === controlIdentityStamp
          : getControlStateStamp(control) === controlStateStamp)
        && null !== (0, _regularAnswerBindings.getSuccessFactorsBoundAnswerRecord)(rule, answerBindings)
        && relatedControls.every(related => true === related.input.isConnected
          && related.input.ownerDocument === doc
          && hasUniqueId(related.input)
          && (0, _controlOwner.getSuccessFactorsControlForm)(related.input) === form
          && (0, _controlOwner.getSuccessFactorsControlOwner)(related.input) === related.owner
          && getControlStateStamp(related.input) === related.stamp);
    if (MutationObserverClass) {
      let controlObserver = new MutationObserverClass(handleMutations);
      controlObserver.observe(control, {
        attributes: true,
        attributeFilter: ["id", "type", "role", "readonly", "disabled", "aria-disabled", "aria-label", "aria-owns", "aria-controls"]
      }),
        observers.push(controlObserver)
    }
    try {
      optionTexts = "SELECT" === control.tagName
        ? (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(control)
          .map(_selectOptions.getSuccessFactorsNativeOptionText)
        : await (hooks.readOptions || (0, _comboboxReadiness.readSuccessFactorsComboboxOptions))(control)
    } catch {
      dispose();
      continue
    }
    if (optionTexts = [...optionTexts],
      !isControlStateCurrent()
        || !optionTexts.length
        || optionTexts.some(optionText => "string" != typeof optionText || !optionText.trim())) {
      dispose();
      continue
    }
    let comboboxList = "INPUT" === control.tagName ? (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(control) : null;
    if ("INPUT" === control.tagName && !comboboxList) {
      dispose();
      continue
    }
    let optionsContainer = comboboxList?.closest(".sf-combo-listselect") || comboboxList,
      optionNodes = comboboxList
        ? (0, _selectOptions.getSuccessFactorsComboboxItems)(comboboxList)
        : (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(control),
      readCurrentOptionTexts = () => "INPUT" === control.tagName
        ? (0, _selectOptions.getSuccessFactorsComboboxItems)((0, _selectOptions.getSuccessFactorsOwnedComboboxList)(control))
          .map(_selectOptions.getSuccessFactorsComboboxOptionText)
        : (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(control)
          .map(_selectOptions.getSuccessFactorsNativeOptionText);
    if (JSON.stringify(readCurrentOptionTexts()) !== JSON.stringify(optionTexts)) {
      dispose();
      continue
    }
    let hasOptionsMutation = false,
      hasNonRemovalMutation = false,
      handleOptionsMutations = mutations => {
        for (let mutation of mutations.filter(isRelevantMutation)) {
          hasOptionsMutation = true;
          let removedNodes = Array.from(mutation.removedNodes || []),
            isOptionsRemovalOnly = "childList" === mutation.type
              && !mutation.addedNodes?.length
              && removedNodes.length > 0
              && removedNodes.every(removedNode => removedNode === comboboxList
                || removedNode === optionsContainer
                || optionNodes.some(optionNode => optionNode === removedNode || optionNode.contains(removedNode)));
          isOptionsRemovalOnly || (hasNonRemovalMutation = true)
        }
      },
      flushOptionsObserver = () => {
        optionsObserver && handleOptionsMutations(optionsObserver.takeRecords())
      };
    MutationObserverClass
      && (optionsObserver = new MutationObserverClass(handleOptionsMutations)).observe(optionsContainer || control, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["disabled", "aria-disabled", "value"]
      });
    let areOptionsCurrent = () => (flushOptionsObserver(),
        !hasOptionsMutation
          && ("INPUT" !== control.tagName
            || (0, _selectOptions.getSuccessFactorsOwnedComboboxList)(control) === comboboxList
              && (comboboxList?.closest(".sf-combo-listselect") || comboboxList) === optionsContainer)
          && JSON.stringify(readCurrentOptionTexts()) === JSON.stringify(optionTexts)
          && ("INPUT" === control.tagName
            ? (0, _selectOptions.getSuccessFactorsComboboxItems)((0, _selectOptions.getSuccessFactorsOwnedComboboxList)(control))
            : (0, _selectOptions.getSuccessFactorsNativeSelectOptions)(control)).every((item, index) => item === optionNodes[index])),
      wasListDetachedAfterSelection = () => {
        if (flushOptionsObserver(),
          "INPUT" !== control.tagName || !comboboxList || false !== comboboxList.isConnected || hasNonRemovalMutation) return false;
        let listId = control.getAttribute("aria-owns") || control.getAttribute("aria-controls");
        if (!listId || Array.from(doc.querySelectorAll("[id]")).some(element => element.id === listId)) return false;
        let owningInputs = Array.from(doc.querySelectorAll("input[aria-owns], input[aria-controls]"))
          .filter(input => (input.getAttribute("aria-owns") || input.getAttribute("aria-controls")) === listId);
        return 1 === owningInputs.length && owningInputs[0] === control
      },
      isCurrent = () => !hasControlInteraction && isControlStateCurrent() && areOptionsCurrent(),
      isContextCurrent = phase => isControlStateCurrent(true) && (areOptionsCurrent() || "after-selection" === phase && wasListDetachedAfterSelection()),
      relatedAnswerLines = relatedControls.filter(related => related.owner === owner && related.selected && isControlInteractable(related.input))
        .map(related => `${related.rule.label.replace(/\s+/g, " ").trim()}: ${related.selected.replace(/\s+/g, " ")}`),
      description = [
          rule.description,
          relatedAnswerLines.length ? `Selected related answers in this section:
${relatedAnswerLines.join("\n")}` : ""
        ].filter(Boolean)
        .join("\n");
    domains.push({
      rule: {
        ...rule,
        type: _enums.FIELD_TYPE.SELECT,
        options: [...optionTexts],
        ...description ? { description: description } : {}
      },
      isCurrent: isCurrent,
      isContextCurrent: isContextCurrent,
      dispose: dispose
    })
  }
  return domains
}
