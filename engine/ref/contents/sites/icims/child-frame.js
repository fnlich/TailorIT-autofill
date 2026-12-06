var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isIcimsChildFrame(url) {
  try {
    let parsedUrl = new URL(url);
    return ("https:" === parsedUrl.protocol || "http:" === parsedUrl.protocol)
      && ("icims.com" === parsedUrl.hostname || parsedUrl.hostname.endsWith(".icims.com"))
  } catch {
    return false
  }
}
function waitForIcimsChildReady(childWindow, hostWindow, childUrl, requestType, readyType, timeoutMs = 15e3) {
  return new Promise(resolve => {
    let pingIntervalId, timeoutId;
    let isSettled = false,
      settle = isReady => {
        isSettled
          || (isSettled = true,
            clearInterval(pingIntervalId),
            clearTimeout(timeoutId),
            hostWindow.removeEventListener("message", handleMessage),
            resolve(isReady))
      },
      handleMessage = event => {
        event.source === childWindow && event.data?.type === readyType && isIcimsChildFrame(event.data?.url ?? "") && settle(true)
      },
      sendReadyRequest = () => {
        try {
          childWindow.postMessage({ type: requestType, url: childUrl }, "*")
        } catch {
          settle(false)
        }
      };
    hostWindow.addEventListener("message", handleMessage),
      timeoutId = setTimeout(() => settle(false), timeoutMs),
      pingIntervalId = setInterval(sendReadyRequest, 100),
      sendReadyRequest()
  })
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isIcimsChildFrame", () => isIcimsChildFrame),
  parcelHelpers.export(exports, "waitForIcimsChildReady", () => waitForIcimsChildReady)
