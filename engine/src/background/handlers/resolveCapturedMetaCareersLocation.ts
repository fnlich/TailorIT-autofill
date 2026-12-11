// The reference's handler (its background/messages/resolveCapturedMetaCareersLocation.js), 2026-12-10 (TailorIT,
// engine/README.md "Changes since v4.0"; the audit's S4-01): the capture is taken and read as the reference took and read
// it; where the reference asked its backend to make Meta's city search again and choose (its
// fetchResolveAutofillOperation, with the page's cookies read by chrome.cookies), the asking frame makes it again itself
// and the worker chooses (meta-careers-location-resolve.ts), so no cookie leaves the page and no server is asked but Meta.
import { consumeMetaCareersLocationCaptureInMainWorld, sanitizeCapturedMetaCareersLocationRequest, takeMetaCareersLocationCaptureSession } from "../meta-careers-location-request-capture";
import { chooseMetaCareersCity, readMetaCareersCityOptions, replayMetaCareersLocationSearchInMainWorld } from "../meta-careers-location-resolve";
import { META_CAREERS_LOCATION_REPLAY_MAX_BYTES, META_CAREERS_LOCATION_REPLAY_TIMEOUT_MS, META_CAREERS_LOCATION_RETRYABLE_FAILURE, META_CAREERS_LOCATION_RETURN_EMPTY } from "../../constants/background";
/** The answer to a captured search (`consumeFn`: the capture, sanitized; `replayFn`: Meta's answer to it made again, or
 *  null where it failed): the city chosen ({ action: "SELECT_OPTIONS" }), else RETURN_EMPTY for an answer naming none
 *  alike, RETRYABLE_FAILURE for no capture or a failed search. */
export async function resolveCapturedMetaCareersLocationMessage(request, deps: Record<string, any> = {}) {
  const consumeFn = deps.consumeFn ?? (() => null);
  const replayFn = deps.replayFn ?? (async () => null);
  const capturedRequest = await consumeFn(request);
  if (!capturedRequest) return META_CAREERS_LOCATION_RETRYABLE_FAILURE;
  const answer = await replayFn(capturedRequest);
  if (typeof answer !== "string") return META_CAREERS_LOCATION_RETRYABLE_FAILURE;
  const city = chooseMetaCareersCity(readMetaCareersCityOptions(answer), capturedRequest.formData.value?.[0] ?? "");
  return city ? {
    action: "SELECT_OPTIONS",
    selected_values: [city]
  } : META_CAREERS_LOCATION_RETURN_EMPTY;
}
/** Meta's answer to the captured search, made again in the asking frame's own world; null where it failed. */
async function replayInFrame(tabId, frameId, capturedRequest) {
  const injectionResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: replayMetaCareersLocationSearchInMainWorld,
    args: [{
      url: capturedRequest.url,
      formData: capturedRequest.formData,
      headers: capturedRequest.headers,
      timeoutMs: META_CAREERS_LOCATION_REPLAY_TIMEOUT_MS,
      maxBytes: META_CAREERS_LOCATION_REPLAY_MAX_BYTES
    }],
    world: "MAIN"
  }).catch(() => []);
  const answer = injectionResults.find(injectionResult => typeof injectionResult.result === "string")?.result;
  return typeof answer === "string" ? answer : null;
}
const _default = async (req, res) => {
  const tabId = req.sender.tab?.id;
  const frameId = req.sender.frameId ?? 0;
  const pageUrl = req.sender.url ?? req.sender.tab?.url;
  const captureId = req.body?.captureId;
  if (typeof tabId !== "number" || typeof captureId !== "string" || typeof pageUrl !== "string") throw Error("Invalid MetaCareers location resolve request");
  const captureSession = takeMetaCareersLocationCaptureSession({
    captureId,
    frameId,
    pageUrl,
    tabId
  });
  if (!captureSession) {
    res.send(META_CAREERS_LOCATION_RETRYABLE_FAILURE);
    return;
  }
  const injectionResults = await chrome.scripting.executeScript({
    target: {
      tabId,
      frameIds: [frameId]
    },
    func: consumeMetaCareersLocationCaptureInMainWorld,
    args: [{
      captureId
    }],
    world: "MAIN"
  });
  const capturedInMainWorld = injectionResults.find(injectionResult => injectionResult.result !== undefined)?.result;
  const sanitizedRequest = sanitizeCapturedMetaCareersLocationRequest({
    captureId,
    captured: capturedInMainWorld,
    expectedValue: captureSession.expectedValue,
    pageUrl: captureSession.pageUrl
  });
  res.send(await resolveCapturedMetaCareersLocationMessage({
    captureId,
    tabId
  }, {
    consumeFn: () => sanitizedRequest ?? null,
    replayFn: capturedRequest => replayInFrame(tabId, frameId, capturedRequest)
  }));
};
export default _default;
