var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "phenomSchoolRequestCapture",
    () => _phenomSchoolRequestCapture.phenomSchoolRequestCapture
  ),
  parcelHelpers.export(
    exports,
    "preparePhenomSchoolCaptureMessage",
    () => preparePhenomSchoolCaptureMessage
  );
var _phenomSchoolMainWorldCapture = require("~background/phenom-school-main-world-capture"),
  _phenomSchoolRequestCapture = require("~background/phenom-school-request-capture");
async function preparePhenomSchoolCaptureMessage(request, options = {}) {
  var requestTabId;
  if (!(Number.isInteger(requestTabId = request.tabId) && requestTabId >= 0)
    || !function (candidateUrl) {
      if ("string" != typeof candidateUrl) return false;
      try {
        let parsedUrl = new URL(candidateUrl);
        return "https:" === parsedUrl.protocol && !parsedUrl.username && !parsedUrl.password
      } catch {
        return false
      }
    }(request.pageUrl)
    || "string" != typeof request.expectedValue
    || 0 === request.expectedValue.trim().length
    || undefined !== request.documentId && "string" != typeof request.documentId)
    throw Error("Invalid Phenom school capture request");
  let prepareCapture = options.prepareFn
    ?? (captureRequest => (0, _phenomSchoolRequestCapture.phenomSchoolRequestCapture).prepare(captureRequest));
  return {
    captureId: prepareCapture({
      tabId: request.tabId,
      pageUrl: request.pageUrl,
      documentId: request.documentId,
      expectedValue: request.expectedValue
    })
  }
}
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    pageUrl = req.sender.url ?? req.sender.tab?.url,
    expectedValue = req.body?.expectedValue,
    shouldCaptureResponse = req.body?.captureResponse === true;
  if (req.body?.captureResponse !== undefined && "boolean" != typeof req.body.captureResponse)
    throw Error("Invalid Phenom school capture request");
  let captureId = crypto.randomUUID();
  await preparePhenomSchoolCaptureMessage(
    {
      tabId: tabId,
      pageUrl: pageUrl,
      documentId: req.sender.documentId,
      expectedValue: expectedValue
    },
    { prepareFn: () => captureId }
  );
  let injectionResults = await chrome.scripting.executeScript({
    target: { tabId: tabId, frameIds: [frameId] },
    func: _phenomSchoolMainWorldCapture.installPhenomSchoolCaptureInMainWorld,
    args: [
      {
        captureId: captureId,
        captureResponse: shouldCaptureResponse,
        expectedValue: expectedValue,
        ttlMs: _phenomSchoolMainWorldCapture.PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS
      }
    ],
    world: "MAIN"
  });
  if (!injectionResults.some(injectionResult => true === injectionResult.result)) throw Error("Unable to prepare Phenom school capture");
  (0,
    _phenomSchoolMainWorldCapture.preparePhenomSchoolMainWorldCaptureSession)({
    captureId: captureId,
    captureResponse: shouldCaptureResponse,
    expectedValue: expectedValue,
    frameId: frameId,
    pageUrl: pageUrl,
    tabId: tabId,
    ttlMs: _phenomSchoolMainWorldCapture.PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS
  }),
    console.info("[Phenom][school-resolve] capture prepared"),
    res.send({ captureId: captureId })
};
exports.default = _default
