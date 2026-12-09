import { ALLOWED_POLICY_URLS } from "../../constants/background";
const isDayforceRegisterUrl = senderUrl => {
  if (typeof senderUrl !== "string") return false;
  try {
    const parsedUrl = new URL(senderUrl);
    return parsedUrl.origin === "https://dfid.dayforcehcm.com" && !parsedUrl.username && !parsedUrl.password && /^\/globalidentity\/account\/register\/?$/.test(parsedUrl.pathname);
  } catch {
    return false;
  }
};
const _default = async (req, res) => {
  const url = req.body?.url;
  const sender = req.sender;
  const tabId = sender?.tab?.id;
  const windowId = sender?.tab?.windowId;
  if (typeof url !== "string" || !ALLOWED_POLICY_URLS.has(url) || !isDayforceRegisterUrl(sender?.url) || sender?.frameId !== 0 || typeof tabId !== "number" || !Number.isInteger(tabId) || tabId < 0 || typeof windowId !== "number" || !Number.isInteger(windowId) || windowId < 0) {
    res.send({
      ok: false
    });
    return;
  }
  try {
    await chrome.tabs.create({
      url,
      active: false,
      windowId,
      openerTabId: tabId
    });
    res.send({
      ok: true
    });
  } catch {
    res.send({
      ok: false
    });
  }
};
export default _default;
