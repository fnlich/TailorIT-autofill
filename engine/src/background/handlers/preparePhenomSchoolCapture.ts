import { installPhenomSchoolCaptureInMainWorld, PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS, preparePhenomSchoolMainWorldCaptureSession } from "../phenom-school-main-world-capture";
import { phenomSchoolRequestCapture } from "../phenom-school-request-capture";
export { phenomSchoolRequestCapture } from "../phenom-school-request-capture";
export async function preparePhenomSchoolCaptureMessage(request, options: Record<string, any> = {}) {
  var requestTabId;
  if (!(Number.isInteger(requestTabId = request.tabId) && requestTabId >= 0) || !function (candidateUrl) {
    if (typeof candidateUrl !== "string") return false;
    try {
      const parsedUrl = new URL(candidateUrl);
      return parsedUrl.protocol === "https:" && !parsedUrl.username && !parsedUrl.password;
    } catch {
      return false;
    }
  }(request.pageUrl) || typeof request.expectedValue !== "string" || request.expectedValue.trim().length === 0 || request.documentId !== undefined && typeof request.documentId !== "string") throw Error("Invalid Phenom school capture request");
  const prepareCapture = options.prepareFn ?? (captureRequest => phenomSchoolRequestCapture.prepare(captureRequest));
  return {
    captureId: prepareCapture({
      tabId: request.tabId,
      pageUrl: request.pageUrl,
      documentId: request.documentId,
      expectedValue: request.expectedValue
    })
  };
}
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const pageUrl = req.sender.url ?? req.sender.tab?.url;
  const expectedValue = req.body?.expectedValue;
  const shouldCaptureResponse = req.body?.captureResponse === true;
  if (req.body?.captureResponse !== undefined && typeof req.body.captureResponse !== "boolean") throw Error("Invalid Phenom school capture request");
  const captureId = crypto.randomUUID();
  await preparePhenomSchoolCaptureMessage({
    tabId,
    pageUrl,
    documentId: req.sender.documentId,
    expectedValue
  }, {
    prepareFn: () => captureId
  });
  const injectionResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: installPhenomSchoolCaptureInMainWorld,
    args: [{
      captureId,
      captureResponse: shouldCaptureResponse,
      expectedValue,
      ttlMs: PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS
    }],
    world: "MAIN"
  });
  if (!injectionResults.some(injectionResult => injectionResult.result === true)) throw Error("Unable to prepare Phenom school capture");
  preparePhenomSchoolMainWorldCaptureSession({
    captureId,
    captureResponse: shouldCaptureResponse,
    expectedValue,
    frameId,
    pageUrl,
    tabId,
    ttlMs: PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS
  });
  console.info("[Phenom][school-resolve] capture prepared");
  res.send({
    captureId
  });
};
export default _default;
