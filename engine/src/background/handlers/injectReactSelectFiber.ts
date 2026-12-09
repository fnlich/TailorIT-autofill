function reactSelectFiberInMainWorld() {
  function getFiberKey(element) {
    return Object.keys(element).find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
  }
  function findSelectInstance(element) {
    const fiberKey = getFiberKey(element);
    if (!fiberKey) return null;
    let fiber = element[fiberKey];
    for (let depth = 0; depth < 30 && fiber; depth++) {
      const stateNode = fiber.stateNode;
      if (stateNode && typeof stateNode === "object") {
        const selectInstance = stateNode.select || stateNode;
        if (typeof selectInstance.setValue === "function" && selectInstance.props) return selectInstance;
      }
      fiber = fiber.return;
    }
    return null;
  }
  if (!window.__ti_react_select_injected) {
    window.__ti_react_select_injected = true;
    document.addEventListener("__ti_react_select_request", (event: CustomEvent) => {
      const detail = event.detail || {};
      const anchorSelector = detail.anchorSelector;
      const candidates = detail.candidates || [];
      const requestId = detail.requestId;
      const response: Record<string, any> = {
        success: false,
        requestId
      };
      try {
        const anchor = document.querySelector(anchorSelector);
        if (!anchor) {
          response.error = "anchor not found";
          sendResponse(response);
          return;
        }
        const selectInstance = findSelectInstance(anchor);
        if (!selectInstance) {
          response.error = "no Select instance found";
          sendResponse(response);
          return;
        }
        const options = selectInstance.props?.options || [];
        const matchedOption = function (selectOptions, candidateLabels) {
          for (const candidate of candidateLabels) {
            const normalizedCandidate = candidate.trim().toLowerCase();
            const exactMatch = selectOptions.find(option => option.label && option.label.trim().toLowerCase() === normalizedCandidate);
            if (exactMatch) return exactMatch;
            const partialMatch = selectOptions.find(option => option.label && option.label.trim().toLowerCase().indexOf(normalizedCandidate) !== -1);
            if (partialMatch) return partialMatch;
          }
          return null;
        }(options, candidates);
        if (!matchedOption) {
          response.error = "no matching option";
          sendResponse(response);
          return;
        }
        selectInstance.setValue(matchedOption, "select-option");
        response.success = true;
        response.matchedLabel = matchedOption.label;
      } catch (error) {
        response.error = String(error);
      }
      function sendResponse(payload) {
        document.dispatchEvent(new CustomEvent("__ti_react_select_response", {
          detail: payload
        }));
      }
      sendResponse(response);
    });
    document.addEventListener("__ti_react_select_click_request", (event: CustomEvent) => {
      const detail = event.detail || {};
      const optionSelector = detail.optionSelector;
      const anchorSelector = detail.anchorSelector;
      const requestId = detail.requestId;
      const response: Record<string, any> = {
        success: false,
        requestId
      };
      try {
        const optionElement = document.querySelector(optionSelector);
        if (!optionElement) {
          response.error = "option element not found";
          sendResponse(response);
          return;
        }
        const fiberKey = getFiberKey(optionElement);
        if (fiberKey) {
          let fiber = optionElement[fiberKey];
          for (let depth = 0; depth < 15 && fiber; depth++) {
            const props = fiber.memoizedProps || fiber.pendingProps;
            if (props?.data?.value !== undefined && props?.data?.label) {
              const anchor = document.querySelector(anchorSelector);
              const selectInstance = anchor ? findSelectInstance(anchor) : null;
              if (selectInstance) {
                selectInstance.setValue(props.data, "select-option");
                response.success = true;
                response.matchedLabel = props.data.label;
                sendResponse(response);
                return;
              }
              break;
            }
            fiber = fiber.return;
          }
        }
        if (fiberKey) {
          let handlerFiber = optionElement[fiberKey];
          for (let handlerDepth = 0; handlerDepth < 15 && handlerFiber; handlerDepth++) {
            const handlerProps = handlerFiber.memoizedProps || handlerFiber.pendingProps;
            if (typeof handlerProps?.onClick === "function") {
              handlerProps.onClick({
                preventDefault: () => {},
                stopPropagation: () => {}
              });
              response.success = true;
              sendResponse(response);
              return;
            }
            if (typeof handlerProps?.innerProps?.onClick === "function") {
              handlerProps.innerProps.onClick({
                preventDefault: () => {},
                stopPropagation: () => {}
              });
              response.success = true;
              sendResponse(response);
              return;
            }
            handlerFiber = handlerFiber.return;
          }
        }
        response.error = "could not find option data or onClick handler";
      } catch (error) {
        response.error = String(error);
      }
      function sendResponse(payload) {
        document.dispatchEvent(new CustomEvent("__ti_react_select_click_response", {
          detail: payload
        }));
      }
      sendResponse(response);
    });
  }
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
      func: reactSelectFiberInMainWorld,
      world: "MAIN"
    });
    res.send({
      success: true
    });
  } catch (error) {
    console.error("[injectReactSelectFiber] Error injecting script:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
