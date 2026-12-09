import { MESSAGE_EVENTS } from "../../constants/core-enums";
export function waitForIcimsChildAutofillResult(hostWindow, childWindow, childOrigin, timeoutMs = 120000) {
  let cleanup = () => {};
  const resultPromise = new Promise((resolve, reject) => {
    const finish = (result?) => {
      cleanup();
      if (result) resolve(result);else reject(Error("iCIMS child autofill did not return a final result"));
    };
    const handleMessage = event => {
      if (event.source !== childWindow || event.origin !== childOrigin || ![MESSAGE_EVENTS.autoFillResultFromIframe, MESSAGE_EVENTS.autoFillCompleteFromIframe].includes(event.data?.type)) return;
      const payload = event.data.data;
      if (payload && Array.isArray(payload.fieldRequiredStatus) && Array.isArray(payload.filledFields) && Array.isArray(payload.missingFields)) finish(payload);else if (event.data.type === MESSAGE_EVENTS.autoFillCompleteFromIframe) finish();
    };
    const timeoutId = setTimeout(() => finish(), timeoutMs);
    cleanup = () => {
      clearTimeout(timeoutId);
      hostWindow.removeEventListener("message", handleMessage);
    };
    hostWindow.addEventListener("message", handleMessage);
  });
  return {
    result: resultPromise,
    cancel: cleanup
  };
}
