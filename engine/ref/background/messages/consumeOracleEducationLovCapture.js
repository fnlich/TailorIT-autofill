require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleEducationLovMainWorldCapture = require("~background/oracle-education-lov-main-world-capture");
let _default = async(req, res) => {
  let captureId = req.body?.captureId,
    tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    pageUrl = req.sender.url ?? req.sender.tab?.url;
  if ("string" != typeof captureId || !captureId || !Number.isInteger(tabId) || "string" != typeof pageUrl)
    throw Error("Invalid Oracle Education LOV capture consume request");
  let captureSession = (0,
    _oracleEducationLovMainWorldCapture.takeOracleEducationLovCaptureSession)({ captureId: captureId, frameId: frameId, pageUrl: pageUrl, tabId: tabId });
  if (!captureSession) {
    console.info("[OracleCloud][education-lov] capture unavailable"),
      res.send({ items: [] });
    return
  }
  let consumeResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: _oracleEducationLovMainWorldCapture.consumeOracleEducationLovCaptureInMainWorld,
      args: [{ captureId: captureId }],
      world: "MAIN"
    }),
    captured = consumeResults.find(injectionResult => undefined !== injectionResult.result)?.result,
    inspectResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: _oracleEducationLovMainWorldCapture.inspectOracleEducationLovCaptureInMainWorld,
      args: [{ captureId: captureId }],
      world: "MAIN"
    }),
    inspection = inspectResults.find(injectionResult => undefined !== injectionResult.result)?.result,
    captureStatus = inspection?.status,
    captureDiagnostic = inspection?.requestDiagnostic,
    sanitizedCapture = (0,
      _oracleEducationLovMainWorldCapture.sanitizeOracleEducationLovCapture)({
      captureId: captureId,
      captured: captured,
      expectedFieldType: captureSession.fieldType,
      expectedSearchInput: captureSession.searchInput,
      pageUrl: captureSession.pageUrl
    });
  console.info("[OracleCloud][education-lov] capture consumed", {
    fieldType: captureSession.fieldType,
    itemCount: sanitizedCapture?.items.length ?? 0,
    searchInputLength: captureSession.searchInput.length,
    captureStatus: captureStatus ?? "unknown",
    captureDiagnostic: captureDiagnostic,
    valid: !!sanitizedCapture
  }),
    res.send({
      ...sanitizedCapture ?? { items: [] },
      captureDiagnostic: captureDiagnostic,
      captureStatus: captureStatus
    })
};
exports.default = _default
