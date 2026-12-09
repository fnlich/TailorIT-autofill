export function kulaCompanyDomInMainWorld(request) {
  let committedId;
  const createFailedResult = () => ({
    status: "failed",
    candidates: []
  });
  if (location.hostname !== "careers.kula.ai" || !request || !/^profile\.experience\[\d+\]\.company$/.test(request.inputName) || typeof request.query !== "string" || request.query.length > 256 || !["snapshot", "click"].includes(request.action)) return createFailedResult();
  const matchingInputs = Array.from(document.getElementsByName(request.inputName)).filter(element => element.tagName === "INPUT");
  if (matchingInputs.length !== 1) return createFailedResult();
  const companyInput = matchingInputs[0] as HTMLInputElement;
  const companyField = companyInput.closest('[data-test-id="company"]');
  if (!companyField || !companyInput.isConnected) return createFailedResult();
  const popoverContent = companyField.querySelector('section.chakra-popover__content[role="dialog"]');
  const isVisible = element => {
    if (!element?.isConnected) return false;
    const computedStyle = getComputedStyle(element);
    return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && Number(computedStyle.opacity || 1) > 0.1;
  };
  const getCurrentFiber = node => {
    const fiberKey = Object.keys(node).find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
    const nodeFiber = fiberKey ? node[fiberKey] : null;
    for (const candidateFiber of [nodeFiber, nodeFiber?.alternate]) {
      if (!candidateFiber) continue;
      let rootFiber = candidateFiber;
      const visitedFibers = new Set();
      for (let depth = 0; rootFiber.return && depth < 1000 && !visitedFibers.has(rootFiber); depth++) {
        visitedFibers.add(rootFiber);
        rootFiber = rootFiber.return;
      }
      if (!rootFiber.return && (!rootFiber.stateNode?.current || rootFiber.stateNode.current === rootFiber)) return candidateFiber;
    }
    return null;
  };
  const toCompany = rawCompany => rawCompany && (typeof rawCompany.id === "string" || typeof rawCompany.id === "number") && String(rawCompany.id).trim() && String(rawCompany.id) !== "new_custom_value" && typeof rawCompany.name === "string" && rawCompany.name.trim() ? {
    id: String(rawCompany.id),
    name: rawCompany.name,
    ...(typeof rawCompany.domain === "string" && rawCompany.domain.trim() ? {
      domain: rawCompany.domain.trim()
    } : {})
  } : null;
  for (let fiber = getCurrentFiber(companyInput), depth = 0; fiber && depth < 30; fiber = fiber.return, depth++) if (fiber.memoizedProps?.field?.name === request.inputName) {
    committedId = toCompany(fiber.memoizedProps.field.value)?.id;
    break;
  }
  const isMenuOpen = isVisible(popoverContent);
  const fieldState = {
    committedId,
    menuOpen: isMenuOpen,
    inputValue: companyInput.value,
    invalid: companyInput.getAttribute("aria-invalid") === "true" || companyField.hasAttribute("data-invalid") || !!companyField.querySelector(".chakra-form__error-message")
  };
  if (!isMenuOpen) return {
    status: "ready",
    candidates: [],
    ...fieldState
  };
  if (companyInput.value !== request.query) return createFailedResult();
  if (popoverContent.querySelector('.chakra-spinner, [role="progressbar"]')) return {
    status: "pending",
    candidates: [],
    ...fieldState
  };
  const candidates = [];
  for (const optionElement of Array.from(popoverContent.children)) {
    if (!(optionElement instanceof HTMLElement) || !isVisible(optionElement) || optionElement.tagName !== "DIV" || !optionElement.querySelector("p") || optionElement.getAttribute("aria-disabled") === "true" || /^Add and select\b/i.test(optionElement.textContent?.trim() || "")) continue;
    let company = null;
    for (let optionFiber = getCurrentFiber(optionElement), optionDepth = 0; optionFiber && optionDepth < 10 && optionFiber.stateNode !== popoverContent; optionFiber = optionFiber.return, optionDepth++) if (optionFiber.memoizedProps?.option) {
      company = toCompany(optionFiber.memoizedProps.option);
      break;
    }
    if (!company || company.name !== optionElement.textContent?.trim()) return createFailedResult();
    candidates.push({
      element: optionElement,
      option: {
        candidate_key: `${request.inputName}:${company.id}`,
        value: company.id,
        text: company.name,
        ...(company.domain ? {
          domain: company.domain
        } : {})
      }
    });
  }
  if (new Set(candidates.map(candidate => candidate.option.candidate_key)).size !== candidates.length) return createFailedResult();
  if (request.action === "click") {
    const selected = request.selected;
    const matchingCandidates = candidates.filter(({
      option
    }) => selected && option.candidate_key === selected.candidate_key && option.value === selected.value && option.text === selected.text && option.domain === selected.domain);
    if (matchingCandidates.length !== 1) return createFailedResult();
    matchingCandidates[0].element.click();
  }
  return {
    status: "ready",
    candidates: candidates.map(candidate => candidate.option),
    ...fieldState
  };
}
const _default = async (req, res) => {
  const failedResult = {
    status: "failed",
    candidates: []
  };
  const tabId = req.sender?.tab?.id;
  const frameId = req.sender?.frameId ?? 0;
  try {
    if (!Number.isInteger(tabId) || !Number.isInteger(frameId) || new URL(req.sender?.url || "").hostname !== "careers.kula.ai" || !req.body || !/^profile\.experience\[\d+\]\.company$/.test(req.body.inputName)) {
      res.send(failedResult);
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      world: "MAIN",
      func: kulaCompanyDomInMainWorld,
      args: [req.body]
    });
    res.send(injectionResults[0]?.result ?? failedResult);
  } catch {
    res.send(failedResult);
  }
};
export default _default;
