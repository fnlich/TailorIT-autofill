function reactSelectFiberInMainWorld() {
  function getFiberKey(element) {
    return Object.keys(element)
      .find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"))
  }
  function findSelectInstance(element) {
    let fiberKey = getFiberKey(element);
    if (!fiberKey) return null;
    let fiber = element[fiberKey];
    for (let depth = 0; depth < 30 && fiber; depth++) {
      let stateNode = fiber.stateNode;
      if (stateNode && "object" == typeof stateNode) {
        let selectInstance = stateNode.select || stateNode;
        if ("function" == typeof selectInstance.setValue && selectInstance.props) return selectInstance
      }
      fiber = fiber.return
    }
    return null
  }
  window.__ti_react_select_injected
    || (window.__ti_react_select_injected = true,
      document.addEventListener("__ti_react_select_request", event => {
        let detail = event.detail || {},
          anchorSelector = detail.anchorSelector,
          candidates = detail.candidates || [],
          requestId = detail.requestId,
          response = { success: false, requestId: requestId };
        try {
          let anchor = document.querySelector(anchorSelector);
          if (!anchor) {
            response.error = "anchor not found", sendResponse(response);
            return
          }
          let selectInstance = findSelectInstance(anchor);
          if (!selectInstance) {
            response.error = "no Select instance found",
              sendResponse(response);
            return
          }
          let options = selectInstance.props?.options || [],
            matchedOption = function (selectOptions, candidateLabels) {
              for (let candidate of candidateLabels) {
                let normalizedCandidate = candidate.trim().toLowerCase(),
                  exactMatch = selectOptions.find(option => option.label && option.label.trim().toLowerCase() === normalizedCandidate);
                if (exactMatch) return exactMatch;
                let partialMatch = selectOptions.find(option => option.label && -1 !== option.label.trim().toLowerCase().indexOf(normalizedCandidate));
                if (partialMatch) return partialMatch
              }
              return null
            }(
              options,
              candidates
            );
          if (!matchedOption) {
            response.error = "no matching option", sendResponse(response);
            return
          }
          selectInstance.setValue(matchedOption, "select-option"),
            response.success = true,
            response.matchedLabel = matchedOption.label
        } catch (error) {
          response.error = String(error)
        }
        function sendResponse(payload) {
          document.dispatchEvent(new CustomEvent("__ti_react_select_response", { detail: payload }))
        }
        sendResponse(response)
      }),
      document.addEventListener("__ti_react_select_click_request", event => {
        let detail = event.detail || {},
          optionSelector = detail.optionSelector,
          anchorSelector = detail.anchorSelector,
          requestId = detail.requestId,
          response = { success: false, requestId: requestId };
        try {
          let optionElement = document.querySelector(optionSelector);
          if (!optionElement) {
            response.error = "option element not found",
              sendResponse(response);
            return
          }
          let fiberKey = getFiberKey(optionElement);
          if (fiberKey) {
            let fiber = optionElement[fiberKey];
            for (let depth = 0; depth < 15 && fiber; depth++) {
              let props = fiber.memoizedProps || fiber.pendingProps;
              if (props?.data?.value !== undefined && props?.data?.label) {
                let anchor = document.querySelector(anchorSelector),
                  selectInstance = anchor ? findSelectInstance(anchor) : null;
                if (selectInstance) {
                  selectInstance.setValue(props.data, "select-option"),
                    response.success = true,
                    response.matchedLabel = props.data.label,
                    sendResponse(response);
                  return
                }
                break
              }
              fiber = fiber.return
            }
          }
          if (fiberKey) {
            let handlerFiber = optionElement[fiberKey];
            for (let handlerDepth = 0; handlerDepth < 15 && handlerFiber; handlerDepth++) {
              let handlerProps = handlerFiber.memoizedProps || handlerFiber.pendingProps;
              if ("function" == typeof handlerProps?.onClick) {
                handlerProps.onClick({ preventDefault: () => {}, stopPropagation: () => {} }),
                  response.success = true,
                  sendResponse(response);
                return
              }
              if ("function" == typeof handlerProps?.innerProps?.onClick) {
                handlerProps.innerProps.onClick({ preventDefault: () => {}, stopPropagation: () => {} }),
                  response.success = true,
                  sendResponse(response);
                return
              }
              handlerFiber = handlerFiber.return
            }
          }
          response.error = "could not find option data or onClick handler"
        } catch (error) {
          response.error = String(error)
        }
        function sendResponse(payload) {
          document.dispatchEvent(new CustomEvent("__ti_react_select_click_response", { detail: payload }))
        }
        sendResponse(response)
      }))
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      frameId = req.sender?.frameId ?? 0;
    await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: reactSelectFiberInMainWorld,
      world: "MAIN"
    }),
      res.send({ success: true })
  } catch (error) {
    console.error("[injectReactSelectFiber] Error injecting script:", error),
      res.send({ success: false })
  }
};
exports.default = _default
