function uploadBrassringProfileBuilderFileInMainWorld(payload) {
  const getCalledFromForKind = kind => kind === "resume" ? "resume" : "coverletter";
  if (!(() => {
    try {
      const currentUrl = new URL(window.location.href);
      return /\/TGNewUI\/Profile\/Home\/ProfileBuilder$/i.test(currentUrl.pathname) && (currentUrl.searchParams.get("calledFrom") || "").toLowerCase() === getCalledFromForKind(payload.kind);
    } catch {
      return false;
    }
  })()) return {
    matched: false,
    success: false
  };
  const fileInput = document.querySelector<HTMLInputElement>("input[type='file']#file, input[type='file'][name='file'], input[type='file']");
  if (!fileInput || !fileInput.isConnected || fileInput.matches(":disabled") || fileInput.closest("[inert]") || fileInput.getAttribute("aria-disabled") === "true") return {
    matched: true,
    success: false,
    reason: "missing-file-input"
  };
  if (!payload.base64 || !payload.fileName) return {
    matched: true,
    success: false,
    reason: "missing-file-payload"
  };
  try {
    const binaryString = atob(payload.base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i += 1) bytes[i] = binaryString.charCodeAt(i);
    const file = new File([bytes], payload.fileName, {
      type: payload.fileType || "application/pdf",
      lastModified: payload.lastModified || Date.now()
    });
    const acceptedTypes = fileInput.accept.split(",").map(acceptPart => acceptPart.trim().toLowerCase()).filter(Boolean);
    const lowerFileName = file.name.toLowerCase();
    const lowerFileType = file.type.toLowerCase();
    if (acceptedTypes.length && !acceptedTypes.some(acceptedType => acceptedType.startsWith(".") ? lowerFileName.endsWith(acceptedType) : acceptedType.endsWith("/*") ? lowerFileType.startsWith(acceptedType.slice(0, -1)) : lowerFileType === acceptedType)) return {
      matched: true,
      success: false,
      reason: "unsupported-file-type"
    };
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    try {
      fileInput.files = dataTransfer.files;
    } catch {
      Object.defineProperty(fileInput, "files", {
        configurable: true,
        value: dataTransfer.files
      });
    }
    for (const eventName of ["input", "change", "blur"]) fileInput.dispatchEvent(new Event(eventName, {
      bubbles: true,
      cancelable: false
    }));
    return {
      matched: true,
      success: !!fileInput.files?.length
    };
  } catch (error) {
    return {
      matched: true,
      success: false,
      reason: String(error)
    };
  }
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const uploadPayload = req.body;
    if (typeof tabId !== "number" || !uploadPayload) {
      res.send({
        success: false,
        reason: "missing-tab-or-payload"
      });
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        allFrames: true
      },
      func: uploadBrassringProfileBuilderFileInMainWorld,
      args: [uploadPayload],
      world: "MAIN"
    });
    const frameResults = injectionResults.map(injectionResult => injectionResult.result).filter(Boolean);
    const matchedResults = frameResults.filter(frameResult => frameResult.matched);
    const successfulResult = matchedResults.find(matchedResult => matchedResult.success);
    res.send({
      success: !!successfulResult,
      matched: matchedResults.length > 0,
      reason: successfulResult ? undefined : matchedResults[0]?.reason || "target-frame-not-found"
    });
  } catch (error) {
    console.error("[uploadBrassringProfileBuilderFile] Error:", error);
    res.send({
      success: false,
      reason: String(error)
    });
  }
};
export default _default;
