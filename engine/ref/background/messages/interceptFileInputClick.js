function interceptFileInputClickInMainWorld() {
  let cleanupTimer;
  let CLEANUP_KEY = "__ti_file_picker_cleanup",
    mainWindow = window,
    resumeSourceInput = document.getElementById("__ti_resume_source");
  if (mainWindow[CLEANUP_KEY]?.(resumeSourceInput),
    !resumeSourceInput?.files?.length) return;
  let originalClick = HTMLInputElement.prototype.click,
    originalShowOpenFilePicker = mainWindow.showOpenFilePicker,
    isActive = true,
    cleanup = nextSourceInput => {
      isActive
        && (isActive = false,
          clearTimeout(cleanupTimer),
          HTMLInputElement.prototype.click === patchedClick && (HTMLInputElement.prototype.click = originalClick),
          mainWindow.showOpenFilePicker === patchedShowOpenFilePicker
            && (mainWindow.showOpenFilePicker = originalShowOpenFilePicker),
          mainWindow[CLEANUP_KEY] === cleanup && delete mainWindow[CLEANUP_KEY],
          resumeSourceInput !== nextSourceInput && resumeSourceInput.remove())
    },
    patchedClick = function () {
      if (isActive && "file" === this.type)
        try {
          this.files = resumeSourceInput.files,
            this.dispatchEvent(new Event("change", { bubbles: true, cancelable: false })),
            cleanup();
          return
        } catch {
          cleanup()
        }
      return originalClick.call(this)
    },
    patchedShowOpenFilePicker = async function (...args) {
      if (isActive && resumeSourceInput.files?.length) {
        let resumeFile = resumeSourceInput.files[0];
        return cleanup(),
          [{ getFile: async() => resumeFile, kind: "file", name: resumeFile.name }]
      }
      return originalShowOpenFilePicker.apply(window, args)
    };
  HTMLInputElement.prototype.click = patchedClick,
    "function" == typeof originalShowOpenFilePicker && (mainWindow.showOpenFilePicker = patchedShowOpenFilePicker),
    mainWindow[CLEANUP_KEY] = cleanup,
    cleanupTimer = setTimeout(cleanup, 1e4)
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      isAllFrames = req.body?.allFrames === true;
    if (isAllFrames)
      await chrome.scripting.executeScript({
        target: { tabId: tabId, allFrames: true },
        func: interceptFileInputClickInMainWorld,
        world: "MAIN"
      });
    else {
      let frameId = req.sender?.frameId ?? 0;
      await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        func: interceptFileInputClickInMainWorld,
        world: "MAIN"
      })
    }
    res.send({ success: true })
  } catch (error) {
    console.error("[interceptFileInputClick] Error injecting script:", error),
      res.send({ success: false })
  }
};
exports.default = _default
