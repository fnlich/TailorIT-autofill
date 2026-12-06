let lastGenerationTracker;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsUI5SuggestionInput",
    () => isSuccessFactorsUI5SuggestionInput
  ),
  parcelHelpers.export(
    exports,
    "prepareSuccessFactorsUI5Options",
    () => prepareSuccessFactorsUI5Options
  ),
  parcelHelpers.export(
    exports,
    "extractSuccessFactorsUI5Rules",
    () => extractSuccessFactorsUI5Rules
  ),
  parcelHelpers.export(
    exports,
    "fillSuccessFactorsUI5Suggestion",
    () => fillSuccessFactorsUI5Suggestion
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsUI5Snapshot",
    () => getSuccessFactorsUI5Snapshot
  );
var _cancellation = require("~contents/methods/cancellation"),
  _delay = require("~utils/delay"),
  _enums = require("~core/enums"),
  _countries = require("./countries"),
  _controlOwner = require("./control-owner"),
  _fieldValidation = require("./field-validation");
let UI5_FORM_ITEM_SELECTOR = "ui5-form-item-xweb-dynamic-content[ui5-form-item]",
  UI5_SUGGESTION_ITEM_SELECTOR = "ui5-suggestion-item-xweb-dynamic-content[ui5-suggestion-item]",
  UI5_DATE_PICKER_SELECTOR = "ui5-date-picker-xweb-dynamic-content",
  preparedOptionsByHost = new WeakMap;
function getDependencySignatures(form) {
  return Array.from(form?.querySelectorAll("ui5-input-xweb-dynamic-content, ui5-combobox-xweb-dynamic-content, ui5-select-xweb-dynamic-content")
      || [])
    .map(control => ({
      node: control,
      signature: JSON.stringify([
        control.getAttribute("value"),
        control.shadowRoot?.querySelector("input")?.value,
        control.getAttribute("disabled"),
        control.getAttribute("readonly"),
        control.getAttribute("accessible-name")
      ])
    }))
}
let normalizeText = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function isRenderedVisible(element) {
  if (true !== element.isConnected || !Array.from(element.getClientRects()).some(rect => rect.width > 0 && rect.height > 0))
    return false;
  let visited = new Set;
  for (let current = element; current && !visited.has(current);) {
    if (visited.add(current),
      current.hasAttribute("hidden") || current.hasAttribute("inert") || "true" === current.getAttribute("aria-hidden"))
      return false;
    let style = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
    current = current.assignedSlot || current.parentElement || current.getRootNode?.()?.host || null
  }
  return true
}
let committedSelections = new WeakMap;
function disposeCommittedSelection(input) {
  let selection = committedSelections.get(input);
  committedSelections.delete(input), selection?.dispose()
}
function trackCommittedSelection(input, host, targetValue, isContextValid) {
  disposeCommittedSelection(input);
  let observer = null,
    hasAttributeChanges = records => records.some(record => record.oldValue !== record.target.getAttribute(record.attributeName)),
    isStillValid = () => hasAttributeChanges(observer?.takeRecords() || [])
      ? (disposeCommittedSelection(input), false)
      : isContextValid()
        && normalizeText(input.value) === normalizeText(targetValue)
        && normalizeText(host.getAttribute("value") || "") === normalizeText(targetValue)
        && input.validity?.valid !== false
        && !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input),
    invalidate = () => disposeCommittedSelection(input),
    handleFocusOut = () => {
      isStillValid() || invalidate()
    };
  for (let eventTarget of [input, host])
    for (let eventName of ["input", "change", "selection-change"])
      eventTarget.addEventListener(eventName, invalidate);
  input.addEventListener("blur", handleFocusOut),
    host.addEventListener("focusout", handleFocusOut),
    observer = "function" == typeof MutationObserver
      ? new MutationObserver(mutations => {
        hasAttributeChanges(mutations) && invalidate()
      })
      : null;
  let observedAttributes = ["value", "aria-invalid", "value-state", "disabled", "readonly", "aria-label", "accessible-name"];
  for (let observedNode of [input, host])
    observer?.observe(observedNode, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: observedAttributes
    });
  committedSelections.set(input, {
    host: host,
    target: normalizeText(targetValue),
    valid: isStillValid,
    dispose: () => {
      for (let eventTarget of [input, host])
        for (let eventName of ["input", "change", "selection-change"])
          eventTarget.removeEventListener(eventName, invalidate);
      input.removeEventListener("blur", handleFocusOut),
        host.removeEventListener("focusout", handleFocusOut),
        observer?.disconnect()
    }
  })
}
function isSuccessFactorsUI5SuggestionInput(input) {
  return _controlOwner.getSuccessFactorsUI5Host(input)?.hasAttribute("show-suggestions") === true
}
function findFormItemInputs(formItem) {
  let roots = [formItem], inputs = [];
  for (let i = 0; i < roots.length; i++)
    for (let node of roots[i].querySelectorAll("*"))
      node.shadowRoot && roots.push(node.shadowRoot),
        ["INPUT", "TEXTAREA"].includes(node.tagName)
          && (0, _controlOwner.successFactorsComposedClosest)(node, UI5_FORM_ITEM_SELECTOR) === formItem
          && !["hidden", "password", "file", "button", "submit"].includes(node.type)
          && isRenderedVisible(node)
          && inputs.push(node);
  return inputs
}
function getSuggestionTexts(host) {
  return Array
    .from(host.querySelectorAll(UI5_SUGGESTION_ITEM_SELECTOR))
    .filter(item => !item.hasAttribute("disabled") && "true" !== item.getAttribute("aria-disabled"))
    .map(item => item.getAttribute("text") || "")
    .filter(Boolean)
}
function getCachedOptions(input, host, label) {
  let cached = preparedOptionsByHost.get(host),
    currentDependencies = cached ? getDependencySignatures(cached.form) : [];
  return cached?.input === input
    && input.isConnected
    && host.isConnected
    && (0, _controlOwner.getSuccessFactorsControlForm)(input) === cached.form
    && (0, _controlOwner.successFactorsComposedClosest)(input, UI5_FORM_ITEM_SELECTOR) === cached.owner
    && cached.form?.closest(_controlOwner.SUCCESSFACTORS_UI5_STEP) === cached.step
    && cached.label === label
    && cached.nativeLabel === input.getAttribute("aria-label")
    && input.ownerDocument.location.href === cached.href
    && (!cached.generation?.getGeneration
      || -1 !== cached.version && cached.generation.getGeneration(cached.form) === cached.version)
    && currentDependencies.length === cached.dependencies.length
    && currentDependencies.every((dependency, index) => dependency.node === cached.dependencies[index].node && dependency.signature === cached.dependencies[index].signature)
    ? [...cached.options]
    : []
}
function isSuggestionListOpen(input, host) {
  return "true" === input.getAttribute("aria-expanded")
    || "true" === host.getAttribute("aria-expanded")
    || host.hasAttribute("open")
    || Array.from(host.shadowRoot?.querySelectorAll('[role="listbox"], [open]') || [])
      .some(popover => isRenderedVisible(popover))
}
function getDropdownIconButton(host) {
  let iconButton = host.querySelector('ui5-button-xweb-dynamic-content[slot="icon"][ui5-button]');
  return iconButton?.shadowRoot?.querySelector("button") || null
}
async function prepareSuccessFactorsUI5Options(generationTracker) {
  for (let rule of (generationTracker && generationTracker === lastGenerationTracker || (preparedOptionsByHost = new WeakMap),
    lastGenerationTracker = generationTracker,
    extractSuccessFactorsUI5Rules())) {
    let input = rule.$input,
      host = (0, _controlOwner.getSuccessFactorsUI5Host)(input);
    if (!host
      || rule.type !== _enums.FIELD_TYPE.SELECT
      || rule.options?.length
      || input.disabled
      || input.readOnly
      || host.hasAttribute("disabled")
      || host.hasAttribute("readonly"))
      continue;
    let form = (0, _controlOwner.getSuccessFactorsControlForm)(input),
      isStillAttached = () => input.isConnected
        && host.isConnected
        && (0, _controlOwner.getSuccessFactorsControlForm)(input) === form
        && isRenderedVisible(input);
    if (isStillAttached())
      try {
        input.focus();
        let iconButton = getDropdownIconButton(host);
        isSuggestionListOpen(input, host)
          || getSuggestionTexts(host).length
          || (iconButton ? iconButton.click() : input.click(),
            await (0, _delay.delay)(50)),
          iconButton
            || isSuggestionListOpen(input, host)
            || getSuggestionTexts(host).length
            || host.shadowRoot?.querySelector('[name="slim-arrow-down"], [name="navigation-down-arrow"]')?.click();
        let previousSignature = "", stableCount = 0;
        for (let attempt = 0; attempt < 100 && isStillAttached(); attempt++) {
          (0, _cancellation.checkpoint)();
          let currentOptions = getSuggestionTexts(host),
            signature = JSON.stringify(currentOptions);
          if ((stableCount = currentOptions.length && signature === previousSignature ? stableCount + 1 : 0) >= 2) break;
          previousSignature = signature, await (0, _delay.delay)(50)
        }
        let options = isStillAttached() ? getSuggestionTexts(host) : [];
        options.length
          && preparedOptionsByHost.set(host, {
            input: input,
            form: form,
            owner: (0, _controlOwner.successFactorsComposedClosest)(input, UI5_FORM_ITEM_SELECTOR),
            step: form?.closest(_controlOwner.SUCCESSFACTORS_UI5_STEP) || null,
            label: rule.label,
            nativeLabel: input.getAttribute("aria-label"),
            href: input.ownerDocument.location.href,
            options: [...options],
            dependencies: getDependencySignatures(form),
            generation: generationTracker,
            version: generationTracker?.getGeneration?.(form)
          })
      } finally {
        isStillAttached()
          && ("function" == typeof KeyboardEvent
            && input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })),
            input.blur())
      }
  }
}
function extractSuccessFactorsUI5Rules() {
  let steps = Array.from(document.querySelectorAll(_controlOwner.SUCCESSFACTORS_UI5_STEP))
    .filter(isRenderedVisible);
  if (1 !== steps.length) return [];
  let rules = [];
  for (let formItem of steps[0].querySelectorAll(UI5_FORM_ITEM_SELECTOR)) {
    let inputs = findFormItemInputs(formItem);
    if (1 !== inputs.length) continue;
    let input = inputs[0],
      host = (0, _controlOwner.getSuccessFactorsUI5Host)(input);
    if (!host || !(0, _controlOwner.getSuccessFactorsControlForm)(input)) continue;
    let datePicker = (0, _controlOwner.successFactorsComposedClosest)(input, UI5_DATE_PICKER_SELECTOR),
      label = ((datePicker || host).getAttribute("accessible-name")
          || input.getAttribute("aria-label")
          || formItem.querySelector('[slot="labelContent"]')?.textContent
          || "").replace(
          /^\s*\*\s*/,
          ""
        )
        .trim();
    if (!label) continue;
    let isRequired = input.required
        || "true" === input.getAttribute("aria-required")
        || host.hasAttribute("required")
        || !!datePicker?.hasAttribute("required"),
      isSuggestion = isSuccessFactorsUI5SuggestionInput(input);
    rules.push({
      type: datePicker ? _enums.FIELD_TYPE.DATE : isSuggestion ? _enums.FIELD_TYPE.SELECT : _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      $input: input,
      ...isSuggestion
        ? {
          options: /^country:?$/i.test(label)
            ? [..._countries.SUCCESSFACTORS_COUNTRY_LABELS]
            : getSuggestionTexts(host).length ? getSuggestionTexts(host) : getCachedOptions(input, host, label)
        }
        : {}
    })
  }
  return rules
}
async function fillSuccessFactorsUI5Suggestion(input, value) {
  let host = (0, _controlOwner.getSuccessFactorsUI5Host)(input),
    form = (0, _controlOwner.getSuccessFactorsControlForm)(input);
  if (!host || !form || !isSuccessFactorsUI5SuggestionInput(input) || !value.trim()) return false;
  value = value.trim();
  let ownerDoc = input.ownerDocument,
    initialHref = ownerDoc.location.href,
    formItem = (0, _controlOwner.successFactorsComposedClosest)(input, UI5_FORM_ITEM_SELECTOR),
    ariaLabel = input.getAttribute("aria-label"),
    accessibleName = host.getAttribute("accessible-name"),
    step = form.closest(_controlOwner.SUCCESSFACTORS_UI5_STEP),
    isContextValid = () => true === input.isConnected
      && true === host.isConnected
      && input.ownerDocument === ownerDoc
      && ownerDoc.location.href === initialHref
      && (0, _controlOwner.getSuccessFactorsUI5Host)(input) === host
      && (0, _controlOwner.getSuccessFactorsControlForm)(input) === form
      && (0, _controlOwner.successFactorsComposedClosest)(input, UI5_FORM_ITEM_SELECTOR) === formItem
      && input.getAttribute("aria-label") === ariaLabel
      && host.getAttribute("accessible-name") === accessibleName
      && form.closest(_controlOwner.SUCCESSFACTORS_UI5_STEP) === step
      && !input.disabled
      && !input.readOnly
      && !host.hasAttribute("disabled")
      && !host.hasAttribute("readonly")
      && isRenderedVisible(input);
  if (!isContextValid()) return false;
  let committed = committedSelections.get(input);
  if (committed) {
    if (committed.host === host && committed.target === normalizeText(value) && committed.valid()) return true;
    disposeCommittedSelection(input)
  }
  let originalValue = input.value,
    isFilled = false,
    hasSelectionChanged = false,
    handleSelectionChange = () => {
      hasSelectionChanged = true
    };
  host.addEventListener("selection-change", handleSelectionChange);
  let typeQuery = text => {
    input.value = text,
      input.dispatchEvent("function" == typeof InputEvent
        ? new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text })
        : new Event("input", { bubbles: true, composed: true }))
  };
  try {
    input.focus();
    let openedByButton = false;
    if (!isSuggestionListOpen(input, host)) {
      let iconButton = getDropdownIconButton(host);
      iconButton && (iconButton.click(), openedByButton = true)
    }
    let queryPrefix = value.trim().replace(/\s+\S+$/, "") || value,
      partialQuery = queryPrefix === value ? value.slice(0, -1) : queryPrefix,
      queries = [...openedByButton ? [null] : [], ...new Set([partialQuery, value].filter(query => query.length > 0))];
    for (let query of queries) {
      if (!isContextValid()) break;
      null !== query && typeQuery(query);
      for (let attempt = 0; attempt < 60; attempt++) {
        if ((0, _cancellation.checkpoint)(), !isContextValid()) return false;
        let matchingItems = Array.from(host.querySelectorAll(UI5_SUGGESTION_ITEM_SELECTOR))
          .filter(item => normalizeText(item.getAttribute("text") || "") === normalizeText(value)
            && !item.hasAttribute("disabled")
            && "true" !== item.getAttribute("aria-disabled"));
        if (matchingItems.length > 1) return false;
        let optionItem = matchingItems[0]?.shadowRoot?.querySelector('li[part="native-li"][role="option"]');
        if (optionItem && isRenderedVisible(optionItem)) {
          hasSelectionChanged = false, optionItem.click();
          let hasBlurred = false;
          for (let settleAttempt = 0; settleAttempt < 40
            && ((0, _cancellation.checkpoint)(),
              isContextValid()
                && (hasBlurred
                  || !hasSelectionChanged
                  || normalizeText(host.getAttribute("value") || "") !== normalizeText(value)
                  || (input.blur(),
                    hasBlurred = true,
                    await (0, _delay.delay)(100),
                    isContextValid()))); settleAttempt++) {
            if (isFilled = hasBlurred
              && hasSelectionChanged
              && normalizeText(input.value) === normalizeText(value)
              && normalizeText(host.getAttribute("value") || "") === normalizeText(value)
              && !(0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input))
              return trackCommittedSelection(input, host, value, isContextValid),
                true;
            await (0, _delay.delay)(50)
          }
          return false
        }
        await (0, _delay.delay)(50)
      }
    }
    return false
  } finally {
    host.removeEventListener("selection-change", handleSelectionChange),
      !isFilled
        && isContextValid()
        && (input.value = originalValue,
          input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
          input.blur())
  }
}
function getSuccessFactorsUI5Snapshot() {
  return Object.fromEntries(extractSuccessFactorsUI5Rules().map(rule => [rule.label, rule.$input.value || ""]))
}
