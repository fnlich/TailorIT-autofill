import { resolveGreenhouseCustomSource, validateGreenhouseCustomJob } from "../../core/greenhouse-custom";
const _default = async (req, res) => {
  try {
    const sender = req.sender;
    if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 || sender.tab?.id === undefined || !sender.documentId || !sender.url) throw Error();
    const source = resolveGreenhouseCustomSource(sender.url);
    if (!source || req.body?.pageUrl !== sender.url) throw Error();
    const assertSenderFrameUnchanged = async () => {
      const frame = await chrome.webNavigation.getFrame({
        tabId: sender.tab.id,
        frameId: 0
      });
      if (frame?.documentId !== sender.documentId || frame.url !== sender.url) throw Error();
    };
    await assertSenderFrameUnchanged();
    const response = await fetch(source.apiUrl, {
      method: "GET",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok || response.redirected || response.url !== source.apiUrl) throw Error();
    const responseText = await response.text();
    if (responseText.length > 524288) throw Error();
    const job = JSON.parse(responseText);
    if (!validateGreenhouseCustomJob(source, job)) throw Error();
    await assertSenderFrameUnchanged();
    res.send({
      ok: true,
      job
    });
  } catch {
    res.send({
      ok: false,
      error: "greenhouse-custom-metadata-unavailable"
    });
  }
};
export default _default;
