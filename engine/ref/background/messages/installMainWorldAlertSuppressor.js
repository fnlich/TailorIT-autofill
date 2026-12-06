var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function installMainWorldAlertSuppressor(config) {
  let{
      markerAttr: markerAttr,
      patternFlags: patternFlags,
      patternSource: patternSource,
      stateKey: stateKey
    } = config,
    rootElement = document.documentElement,
    existingState = window[stateKey];
  if (existingState && window.alert === existingState.patchedAlert) return rootElement?.setAttribute(markerAttr, "true"), true;
  let originalAlert = existingState?.originalAlert || window.alert,
    suppressPattern = new RegExp(patternSource, patternFlags),
    patchedAlert = function (message) {
      if (!suppressPattern.test(String(message ?? ""))) return originalAlert.call(window, message)
    };
  return window[stateKey] = { originalAlert: originalAlert, patchedAlert: patchedAlert },
    window.alert = patchedAlert,
    rootElement?.setAttribute(markerAttr, "true"),
    rootElement?.getAttribute(markerAttr) === "true"
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "installMainWorldAlertSuppressor",
    () => installMainWorldAlertSuppressor
  );
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      frameId = req.sender?.frameId ?? 0,
      config = req.body;
    if (!tabId || !config?.markerAttr || !config.patternSource || !config.stateKey) {
      res.send({ success: false });
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: installMainWorldAlertSuppressor,
      args: [config],
      world: "MAIN"
    });
    res.send({
      success: injectionResults.some(injectionResult => true === injectionResult.result)
    })
  } catch (error) {
    console.error("[installMainWorldAlertSuppressor] injection failed:", error),
      res.send({ success: false })
  }
};
exports.default = _default
