var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isIcimsNativeApplicationPage",
    () => isIcimsNativeApplicationPage
  );
var _icimsSubmitRequest = require("./icims-submit-request");
function isIcimsNativeApplicationPage(pageUrl, pageDocument) {
  try {
    let parsedUrl = new URL(pageUrl);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname)
      || !/^\/jobs\/[1-9]\d*\/(?:[^/]+\/)?(?:job|login|candidate|profile|questions|eeo|form|resume)\/?$/.test(parsedUrl.pathname)
      || pageDocument.querySelector("iframe#icims_content_iframe"))
      return false;
    let formFrame = pageDocument.querySelector("iframe#icims_formFrame");
    if (formFrame) {
      let frameSrc = formFrame.getAttribute("src");
      return !!frameSrc && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(parsedUrl.href, new URL(frameSrc, parsedUrl).href)
    }
    let jobPageMatch = parsedUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/(?:[^/]+\/)?job\/?$/);
    if (jobPageMatch) {
      let applyButton = pageDocument.querySelector("a.iCIMS_ApplyOnlineButton[href]");
      if (!applyButton) return false;
      let applyUrl = new URL(applyButton.getAttribute("href") || "", parsedUrl);
      return applyUrl.origin === parsedUrl.origin
        && applyUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/(?:[^/]+\/)?job\/?$/)?.[1] === jobPageMatch[1]
        && "apply" === applyUrl.searchParams.get("mode")
        && "yes" === applyUrl.searchParams.get("apply")
    }
    return !!pageDocument.querySelector("form#enterEmailForm, form#profileForm, form#questions, form.iCIMS_FormMainStyle")
  } catch {
    return false
  }
}
