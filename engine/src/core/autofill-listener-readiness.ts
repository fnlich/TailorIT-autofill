import { LISTENER_READY_ATTRIBUTE } from "../constants/core";
export function markAutofillListenerReady(targetDocument = document) {
  const rootElement = targetDocument.documentElement;
  const readReadyCount = () => Number(rootElement.getAttribute(LISTENER_READY_ATTRIBUTE) || 0);
  rootElement.setAttribute(LISTENER_READY_ATTRIBUTE, String(readReadyCount() + 1));
  let isReleased = false;
  return () => {
    if (isReleased) return;
    isReleased = true;
    const remainingCount = readReadyCount() - 1;
    if (remainingCount > 0) rootElement.setAttribute(LISTENER_READY_ATTRIBUTE, String(remainingCount));else rootElement.removeAttribute(LISTENER_READY_ATTRIBUTE);
  };
}
export function isAutofillListenerReady(targetDocument = document) {
  return Number(targetDocument.documentElement.getAttribute(LISTENER_READY_ATTRIBUTE)) > 0;
}
