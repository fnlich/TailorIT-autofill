require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _atsEntryHandoff = require("~background/atsEntryHandoff");
let handleAtsEntryHandoff = (0, _atsEntryHandoff.createAtsEntryHandoffHandler)({
    extensionId: chrome.runtime.id,
    getTopLevelUrl: async tabId => (await chrome.tabs.get(tabId)).url ?? null,
    storage: {
      get: async key => (await chrome.storage.session.get(key))[key],
      set: async(key, value) => {
        await chrome.storage.session.set({ [key]: value })
      },
      remove: async key => {
        await chrome.storage.session.remove(key)
      }
    }
  }),
  _default = async(req, res) => {
    res.send(await handleAtsEntryHandoff(req.body, req.sender))
  };
exports.default = _default
