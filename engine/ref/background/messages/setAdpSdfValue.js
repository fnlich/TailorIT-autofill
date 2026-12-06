async function setAdpSdfValueInMainWorld(marker, value) {
  let sdfElement = document.querySelector(`[data-ti-sdf-target="${marker}"]`);
  return sdfElement
    ? (sdfElement.value = value,
      await new Promise(resolve => setTimeout(resolve, 150)),
      { found: true, value: String(sdfElement.value ?? "") })
    : { found: false, value: "" }
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  let tabId = req.sender?.tab?.id,
    frameId = req.sender?.frameId ?? 0,
    targetMarker = req.body?.marker,
    targetValue = req.body?.value;
  if (!tabId || "string" != typeof targetMarker || "string" != typeof targetValue) {
    res.send({ success: false });
    return
  }
  try {
    let[injectionResult] = await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        func: setAdpSdfValueInMainWorld,
        args: [targetMarker, targetValue],
        world: "MAIN"
      }),
      writeResult = injectionResult?.result;
    res.send({ success: !!writeResult?.found, value: writeResult?.value ?? "" })
  } catch (error) {
    console.error("[setAdpSdfValue] main world write failed:", error),
      res.send({ success: false })
  }
};
exports.default = _default
