var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getWorkableJobPath(url) {
  if ("https:" === url.protocol && "apply.workable.com" === url.hostname)
    return url.pathname.match(/^(\/[^/]+\/j\/[^/]+)(?:\/apply)?\/?$/)?.[1]
}
function rememberWorkableSubmissionUrl(doc, submissionUrl) {
  try {
    let parsedUrl = new URL(submissionUrl);
    if (parsedUrl.href !== doc.defaultView?.location.href) return;
    let jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!jrIds.length) return;
    if (!getWorkableJobPath(parsedUrl) || 1 !== jrIds.length || !jrIds[0]?.trim() || jrIds[0] !== jrIds[0].trim()) {
      delete doc.__tailoritWorkableSubmissionUrl;
      return
    }
    doc.__tailoritWorkableSubmissionUrl = parsedUrl.href
  } catch {}
}
function resolveWorkableSubmissionUrl(doc, currentUrl) {
  try {
    let rememberedUrl = doc.__tailoritWorkableSubmissionUrl;
    if (!rememberedUrl) return null;
    let rememberedParsedUrl = new URL(rememberedUrl),
      parsedCurrentUrl = new URL(currentUrl);
    if (parsedCurrentUrl.href !== doc.defaultView?.location.href
      || parsedCurrentUrl.searchParams.has("ti_id")
      || parsedCurrentUrl.origin !== rememberedParsedUrl.origin
      || !getWorkableJobPath(parsedCurrentUrl)
      || getWorkableJobPath(parsedCurrentUrl) !== getWorkableJobPath(rememberedParsedUrl)
      || !/\/apply\/?$/.test(parsedCurrentUrl.pathname))
      return null;
    return parsedCurrentUrl.searchParams.set("ti_id", rememberedParsedUrl.searchParams.get("ti_id")),
      parsedCurrentUrl.href
  } catch {
    return null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "rememberWorkableSubmissionUrl",
    () => rememberWorkableSubmissionUrl
  ),
  parcelHelpers.export(
    exports,
    "resolveWorkableSubmissionUrl",
    () => resolveWorkableSubmissionUrl
  )
