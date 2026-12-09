function interceptFileInputClickInMainWorld() {
  let cleanupTimer;
  const CLEANUP_KEY = "__ti_file_picker_cleanup";
  const mainWindow = window;
  const resumeSourceInput = document.getElementById("__ti_resume_source") as HTMLInputElement;
  mainWindow[CLEANUP_KEY]?.(resumeSourceInput);
  if (!resumeSourceInput?.files?.length) return;
  const originalClick = HTMLInputElement.prototype.click;
  const originalShowOpenFilePicker = mainWindow.showOpenFilePicker;
  let isActive = true;
  const cleanup = (nextSourceInput?) => {
    if (isActive) {
      isActive = false;
      clearTimeout(cleanupTimer);
      if (HTMLInputElement.prototype.click === patchedClick) HTMLInputElement.prototype.click = originalClick;
      if (mainWindow.showOpenFilePicker === patchedShowOpenFilePicker) mainWindow.showOpenFilePicker = originalShowOpenFilePicker;
      if (mainWindow[CLEANUP_KEY] === cleanup) delete mainWindow[CLEANUP_KEY];
      if (resumeSourceInput !== nextSourceInput) resumeSourceInput.remove();
    }
  };
  const patchedClick = function () {
    if (isActive && this.type === "file") try {
      this.files = resumeSourceInput.files;
      this.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
      cleanup();
      return;
    } catch {
      cleanup();
    }
    return originalClick.call(this);
  };
  const patchedShowOpenFilePicker = async function (...args) {
    if (isActive && resumeSourceInput.files?.length) {
      const resumeFile = resumeSourceInput.files[0];
      cleanup();
      return [{
        getFile: async () => resumeFile,
        kind: "file",
        name: resumeFile.name
      }];
    }
    return originalShowOpenFilePicker.apply(window, args);
  };
  HTMLInputElement.prototype.click = patchedClick;
  if (typeof originalShowOpenFilePicker === "function") mainWindow.showOpenFilePicker = patchedShowOpenFilePicker;
  mainWindow[CLEANUP_KEY] = cleanup;
  cleanupTimer = setTimeout(cleanup, 10000);
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const isAllFrames = req.body?.allFrames === true;
    if (isAllFrames) await chrome.scripting.executeScript({
      target: {
        tabId,
        allFrames: true
      },
      func: interceptFileInputClickInMainWorld,
      world: "MAIN"
    });else {
      const frameId = req.sender?.frameId ?? 0;
      await chrome.scripting.executeScript({
        target: {
          tabId,
          frameIds: [frameId]
        },
        func: interceptFileInputClickInMainWorld,
        world: "MAIN"
      });
    }
    res.send({
      success: true
    });
  } catch (error) {
    console.error("[interceptFileInputClick] Error injecting script:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
