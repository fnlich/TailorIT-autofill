import { isMetaCareersPageUrl, installMetaCareersLocationCaptureInMainWorld, META_CAREERS_LOCATION_CAPTURE_TTL_MS, prepareMetaCareersLocationCaptureSession } from "../meta-careers-location-request-capture";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const pageUrl = req.sender.url ?? req.sender.tab?.url;
  const expectedValue = req.body?.expectedValue;
  if (typeof tabId !== "number" || typeof expectedValue !== "string" || !isMetaCareersPageUrl(pageUrl)) throw Error("Invalid MetaCareers location capture request");
  const frameId = req.sender.frameId ?? 0;
  const captureId = crypto.randomUUID();
  const injectionResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: installMetaCareersLocationCaptureInMainWorld,
    args: [{
      captureId,
      expectedValue,
      ttlMs: META_CAREERS_LOCATION_CAPTURE_TTL_MS
    }],
    world: "MAIN"
  });
  if (!injectionResults.some(injectionResult => injectionResult.result === true)) {
    res.send(null);
    return;
  }
  prepareMetaCareersLocationCaptureSession({
    captureId,
    expectedValue,
    frameId,
    pageUrl,
    tabId,
    ttlMs: META_CAREERS_LOCATION_CAPTURE_TTL_MS
  });
  res.send({
    captureId
  });
};
export default _default;
