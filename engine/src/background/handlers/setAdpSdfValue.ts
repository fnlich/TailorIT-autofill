async function setAdpSdfValueInMainWorld(marker, value) {
  const sdfElement = document.querySelector<any>(`[data-ti-sdf-target="${marker}"]`);
  return sdfElement ? (sdfElement.value = value, await new Promise(resolve => setTimeout(resolve, 150)), {
    found: true,
    value: String(sdfElement.value ?? "")
  }) : {
    found: false,
    value: ""
  };
}
const _default = async (req, res) => {
  const tabId = req.sender?.tab?.id;
  const frameId = req.sender?.frameId ?? 0;
  const targetMarker = req.body?.marker;
  const targetValue = req.body?.value;
  if (!tabId || typeof targetMarker !== "string" || typeof targetValue !== "string") {
    res.send({
      success: false
    });
    return;
  }
  try {
    const [injectionResult] = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: setAdpSdfValueInMainWorld,
      args: [targetMarker, targetValue],
      world: "MAIN"
    });
    const writeResult = injectionResult?.result;
    res.send({
      success: !!writeResult?.found,
      value: writeResult?.value ?? ""
    });
  } catch (error) {
    console.error("[setAdpSdfValue] main world write failed:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
