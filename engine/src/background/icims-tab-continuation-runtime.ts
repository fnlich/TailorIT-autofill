import { icimsApplicationIdentity } from "../core/icims-auth";
import { createIcimsTabContinuationHandler, icimsTabContinuationKey } from "./icims-tab-continuation";
export const handleIcimsTabContinuation = createIcimsTabContinuationHandler({
  extensionId: chrome.runtime.id,
  getTabUrl: async tabId => (await chrome.tabs.get(tabId)).url,
  getFrames: async tabId => (await chrome.webNavigation.getAllFrames({
    tabId
  })) || [],
  storage: {
    get: async key => (await chrome.storage.session.get(key))[key],
    set: async (key, value) => {
      await chrome.storage.session.set({
        [key]: value
      });
    },
    remove: async key => {
      await chrome.storage.session.remove(key);
    }
  }
});
chrome.webNavigation.onCommitted.addListener(details => {
  if (details.frameId !== 0) return;
  const isUserNavigation = ["typed", "auto_bookmark", "generated", "keyword", "keyword_generated", "reload"].includes(details.transitionType) || details.transitionQualifiers.includes("forward_back") || details.transitionQualifiers.includes("from_address_bar");
  const identity = icimsApplicationIdentity(details.url);
  const storageKey = icimsTabContinuationKey(details.tabId);
  if (isUserNavigation || !identity || identity.step === "job") chrome.storage.session.remove(storageKey);else chrome.storage.session.get(storageKey).then(stored => {
    if (stored[storageKey] && (stored[storageKey] as any).jobId !== identity.jobId) return chrome.storage.session.remove(storageKey);
  });
});
chrome.tabs.onRemoved.addListener(tabId => {
  chrome.storage.session.remove(icimsTabContinuationKey(tabId));
});
