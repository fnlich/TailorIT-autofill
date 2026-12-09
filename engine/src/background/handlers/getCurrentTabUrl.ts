const _default = async (req, res) => {
  const senderTabUrl = req.sender?.tab?.url;
  if (typeof senderTabUrl === "string" && senderTabUrl.length > 0) {
    res.send(senderTabUrl);
    return;
  }
  chrome.tabs.query({
    active: true,
    currentWindow: true
  }, function (tabs) {
    const activeTab = tabs[0];
    if (activeTab) res.send(activeTab.url);else res.send(null);
  });
};
export default _default;
