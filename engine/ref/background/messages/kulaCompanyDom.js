var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function kulaCompanyDomInMainWorld(request) {
  let committedId;
  let createFailedResult = () => ({ status: "failed", candidates: [] });
  if ("careers.kula.ai" !== location.hostname
    || !request
    || !/^profile\.experience\[\d+\]\.company$/.test(request.inputName)
    || "string" != typeof request.query
    || request.query.length > 256
    || !["snapshot", "click"].includes(request.action))
    return createFailedResult();
  let matchingInputs = Array.from(document.getElementsByName(request.inputName)).filter(element => "INPUT" === element.tagName);
  if (1 !== matchingInputs.length) return createFailedResult();
  let companyInput = matchingInputs[0],
    companyField = companyInput.closest('[data-test-id="company"]');
  if (!companyField || !companyInput.isConnected) return createFailedResult();
  let popoverContent = companyField.querySelector('section.chakra-popover__content[role="dialog"]'),
    isVisible = element => {
      if (!element?.isConnected) return false;
      let computedStyle = getComputedStyle(element);
      return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && Number(computedStyle.opacity || 1) > .1
    },
    getCurrentFiber = node => {
      let fiberKey = Object.keys(node)
          .find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")),
        nodeFiber = fiberKey ? node[fiberKey] : null;
      for (let candidateFiber of [nodeFiber, nodeFiber?.alternate]) {
        if (!candidateFiber) continue;
        let rootFiber = candidateFiber, visitedFibers = new Set;
        for (let depth = 0; rootFiber.return && depth < 1e3 && !visitedFibers.has(rootFiber); depth++)
          visitedFibers.add(rootFiber), rootFiber = rootFiber.return;
        if (!rootFiber.return && (!rootFiber.stateNode?.current || rootFiber.stateNode.current === rootFiber)) return candidateFiber
      }
      return null
    },
    toCompany = rawCompany => rawCompany
      && ("string" == typeof rawCompany.id || "number" == typeof rawCompany.id)
      && String(rawCompany.id).trim()
      && "new_custom_value" !== String(rawCompany.id)
      && "string" == typeof rawCompany.name
      && rawCompany.name.trim()
      ? {
        id: String(rawCompany.id),
        name: rawCompany.name,
        ..."string" == typeof rawCompany.domain && rawCompany.domain.trim() ? { domain: rawCompany.domain.trim() } : {}
      }
      : null;
  for (let fiber = getCurrentFiber(companyInput), depth = 0; fiber && depth < 30; fiber = fiber.return, depth++)
    if (fiber.memoizedProps?.field?.name === request.inputName) {
      committedId = toCompany(fiber.memoizedProps.field.value)?.id;
      break
    }
  let isMenuOpen = isVisible(popoverContent),
    fieldState = {
      committedId: committedId,
      menuOpen: isMenuOpen,
      inputValue: companyInput.value,
      invalid: "true" === companyInput.getAttribute("aria-invalid")
        || companyField.hasAttribute("data-invalid")
        || !!companyField.querySelector(".chakra-form__error-message")
    };
  if (!isMenuOpen) return { status: "ready", candidates: [], ...fieldState };
  if (companyInput.value !== request.query) return createFailedResult();
  if (popoverContent.querySelector('.chakra-spinner, [role="progressbar"]'))
    return { status: "pending", candidates: [], ...fieldState };
  let candidates = [];
  for (let optionElement of Array.from(popoverContent.children)) {
    if (!(optionElement instanceof HTMLElement)
      || !isVisible(optionElement)
      || "DIV" !== optionElement.tagName
      || !optionElement.querySelector("p")
      || "true" === optionElement.getAttribute("aria-disabled")
      || /^Add and select\b/i.test(optionElement.textContent?.trim() || ""))
      continue;
    let company = null;
    for (let optionFiber = getCurrentFiber(optionElement), optionDepth = 0; optionFiber && optionDepth < 10 && optionFiber.stateNode !== popoverContent; optionFiber = optionFiber.return, optionDepth++)
      if (optionFiber.memoizedProps?.option) {
        company = toCompany(optionFiber.memoizedProps.option);
        break
      }
    if (!company || company.name !== optionElement.textContent?.trim()) return createFailedResult();
    candidates.push({
      element: optionElement,
      option: {
        candidate_key: `${request.inputName}:${company.id}`,
        value: company.id,
        text: company.name,
        ...company.domain ? { domain: company.domain } : {}
      }
    })
  }
  if (new Set(candidates.map(candidate => candidate.option.candidate_key)).size !== candidates.length) return createFailedResult();
  if ("click" === request.action) {
    let selected = request.selected,
      matchingCandidates = candidates.filter(({ option: option }) => selected
        && option.candidate_key === selected.candidate_key
        && option.value === selected.value
        && option.text === selected.text
        && option.domain === selected.domain);
    if (1 !== matchingCandidates.length) return createFailedResult();
    matchingCandidates[0].element.click()
  }
  return {
    status: "ready",
    candidates: candidates.map(candidate => candidate.option),
    ...fieldState
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "kulaCompanyDomInMainWorld", () => kulaCompanyDomInMainWorld);
let _default = async(req, res) => {
  let failedResult = { status: "failed", candidates: [] },
    tabId = req.sender?.tab?.id,
    frameId = req.sender?.frameId ?? 0;
  try {
    if (!Number.isInteger(tabId)
      || !Number.isInteger(frameId)
      || "careers.kula.ai" !== new URL(req.sender?.url || "").hostname
      || !req.body
      || !/^profile\.experience\[\d+\]\.company$/.test(req.body.inputName)) {
      res.send(failedResult);
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      world: "MAIN",
      func: kulaCompanyDomInMainWorld,
      args: [req.body]
    });
    res.send(injectionResults[0]?.result ?? failedResult)
  } catch {
    res.send(failedResult)
  }
};
exports.default = _default
