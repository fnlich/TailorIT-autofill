function recruiteeFiberInMainWorld() {
  function normalizeIso2(value) {
    const rawCode = typeof value === "string" ? value : value?.value ?? value?.iso2 ?? value?.code ?? "";
    return String(rawCode).trim().toUpperCase();
  }
  function sendResponse(payload) {
    document.dispatchEvent(new CustomEvent("__ti_recruitee_phone_country_response", {
      detail: payload
    }));
  }
  if (!window.__ti_recruitee_fiber_injected) {
    window.__ti_recruitee_fiber_injected = true;
    document.addEventListener("__ti_recruitee_phone_country_request", (event: CustomEvent) => {
      const detail = event.detail || {};
      const requestId = detail.requestId;
      const response: Record<string, any> = {
        success: false,
        requestId
      };
      try {
        const phoneCountryElement = document.querySelector(detail.selector);
        if (!phoneCountryElement) {
          response.error = "phone country element not found";
          sendResponse(response);
          return;
        }
        const phoneCountryMetadata = function (element) {
          const fiberKey = Object.keys(element).find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
          if (!fiberKey) return null;
          let controlledProps = null;
          let countryCallingCodes = null;
          let fiber = element[fiberKey];
          for (let depth = 0; depth < 30 && fiber; depth += 1) {
            const propsCandidates = [fiber.memoizedProps, fiber.pendingProps].filter((props, index, list) => props && list.indexOf(props) === index);
            for (const candidateProps of propsCandidates) {
              if (!controlledProps && candidateProps?.name === "candidate.phoneCountry" && normalizeIso2(candidateProps.value) && Array.isArray(candidateProps.options) && typeof candidateProps.onChange === "function") controlledProps = candidateProps;
              if (!countryCallingCodes) countryCallingCodes = function (sourceProps) {
                const callingCodes = sourceProps?.metadata?.country_calling_codes;
                if (!callingCodes || typeof callingCodes !== "object" || Array.isArray(callingCodes)) return null;
                const hasValidEntry = Object.entries(callingCodes).some(([dialCode, isoCodes]) => dialCode.replace(/\D/g, "") && Array.isArray(isoCodes) && isoCodes.some(isoCode => normalizeIso2(isoCode)));
                return hasValidEntry ? callingCodes : null;
              }(candidateProps);
            }
            fiber = fiber.return;
          }
          if (!controlledProps || !countryCallingCodes) return null;
          const dialCodeByIso2 = new Map();
          for (const [rawDialCode, countryCodes] of Object.entries(countryCallingCodes)) {
            if (!Array.isArray(countryCodes)) continue;
            const dialDigits = rawDialCode.replace(/\D/g, "");
            if (dialDigits) for (const countryCode of countryCodes) {
              const iso2 = normalizeIso2(countryCode);
              if (iso2 && !dialCodeByIso2.has(iso2)) dialCodeByIso2.set(iso2, dialDigits);
            }
          }
          const options = controlledProps.options.flatMap(option => {
            const optionIso2 = normalizeIso2(option);
            const countryName = String(option?.label ?? option?.countryName ?? option?.name ?? "").trim();
            const optionDialCode = dialCodeByIso2.get(optionIso2) || "";
            return optionIso2 && countryName && optionDialCode ? [{
              iso2: optionIso2,
              countryName,
              dialCode: optionDialCode
            }] : [];
          });
          const currentIso2 = normalizeIso2(controlledProps.value);
          return {
            controlledProps,
            currentIso2,
            options
          };
        }(phoneCountryElement);
        if (!phoneCountryMetadata) {
          response.error = "phone country Fiber metadata not found";
          sendResponse(response);
          return;
        }
        response.currentIso2 = phoneCountryMetadata.currentIso2;
        response.options = phoneCountryMetadata.options;
        if (detail.action === "read") response.success = true;else if (detail.action === "select") {
          const targetIso2 = normalizeIso2(detail.targetIso2);
          response.targetIso2 = targetIso2;
          if (targetIso2) {
            const matchingOptions = phoneCountryMetadata.options.filter(liveOption => normalizeIso2(liveOption.iso2) === targetIso2);
            if (matchingOptions.length === 0) {
              response.changed = false;
              response.error = "target ISO not found in live options";
            } else if (matchingOptions.length > 1) {
              response.changed = false;
              response.error = "target ISO matched multiple live options";
            } else if (targetIso2 === phoneCountryMetadata.currentIso2) {
              response.success = true;
              response.changed = false;
            } else {
              phoneCountryMetadata.controlledProps.onChange(targetIso2);
              response.success = true;
              response.changed = true;
            }
          } else response.error = "target ISO is required";
        } else response.error = "unsupported phone country action";
      } catch (error) {
        response.error = String(error);
      }
      sendResponse(response);
    });
  }
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const frameId = req.sender?.frameId ?? 0;
    if (typeof tabId !== "number") {
      res.send({
        success: false,
        error: "sender tab is unavailable"
      });
      return;
    }
    await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: recruiteeFiberInMainWorld,
      world: "MAIN"
    });
    res.send({
      success: true
    });
  } catch (error) {
    console.error("[injectRecruiteeFiber] injection failed:", error);
    res.send({
      success: false,
      error: String(error)
    });
  }
};
export default _default;
