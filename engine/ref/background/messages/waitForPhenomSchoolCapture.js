var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "waitForPhenomSchoolCaptureMessage",
    () => waitForPhenomSchoolCaptureMessage
  );
var _phenomSchoolMainWorldCapture = require("~background/phenom-school-main-world-capture"),
  _phenomSchoolRequestCapture = require("~background/phenom-school-request-capture");
function isValidCaptureWaitRequest(request) {
  return Number.isInteger(request.tabId)
    && request.tabId >= 0
    && "string" == typeof request.captureId
    && request.captureId.trim().length > 0
}
async function waitForPhenomSchoolCaptureMessage(request, options = {}) {
  if (!isValidCaptureWaitRequest(request)) throw Error("Invalid Phenom school capture wait request");
  let waitUntilReady = options.waitUntilReadyFn
    ?? (waitRequest => (0, _phenomSchoolRequestCapture.phenomSchoolRequestCapture).waitUntilReady(waitRequest));
  return {
    ready: await waitUntilReady({ captureId: request.captureId, tabId: request.tabId })
  }
}
let _default = async(req, res) => {
  let captureId = req.body?.captureId,
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    pageUrl = req.sender.url ?? req.sender.tab?.url;
  if (!isValidCaptureWaitRequest({ captureId: captureId, tabId: tabId })) throw Error("Invalid Phenom school capture wait request");
  let captureSession = (0,
    _phenomSchoolMainWorldCapture.getPhenomSchoolMainWorldCaptureSession)({ captureId: captureId, frameId: frameId, pageUrl: pageUrl, tabId: tabId });
  if (captureSession?.captureResponse) {
    let responseMode = req.body?.responseMode ?? "wait";
    if ("peek" !== responseMode && "wait" !== responseMode) throw Error("Invalid Phenom school capture response mode");
    let captureFunc = "peek" === responseMode
        ? _phenomSchoolMainWorldCapture.inspectPhenomSchoolCaptureInMainWorld
        : _phenomSchoolMainWorldCapture.consumePhenomSchoolCaptureInMainWorld,
      injectionResults = await chrome.scripting.executeScript({
        target: { tabId: tabId, frameIds: [frameId] },
        func: captureFunc,
        args: [{ captureId: captureId }],
        world: "MAIN"
      }),
      captureResult = injectionResults.find(injectionResult => undefined !== injectionResult.result)?.result;
    if ("peek" === responseMode
      && captureResult
      && "object" == typeof captureResult
      && "status" in captureResult
      && ("idle" === captureResult.status || "pending" === captureResult.status)) {
      res.send({ captureStatus: captureResult.status, ready: false });
      return
    }
    let captured = "peek" === responseMode
        && captureResult
        && "object" == typeof captureResult
        && "status" in captureResult
        && "settled" === captureResult.status
        ? captureResult.captured
        : captureResult,
      sanitizedCapture = (0,
        _phenomSchoolMainWorldCapture.sanitizeCapturedPhenomSchoolRequest)({
        captureId: captureId,
        captured: captured,
        expectedValue: captureSession.expectedValue,
        pageUrl: captureSession.pageUrl
      }),
      responseEvidence = sanitizedCapture?.responseEvidence;
    if (!responseEvidence) {
      res.send({ captureStatus: "failed", ready: false });
      return
    }
    res.send({
      captureStatus: responseEvidence.status,
      ready: true,
      responseEvidence: responseEvidence
    });
    return
  }
  res.send(await waitForPhenomSchoolCaptureMessage({ captureId: captureId, tabId: tabId }, {
    waitUntilReadyFn: async() => {
      let currentSession = (0,
        _phenomSchoolMainWorldCapture.getPhenomSchoolMainWorldCaptureSession)({ captureId: captureId, frameId: frameId, pageUrl: pageUrl, tabId: tabId });
      if (!currentSession) return console.warn("[Phenom][school-resolve] capture session missing"),
        false;
      let consumeResults = await chrome.scripting.executeScript({
          target: { tabId: tabId, frameIds: [frameId] },
          func: _phenomSchoolMainWorldCapture.consumePhenomSchoolCaptureInMainWorld,
          args: [{ captureId: captureId }],
          world: "MAIN"
        }),
        consumedCapture = consumeResults.find(consumeResult => undefined !== consumeResult.result)?.result,
        sanitizedRequest = (0,
          _phenomSchoolMainWorldCapture.sanitizeCapturedPhenomSchoolRequest)({
          captureId: captureId,
          captured: consumedCapture,
          expectedValue: currentSession.expectedValue,
          pageUrl: currentSession.pageUrl
        });
      if (!sanitizedRequest) return console.warn("[Phenom][school-resolve] capture rejected"),
        false;
      let isStored = (0,
        _phenomSchoolMainWorldCapture.storePhenomSchoolMainWorldCapture)(
        { captureId: captureId, frameId: frameId, pageUrl: pageUrl, tabId: tabId },
        sanitizedRequest
      );
      return console.info(`[Phenom][school-resolve] capture ${isStored ? "stored" : "store_failed"}`),
        isStored
    }
  }))
};
exports.default = _default
