import { getTabJobIdForTab } from "../tab-job-id-context";
const _default = async (req, res) => {
  const tabId = req.sender?.tab?.id;
  const currentUrl = req.body?.currentUrl;
  const referrer = req.body?.referrer;
  if (typeof tabId !== "number" || typeof currentUrl !== "string") {
    res.send({
      jobId: null
    });
    return;
  }
  res.send({
    jobId: getTabJobIdForTab({
      tabId,
      currentUrl,
      referrer: typeof referrer === "string" ? referrer : undefined,
      requireSamePath: req.body?.requireSamePath === true
    })
  });
};
export default _default;
