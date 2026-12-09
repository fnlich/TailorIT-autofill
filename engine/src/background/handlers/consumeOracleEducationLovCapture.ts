import { takeOracleEducationLovCaptureSession, consumeOracleEducationLovCaptureInMainWorld, inspectOracleEducationLovCaptureInMainWorld, sanitizeOracleEducationLovCapture } from "../oracle-education-lov-main-world-capture";
const _default = async (req, res) => {
  const captureId = req.body?.captureId;
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const pageUrl = req.sender.url ?? req.sender.tab?.url;
  if (typeof captureId !== "string" || !captureId || !Number.isInteger(tabId) || typeof pageUrl !== "string") throw Error("Invalid Oracle Education LOV capture consume request");
  const captureSession = takeOracleEducationLovCaptureSession({
    captureId,
    frameId,
    pageUrl,
    tabId
  });
  if (!captureSession) {
    console.info("[OracleCloud][education-lov] capture unavailable");
    res.send({
      items: []
    });
    return;
  }
  const consumeResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: consumeOracleEducationLovCaptureInMainWorld,
    args: [{
      captureId
    }],
    world: "MAIN"
  });
  const captured = consumeResults.find(injectionResult => injectionResult.result !== undefined)?.result;
  const inspectResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: inspectOracleEducationLovCaptureInMainWorld,
    args: [{
      captureId
    }],
    world: "MAIN"
  });
  const inspection = inspectResults.find(injectionResult => injectionResult.result !== undefined)?.result;
  const captureStatus = inspection?.status;
  const captureDiagnostic = inspection?.requestDiagnostic;
  const sanitizedCapture = sanitizeOracleEducationLovCapture({
    captureId,
    captured,
    expectedFieldType: captureSession.fieldType,
    expectedSearchInput: captureSession.searchInput,
    pageUrl: captureSession.pageUrl
  });
  console.info("[OracleCloud][education-lov] capture consumed", {
    fieldType: captureSession.fieldType,
    itemCount: sanitizedCapture?.items.length ?? 0,
    searchInputLength: captureSession.searchInput.length,
    captureStatus: captureStatus ?? "unknown",
    captureDiagnostic,
    valid: !!sanitizedCapture
  });
  res.send({
    ...(sanitizedCapture ?? {
      items: []
    }),
    captureDiagnostic,
    captureStatus
  });
};
export default _default;
