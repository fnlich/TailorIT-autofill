function getWorkableJobPath(url) {
  if (url.protocol === "https:" && url.hostname === "apply.workable.com") return url.pathname.match(/^(\/[^/]+\/j\/[^/]+)(?:\/apply)?\/?$/)?.[1];
}
export function rememberWorkableSubmissionUrl(doc, submissionUrl) {
  try {
    const parsedUrl = new URL(submissionUrl);
    if (parsedUrl.href !== doc.defaultView?.location.href) return;
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (!jrIds.length) return;
    if (!getWorkableJobPath(parsedUrl) || jrIds.length !== 1 || !jrIds[0]?.trim() || jrIds[0] !== jrIds[0].trim()) {
      delete doc.__tailoritWorkableSubmissionUrl;
      return;
    }
    doc.__tailoritWorkableSubmissionUrl = parsedUrl.href;
  } catch {}
}
export function resolveWorkableSubmissionUrl(doc, currentUrl) {
  try {
    const rememberedUrl = doc.__tailoritWorkableSubmissionUrl;
    if (!rememberedUrl) return null;
    const rememberedParsedUrl = new URL(rememberedUrl);
    const parsedCurrentUrl = new URL(currentUrl);
    if (parsedCurrentUrl.href !== doc.defaultView?.location.href || parsedCurrentUrl.searchParams.has("ti_id") || parsedCurrentUrl.origin !== rememberedParsedUrl.origin || !getWorkableJobPath(parsedCurrentUrl) || getWorkableJobPath(parsedCurrentUrl) !== getWorkableJobPath(rememberedParsedUrl) || !/\/apply\/?$/.test(parsedCurrentUrl.pathname)) return null;
    parsedCurrentUrl.searchParams.set("ti_id", rememberedParsedUrl.searchParams.get("ti_id"));
    return parsedCurrentUrl.href;
  } catch {
    return null;
  }
}
