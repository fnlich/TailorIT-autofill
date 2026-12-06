require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
var _greenhouseCustom = require("../../core/greenhouse-custom");
let _default = async(req, res) => {
  try {
    let sender = req.sender;
    if (sender?.id !== chrome.runtime.id
      || 0 !== sender.frameId
      || sender.tab?.id === undefined
      || !sender.documentId
      || !sender.url)
      throw Error();
    let source = (0, _greenhouseCustom.resolveGreenhouseCustomSource)(sender.url);
    if (!source || req.body?.pageUrl !== sender.url) throw Error();
    let assertSenderFrameUnchanged = async() => {
      let frame = await chrome.webNavigation.getFrame({ tabId: sender.tab.id, frameId: 0 });
      if (frame?.documentId !== sender.documentId || frame.url !== sender.url) throw Error()
    };
    await assertSenderFrameUnchanged();
    let response = await fetch(source.apiUrl, {
      method: "GET",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(8e3)
    });
    if (!response.ok || response.redirected || response.url !== source.apiUrl) throw Error();
    let responseText = await response.text();
    if (responseText.length > 524288) throw Error();
    let job = JSON.parse(responseText);
    if (!(0, _greenhouseCustom.validateGreenhouseCustomJob)(source, job)) throw Error();
    await assertSenderFrameUnchanged(),
      res.send({ ok: true, job: job })
  } catch {
    res.send({ ok: false, error: "greenhouse-custom-metadata-unavailable" })
  }
};
exports.default = _default
