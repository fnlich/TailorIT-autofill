function uploadBrassringProfileBuilderFileInMainWorld(payload) {
  let getCalledFromForKind = kind => "resume" === kind ? "resume" : "coverletter";
  if (!(() => {
    try {
      let currentUrl = new URL(window.location.href);
      return /\/TGNewUI\/Profile\/Home\/ProfileBuilder$/i.test(currentUrl.pathname)
        && (currentUrl.searchParams.get("calledFrom") || "").toLowerCase() === getCalledFromForKind(payload.kind)
    } catch {
      return false
    }
  })())
    return { matched: false, success: false };
  let fileInput = document.querySelector("input[type='file']#file, input[type='file'][name='file'], input[type='file']");
  if (!fileInput
    || !fileInput.isConnected
    || fileInput.matches(":disabled")
    || fileInput.closest("[inert]")
    || "true" === fileInput.getAttribute("aria-disabled"))
    return { matched: true, success: false, reason: "missing-file-input" };
  if (!payload.base64 || !payload.fileName) return { matched: true, success: false, reason: "missing-file-payload" };
  try {
    let binaryString = atob(payload.base64),
      bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i += 1) bytes[i] = binaryString.charCodeAt(i);
    let file = new File([bytes], payload.fileName, {
        type: payload.fileType || "application/pdf",
        lastModified: payload.lastModified || Date.now()
      }),
      acceptedTypes = fileInput.accept.split(",").map(acceptPart => acceptPart.trim().toLowerCase()).filter(Boolean),
      lowerFileName = file.name.toLowerCase(),
      lowerFileType = file.type.toLowerCase();
    if (acceptedTypes.length
      && !acceptedTypes.some(acceptedType => acceptedType.startsWith(".")
        ? lowerFileName.endsWith(acceptedType)
        : acceptedType.endsWith("/*") ? lowerFileType.startsWith(acceptedType.slice(0, -1)) : lowerFileType === acceptedType))
      return { matched: true, success: false, reason: "unsupported-file-type" };
    let dataTransfer = new DataTransfer;
    dataTransfer.items.add(file);
    try {
      fileInput.files = dataTransfer.files
    } catch {
      Object.defineProperty(fileInput, "files", { configurable: true, value: dataTransfer.files })
    }
    for (let eventName of ["input", "change", "blur"])
      fileInput.dispatchEvent(new Event(eventName, { bubbles: true, cancelable: false }));
    return { matched: true, success: !!fileInput.files?.length }
  } catch (error) {
    return { matched: true, success: false, reason: String(error) }
  }
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id, uploadPayload = req.body;
    if ("number" != typeof tabId || !uploadPayload) {
      res.send({ success: false, reason: "missing-tab-or-payload" });
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tabId, allFrames: true },
        func: uploadBrassringProfileBuilderFileInMainWorld,
        args: [uploadPayload],
        world: "MAIN"
      }),
      frameResults = injectionResults.map(injectionResult => injectionResult.result).filter(Boolean),
      matchedResults = frameResults.filter(frameResult => frameResult.matched),
      successfulResult = matchedResults.find(matchedResult => matchedResult.success);
    res.send({
      success: !!successfulResult,
      matched: matchedResults.length > 0,
      reason: successfulResult ? undefined : matchedResults[0]?.reason || "target-frame-not-found"
    })
  } catch (error) {
    console.error("[uploadBrassringProfileBuilderFile] Error:", error),
      res.send({ success: false, reason: String(error) })
  }
};
exports.default = _default
