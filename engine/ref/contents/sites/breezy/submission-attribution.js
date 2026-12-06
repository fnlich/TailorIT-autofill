var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function rememberBreezySubmissionUrl(targetDocument, currentUrl) {
  try {
    let parsedUrl = new URL(currentUrl),
      jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (parsedUrl.href !== targetDocument.defaultView?.location.href || !jrIds.length) return;
    if (!/^\/p\/[^/]+\/apply\/?$/.test(parsedUrl.pathname)
      || 1 !== jrIds.length
      || !jrIds[0]?.trim()
      || jrIds[0] !== jrIds[0].trim()) {
      delete targetDocument.__tailoritBreezySubmissionUrl;
      return
    }
    targetDocument.__tailoritBreezySubmissionUrl = parsedUrl.href
  } catch {}
}
function resolveBreezySubmissionUrl(targetDocument, currentUrl) {
  try {
    let rememberedUrl = targetDocument.__tailoritBreezySubmissionUrl;
    if (!rememberedUrl) return null;
    let rememberedParsedUrl = new URL(rememberedUrl),
      currentParsedUrl = new URL(currentUrl);
    if (currentParsedUrl.href !== targetDocument.defaultView?.location.href
      || currentParsedUrl.searchParams.has("ti_id")
      || currentParsedUrl.origin !== rememberedParsedUrl.origin
      || currentParsedUrl.pathname.replace(/\/$/, "") !== rememberedParsedUrl.pathname.replace(/\/$/, ""))
      return null;
    return currentParsedUrl.searchParams.set("ti_id", rememberedParsedUrl.searchParams.get("ti_id")),
      currentParsedUrl.href
  } catch {
    return null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "rememberBreezySubmissionUrl",
    () => rememberBreezySubmissionUrl
  ),
  parcelHelpers.export(exports, "resolveBreezySubmissionUrl", () => resolveBreezySubmissionUrl)
