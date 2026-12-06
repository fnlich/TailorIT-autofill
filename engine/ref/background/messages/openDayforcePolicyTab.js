require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let ALLOWED_POLICY_URLS = new Set(["https://www.dayforce.com/privacy", "https://www.dayforce.com/terms"]),
  isDayforceRegisterUrl = senderUrl => {
    if ("string" != typeof senderUrl) return false;
    try {
      let parsedUrl = new URL(senderUrl);
      return "https://dfid.dayforcehcm.com" === parsedUrl.origin
        && !parsedUrl.username
        && !parsedUrl.password
        && /^\/globalidentity\/account\/register\/?$/.test(parsedUrl.pathname)
    } catch {
      return false
    }
  },
  _default = async(req, res) => {
    let url = req.body?.url,
      sender = req.sender,
      tabId = sender?.tab?.id,
      windowId = sender?.tab?.windowId;
    if ("string" != typeof url
      || !ALLOWED_POLICY_URLS.has(url)
      || !isDayforceRegisterUrl(sender?.url)
      || sender?.frameId !== 0
      || "number" != typeof tabId
      || !Number.isInteger(tabId)
      || tabId < 0
      || "number" != typeof windowId
      || !Number.isInteger(windowId)
      || windowId < 0) {
      res.send({ ok: false });
      return
    }
    try {
      await chrome.tabs.create({ url: url, active: false, windowId: windowId, openerTabId: tabId }),
        res.send({ ok: true })
    } catch {
      res.send({ ok: false })
    }
  };
exports.default = _default
