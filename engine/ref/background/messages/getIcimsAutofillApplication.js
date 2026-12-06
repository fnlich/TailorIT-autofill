require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _icimsAutofillApplication = require("../icims-autofill-application");
let resolveIcimsAutofillApplication = (0,
    _icimsAutofillApplication.createIcimsAutofillApplicationResolver)({
    extensionId: chrome.runtime.id,
    getFrames: async tabId => await chrome.webNavigation.getAllFrames({ tabId: tabId }) || []
  }),
  _default = async(req, res) => {
    res.send(await resolveIcimsAutofillApplication(req.body, req.sender ?? {}))
  };
exports.default = _default
