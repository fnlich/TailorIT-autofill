export function isIcimsChildFrame(url) {
  try {
    const parsedUrl = new URL(url);
    return (parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:") && (parsedUrl.hostname === "icims.com" || parsedUrl.hostname.endsWith(".icims.com"));
  } catch {
    return false;
  }
}
export function waitForIcimsChildReady(childWindow, hostWindow, childUrl, requestType, readyType, timeoutMs = 15000) {
  return new Promise(resolve => {
    let pingIntervalId;
    let timeoutId;
    let isSettled = false;
    const settle = isReady => {
      if (!isSettled) {
        isSettled = true;
        clearInterval(pingIntervalId);
        clearTimeout(timeoutId);
        hostWindow.removeEventListener("message", handleMessage);
        resolve(isReady);
      }
    };
    const handleMessage = event => {
      if (event.source === childWindow && event.data?.type === readyType && isIcimsChildFrame(event.data?.url ?? "")) settle(true);
    };
    const sendReadyRequest = () => {
      try {
        childWindow.postMessage({
          type: requestType,
          url: childUrl
        }, "*");
      } catch {
        settle(false);
      }
    };
    hostWindow.addEventListener("message", handleMessage);
    timeoutId = setTimeout(() => settle(false), timeoutMs);
    pingIntervalId = setInterval(sendReadyRequest, 100);
    sendReadyRequest();
  });
}
