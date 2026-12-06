var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ATS_ENTRY_TTL_MS", () => ATS_ENTRY_TTL_MS),
  parcelHelpers.export(exports, "atsEntryIdentity", () => atsEntryIdentity),
  parcelHelpers.export(exports, "resolveAtsEntryDestination", () => resolveAtsEntryDestination),
  parcelHelpers.export(exports, "matchesAtsEntryDestination", () => matchesAtsEntryDestination);
let ATS_ENTRY_TTL_MS = 3e5;
function atsEntryIdentity(url) {
  try {
    let site, pathMatch;
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol || parsedUrl.port || parsedUrl.username || parsedUrl.password) return null;
    let jrIds = parsedUrl.searchParams.getAll("ti_id");
    if (jrIds.length > 1 || jrIds.length && (!jrIds[0] || jrIds[0].trim() !== jrIds[0])) return null;
    if ("joinbytedance.com" === parsedUrl.hostname)
      return site = "bytedance",
        (pathMatch = parsedUrl.pathname.match(/^\/search\/(\d+)\/?$/))
          ? { site: site, kind: "detail", id: pathMatch[1], url: parsedUrl }
          : null;
    if ("jobs.bytedance.com" === parsedUrl.hostname) {
      if (site = "bytedance",
        pathMatch = parsedUrl.pathname.match(/^\/en\/position\/(\d+)\/detail\/?$/))
        return { site: site, kind: "detail", id: pathMatch[1], url: parsedUrl };
      return (pathMatch = parsedUrl.pathname.match(/^\/en\/resume\/(\d+)\/apply\/?$/))
        ? { site: site, kind: "form", id: pathMatch[1], url: parsedUrl }
        : null
    }
    if (["lifeattiktok.com", "www.lifeattiktok.com", "careers.tiktok.com", "careers.tiktokusds.com"].includes(parsedUrl.hostname)) {
      if (site = "tiktok",
        pathMatch = parsedUrl.pathname.match(/^\/(?:search\/(\d+)|(?:usds\/)?position\/(\d+)\/detail)\/?$/))
        return { site: site, kind: "detail", id: pathMatch[1] || pathMatch[2], url: parsedUrl };
      return (pathMatch = parsedUrl.pathname.match(/^\/(?:usds\/)?resume\/(\d+)\/apply\/?$/))
        ? { site: site, kind: "form", id: pathMatch[1], url: parsedUrl }
        : null
    }
    return null
  } catch {
    return null
  }
}
function resolveAtsEntryDestination(site, sourceUrl, destinationUrl) {
  let sourceEntry = atsEntryIdentity(sourceUrl),
    destinationEntry = atsEntryIdentity(destinationUrl);
  if (!sourceEntry
    || !destinationEntry
    || sourceEntry.site !== site
    || destinationEntry.site !== site
    || "detail" !== sourceEntry.kind
    || "form" !== destinationEntry.kind
    || sourceEntry.id !== destinationEntry.id
    || "tiktok" === site
      && "careers.tiktokusds.com" === sourceEntry.url.hostname != ("careers.tiktokusds.com" === destinationEntry.url.hostname))
    return null;
  let sourceJrId = sourceEntry.url.searchParams.get("ti_id"),
    destinationJrId = destinationEntry.url.searchParams.get("ti_id");
  return sourceJrId && destinationJrId && sourceJrId !== destinationJrId
    ? null
    : (sourceJrId && destinationEntry.url.searchParams.set("ti_id", sourceJrId),
      destinationEntry.url.href)
}
function matchesAtsEntryDestination(pendingHandoff, url) {
  let expectedEntry = atsEntryIdentity(pendingHandoff.destinationUrl),
    actualEntry = atsEntryIdentity(url),
    tiktokHosts = new Set(["careers.tiktok.com", "lifeattiktok.com", "www.lifeattiktok.com"]),
    isSameOrigin = expectedEntry
      && actualEntry
      && (actualEntry.url.origin === expectedEntry.url.origin
        || "tiktok" === pendingHandoff.site
          && tiktokHosts.has(actualEntry.url.hostname)
          && tiktokHosts.has(expectedEntry.url.hostname));
  if (!expectedEntry
    || !actualEntry
    || "form" !== actualEntry.kind
    || actualEntry.site !== pendingHandoff.site
    || actualEntry.id !== expectedEntry.id
    || !isSameOrigin
    || actualEntry.url.pathname.replace(/\/$/, "") !== expectedEntry.url.pathname.replace(/\/$/, ""))
    return false;
  let jrId = actualEntry.url.searchParams.get("ti_id");
  return !jrId || jrId === expectedEntry.url.searchParams.get("ti_id")
}
