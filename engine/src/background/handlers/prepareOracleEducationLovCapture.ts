import { installOracleEducationLovCaptureInMainWorld, ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS, registerOracleEducationLovCaptureSession } from "../oracle-education-lov-main-world-capture";
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const pageUrl = req.sender.url ?? req.sender.tab?.url;
  const fieldType = req.body?.fieldType;
  const inputId = req.body?.inputId;
  const searchInput = String(req.body?.searchInput ?? "").replace(/\s+/g, " ").trim();
  if (!Number.isInteger(tabId) || fieldType !== "school" && fieldType !== "major" || !searchInput || inputId !== undefined && (typeof inputId !== "string" || !inputId || inputId.length > 512) || !function (candidateUrl) {
    if (typeof candidateUrl !== "string") return false;
    try {
      const parsedUrl = new URL(candidateUrl);
      return parsedUrl.protocol === "https:" && !parsedUrl.username && !parsedUrl.password;
    } catch {
      return false;
    }
  }(pageUrl)) throw Error("Invalid Oracle Education LOV capture request");
  const captureId = crypto.randomUUID();
  const injectionResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: installOracleEducationLovCaptureInMainWorld,
    args: [{
      captureId,
      fieldType,
      searchInput,
      inputId,
      ttlMs: ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS
    }],
    world: "MAIN"
  });
  if (!injectionResults.some(injectionResult => injectionResult.result === true)) throw Error("Unable to prepare Oracle Education LOV capture");
  registerOracleEducationLovCaptureSession({
    captureId,
    fieldType,
    frameId,
    pageUrl,
    searchInput,
    tabId
  });
  console.info("[OracleCloud][education-lov] capture prepared", {
    fieldType,
    searchInputLength: searchInput.length
  });
  res.send({
    captureId
  });
};
export default _default;
