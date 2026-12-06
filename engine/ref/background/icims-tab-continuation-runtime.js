var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "handleIcimsTabContinuation", () => handleIcimsTabContinuation);
var _icimsAuth = require("../core/icims-auth"),
  _icimsTabContinuation = require("./icimsTabContinuation");
let handleIcimsTabContinuation = (0, _icimsTabContinuation.createIcimsTabContinuationHandler)({
  extensionId: chrome.runtime.id,
  getTabUrl: async tabId => (await chrome.tabs.get(tabId)).url,
  getFrames: async tabId => await chrome.webNavigation.getAllFrames({ tabId: tabId }) || [],
  storage: {
    get: async key => (await chrome.storage.session.get(key))[key],
    set: async(key, value) => {
      await chrome.storage.session.set({ [key]: value })
    },
    remove: async key => {
      await chrome.storage.session.remove(key)
    }
  }
});
chrome.webNavigation.onCommitted.addListener(details => {
  if (0 !== details.frameId) return;
  let isUserNavigation = ["typed", "auto_bookmark", "generated", "keyword", "keyword_generated", "reload"].includes(details.transitionType)
      || details.transitionQualifiers.includes("forward_back")
      || details.transitionQualifiers.includes("from_address_bar"),
    identity = (0, _icimsAuth.icimsApplicationIdentity)(details.url),
    storageKey = (0, _icimsTabContinuation.icimsTabContinuationKey)(details.tabId);
  isUserNavigation || !identity || "job" === identity.step
    ? chrome.storage.session.remove(storageKey)
    : chrome.storage.session.get(storageKey)
      .then(stored => {
        if (stored[storageKey] && stored[storageKey].jobId !== identity.jobId) return chrome.storage.session.remove(storageKey)
      })
}),
  chrome.tabs.onRemoved.addListener(tabId => {
    chrome.storage.session.remove((0, _icimsTabContinuation.icimsTabContinuationKey)(tabId))
  })
