require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _metaCareersLocationRequestCapture = require("~background/meta-careers-location-request-capture");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    pageUrl = req.sender.url ?? req.sender.tab?.url,
    expectedValue = req.body?.expectedValue;
  if ("number" != typeof tabId
    || "string" != typeof expectedValue
    || !(0, _metaCareersLocationRequestCapture.isMetaCareersPageUrl)(pageUrl))
    throw Error("Invalid MetaCareers location capture request");
  let frameId = req.sender.frameId ?? 0,
    captureId = crypto.randomUUID(),
    injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: _metaCareersLocationRequestCapture.installMetaCareersLocationCaptureInMainWorld,
      args: [
        {
          captureId: captureId,
          expectedValue: expectedValue,
          ttlMs: _metaCareersLocationRequestCapture.META_CAREERS_LOCATION_CAPTURE_TTL_MS
        }
      ],
      world: "MAIN"
    });
  if (!injectionResults.some(injectionResult => true === injectionResult.result)) {
    res.send(null);
    return
  }
  (0,
    _metaCareersLocationRequestCapture.prepareMetaCareersLocationCaptureSession)({
    captureId: captureId,
    expectedValue: expectedValue,
    frameId: frameId,
    pageUrl: pageUrl,
    tabId: tabId,
    ttlMs: _metaCareersLocationRequestCapture.META_CAREERS_LOCATION_CAPTURE_TTL_MS
  }),
    res.send({ captureId: captureId })
};
exports.default = _default
