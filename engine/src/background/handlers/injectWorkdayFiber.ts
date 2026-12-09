function injectWorkdayFiberInMainWorld() {
  if (window.__ti_workday_fiber_injected) return;
  window.__ti_workday_fiber_injected = true;
  const TEXT_RESPONSE_EVENT = "__ti_workday_text_response";
  const SELECT_RESPONSE_EVENT = "__ti_workday_select_response";
  const SELECT_OPTIONS_RESPONSE_EVENT = "__ti_workday_select_options_response";
  const DATE_RESPONSE_EVENT = "__ti_workday_date_response";
  const CHECKBOX_RESPONSE_EVENT = "__ti_workday_checkbox_response";
  function findReactPropsKey(element) {
    return Object.keys(element).find(key => key.startsWith("__reactProps$"));
  }
  function findReactFiberKey(element) {
    return Object.keys(element).find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
  }
  function dispatchResponse(eventName, detail) {
    document.dispatchEvent(new CustomEvent(eventName, {
      detail
    }));
  }
  function getOptionLabel(option) {
    return typeof option === "string" ? option : String(option?.label ?? option?.descriptor ?? option?.name ?? option?.text ?? option?.value ?? "");
  }
  function createCheckboxEvent(element, checked, eventType) {
    const proxiedTarget = typeof Proxy === "function" ? new Proxy(element, {
      get(target, property) {
        if (property === "checked") return checked;
        const propertyValue = Reflect.get(target, property, target);
        return typeof propertyValue === "function" ? propertyValue.bind(target) : propertyValue;
      }
    }) : element;
    return {
      target: proxiedTarget,
      currentTarget: proxiedTarget,
      type: eventType,
      preventDefault() {},
      stopPropagation() {},
      nativeEvent: {
        target: proxiedTarget,
        currentTarget: proxiedTarget,
        type: eventType
      }
    };
  }
  function invokeCheckboxHandlers(props, element, checked) {
    let handled = false;
    if (typeof props?.onClick === "function") try {
      props.onClick(createCheckboxEvent(element, checked, "click"));
      handled = true;
    } catch (error) {}
    if (typeof props?.onChange === "function") try {
      props.onChange(createCheckboxEvent(element, checked, "change"));
      handled = true;
    } catch (error) {}
    return handled;
  }
  function createSyntheticEvent(target, eventType) {
    return {
      target,
      currentTarget: target,
      type: eventType,
      preventDefault() {},
      stopPropagation() {},
      nativeEvent: {
        target,
        currentTarget: target,
        type: eventType
      }
    };
  }
  document.addEventListener("__ti_workday_text_request", (event: CustomEvent) => {
    const detail = event.detail || {};
    const selector = detail.selector;
    const value = detail.value;
    const requestId = detail.requestId;
    const response: Record<string, any> = {
      success: false,
      requestId
    };
    try {
      const input = document.querySelector(selector);
      if (!input) {
        response.error = "element not found";
        dispatchResponse(TEXT_RESPONSE_EVENT, response);
        return;
      }
      const reactPropsKey = findReactPropsKey(input);
      if (!reactPropsKey) {
        response.error = "no __reactProps found";
        dispatchResponse(TEXT_RESPONSE_EVENT, response);
        return;
      }
      const reactProps = input[reactPropsKey];
      input.value = value;
      if (typeof reactProps.onInput === "function") reactProps.onInput({
        target: input,
        currentTarget: input,
        preventDefault() {},
        stopPropagation() {}
      });
      if (typeof reactProps.onChange === "function") reactProps.onChange({
        target: input,
        currentTarget: input,
        preventDefault() {},
        stopPropagation() {}
      });
      if (typeof reactProps.onBlur === "function") reactProps.onBlur({
        target: input,
        currentTarget: input,
        relatedTarget: null,
        preventDefault() {},
        stopPropagation() {}
      });
      response.success = true;
    } catch (error) {
      response.error = String(error);
    }
    dispatchResponse(TEXT_RESPONSE_EVENT, response);
  });
  document.addEventListener("__ti_workday_select_request", (event: CustomEvent) => {
    const detail = event.detail || {};
    const selector = detail.selector;
    const candidates = detail.candidates || [];
    const requestId = detail.requestId;
    const response: Record<string, any> = {
      success: false,
      requestId
    };
    try {
      const button = document.querySelector(selector);
      if (!button) {
        response.error = "button not found";
        dispatchResponse(SELECT_RESPONSE_EVENT, response);
        return;
      }
      const fiberKey = findReactFiberKey(button);
      if (!fiberKey) {
        response.error = "no fiber key";
        dispatchResponse(SELECT_RESPONSE_EVENT, response);
        return;
      }
      let fiber = button[fiberKey];
      let selectInstance = null;
      let selectProps = null;
      const visitedFibers = [];
      const debugTrace = [];
      for (let depth = 0; depth < 15 && fiber; depth++) {
        const stateNode = fiber.stateNode;
        const typeName = fiber.type?.displayName || fiber.type?.name || fiber.type || "(no type)";
        const methodNames = stateNode && typeof stateNode === "object" ? Object.getOwnPropertyNames(Object.getPrototypeOf(stateNode) || {}).filter(methodName => typeof stateNode[methodName] === "function").slice(0, 10) : [];
        debugTrace.push(`depth ${depth}: ${typeName} methods=[${methodNames.join(",")}]`);
        visitedFibers.push(fiber);
        if (stateNode && typeof stateNode === "object" && typeof stateNode.updateStateFromValue === "function") {
          selectInstance = stateNode;
          selectProps = fiber.memoizedProps || fiber.pendingProps;
          break;
        }
        fiber = fiber.return;
      }
      if (!selectInstance) {
        response.error = "no Select instance with updateStateFromValue found";
        dispatchResponse(SELECT_RESPONSE_EVENT, response);
        return;
      }
      const options = selectProps?.options || [];
      let matchedOption = null;
      for (const candidate of candidates) {
        const normalizedCandidate = candidate.trim().toLowerCase();
        if ((matchedOption = options.find(option => option.label && option.label.trim().toLowerCase() === normalizedCandidate) || null) || (matchedOption = options.find(option => option.label && option.label.trim().toLowerCase().indexOf(normalizedCandidate) !== -1) || null)) break;
      }
      if (!matchedOption) {
        response.error = "no matching option";
        response.availableOptions = options.slice(0, 10).map(option => option.label);
        dispatchResponse(SELECT_RESPONSE_EVENT, response);
        return;
      }
      selectInstance.updateStateFromValue(matchedOption.value);
      try {
        selectInstance.fireChangeEvent(matchedOption.value);
      } catch (error) {}
      for (const visitedFiber of visitedFibers) {
        const fiberProps = visitedFiber.memoizedProps || visitedFiber.pendingProps;
        if (fiberProps) {
          if (typeof fiberProps.onOptionSelection === "function") try {
            fiberProps.onOptionSelection(matchedOption);
          } catch (error) {}
          if (typeof fiberProps.onChange === "function") try {
            fiberProps.onChange(matchedOption.value);
          } catch (error) {}
        }
      }
      response.success = true;
      response.matchedLabel = matchedOption.label;
    } catch (error) {
      response.error = String(error);
    }
    dispatchResponse(SELECT_RESPONSE_EVENT, response);
  });
  document.addEventListener("__ti_workday_select_options_request", (event: CustomEvent) => {
    const detail = event.detail || {};
    const selector = detail.selector;
    const requestId = detail.requestId;
    const response: Record<string, any> = {
      success: false,
      requestId,
      options: []
    };
    try {
      const button = document.querySelector(selector);
      if (!button) {
        response.error = "button not found";
        dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
        return;
      }
      const fiberKey = findReactFiberKey(button);
      if (!fiberKey) {
        response.error = "no fiber key";
        dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
        return;
      }
      let fiber = button[fiberKey];
      let selectProps = null;
      for (let depth = 0; depth < 15 && fiber; depth++) {
        const stateNode = fiber.stateNode;
        if (stateNode && typeof stateNode === "object" && typeof stateNode.updateStateFromValue === "function") {
          selectProps = fiber.memoizedProps || fiber.pendingProps;
          break;
        }
        fiber = fiber.return;
      }
      if (!selectProps) {
        response.error = "no Select instance with updateStateFromValue found";
        dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
        return;
      }
      const optionLabels = Array.isArray(selectProps?.options) ? selectProps.options.map(getOptionLabel).map(label => label.replace(/\s+/g, " ").trim()).filter(Boolean) : [];
      response.success = optionLabels.length > 0;
      response.options = optionLabels;
    } catch (error) {
      response.error = String(error);
    }
    dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
  });
  document.addEventListener("__ti_workday_date_request", (event: CustomEvent) => {
    (async () => {
      const detail = event.detail || {};
      const selector = detail.selector;
      const month = detail.month;
      const day = detail.day;
      const year = detail.year;
      const requestId = detail.requestId;
      const response: Record<string, any> = {
        success: false,
        requestId
      };
      try {
        const dateContainer = document.querySelector(selector);
        if (!dateContainer) {
          response.error = "date container not found";
          dispatchResponse(DATE_RESPONSE_EVENT, response);
          return;
        }
        const inputEntries = [];
        const monthInput = dateContainer.querySelector('[data-automation-id="dateSectionMonth-input"]');
        if (monthInput) inputEntries.push({
          input: monthInput,
          val: month ?? ""
        });
        const dayInput = dateContainer.querySelector('[data-automation-id="dateSectionDay-input"]');
        if (dayInput && day) inputEntries.push({
          input: dayInput,
          val: day
        });
        const yearInput = dateContainer.querySelector('[data-automation-id="dateSectionYear-input"]');
        if (yearInput && year) inputEntries.push({
          input: yearInput,
          val: year
        });
        const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        const hasMonthInput = !!monthInput;
        const hasDayInput = !!dayInput;
        const displayDate = hasMonthInput && hasDayInput && month && day ? `${month}/${day}/${year}` : hasMonthInput && month ? `${month}/${year}` : year;
        const isoDate = function (yearText, monthText, dayText, hasMonth, hasDay) {
          const paddedYear = yearText.padStart(4, "0");
          return hasMonth && hasDay && monthText && dayText ? `${paddedYear}-${monthText.padStart(2, "0")}-${dayText.padStart(2, "0")}` : hasMonth && monthText ? `${paddedYear}-${monthText.padStart(2, "0")}` : paddedYear;
        }(year, month, day, hasMonthInput, hasDayInput);
        let inputHandled = false;
        let parentCommitHandled = false;
        let contextCommitHandled = false;
        let metadataId = function (container) {
          const containerId = container.id || "";
          const idParts = containerId.split("--");
          return idParts.length > 1 ? idParts[idParts.length - 1] : null;
        }(dateContainer);
        let formContext = null;
        const seenProps = new Set();
        const seenStateNodes = new Set();
        for (const {
          input,
          val: inputValue
        } of inputEntries) {
          const fiberKey = findReactFiberKey(input);
          if (fiberKey) {
            let fiber = input[fiberKey];
            for (let depth = 0; depth < 10 && fiber; depth++) {
              const stateNode = fiber.stateNode;
              if (stateNode && typeof stateNode === "object" && stateNode.state && typeof stateNode.state === "object" && "currentValue" in stateNode.state && "dirty" in stateNode.state) {
                if (typeof stateNode.setState === "function") stateNode.setState({
                  currentValue: inputValue,
                  dirty: true
                });else {
                  stateNode.state.currentValue = inputValue;
                  stateNode.state.dirty = true;
                  if (typeof stateNode.forceUpdate === "function") stateNode.forceUpdate();
                }
                inputHandled = true;
                break;
              }
              fiber = fiber.return;
            }
          }
          const valueTracker = input._valueTracker;
          if (valueTracker) valueTracker.setValue("");
          if (nativeValueSetter) nativeValueSetter.call(input, inputValue);else input.value = inputValue;
          input.dispatchEvent(new Event("input", {
            bubbles: true
          }));
          input.dispatchEvent(new Event("change", {
            bubbles: true
          }));
          inputHandled = function (inputElement) {
            const reactPropsKey = findReactPropsKey(inputElement);
            if (!reactPropsKey) return false;
            const reactProps = inputElement[reactPropsKey];
            let handled = false;
            if (typeof reactProps?.onInput === "function") try {
              reactProps.onInput(createSyntheticEvent(inputElement, "input"));
              handled = true;
            } catch (error) {}
            if (typeof reactProps?.onChange === "function") try {
              reactProps.onChange(createSyntheticEvent(inputElement, "change"));
              handled = true;
            } catch (error) {}
            if (typeof reactProps?.onBlur === "function") try {
              reactProps.onBlur(createSyntheticEvent(inputElement, "blur"));
              handled = true;
            } catch (error) {}
            return handled;
          }(input) || inputHandled;
        }
        for (const {
          input
        } of inputEntries) input.dispatchEvent(new FocusEvent("blur", {
          bubbles: true,
          relatedTarget: null
        }));
        if (hasMonthInput && !month || hasDayInput && !day) {
          response.inputHandled = inputHandled;
          response.parentCommitHandled = false;
          response.contextCommitHandled = false;
          dispatchResponse(DATE_RESPONSE_EVENT, response);
          return;
        }
        const firstInput = monthInput || dayInput || yearInput;
        const searchElements = [];
        for (const candidateElement of [firstInput, monthInput, dayInput, yearInput, dateContainer]) if (candidateElement && !searchElements.includes(candidateElement)) searchElements.push(candidateElement);
        let ancestor = dateContainer.parentElement;
        for (let ancestorDepth = 0; ancestorDepth < 8 && ancestor; ancestorDepth++) {
          searchElements.push(ancestor);
          ancestor = ancestor.parentElement;
        }
        for (const searchElement of searchElements) {
          const fiberKey = findReactFiberKey(searchElement);
          if (fiberKey) {
            let fiber = searchElement[fiberKey];
            for (let depth = 0; depth < 45 && fiber; depth++) {
              var propsValue;
              const stateNode = fiber.stateNode;
              const fiberProps = fiber.memoizedProps || fiber.pendingProps;
              if (!(metadataId || typeof fiberProps?.metadataId !== "string")) metadataId = fiberProps.metadataId;
              if (!formContext && (propsValue = fiberProps?.value) && typeof propsValue === "object" && typeof propsValue.setValue === "function" && propsValue.value && typeof propsValue.value === "object") formContext = fiberProps.value;
              if (stateNode && typeof stateNode === "object" && !seenStateNodes.has(stateNode)) {
                seenStateNodes.add(stateNode);
                if (typeof stateNode.setValue === "function") try {
                  stateNode.setValue(displayDate);
                  parentCommitHandled = true;
                } catch (error) {}
                if (typeof stateNode.setDateValue === "function") try {
                  stateNode.setDateValue(displayDate);
                  parentCommitHandled = true;
                } catch (error) {}
                if (typeof stateNode.updateStateFromValue === "function") try {
                  stateNode.updateStateFromValue(displayDate);
                  parentCommitHandled = true;
                  if (typeof stateNode.fireChangeEvent === "function") {
                    stateNode.fireChangeEvent(displayDate);
                    parentCommitHandled = true;
                  }
                } catch (error) {}
              }
              if (fiberProps && !seenProps.has(fiberProps) && typeof fiberProps.onDatePicked === "function") {
                seenProps.add(fiberProps);
                const pickedDate: Record<string, any> = {
                  yyyy: year.padStart(4, "0")
                };
                if (hasMonthInput && month) pickedDate.mm = month.padStart(2, "0");
                if (hasDayInput && day) pickedDate.dd = day.padStart(2, "0");
                try {
                  fiberProps.onDatePicked(pickedDate);
                  parentCommitHandled = true;
                } catch (error) {}
              }
              fiber = fiber.return;
            }
          }
        }
        if (metadataId && formContext) try {
          await Promise.resolve(formContext.setValue({
            id: metadataId,
            value: isoDate
          }));
          if (typeof formContext.clearFieldErrors === "function") await Promise.resolve(formContext.clearFieldErrors(metadataId));
          parentCommitHandled = true;
          contextCommitHandled = true;
        } catch (error) {
          response.contextCommitError = String(error);
        }
        response.success = parentCommitHandled;
        response.inputHandled = inputHandled;
        response.parentCommitHandled = parentCommitHandled;
        response.contextCommitHandled = contextCommitHandled;
        response.dateFieldMetadataId = metadataId;
      } catch (error) {
        response.error = String(error);
      }
      dispatchResponse(DATE_RESPONSE_EVENT, response);
    })();
  });
  document.addEventListener("__ti_workday_checkbox_request", (event: CustomEvent) => {
    const detail = event.detail || {};
    const selector = detail.selector;
    const checked = detail.checked ?? true;
    const requestId = detail.requestId;
    const response: Record<string, any> = {
      success: false,
      requestId
    };
    try {
      const element = document.querySelector(selector);
      if (!element) {
        response.error = "element not found";
        dispatchResponse(CHECKBOX_RESPONSE_EVENT, response);
        return;
      }
      const reactPropsKey = findReactPropsKey(element);
      const seenProps = new Set();
      let handled = false;
      if (reactPropsKey) {
        const reactProps = element[reactPropsKey];
        if (reactProps) {
          seenProps.add(reactProps);
          handled = invokeCheckboxHandlers(reactProps, element, checked) || handled;
        }
      }
      const fiberKey = findReactFiberKey(element);
      if (fiberKey) {
        let fiber = element[fiberKey];
        for (let depth = 0; depth < 15 && fiber; depth++) {
          const fiberProps = fiber.memoizedProps || fiber.pendingProps;
          if (fiberProps && !seenProps.has(fiberProps)) {
            seenProps.add(fiberProps);
            handled = invokeCheckboxHandlers(fiberProps, element, checked) || handled;
          }
          fiber = fiber.return;
        }
      } else if (!reactPropsKey) response.error = "no reactProps or fiber key found";
      response.success = handled;
    } catch (error) {
      response.error = String(error);
    }
    dispatchResponse(CHECKBOX_RESPONSE_EVENT, response);
  });
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const frameId = req.sender?.frameId ?? 0;
    await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: injectWorkdayFiberInMainWorld,
      world: "MAIN"
    });
    res.send({
      success: true
    });
  } catch (error) {
    console.error("[injectWorkdayFiber] Error injecting script:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
