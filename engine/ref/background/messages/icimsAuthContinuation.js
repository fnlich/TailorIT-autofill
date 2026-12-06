require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _icimsAuthContinuation = require("../icimsAuthContinuation");
let handleIcimsAuthContinuation = (0, _icimsAuthContinuation.createIcimsAuthContinuationHandler)({
    extensionId: chrome.runtime.id,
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
    res.send(await handleIcimsAuthContinuation(req.body, req.sender ?? {}))
  };
exports.default = _default
