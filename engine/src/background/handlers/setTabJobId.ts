import { setTabJobIdForTab } from "../tab-job-id-context";
const _default = async (req, res) => {
  const tabId = req.sender?.tab?.id;
  const jobId = req.body?.jobId;
  const pageUrl = req.body?.pageUrl;
  if (typeof tabId !== "number" || typeof jobId !== "string" || typeof pageUrl !== "string") {
    res.send({
      success: false
    });
    return;
  }
  res.send({
    success: setTabJobIdForTab({
      tabId,
      jobId,
      pageUrl
    })
  });
};
export default _default;
