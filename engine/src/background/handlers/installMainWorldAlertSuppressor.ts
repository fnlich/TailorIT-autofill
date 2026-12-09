export function installMainWorldAlertSuppressor(config) {
  const {
    markerAttr,
    patternFlags,
    patternSource,
    stateKey
  } = config;
  const rootElement = document.documentElement;
  const existingState: any = window[stateKey];
  if (existingState && window.alert === existingState.patchedAlert) {
    rootElement?.setAttribute(markerAttr, "true");
    return true;
  }
  const originalAlert = existingState?.originalAlert || window.alert;
  const suppressPattern = new RegExp(patternSource, patternFlags);
  const patchedAlert = function (message) {
    if (!suppressPattern.test(String(message ?? ""))) return originalAlert.call(window, message);
  };
  window[stateKey] = ({
    originalAlert,
    patchedAlert
  } as any);
  window.alert = patchedAlert;
  rootElement?.setAttribute(markerAttr, "true");
  return rootElement?.getAttribute(markerAttr) === "true";
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const frameId = req.sender?.frameId ?? 0;
    const config = req.body;
    if (!tabId || !config?.markerAttr || !config.patternSource || !config.stateKey) {
      res.send({
        success: false
      });
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: installMainWorldAlertSuppressor,
      args: [config],
      world: "MAIN"
    });
    res.send({
      success: injectionResults.some(injectionResult => injectionResult.result === true)
    });
  } catch (error) {
    console.error("[installMainWorldAlertSuppressor] injection failed:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
