import { getPhenomSchoolMainWorldCaptureSession, inspectPhenomSchoolCaptureInMainWorld, consumePhenomSchoolCaptureInMainWorld, sanitizeCapturedPhenomSchoolRequest, storePhenomSchoolMainWorldCapture } from "../phenom-school-main-world-capture";
import { phenomSchoolRequestCapture } from "../phenom-school-request-capture";
function isValidCaptureWaitRequest(request) {
  return Number.isInteger(request.tabId) && request.tabId >= 0 && typeof request.captureId === "string" && request.captureId.trim().length > 0;
}
export async function waitForPhenomSchoolCaptureMessage(request, options: Record<string, any> = {}) {
  if (!isValidCaptureWaitRequest(request)) throw Error("Invalid Phenom school capture wait request");
  const waitUntilReady = options.waitUntilReadyFn ?? (waitRequest => phenomSchoolRequestCapture.waitUntilReady(waitRequest));
  return {
    ready: await waitUntilReady({
      captureId: request.captureId,
      tabId: request.tabId
    })
  };
}
const _default = async (req, res) => {
  const captureId = req.body?.captureId;
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const pageUrl = req.sender.url ?? req.sender.tab?.url;
  if (!isValidCaptureWaitRequest({
    captureId,
    tabId
  })) throw Error("Invalid Phenom school capture wait request");
  const captureSession = getPhenomSchoolMainWorldCaptureSession({
    captureId,
    frameId,
    pageUrl,
    tabId
  });
  if (captureSession?.captureResponse) {
    const responseMode = req.body?.responseMode ?? "wait";
    if (responseMode !== "peek" && responseMode !== "wait") throw Error("Invalid Phenom school capture response mode");
    const captureFunc = responseMode === "peek" ? inspectPhenomSchoolCaptureInMainWorld : consumePhenomSchoolCaptureInMainWorld;
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: captureFunc,
      args: [{
        captureId
      }],
      world: "MAIN"
    });
    const captureResult = injectionResults.find(injectionResult => injectionResult.result !== undefined)?.result;
    if (responseMode === "peek" && captureResult && typeof captureResult === "object" && "status" in captureResult && (captureResult.status === "idle" || captureResult.status === "pending")) {
      res.send({
        captureStatus: captureResult.status,
        ready: false
      });
      return;
    }
    const captured = responseMode === "peek" && captureResult && typeof captureResult === "object" && "status" in captureResult && captureResult.status === "settled" ? captureResult.captured : captureResult;
    const sanitizedCapture = sanitizeCapturedPhenomSchoolRequest({
      captureId,
      captured,
      expectedValue: captureSession.expectedValue,
      pageUrl: captureSession.pageUrl
    });
    const responseEvidence = sanitizedCapture?.responseEvidence;
    if (!responseEvidence) {
      res.send({
        captureStatus: "failed",
        ready: false
      });
      return;
    }
    res.send({
      captureStatus: responseEvidence.status,
      ready: true,
      responseEvidence
    });
    return;
  }
  res.send(await waitForPhenomSchoolCaptureMessage({
    captureId,
    tabId
  }, {
    waitUntilReadyFn: async () => {
      const currentSession = getPhenomSchoolMainWorldCaptureSession({
        captureId,
        frameId,
        pageUrl,
        tabId
      });
      if (!currentSession) {
        console.warn("[Phenom][school-resolve] capture session missing");
        return false;
      }
      const consumeResults = await chrome.scripting.executeScript({
        target: {
          tabId,
          frameIds: [frameId]
        },
        func: consumePhenomSchoolCaptureInMainWorld,
        args: [{
          captureId
        }],
        world: "MAIN"
      });
      const consumedCapture = consumeResults.find(consumeResult => consumeResult.result !== undefined)?.result;
      const sanitizedRequest = sanitizeCapturedPhenomSchoolRequest({
        captureId,
        captured: consumedCapture,
        expectedValue: currentSession.expectedValue,
        pageUrl: currentSession.pageUrl
      });
      if (!sanitizedRequest) {
        console.warn("[Phenom][school-resolve] capture rejected");
        return false;
      }
      const isStored = storePhenomSchoolMainWorldCapture({
        captureId,
        frameId,
        pageUrl,
        tabId
      }, sanitizedRequest);
      console.info(`[Phenom][school-resolve] capture ${isStored ? "stored" : "store_failed"}`);
      return isStored;
    }
  }));
};
export default _default;
