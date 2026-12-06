require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _oracleEducationLovMainWorldCapture = require("~background/oracle-education-lov-main-world-capture");
let _default = async(req, res) => {
  let tabId = req.sender.tab?.id,
    frameId = req.sender.frameId ?? 0,
    pageUrl = req.sender.url ?? req.sender.tab?.url,
    fieldType = req.body?.fieldType,
    inputId = req.body?.inputId,
    searchInput = String(req.body?.searchInput ?? "").replace(/\s+/g, " ").trim();
  if (!Number.isInteger(tabId)
    || "school" !== fieldType && "major" !== fieldType
    || !searchInput
    || undefined !== inputId && ("string" != typeof inputId || !inputId || inputId.length > 512)
    || !function (candidateUrl) {
      if ("string" != typeof candidateUrl) return false;
      try {
        let parsedUrl = new URL(candidateUrl);
        return "https:" === parsedUrl.protocol && !parsedUrl.username && !parsedUrl.password
      } catch {
        return false
      }
    }(pageUrl))
    throw Error("Invalid Oracle Education LOV capture request");
  let captureId = crypto.randomUUID(),
    injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: _oracleEducationLovMainWorldCapture.installOracleEducationLovCaptureInMainWorld,
      args: [
        {
          captureId: captureId,
          fieldType: fieldType,
          searchInput: searchInput,
          inputId: inputId,
          ttlMs: _oracleEducationLovMainWorldCapture.ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS
        }
      ],
      world: "MAIN"
    });
  if (!injectionResults.some(injectionResult => true === injectionResult.result))
    throw Error("Unable to prepare Oracle Education LOV capture");
  (0,
    _oracleEducationLovMainWorldCapture.registerOracleEducationLovCaptureSession)({
    captureId: captureId,
    fieldType: fieldType,
    frameId: frameId,
    pageUrl: pageUrl,
    searchInput: searchInput,
    tabId: tabId
  }),
    console.info(
      "[OracleCloud][education-lov] capture prepared",
      { fieldType: fieldType, searchInputLength: searchInput.length }
    ),
    res.send({ captureId: captureId })
};
exports.default = _default
