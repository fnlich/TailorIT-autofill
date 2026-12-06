function injectWorkdayFiberInMainWorld() {
  if (window.__ti_workday_fiber_injected) return;
  window.__ti_workday_fiber_injected = true;
  let TEXT_RESPONSE_EVENT = "__ti_workday_text_response",
    SELECT_RESPONSE_EVENT = "__ti_workday_select_response",
    SELECT_OPTIONS_RESPONSE_EVENT = "__ti_workday_select_options_response",
    DATE_RESPONSE_EVENT = "__ti_workday_date_response",
    CHECKBOX_RESPONSE_EVENT = "__ti_workday_checkbox_response";
  function findReactPropsKey(element) {
    return Object.keys(element).find(key => key.startsWith("__reactProps$"))
  }
  function findReactFiberKey(element) {
    return Object.keys(element)
      .find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"))
  }
  function dispatchResponse(eventName, detail) {
    document.dispatchEvent(new CustomEvent(eventName, { detail: detail }))
  }
  function getOptionLabel(option) {
    return "string" == typeof option
      ? option
      : String(option?.label ?? option?.descriptor ?? option?.name ?? option?.text ?? option?.value ?? "")
  }
  function createCheckboxEvent(element, checked, eventType) {
    let proxiedTarget = "function" == typeof Proxy
      ? new Proxy(element, {
        get(target, property) {
          if ("checked" === property) return checked;
          let propertyValue = Reflect.get(target, property, target);
          return "function" == typeof propertyValue ? propertyValue.bind(target) : propertyValue
        }
      })
      : element;
    return {
      target: proxiedTarget,
      currentTarget: proxiedTarget,
      type: eventType,
      preventDefault() {},
      stopPropagation() {},
      nativeEvent: { target: proxiedTarget, currentTarget: proxiedTarget, type: eventType }
    }
  }
  function invokeCheckboxHandlers(props, element, checked) {
    let handled = false;
    if ("function" == typeof props?.onClick) try {
      props.onClick(createCheckboxEvent(element, checked, "click")),
        handled = true
    } catch (error) {}
    if ("function" == typeof props?.onChange) try {
      props.onChange(createCheckboxEvent(element, checked, "change")),
        handled = true
    } catch (error) {}
    return handled
  }
  function createSyntheticEvent(target, eventType) {
    return {
      target: target,
      currentTarget: target,
      type: eventType,
      preventDefault() {},
      stopPropagation() {},
      nativeEvent: { target: target, currentTarget: target, type: eventType }
    }
  }
  document.addEventListener("__ti_workday_text_request", event => {
    let detail = event.detail || {},
      selector = detail.selector,
      value = detail.value,
      requestId = detail.requestId,
      response = { success: false, requestId: requestId };
    try {
      let input = document.querySelector(selector);
      if (!input) {
        response.error = "element not found",
          dispatchResponse(TEXT_RESPONSE_EVENT, response);
        return
      }
      let reactPropsKey = findReactPropsKey(input);
      if (!reactPropsKey) {
        response.error = "no __reactProps found",
          dispatchResponse(TEXT_RESPONSE_EVENT, response);
        return
      }
      let reactProps = input[reactPropsKey];
      input.value = value,
        "function" == typeof reactProps.onInput
          && reactProps.onInput({
            target: input,
            currentTarget: input,
            preventDefault() {},
            stopPropagation() {}
          }),
        "function" == typeof reactProps.onChange
          && reactProps.onChange({
            target: input,
            currentTarget: input,
            preventDefault() {},
            stopPropagation() {}
          }),
        "function" == typeof reactProps.onBlur
          && reactProps.onBlur({
            target: input,
            currentTarget: input,
            relatedTarget: null,
            preventDefault() {},
            stopPropagation() {}
          }),
        response.success = true
    } catch (error) {
      response.error = String(error)
    }
    dispatchResponse(TEXT_RESPONSE_EVENT, response)
  }),
    document.addEventListener("__ti_workday_select_request", event => {
      let detail = event.detail || {},
        selector = detail.selector,
        candidates = detail.candidates || [],
        requestId = detail.requestId,
        response = { success: false, requestId: requestId };
      try {
        let button = document.querySelector(selector);
        if (!button) {
          response.error = "button not found",
            dispatchResponse(SELECT_RESPONSE_EVENT, response);
          return
        }
        let fiberKey = findReactFiberKey(button);
        if (!fiberKey) {
          response.error = "no fiber key",
            dispatchResponse(SELECT_RESPONSE_EVENT, response);
          return
        }
        let fiber = button[fiberKey],
          selectInstance = null,
          selectProps = null,
          visitedFibers = [],
          debugTrace = [];
        for (let depth = 0; depth < 15 && fiber; depth++) {
          let stateNode = fiber.stateNode,
            typeName = fiber.type?.displayName || fiber.type?.name || fiber.type || "(no type)",
            methodNames = stateNode && "object" == typeof stateNode
              ? Object
                .getOwnPropertyNames(Object.getPrototypeOf(stateNode) || {})
                .filter(methodName => "function" == typeof stateNode[methodName])
                .slice(
                  0,
                  10
                )
              : [];
          if (debugTrace.push(`depth ${depth}: ${typeName} methods=[${methodNames.join(",")}]`),
            visitedFibers.push(fiber),
            stateNode && "object" == typeof stateNode && "function" == typeof stateNode.updateStateFromValue) {
            selectInstance = stateNode,
              selectProps = fiber.memoizedProps || fiber.pendingProps;
            break
          }
          fiber = fiber.return
        }
        if (!selectInstance) {
          response.error = "no Select instance with updateStateFromValue found",
            dispatchResponse(SELECT_RESPONSE_EVENT, response);
          return
        }
        let options = selectProps?.options || [], matchedOption = null;
        for (let candidate of candidates) {
          let normalizedCandidate = candidate.trim().toLowerCase();
          if ((matchedOption = options.find(option => option.label && option.label.trim().toLowerCase() === normalizedCandidate) || null)
            || (matchedOption = options.find(option => option.label && -1 !== option.label.trim().toLowerCase().indexOf(normalizedCandidate)) || null))
            break
        }
        if (!matchedOption) {
          response.error = "no matching option",
            response.availableOptions = options.slice(0, 10).map(option => option.label),
            dispatchResponse(SELECT_RESPONSE_EVENT, response);
          return
        }
        selectInstance.updateStateFromValue(matchedOption.value);
        try {
          selectInstance.fireChangeEvent(matchedOption.value)
        } catch (error) {}
        for (let visitedFiber of visitedFibers) {
          let fiberProps = visitedFiber.memoizedProps || visitedFiber.pendingProps;
          if (fiberProps) {
            if ("function" == typeof fiberProps.onOptionSelection) try {
              fiberProps.onOptionSelection(matchedOption)
            } catch (error) {}
            if ("function" == typeof fiberProps.onChange) try {
              fiberProps.onChange(matchedOption.value)
            } catch (error) {}
          }
        }
        response.success = true,
          response.matchedLabel = matchedOption.label
      } catch (error) {
        response.error = String(error)
      }
      dispatchResponse(SELECT_RESPONSE_EVENT, response)
    }),
    document.addEventListener("__ti_workday_select_options_request", event => {
      let detail = event.detail || {},
        selector = detail.selector,
        requestId = detail.requestId,
        response = { success: false, requestId: requestId, options: [] };
      try {
        let button = document.querySelector(selector);
        if (!button) {
          response.error = "button not found",
            dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
          return
        }
        let fiberKey = findReactFiberKey(button);
        if (!fiberKey) {
          response.error = "no fiber key",
            dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
          return
        }
        let fiber = button[fiberKey], selectProps = null;
        for (let depth = 0; depth < 15 && fiber; depth++) {
          let stateNode = fiber.stateNode;
          if (stateNode && "object" == typeof stateNode && "function" == typeof stateNode.updateStateFromValue) {
            selectProps = fiber.memoizedProps || fiber.pendingProps;
            break
          }
          fiber = fiber.return
        }
        if (!selectProps) {
          response.error = "no Select instance with updateStateFromValue found",
            dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response);
          return
        }
        let optionLabels = Array.isArray(selectProps?.options)
          ? selectProps.options.map(getOptionLabel).map(label => label.replace(/\s+/g, " ").trim()).filter(Boolean)
          : [];
        response.success = optionLabels.length > 0,
          response.options = optionLabels
      } catch (error) {
        response.error = String(error)
      }
      dispatchResponse(SELECT_OPTIONS_RESPONSE_EVENT, response)
    }),
    document.addEventListener("__ti_workday_date_request", event => {
      (async() => {
        let detail = event.detail || {},
          selector = detail.selector,
          month = detail.month,
          day = detail.day,
          year = detail.year,
          requestId = detail.requestId,
          response = { success: false, requestId: requestId };
        try {
          let dateContainer = document.querySelector(selector);
          if (!dateContainer) {
            response.error = "date container not found",
              dispatchResponse(DATE_RESPONSE_EVENT, response);
            return
          }
          let inputEntries = [],
            monthInput = dateContainer.querySelector('[data-automation-id="dateSectionMonth-input"]');
          monthInput && inputEntries.push({ input: monthInput, val: month ?? "" });
          let dayInput = dateContainer.querySelector('[data-automation-id="dateSectionDay-input"]');
          dayInput && day && inputEntries.push({ input: dayInput, val: day });
          let yearInput = dateContainer.querySelector('[data-automation-id="dateSectionYear-input"]');
          yearInput && year && inputEntries.push({ input: yearInput, val: year });
          let nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set,
            hasMonthInput = !!monthInput,
            hasDayInput = !!dayInput,
            displayDate = hasMonthInput && hasDayInput && month && day ? `${month}/${day}/${year}` : hasMonthInput && month ? `${month}/${year}` : year,
            isoDate = function (yearText, monthText, dayText, hasMonth, hasDay) {
              let paddedYear = yearText.padStart(4, "0");
              return hasMonth && hasDay && monthText && dayText
                ? `${paddedYear}-${monthText.padStart(2, "0")}-${dayText.padStart(2, "0")}`
                : hasMonth && monthText ? `${paddedYear}-${monthText.padStart(2, "0")}` : paddedYear
            }(
              year,
              month,
              day,
              hasMonthInput,
              hasDayInput
            ),
            inputHandled = false,
            parentCommitHandled = false,
            contextCommitHandled = false,
            metadataId = function (container) {
              let containerId = container.id || "",
                idParts = containerId.split("--");
              return idParts.length > 1 ? idParts[idParts.length - 1] : null
            }(dateContainer),
            formContext = null,
            seenProps = new Set,
            seenStateNodes = new Set;
          for (let{ input: input, val: inputValue }of inputEntries) {
            let fiberKey = findReactFiberKey(input);
            if (fiberKey) {
              let fiber = input[fiberKey];
              for (let depth = 0; depth < 10 && fiber; depth++) {
                let stateNode = fiber.stateNode;
                if (stateNode
                  && "object" == typeof stateNode
                  && stateNode.state
                  && "object" == typeof stateNode.state
                  && "currentValue" in stateNode.state
                  && "dirty" in stateNode.state) {
                  "function" == typeof stateNode.setState
                    ? stateNode.setState({ currentValue: inputValue, dirty: true })
                    : (stateNode.state.currentValue = inputValue,
                      stateNode.state.dirty = true,
                      "function" == typeof stateNode.forceUpdate && stateNode.forceUpdate()),
                    inputHandled = true;
                  break
                }
                fiber = fiber.return
              }
            }
            let valueTracker = input._valueTracker;
            valueTracker && valueTracker.setValue(""),
              nativeValueSetter ? nativeValueSetter.call(input, inputValue) : input.value = inputValue,
              input.dispatchEvent(new Event("input", { bubbles: true })),
              input.dispatchEvent(new Event("change", { bubbles: true })),
              inputHandled = function (inputElement) {
                  let reactPropsKey = findReactPropsKey(inputElement);
                  if (!reactPropsKey) return false;
                  let reactProps = inputElement[reactPropsKey], handled = false;
                  if ("function" == typeof reactProps?.onInput) try {
                    reactProps.onInput(createSyntheticEvent(inputElement, "input")),
                      handled = true
                  } catch (error) {}
                  if ("function" == typeof reactProps?.onChange) try {
                    reactProps.onChange(createSyntheticEvent(inputElement, "change")),
                      handled = true
                  } catch (error) {}
                  if ("function" == typeof reactProps?.onBlur) try {
                    reactProps.onBlur(createSyntheticEvent(inputElement, "blur")),
                      handled = true
                  } catch (error) {}
                  return handled
                }(input)
                || inputHandled
          }
          for (let{ input: input }of inputEntries)
            input.dispatchEvent(new FocusEvent("blur", { bubbles: true, relatedTarget: null }));
          if (hasMonthInput && !month || hasDayInput && !day) {
            response.inputHandled = inputHandled,
              response.parentCommitHandled = false,
              response.contextCommitHandled = false,
              dispatchResponse(DATE_RESPONSE_EVENT, response);
            return
          }
          let firstInput = monthInput || dayInput || yearInput,
            searchElements = [];
          for (let candidateElement of [firstInput, monthInput, dayInput, yearInput, dateContainer])
            candidateElement && !searchElements.includes(candidateElement) && searchElements.push(candidateElement);
          let ancestor = dateContainer.parentElement;
          for (let ancestorDepth = 0; ancestorDepth < 8 && ancestor; ancestorDepth++)
            searchElements.push(ancestor),
              ancestor = ancestor.parentElement;
          for (let searchElement of searchElements) {
            let fiberKey = findReactFiberKey(searchElement);
            if (fiberKey) {
              let fiber = searchElement[fiberKey];
              for (let depth = 0; depth < 45 && fiber; depth++) {
                var propsValue;
                let stateNode = fiber.stateNode,
                  fiberProps = fiber.memoizedProps || fiber.pendingProps;
                if (metadataId || "string" != typeof fiberProps?.metadataId || (metadataId = fiberProps.metadataId),
                  !formContext
                    && (propsValue = fiberProps?.value)
                    && "object" == typeof propsValue
                    && "function" == typeof propsValue.setValue
                    && propsValue.value
                    && "object" == typeof propsValue.value
                    && (formContext = fiberProps.value),
                  stateNode && "object" == typeof stateNode && !seenStateNodes.has(stateNode)) {
                  if (seenStateNodes.add(stateNode),
                    "function" == typeof stateNode.setValue) try {
                    stateNode.setValue(displayDate), parentCommitHandled = true
                  } catch (error) {}
                  if ("function" == typeof stateNode.setDateValue) try {
                    stateNode.setDateValue(displayDate), parentCommitHandled = true
                  } catch (error) {}
                  if ("function" == typeof stateNode.updateStateFromValue)
                    try {
                      stateNode.updateStateFromValue(displayDate),
                        parentCommitHandled = true,
                        "function" == typeof stateNode.fireChangeEvent
                          && (stateNode.fireChangeEvent(displayDate),
                            parentCommitHandled = true)
                    } catch (error) {}
                }
                if (fiberProps && !seenProps.has(fiberProps) && "function" == typeof fiberProps.onDatePicked) {
                  seenProps.add(fiberProps);
                  let pickedDate = { yyyy: year.padStart(4, "0") };
                  hasMonthInput && month && (pickedDate.mm = month.padStart(2, "0")),
                    hasDayInput && day && (pickedDate.dd = day.padStart(2, "0"));
                  try {
                    fiberProps.onDatePicked(pickedDate), parentCommitHandled = true
                  } catch (error) {}
                }
                fiber = fiber.return
              }
            }
          }
          if (metadataId && formContext)
            try {
              await Promise.resolve(formContext.setValue({ id: metadataId, value: isoDate })),
                "function" == typeof formContext.clearFieldErrors
                  && await Promise.resolve(formContext.clearFieldErrors(metadataId)),
                parentCommitHandled = true,
                contextCommitHandled = true
            } catch (error) {
              response.contextCommitError = String(error)
            }
          response.success = parentCommitHandled,
            response.inputHandled = inputHandled,
            response.parentCommitHandled = parentCommitHandled,
            response.contextCommitHandled = contextCommitHandled,
            response.dateFieldMetadataId = metadataId
        } catch (error) {
          response.error = String(error)
        }
        dispatchResponse(DATE_RESPONSE_EVENT, response)
      })()
    }),
    document.addEventListener("__ti_workday_checkbox_request", event => {
      let detail = event.detail || {},
        selector = detail.selector,
        checked = detail.checked ?? true,
        requestId = detail.requestId,
        response = { success: false, requestId: requestId };
      try {
        let element = document.querySelector(selector);
        if (!element) {
          response.error = "element not found",
            dispatchResponse(CHECKBOX_RESPONSE_EVENT, response);
          return
        }
        let reactPropsKey = findReactPropsKey(element),
          seenProps = new Set,
          handled = false;
        if (reactPropsKey) {
          let reactProps = element[reactPropsKey];
          reactProps && (seenProps.add(reactProps),
            handled = invokeCheckboxHandlers(reactProps, element, checked) || handled)
        }
        let fiberKey = findReactFiberKey(element);
        if (fiberKey) {
          let fiber = element[fiberKey];
          for (let depth = 0; depth < 15 && fiber; depth++) {
            let fiberProps = fiber.memoizedProps || fiber.pendingProps;
            fiberProps
              && !seenProps.has(fiberProps)
              && (seenProps.add(fiberProps),
                handled = invokeCheckboxHandlers(fiberProps, element, checked) || handled),
              fiber = fiber.return
          }
        } else reactPropsKey || (response.error = "no reactProps or fiber key found");
        response.success = handled
      } catch (error) {
        response.error = String(error)
      }
      dispatchResponse(CHECKBOX_RESPONSE_EVENT, response)
    })
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      frameId = req.sender?.frameId ?? 0;
    await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: injectWorkdayFiberInMainWorld,
      world: "MAIN"
    }),
      res.send({ success: true })
  } catch (error) {
    console.error("[injectWorkdayFiber] Error injecting script:", error),
      res.send({ success: false })
  }
};
exports.default = _default
