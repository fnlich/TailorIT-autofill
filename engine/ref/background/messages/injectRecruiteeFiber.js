function recruiteeFiberInMainWorld() {
  function normalizeIso2(value) {
    let rawCode = "string" == typeof value ? value : value?.value ?? value?.iso2 ?? value?.code ?? "";
    return String(rawCode).trim().toUpperCase()
  }
  function sendResponse(payload) {
    document.dispatchEvent(new CustomEvent("__ti_recruitee_phone_country_response", { detail: payload }))
  }
  window.__ti_recruitee_fiber_injected
    || (window.__ti_recruitee_fiber_injected = true,
      document.addEventListener("__ti_recruitee_phone_country_request", event => {
        let detail = event.detail || {},
          requestId = detail.requestId,
          response = { success: false, requestId: requestId };
        try {
          let phoneCountryElement = document.querySelector(detail.selector);
          if (!phoneCountryElement) {
            response.error = "phone country element not found",
              sendResponse(response);
            return
          }
          let phoneCountryMetadata = function (element) {
            let fiberKey = Object.keys(element)
              .find(key => key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$"));
            if (!fiberKey) return null;
            let controlledProps = null,
              countryCallingCodes = null,
              fiber = element[fiberKey];
            for (let depth = 0; depth < 30 && fiber; depth += 1) {
              let propsCandidates = [fiber.memoizedProps, fiber.pendingProps].filter((props, index, list) => props && list.indexOf(props) === index);
              for (let candidateProps of propsCandidates)
                !controlledProps
                  && candidateProps?.name === "candidate.phoneCountry"
                  && normalizeIso2(candidateProps.value)
                  && Array.isArray(candidateProps.options)
                  && "function" == typeof candidateProps.onChange
                  && (controlledProps = candidateProps),
                  countryCallingCodes
                    || (countryCallingCodes = function (sourceProps) {
                      let callingCodes = sourceProps?.metadata?.country_calling_codes;
                      if (!callingCodes || "object" != typeof callingCodes || Array.isArray(callingCodes)) return null;
                      let hasValidEntry = Object.entries(callingCodes)
                        .some(([dialCode, isoCodes]) => dialCode.replace(/\D/g, "") && Array.isArray(isoCodes) && isoCodes.some(isoCode => normalizeIso2(isoCode)));
                      return hasValidEntry ? callingCodes : null
                    }(candidateProps));
              fiber = fiber.return
            }
            if (!controlledProps || !countryCallingCodes) return null;
            let dialCodeByIso2 = new Map;
            for (let[rawDialCode, countryCodes]of Object.entries(countryCallingCodes)) {
              if (!Array.isArray(countryCodes)) continue;
              let dialDigits = rawDialCode.replace(/\D/g, "");
              if (dialDigits) for (let countryCode of countryCodes) {
                let iso2 = normalizeIso2(countryCode);
                iso2 && !dialCodeByIso2.has(iso2) && dialCodeByIso2.set(iso2, dialDigits)
              }
            }
            let options = controlledProps.options.flatMap(option => {
                let optionIso2 = normalizeIso2(option),
                  countryName = String(option?.label ?? option?.countryName ?? option?.name ?? "").trim(),
                  optionDialCode = dialCodeByIso2.get(optionIso2) || "";
                return optionIso2 && countryName && optionDialCode ? [{ iso2: optionIso2, countryName: countryName, dialCode: optionDialCode }] : []
              }),
              currentIso2 = normalizeIso2(controlledProps.value);
            return {
              controlledProps: controlledProps,
              currentIso2: currentIso2,
              options: options
            }
          }(phoneCountryElement);
          if (!phoneCountryMetadata) {
            response.error = "phone country Fiber metadata not found",
              sendResponse(response);
            return
          }
          if (response.currentIso2 = phoneCountryMetadata.currentIso2,
            response.options = phoneCountryMetadata.options,
            "read" === detail.action) response.success = true;
          else if ("select" === detail.action) {
            let targetIso2 = normalizeIso2(detail.targetIso2);
            if (response.targetIso2 = targetIso2, targetIso2) {
              let matchingOptions = phoneCountryMetadata.options.filter(liveOption => normalizeIso2(liveOption.iso2) === targetIso2);
              0 === matchingOptions.length
                ? (response.changed = false,
                  response.error = "target ISO not found in live options")
                : matchingOptions.length > 1
                  ? (response.changed = false,
                    response.error = "target ISO matched multiple live options")
                  : targetIso2 === phoneCountryMetadata.currentIso2
                    ? (response.success = true, response.changed = false)
                    : (phoneCountryMetadata.controlledProps.onChange(targetIso2),
                      response.success = true,
                      response.changed = true)
            } else response.error = "target ISO is required"
          } else response.error = "unsupported phone country action"
        } catch (error) {
          response.error = String(error)
        }
        sendResponse(response)
      }))
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      frameId = req.sender?.frameId ?? 0;
    if ("number" != typeof tabId) {
      res.send({ success: false, error: "sender tab is unavailable" });
      return
    }
    await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: recruiteeFiberInMainWorld,
      world: "MAIN"
    }),
      res.send({ success: true })
  } catch (error) {
    console.error("[injectRecruiteeFiber] injection failed:", error),
      res.send({ success: false, error: String(error) })
  }
};
exports.default = _default
