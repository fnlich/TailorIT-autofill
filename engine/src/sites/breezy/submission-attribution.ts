export function rememberBreezySubmissionUrl(targetDocument, currentUrl) {
  try {
    const parsedUrl = new URL(currentUrl);
    const jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (parsedUrl.href !== targetDocument.defaultView?.location.href || !jrIds.length) return;
    if (!/^\/p\/[^/]+\/apply\/?$/.test(parsedUrl.pathname) || jrIds.length !== 1 || !jrIds[0]?.trim() || jrIds[0] !== jrIds[0].trim()) {
      delete targetDocument.__tailoritBreezySubmissionUrl;
      return;
    }
    targetDocument.__tailoritBreezySubmissionUrl = parsedUrl.href;
  } catch {}
}
export function resolveBreezySubmissionUrl(targetDocument, currentUrl) {
  try {
    const rememberedUrl = targetDocument.__tailoritBreezySubmissionUrl;
    if (!rememberedUrl) return null;
    const rememberedParsedUrl = new URL(rememberedUrl);
    const currentParsedUrl = new URL(currentUrl);
    if (currentParsedUrl.href !== targetDocument.defaultView?.location.href || currentParsedUrl.searchParams.has("ti_id") || currentParsedUrl.origin !== rememberedParsedUrl.origin || currentParsedUrl.pathname.replace(/\/$/, "") !== rememberedParsedUrl.pathname.replace(/\/$/, "")) return null;
    currentParsedUrl.searchParams.set("ti_id", rememberedParsedUrl.searchParams.get("ti_id"));
    return currentParsedUrl.href;
  } catch {
    return null;
  }
}
