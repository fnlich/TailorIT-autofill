require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  let senderTabUrl = req.sender?.tab?.url;
  if ("string" == typeof senderTabUrl && senderTabUrl.length > 0) {
    res.send(senderTabUrl);
    return
  }
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    let activeTab = tabs[0];
    activeTab ? res.send(activeTab.url) : res.send(null)
  })
};
exports.default = _default
